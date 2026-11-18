package commands

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"deploy/internal/envfile"
	"deploy/internal/interrupt"
	"deploy/internal/settings"
	"deploy/internal/stack"
	"deploy/internal/ui"
)

/*===== Studio =====*/
// The admin's AI page builder (docs/studio.md → On the Server). Its supervisor is a Compose service in the `studio`
// profile, and COMPOSE_PROFILES=studio in .env is the switch: Compose, the app's SUPERVISOR_URL and this tool all read
// it. Turning it on or off saves .env and runs Apply, the deploy path every update takes.

// Studio shows the studio's state and offers what fits it; `on`, `off` and `image` do one thing without asking, for
// scripts (`on` needs the studio's settings in .env already).
func (t *Tool) Studio(args []string) error {
	if err := t.requireSetUp(); err != nil {
		return err
	}
	if len(args) > 1 {
		return ui.Usage("studio takes one option (see deploy/deploy.sh help)")
	}
	if len(args) == 1 {
		switch args[0] {
		case "on":
			return t.studioOn()
		case "off":
			return t.studioOff()
		case "image":
			return t.buildBoxImage(true)
		}
		return ui.Usage("Unknown studio option: %s (see deploy/deploy.sh help)", args[0])
	}

	if !t.S.StudioOn() {
		ui.Info("The studio is off. It's the admin's AI page builder: each request gets a container of its own (a box),")
		ui.Info("with a copy of the site's public content and an agent that edits it, shown in a live preview.")
		ui.Info("It needs a preview domain with a wildcard DNS record, a DeepSeek API key, and memory: a box peaks near")
		ui.Info("5 GB. This server has %s.", describeMemory())
		want, err := ui.Confirm("Set it up and turn it on?", true)
		if err != nil || !want {
			return err
		}
		if err := t.askStudioSettings(); err != nil {
			return err
		}
		return t.studioOn()
	}

	values := envfile.Parse(envfile.Read(t.P.EnvFile()))
	ui.Info("The studio is on: previews at *.%s, %s of %s boxes running.", values["STUDIO_PREVIEW_DOMAIN"],
		strconv.Itoa(len(stack.StudioContainers("hut.studio=box"))), or(values["STUDIO_MAX_RUNNING"], "1"))
	choice, err := ui.Choose("What now?", []string{"Change its settings", "Rebuild the box image", "Turn it off",
		"Leave it"})
	if err != nil {
		return err
	}
	switch choice {
	case 0:
		if err := t.askStudioSettings(); err != nil {
			return err
		}
		return t.Apply(nil)
	case 1:
		return t.buildBoxImage(true)
	case 2:
		sure, err := ui.Confirm("Turn the studio off? Running requests stop; their boxes are kept for when it's on again.",
			false)
		if err != nil || !sure {
			return err
		}
		return t.studioOff()
	}
	return nil
}

// studioOn builds the box image when it isn't this checkout's, then sets the switch and applies. The settings must be
// in .env (askStudioSettings, or by hand); Apply's check asks for any that's missing.
func (t *Tool) studioOn() error {
	if err := t.buildBoxImage(false); err != nil {
		return err
	}
	if err := envfile.Set(t.P.EnvFile(), "COMPOSE_PROFILES", "studio"); err != nil {
		return err
	}
	ui.OK("COMPOSE_PROFILES=studio: the studio runs from the next deploy, which starts now.")
	if err := t.Apply(nil); err != nil {
		return err
	}
	ui.OK("The studio is on: /admin/studio on the site.")
	return nil
}

// studioOff stops the supervisor and the containers it made, clears the switch and applies, so the app stops offering
// the studio. Boxes are stopped, not deleted: the requests come back with the studio.
func (t *Tool) studioOff() error {
	ui.Step("Stopping the studio")
	if err := t.S.Run("rm", "-s", "-f", stack.StudioService); err != nil {
		return ui.Fail("The supervisor didn't stop (see above). Nothing else was changed.")
	}
	if running := stack.StudioContainers("hut.studio"); len(running) > 0 {
		if err := stack.DockerQuiet(append([]string{"stop"}, running...)...); err != nil {
			ui.Warn("Some of the studio's containers didn't stop (see above): docker ps --filter label=hut.studio")
		}
	}
	if err := envfile.Set(t.P.EnvFile(), "COMPOSE_PROFILES", ""); err != nil {
		return err
	}
	ui.OK("COMPOSE_PROFILES is empty: the next deploy, which starts now, takes the studio off the site.")
	if err := t.Apply(nil); err != nil {
		return err
	}
	ui.OK("The studio is off.")
	return nil
}

/*------ Settings ------*/

// askStudioSettings asks for the studio's settings, the saved ones as defaults, checks the preview domain's DNS and
// the model key, and saves them. The switch is left as it is.
func (t *Tool) askStudioSettings() error {
	env := t.P.EnvFile()
	values := envfile.Parse(envfile.Read(env))
	site := values["DOMAIN"]

	/*------ Preview Domain ------*/
	def := values["STUDIO_PREVIEW_DOMAIN"]
	if def == "" && settings.DomainRE.MatchString(site) {
		def = "preview." + site
	}
	var domain string
	for {
		var err error
		if domain, err = envfile.AskDomain("Preview domain (each request's preview is p-<token>.<this>)", def); err != nil {
			return err
		}
		if domain != site && domain != values["ERRORS_DOMAIN"] {
			break
		}
		ui.Warn("The previews need a domain of their own, not the site's or the error viewer's.")
	}
	if err := checkPreviewDNS(domain, site); err != nil {
		return err
	}

	/*------ Model Key ------*/
	key := values["DEEPSEEK_API_KEY"]
	for {
		question := "DeepSeek API key"
		if key != "" {
			question += " (Enter keeps the saved one)"
		}
		answer, err := ui.AskSecret(question)
		if err != nil {
			return err
		}
		if answer != "" {
			key = answer
		}
		if key == "" {
			ui.Warn("The studio needs a key: platform.deepseek.com → API keys.")
			continue
		}
		if unsafeValue.MatchString(key) {
			ui.Warn("A key with a space, quote, $, # or backslash can't be kept in .env.")
			key = ""
			continue
		}
		if ok, err := checkDeepSeekKey(key); err != nil {
			ui.Warn("Couldn't ask DeepSeek whether the key works: %v.", err)
			ui.Warn("The agent calls api.deepseek.com from this server, so the studio can't work until it's reachable.")
			goOn, err := ui.Confirm("Keep the key anyway?", false)
			if err != nil {
				return err
			}
			if goOn {
				break
			}
		} else if !ok {
			ui.Warn("DeepSeek refused that key.")
		} else {
			ui.OK("DeepSeek accepts the key.")
			break
		}
		key = ""
	}

	/*------ Boxes at Once ------*/
	maxDef := values["STUDIO_MAX_RUNNING"]
	if maxDef == "" {
		maxDef = strconv.Itoa(suggestedBoxes())
	}
	var maxRunning string
	for {
		answer, err := ui.Ask(fmt.Sprintf("Boxes running at once (%s; a box peaks near 5 GB)", describeMemory()), maxDef, "")
		if err != nil {
			return err
		}
		if n, err := strconv.Atoi(answer); err == nil && n >= 1 && n <= 50 {
			maxRunning = answer
			break
		}
		ui.Warn("A whole number from 1 to 50.")
	}

	/*------ Code (Optional) ------*/
	repo, token := values["STUDIO_GITHUB_REPO"], values["STUDIO_GITHUB_TOKEN"]
	push, err := ui.Confirm("Push requests' code to GitHub? (without it, a request can change page content only)", repo != "")
	if err != nil {
		return err
	}
	if !push {
		repo, token = "", ""
	} else {
		for {
			if repo, err = ui.Ask("Repository (owner/name)", repo, ""); err != nil {
				return err
			}
			if githubRepo.MatchString(repo) {
				break
			}
			ui.Warn("owner/name, like hut-ac-ir/site.")
		}
		for {
			question := "The agent account's GitHub token"
			if token != "" {
				question += " (Enter keeps the saved one)"
			}
			answer, err := ui.AskSecret(question)
			if err != nil {
				return err
			}
			if answer != "" {
				token = answer
			}
			if token != "" && !unsafeValue.MatchString(token) {
				break
			}
			ui.Warn("The token is needed to push and open PRs (and can't have spaces or quotes).")
			token = ""
		}
	}

	/*------ Save ------*/
	for k, v := range map[string]string{
		"STUDIO_PREVIEW_DOMAIN": domain, "DEEPSEEK_API_KEY": key, "STUDIO_MAX_RUNNING": maxRunning,
		"STUDIO_GITHUB_REPO": repo, "STUDIO_GITHUB_TOKEN": token,
	} {
		if err := envfile.Set(env, k, v); err != nil {
			return err
		}
	}
	ui.OK("Saved in .env.")
	return nil
}

var githubRepo = regexp.MustCompile(`^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$`)

// checkPreviewDNS tells the operator the record to add, then checks that a made-up name under the preview domain
// resolves to the site's address, until it does or the operator goes on without it.
func checkPreviewDNS(domain, site string) error {
	siteIPs, _ := net.LookupHost(site)
	target := "this server's address"
	if len(siteIPs) > 0 {
		target = strings.Join(siteIPs, ", ") + " (the site's)"
	}
	ui.Info("The previews need a wildcard DNS record pointing at this server:")
	ui.Info("  *.%s  →  %s", domain, target)
	for {
		probe := fmt.Sprintf("dns-check-%d.%s", time.Now().UnixNano()%1_000_000, domain)
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		ips, err := net.DefaultResolver.LookupHost(ctx, probe)
		cancel()
		switch {
		case err == nil && (len(siteIPs) == 0 || slices.ContainsFunc(ips, func(ip string) bool { return slices.Contains(siteIPs, ip) })):
			ui.OK("*.%s resolves to %s.", domain, strings.Join(ips, ", "))
			return nil
		case err == nil:
			ui.Warn("*.%s resolves to %s, not to the site's address.", domain, strings.Join(ips, ", "))
		default:
			ui.Warn("*.%s doesn't resolve yet.", domain)
		}
		choice, err := ui.Choose("What now?", []string{"Check again (a new record can take minutes to show)",
			"Go on without it (previews don't open until it resolves)", "Stop"})
		if err != nil {
			return err
		}
		switch choice {
		case 1:
			return nil
		case 2:
			return ui.Fail("Stopped. Nothing was saved.")
		}
	}
}

// checkDeepSeekKey lists the models with the key: true when DeepSeek accepts it, false when it refuses it, an error
// when it can't be asked (the server can't reach it).
func checkDeepSeekKey(key string) (bool, error) {
	req, err := http.NewRequest(http.MethodGet, "https://api.deepseek.com/models", nil)
	if err != nil {
		return false, err
	}
	req.Header.Set("Authorization", "Bearer "+key)
	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return false, err
	}
	resp.Body.Close()
	switch {
	case resp.StatusCode == http.StatusOK:
		return true, nil
	case resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden:
		return false, nil
	}
	return false, fmt.Errorf("it answered %s", resp.Status)
}

/*------ Memory ------*/

// memoryGB is the server's memory in GB, 0 when /proc/meminfo can't be read.
func memoryGB() int {
	f, err := os.Open("/proc/meminfo")
	if err != nil {
		return 0
	}
	defer f.Close()
	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		fields := strings.Fields(scanner.Text())
		if len(fields) >= 2 && fields[0] == "MemTotal:" {
			kb, _ := strconv.Atoi(fields[1])
			return (kb + 512*1024) / (1024 * 1024)
		}
	}
	return 0
}

func describeMemory() string {
	if gb := memoryGB(); gb > 0 {
		return fmt.Sprintf("%d GB of memory", gb)
	}
	return "an unknown amount of memory"
}

// suggestedBoxes is how many boxes fit beside the site: about 8 GB for the site and the system, 5 GB per box.
func suggestedBoxes() int {
	return max(1, (memoryGB()-8)/5)
}

/*------ The Box Image ------*/

// buildBoxImage builds the box image when it's missing or not this checkout's, or always with force. A failed build
// keeps the image that was there.
func (t *Tool) buildBoxImage(force bool) error {
	state := t.S.BoxImage()
	if state == stack.BoxImageFresh && !force {
		ui.OK("The box image is this version's.")
		return nil
	}
	ui.Step("Building the box image (Debian, Chromium and the site's packages: minutes, more the first time)")
	if err := t.S.BuildBoxImage(envfile.Get(t.P.EnvFile(), "NPM_REGISTRY")); err != nil {
		if errors.Is(err, interrupt.ErrInterrupted) {
			return err
		}
		if state != stack.BoxImageMissing {
			ui.Warn("The boxes keep the image they had.")
		}
		return ui.Fail("The box image didn't build (see above). Where a download failed:\n" +
			"  npm: set NPM_REGISTRY in .env to a mirror (Settings)\n" +
			"  Debian: run it again with DEBIAN_MIRROR and DEBIAN_SECURITY_MIRROR set to other mirrors\n" +
			"  Chromium (Playwright's CDN): copy ~/.cache/ms-playwright/chromium_headless_shell-* from a machine that\n" +
			"    has it to the same folder here, then run it again (deploy/deploy.sh studio image)")
	}
	ui.OK("The box image is built.")
	return nil
}

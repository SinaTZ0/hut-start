package commands

import (
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"deploy/internal/envfile"
	"deploy/internal/interrupt"
	"deploy/internal/mail"
	"deploy/internal/ui"
)

/*===== Email Alerts =====*/
// The account alerts are mailed from, and who gets them (docs/deployment.md → Alerts by Email). Set here and never by
// editing .env: a test mail goes out first, and nothing is saved until it has arrived.

// Mail shows, sets, tests or removes the alert mail settings. `--test` sends a test mail with the saved ones.
func (t *Tool) Mail(args []string) error {
	if err := t.requireSetUp(); err != nil {
		return err
	}
	switch {
	case len(args) == 1 && args[0] == "--test":
		cfg, ok := mail.FromEnv(t.P.EnvFile())
		if !ok {
			return ui.Fail("Email alerts aren't set up: run deploy/deploy.sh mail.")
		}
		return t.sendTestMail(cfg)
	case len(args) > 0:
		return ui.Usage("Unknown mail option: %s (see deploy/deploy.sh help)", args[0])
	}

	cfg, ok := mail.FromEnv(t.P.EnvFile())
	if !ok {
		ui.Info("Email alerts are off. They need an account on a mail server to send from.")
		return t.setUpMail(mail.Config{}, true)
	}
	ui.Info("Email alerts go to %s, from %s through %s:%d (%s).", strings.Join(cfg.To, ", "), cfg.From, cfg.Host,
		cfg.Port, cfg.Security)
	choice, err := ui.Choose("What now?", []string{"Change them", "Send a test mail", "Turn email alerts off", "Leave them"})
	if err != nil {
		return err
	}
	switch choice {
	case 0:
		return t.setUpMail(cfg, true)
	case 1:
		return t.sendTestMail(cfg)
	case 2:
		sure, err := ui.Confirm("Turn email alerts off? Nobody hears of errors or failed backups after this.", false)
		if err != nil || !sure {
			return err
		}
		return t.saveMail(map[string]string{}, true)
	}
	return nil
}

// setUpMailDuringSetup is Set up's offer, before the first build: the build starts the error viewer with the saved
// settings, so nothing restarts here. A mail that doesn't go through leaves alerts off and Set up goes on: the site
// doesn't need them to run.
func (t *Tool) setUpMailDuringSetup() error {
	later := func() { ui.Info("  Later: Email alerts in the menu (deploy/deploy.sh mail).") }
	want, err := ui.Confirm("Set up email alerts now? (new kinds of errors, failed backups, a server in trouble)", false)
	if err != nil {
		return err
	}
	if !want {
		later()
		return nil
	}
	if err := t.setUpMail(mail.Config{}, false); err != nil {
		if errors.Is(err, interrupt.ErrInterrupted) {
			return err
		}
		ui.PrintError(err)
		ui.Warn("Set up goes on without email alerts.")
		later()
	}
	return nil
}

// setUpMail asks for every value, the current ones as defaults, sends a test mail and saves them once the operator
// says it arrived. restart recreates the error viewer with them.
func (t *Tool) setUpMail(current mail.Config, restart bool) error {
	cfg := current
	var err error

	/*------ The Server ------*/
	for {
		if cfg.Host, err = ui.Ask("Mail server (like mail.example.com)", current.Host, ""); err != nil {
			return err
		}
		if hostName.MatchString(cfg.Host) {
			break
		}
		ui.Warn("That isn't a host name.")
	}
	options := []string{
		"starttls  port 587: the connection is upgraded to TLS (the usual one)",
		"tls       port 465: TLS from the start",
		"none      port 25: no encryption, for a relay inside the network; it never gets a password",
	}
	pick, err := ui.Choose("Security", options)
	if err != nil {
		return err
	}
	cfg.Security = mail.Securities[pick]
	defaultPort := mail.DefaultPort(cfg.Security)
	if current.Port != 0 && current.Security == cfg.Security {
		defaultPort = current.Port
	}
	for {
		answer, err := ui.Ask("Port", strconv.Itoa(defaultPort), "")
		if err != nil {
			return err
		}
		if cfg.Port, err = strconv.Atoi(answer); err == nil && cfg.Port > 0 && cfg.Port < 65536 {
			break
		}
		ui.Warn("A port is a number from 1 to 65535.")
	}

	/*------ The Account ------*/
	if cfg.Security == "none" {
		cfg.User, cfg.Password = "", ""
	} else {
		for {
			if cfg.User, err = ui.Ask("Account name (often the full address; empty if the server needs none)",
				current.User, ""); err != nil {
				return err
			}
			if !unsafeValue.MatchString(cfg.User) {
				break
			}
			ui.Warn("An account name with a space, quote, $, # or backslash can't be kept in .env.")
		}
		if cfg.User != "" {
			question := "Password"
			if current.Password != "" && cfg.User == current.User {
				question = "Password (Enter keeps the current one)"
			}
			password, err := ui.AskSecret(question)
			if err != nil {
				return err
			}
			if password != "" || cfg.User != current.User {
				cfg.Password = password
			}
		} else {
			cfg.Password = ""
		}
	}

	/*------ The Addresses ------*/
	defaultFrom := current.From
	if defaultFrom == "" && strings.Contains(cfg.User, "@") {
		defaultFrom = cfg.User
	}
	for {
		if cfg.From, err = ui.Ask("Sent from (an address the account may send as)", defaultFrom, ""); err != nil {
			return err
		}
		if _, err = mail.ParseAddresses(cfg.From); err == nil && !strings.Contains(cfg.From, ",") {
			break
		}
		ui.Warn("One plain address, like alerts@example.com.")
	}
	for {
		answer, err := ui.Ask("Sent to (one address, or several separated by commas)", strings.Join(current.To, ","), "")
		if err != nil {
			return err
		}
		if cfg.To, err = mail.ParseAddresses(answer); err == nil {
			break
		}
		ui.Warn("%v", err)
	}

	/*------ Test, then Save ------*/
	if err := t.sendTestMail(cfg); err != nil {
		return ui.Fail("%v\nNothing was saved. Check the server, port, security and account, then try again.", err)
	}
	arrived, err := ui.Confirm(fmt.Sprintf("Did the test mail arrive at %s? (Look in spam too.)", strings.Join(cfg.To, ", ")),
		false)
	if err != nil {
		return err
	}
	if !arrived {
		return ui.Fail("Nothing was saved. The mail server took the mail, so look in spam, or ask its admin whether it " +
			"delivers mail from this account to those addresses.")
	}
	return t.saveMail(cfg.Values(), restart)
}

// sendTestMail sends the test mail, saying what it does.
func (t *Tool) sendTestMail(cfg mail.Config) error {
	domain := envfile.Get(t.P.EnvFile(), "DOMAIN")
	ui.Step("Sending a test mail to %s", strings.Join(cfg.To, ", "))
	err := cfg.Send("Test mail from "+domain, fmt.Sprintf("This is a test from the deploy tool on %s.\n\n"+
		"Alerts about https://%s will come from this address: each new kind of error the error viewer receives, a "+
		"scheduled backup that failed, and what the hourly check finds (the app down, no recent backup, a disk "+
		"nearly full).\n\nNothing needs doing.", domain, domain))
	if err != nil {
		return err
	}
	ui.OK("The mail server took it.")
	return nil
}

// saveMail writes the settings (an empty map clears them) and, with restart, recreates the error viewer so it sends
// with them. When nothing else in .env was waiting for Apply, the stack counts as applied again: the error viewer is
// the only service that reads these settings.
func (t *Tool) saveMail(values map[string]string, restart bool) error {
	env := t.P.EnvFile()
	before := t.Env.State()
	for _, key := range mail.Keys {
		if err := envfile.Set(env, key, values[key]); err != nil {
			return err
		}
	}
	if len(values) == 0 {
		ui.OK("Email alerts are off.")
	} else {
		ui.OK("Saved in .env.")
	}
	if !restart {
		return nil
	}
	ui.Step("Restarting the error viewer")
	if err := t.S.Run("up", "-d", "--no-deps", "error-viewer"); err != nil {
		return ui.Fail("The error viewer didn't restart (see above). The settings are saved; Apply starts it with them.")
	}
	switch before {
	case envfile.Applied:
		return t.Env.RecordApplied("")
	case envfile.Pending:
		ui.Warn("Other changes to .env are still waiting: Apply deploys them.")
	}
	return nil
}

var (
	hostName = regexp.MustCompile(`^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$`)
	// What Compose reads differently in a plain .env value (settings.Validate refuses the same).
	unsafeValue = regexp.MustCompile("[[:space:]$\"'`#\\\\]")
)

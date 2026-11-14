package commands

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"deploy/internal/gitrepo"
	"deploy/internal/interrupt"
	"deploy/internal/ui"
)

/*===== Deploy Key =====*/

// deployKeyAccess gives this server read access to a repository it can't read, a private one: it makes an SSH key
// for the project, shows the public half to add to the repository as a read-only deploy key, and waits until git can
// read with it. A deploy key reaches one repository, can't push and belongs to no account, unlike an access token.
// It returns the URL to clone (the SSH form) and the ssh command that uses the key. reason is git's message from the
// failed read.
func (t *Tool) deployKeyAccess(url, reason string) (sshURL, sshCommand string, err error) {
	ui.Warn("This server can't read %s:", url)
	ui.Warn("%s", ui.Indent(reason, "  "))
	choice, err := ui.Choose("What now?", []string{
		"Deploy key   the repository is private: make a key for this server and add it there, read-only",
		"Stop         fix the URL or the connection, then run Set up again",
	})
	if err != nil {
		return "", "", err
	}
	if choice == 1 {
		return "", "", ui.Fail("Nothing was cloned.")
	}
	return newDeployKey(url, "Set up")
}

// newDeployKey makes (or finds) the project's key, shows the public half to add to the repository read-only, and
// waits until git can read the repository over SSH with it. It returns the SSH URL and the ssh command that uses the
// key. action names what to run again after giving up.
func newDeployKey(url, action string) (sshURL, sshCommand string, err error) {
	sshURL, ok := gitrepo.SSHURL(url)
	if !ok {
		return "", "", ui.Fail("A deploy key works over SSH, and %s has no SSH form the tool can work out. "+
			"Point the checkout at the repository's SSH URL (git@host:owner/repo.git), then run %s again.", url, action)
	}

	/*------ The key ------*/
	ui.Step("Deploy key")
	key, public, err := deployKey(gitrepo.Name(url))
	if err != nil {
		return "", "", err
	}
	// IdentitiesOnly: an ssh agent's other keys would be offered first, and GitHub takes the first key it knows,
	// which may be an account's.
	sshCommand = "ssh -i " + shellQuote(key) + " -o IdentitiesOnly=yes"
	ui.Info("This server's key for the repository (the private half stays in %s):", key)
	ui.Info("")
	ui.Info("  %s", public)
	ui.Info("")
	ui.Info("Add that line to the repository as a deploy key, without write access:")
	ui.Info("  %s", deployKeysPage(sshURL))

	/*------ Wait for it ------*/
	for {
		added, err := ui.Confirm("Added it?", true)
		if err != nil {
			return "", "", err
		}
		if !added {
			return "", "", ui.Fail("Nothing changed. The key is kept, so %s shows the same one next time.", action)
		}
		ok, reason := gitrepo.CanRead(sshURL, sshCommand)
		if ok {
			ui.OK("The server can read the repository.")
			return sshURL, sshCommand, nil
		}
		ui.Warn("Still can't read %s:", sshURL)
		ui.Warn("%s", ui.Indent(reason, "  "))
	}
}

// DeployKey moves an existing checkout onto a deploy key: a server cloned while the repository was public reads it
// without one, and stops getting updates the day it goes private. Run before that day; with a key already in use it
// shows the key and checks that it still reads.
func (t *Tool) DeployKey(args []string) error {
	if err := t.requireSetUp(); err != nil {
		return err
	}
	if len(args) > 0 {
		return ui.Usage("Unknown deploy-key option: %s (see deploy/deploy.sh help)", args[0])
	}
	root := t.P.Root
	url := gitrepo.RemoteURL(root)
	if url == "" {
		return ui.Fail("The checkout has no origin remote to read updates from.")
	}

	/*------ A key already in use ------*/
	if sshCommand := gitrepo.SSHCommand(root); sshCommand != "" {
		ui.Info("The checkout reads %s with its own ssh command: %s", url, sshCommand)
		if ok, reason := gitrepo.CanRead(url, sshCommand); !ok {
			ui.Warn("%s", ui.Indent(reason, "  "))
			if public := deployKeyPublic(root); public != "" {
				return ui.Fail("The server can't read the repository with its key. If the key was removed there, add "+
					"this line again, as a deploy key without write access:\n  %s", public)
			}
			return ui.Fail("The server can't read the repository with it. Was the deploy key removed from the repository?")
		}
		ui.OK("The server can read the repository.")
		return nil
	}

	/*------ A new key ------*/
	ui.Info("The server reads %s without a key, which only works while the repository is public.", url)
	ui.Info("A deploy key lets it keep reading once the repository is private: read-only, for this repository alone.")
	if !ui.Interactive {
		return ui.Fail("Adding a deploy key needs a terminal: run deploy/deploy.sh deploy-key in one.")
	}
	sshURL, sshCommand, err := newDeployKey(url, "Deploy key")
	if err != nil {
		return err
	}
	if err := gitrepo.UseSSH(root, sshURL, sshCommand); err != nil {
		return err
	}
	ui.OK("Updates now come from %s with the deploy key.", sshURL)
	return nil
}

// deployKey returns the project's key in ~/.ssh (`<name>_deploy_ed25519`) and its public line, making the pair when
// it isn't there yet. A key from an earlier, unfinished Set up is used again: it may already be on the repository.
func deployKey(name string) (path, public string, err error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", "", ui.Fail("Can't find the home folder to keep the key in: %v", err)
	}
	dir := filepath.Join(home, ".ssh")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", "", err
	}
	path = filepath.Join(dir, name+"_deploy_ed25519")
	if _, statErr := os.Stat(path); statErr != nil {
		if _, err := exec.LookPath("ssh-keygen"); err != nil {
			return "", "", ui.Fail("ssh-keygen isn't installed (the openssh-client package). Install it, then run this again.")
		}
		host, _ := os.Hostname()
		// No passphrase: Update and the status check run git without anyone to type one.
		cmd := exec.CommandContext(interrupt.Context(), "ssh-keygen", "-q", "-t", "ed25519", "-N", "",
			"-C", "deploy@"+host, "-f", path)
		cmd.Stdout, cmd.Stderr = ui.Out, ui.Err
		if err := interrupt.Check(cmd.Run()); err != nil {
			return "", "", err
		}
	}
	line, err := os.ReadFile(path + ".pub")
	if err != nil {
		return "", "", ui.Fail("%s has no public half next to it (%s.pub). Remove the key, then run this again.", path, path)
	}
	return path, strings.TrimSpace(string(line)), nil
}

// deployKeyPublic is the public line of the deploy key the checkout reads its repository with, empty when it uses
// none (a public repository, or access set up by hand).
func deployKeyPublic(root string) string {
	key := gitrepo.DeployKey(root)
	if key == "" {
		return ""
	}
	line, _ := os.ReadFile(key + ".pub")
	return strings.TrimSpace(string(line))
}

// deployKeysPage says where a repository's deploy keys are added: the page itself on GitHub, where to look elsewhere.
func deployKeysPage(sshURL string) string {
	if path, ok := strings.CutPrefix(sshURL, "git@github.com:"); ok {
		return "https://github.com/" + strings.TrimSuffix(path, ".git") + "/settings/keys/new"
	}
	return "the repository's settings → Deploy keys (GitLab: Repository → Deploy keys; Bitbucket: Access keys)"
}

// shellQuote quotes s for the shell git runs `core.sshCommand` through.
func shellQuote(s string) string {
	return "'" + strings.ReplaceAll(s, "'", `'\''`) + "'"
}

package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"os"
	"os/exec"
	"strings"
)

/*===== Docker CLI =====*/

// dockerError is a `docker` command that failed; Stderr holds Docker's own message.
type dockerError struct {
	Args   []string
	Stderr string
	Err    error
}

func (e *dockerError) Error() string {
	message := strings.TrimSpace(e.Stderr)
	if message == "" {
		message = e.Err.Error()
	}
	return fmt.Sprintf("docker %s: %s", e.Args[0], message)
}

// dockerRun is one `docker` command: its arguments, values for `-e NAME` flags, and what goes to its stdin.
type dockerRun struct {
	Args []string
	// Added to the CLI's environment, so `-e NAME` passes a secret without putting it on a command line, where any
	// process on the host could read it.
	Env   map[string]string
	Stdin io.Reader
}

// docker runs the `docker` CLI with `args` as an argument list (never through a shell, so ids and names can't inject
// anything) and returns its trimmed stdout.
func docker(ctx context.Context, args ...string) (string, error) {
	return dockerWith(ctx, dockerRun{Args: args})
}

// dockerWith is `docker` with secrets in the environment or input on stdin.
func dockerWith(ctx context.Context, run dockerRun) (string, error) {
	cmd := exec.CommandContext(ctx, "docker", run.Args...)
	if len(run.Env) > 0 {
		cmd.Env = os.Environ()
		for name, value := range run.Env {
			cmd.Env = append(cmd.Env, name+"="+value)
		}
	}
	cmd.Stdin = run.Stdin
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return "", &dockerError{Args: run.Args, Stderr: stderr.String(), Err: err}
	}
	return strings.TrimSpace(stdout.String()), nil
}

// exists reports whether `docker <kind> inspect <name>` finds it.
func exists(ctx context.Context, kind, name string) bool {
	_, err := docker(ctx, kind, "inspect", name)
	return err == nil
}

package stack

import (
	"os/exec"
	"path/filepath"
	"strings"

	"deploy/internal/interrupt"
	"deploy/internal/ui"
)

/*===== The Studio's Box Image =====*/
// Every request's box runs this image (tools/agent-supervisor/box/). It isn't a Compose service: the supervisor runs
// it by its tag. `build.sh` labels it with a fingerprint of what it's built from, so it's rebuilt only when that
// changed (a new lockfile, a changed bridge or skill).

// BoxImage is the tag the supervisor runs boxes from (its BOX_IMAGE default).
const BoxImage = "hut-box:dev"

const boxSourceLabel = "hut.studio.source"

// boxBuildScript is the image's build script in a checkout.
func (s *Stack) boxBuildScript() string {
	return filepath.Join(s.Root, "tools", "agent-supervisor", "box", "build.sh")
}

// BoxImageState says whether the box image exists and whether it was built from this checkout's files.
type BoxImageState int

const (
	BoxImageMissing BoxImageState = iota
	BoxImageStale
	BoxImageFresh
)

// BoxImage compares the image's label with the checkout's fingerprint (`build.sh --hash`).
func (s *Stack) BoxImage() BoxImageState {
	label, err := DockerOutput("image", "inspect", "-f", `{{index .Config.Labels "`+boxSourceLabel+`"}}`, BoxImage)
	if err != nil {
		return BoxImageMissing
	}
	out, err := exec.Command("sh", s.boxBuildScript(), "--hash").Output()
	if err != nil || strings.TrimSpace(string(out)) != label {
		return BoxImageStale
	}
	return BoxImageFresh
}

// BuildBoxImage builds the image with its output on the terminal. npmRegistry is .env's NPM_REGISTRY, for every npm
// download in the build; Debian's packages come from build.sh's mirror (MEPhI's). Takes minutes the first time.
func (s *Stack) BuildBoxImage(npmRegistry string) error {
	cmd := exec.CommandContext(interrupt.Context(), "sh", s.boxBuildScript(), BoxImage)
	cmd.Env = append(cmd.Environ(), "NPM_REGISTRY="+npmRegistry)
	cmd.Stdout, cmd.Stderr = ui.Out, ui.Err
	return interrupt.Check(cmd.Run())
}

// StudioContainers are the running containers the supervisor made itself and labels `hut.studio` (boxes, the gateway,
// the studio's Postgres); label narrows them, like `hut.studio=box`.
func StudioContainers(label string) []string {
	out, _ := DockerOutput("ps", "-q", "--filter", "label="+label)
	return strings.Fields(out)
}

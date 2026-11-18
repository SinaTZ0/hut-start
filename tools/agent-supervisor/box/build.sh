#!/bin/sh
# Builds the box image. Usage: tools/agent-supervisor/box/build.sh [tag]   (default hut-box:dev)
#        tools/agent-supervisor/box/build.sh --hash   prints the fingerprint of what the image is built from
#
# Build it again whenever main's lockfile or anything here changes: a box whose clone has another lockfile than the
# image's says so. The image carries the fingerprint as its `hut.studio.source` label, so `pnpm studio` and the deploy
# tool rebuild it only when the fingerprint changed.
set -eu
cd "$(dirname "$0")"
REPO_ROOT=$(cd ../../.. && pwd)

# What the image is built from: this folder and the repository's package files. The paths are part of it, so a renamed
# file counts as a change.
source_hash() {
  {
    find . -type f | LC_ALL=C sort | xargs sha256sum
    (cd "$REPO_ROOT" && sha256sum package.json pnpm-lock.yaml pnpm-workspace.yaml)
  } | sha256sum | cut -c1-16
}
if [ "${1:-}" = "--hash" ]; then
  source_hash
  exit 0
fi
TAG=${1:-hut-box:dev}
SHELL_DIR=chromium_headless_shell-1248
CACHE=${PLAYWRIGHT_CACHE:-$HOME/.cache/ms-playwright}

# The repository's package files only, as their own build context: the image installs them, and nothing else of the
# repository (no .env, no history) enters the build.
PACKAGES=$(mktemp -d)
trap 'rm -rf "$PACKAGES"' EXIT
cp "$REPO_ROOT/package.json" "$REPO_ROOT/pnpm-lock.yaml" "$REPO_ROOT/pnpm-workspace.yaml" "$PACKAGES/"

# Debian's own mirrors are slow or unreachable from Docker on some networks; MEPhI's measured about 5 MB/s and carries
# the security updates too (the prototype's finding). Override with DEBIAN_MIRROR and DEBIAN_SECURITY_MIRROR.
MIRROR=${DEBIAN_MIRROR:-http://mirror.mephi.ru/debian}
SECURITY_MIRROR=${DEBIAN_SECURITY_MIRROR:-http://mirror.mephi.ru/debian-security}
# NPM_REGISTRY is every npm download's registry (the server's mirror).
set -- --build-arg "DEBIAN_MIRROR=$MIRROR" --build-arg "DEBIAN_SECURITY_MIRROR=$SECURITY_MIRROR" \
  --build-arg "PLAYWRIGHT_SHELL=$SHELL_DIR" --build-arg "NPM_REGISTRY=${NPM_REGISTRY:-}" \
  --label "hut.studio.source=$(source_hash)" \
  --build-context "repo=$PACKAGES"
# Playwright's browser CDN refuses some locations: a cached headless Chromium is copied instead of downloaded.
if [ -e "$CACHE/$SHELL_DIR/INSTALLATION_COMPLETE" ]; then
  echo "Using the cached $SHELL_DIR from $CACHE"
  set -- "$@" --build-context "browsers=$CACHE/$SHELL_DIR"
fi
# BUILD_PROXY routes the build's downloads (apt, npm, pnpm) through a proxy, e.g. http://host.docker.internal:10808.
if [ -n "${BUILD_PROXY:-}" ]; then
  for name in http_proxy https_proxy HTTP_PROXY HTTPS_PROXY; do set -- "$@" --build-arg "$name=$BUILD_PROXY"; done
fi
docker build "$@" -t "$TAG" .

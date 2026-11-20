# A studio box: one per chat (../README.md). Build with `box/build.sh`.
# The prototype's box (../sdk-page-builder/docker/box/), with this repository in place of its page template.
#
# /opt/box     the start script and the bridge, dsh and its SDK client, Playwright, the agent's skills
# /work/repo   the repository's packages, installed from its lockfile; the bridge checks the chat's code out over them
# /work/state  dsh's home and the event log
#
# A box has no volume: its files live in the container's own layer, and the 1 GB of packages in the image's layer,
# shared by every box.

# Playwright's headless Chromium, when this machine has it cached: `build.sh` passes the cached folder as the `browsers`
# build context, which replaces this empty stage.
FROM scratch AS browsers

# The repository's package files, from `build.sh`'s `repo` build context; replaced there.
FROM scratch AS repo

# Debian, not Alpine: Chromium needs glibc and Debian's libraries. The lines up to the tools are the prototype's, word
# for word, so a machine that built its image reuses those layers.
FROM node:26-slim

ENV DEBIAN_FRONTEND=noninteractive
# The Debian mirrors to install from, packages and security updates. deb.debian.org's CDN can crawl from some networks
# (1-2 KB/s from Docker here); `build.sh` passes a faster mirror.
ARG DEBIAN_MIRROR=http://deb.debian.org/debian
ARG DEBIAN_SECURITY_MIRROR=http://security.debian.org/debian-security
RUN sed -i -e "s|http://deb.debian.org/debian-security|${DEBIAN_SECURITY_MIRROR}|" \
    -e "s|http://deb.debian.org/debian\$|${DEBIAN_MIRROR}|" /etc/apt/sources.list.d/debian.sources \
  # The network drops out now and then; apt retries instead of failing the build.
  && printf 'Acquire::Retries "10";\nAcquire::http::Timeout "60";\n' > /etc/apt/apt.conf.d/80-retries
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates git ripgrep \
  && rm -rf /var/lib/apt/lists/*

# The npm registry for every npm download from here on, when the machine can't reach npm's (docs/deployment.md →
# Package Registries). npm swaps it in for the lockfile's registry.npmjs.org addresses itself. Declared here, after
# the system packages, so their layers stay cached.
ARG NPM_REGISTRY=""

# The same pnpm as the template's lockfile. Installed with npm, not corepack, which would download it at run time.
RUN npm_config_registry=${NPM_REGISTRY:-https://registry.npmjs.org}/ npm install -g --no-audit --no-fund pnpm@12.16.1

#===== Firewall =====
# start.sh keeps the box off the host, the local network and the other boxes.
RUN apt-get update \
  && apt-get install -y --no-install-recommends iptables \
  && rm -rf /var/lib/apt/lists/*

#===== Browser =====
# Before the tools, so updating them doesn't redo the browser's system libraries (the slowest download here). The same
# Playwright as tools/package.json, and the revision `build.sh` copies (PLAYWRIGHT_SHELL).
ARG PLAYWRIGHT_VERSION=1.64.1
ARG PLAYWRIGHT_SHELL=chromium_headless_shell-1248
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
COPY --from=browsers / /opt/ms-playwright/${PLAYWRIGHT_SHELL}/
RUN export npm_config_registry=${NPM_REGISTRY:-https://registry.npmjs.org}/ \
  && npx -y "playwright-core@${PLAYWRIGHT_VERSION}" install-deps chromium-headless-shell \
  && if [ ! -e "/opt/ms-playwright/${PLAYWRIGHT_SHELL}/INSTALLATION_COMPLETE" ]; then \
    rm -rf "/opt/ms-playwright/${PLAYWRIGHT_SHELL}" \
    && npx -y "playwright-core@${PLAYWRIGHT_VERSION}" install chromium-headless-shell; \
  fi \
  && rm -rf /var/lib/apt/lists/* /root/.npm

#===== Tools =====
WORKDIR /opt/box
COPY tools/package.json tools/package-lock.json ./
# tools/package.json pins zod to the version dsh's packages pin: one of them asks for a newer one, and npm then gave
# each of the others its own copy (67 of them, ~550 MB). Source maps and type declarations aren't needed to run, and
# LibreOffice (dsh's office tools, turned off in studio.patch.yml) is loaded only when those tools are used.
RUN npm_config_registry=${NPM_REGISTRY:-https://registry.npmjs.org}/ npm ci --no-audit --no-fund && npm cache clean --force \
  && find node_modules -type f \( -name "*.map" -o -name "*.d.ts" -o -name "*.d.mts" -o -name "*.d.cts" \) -delete \
  && rm -rf node_modules/@deepseek-ai/libreoffice-kit-wasm

#===== User =====
# The bridge, the agent and everything they start run as `box` (start.sh switches to it after the firewall).
RUN useradd --create-home --uid 1001 --shell /bin/bash box && mkdir -p /work/repo /work/state && chown -R box:box /work
ENV PATH=/opt/box/node_modules/.bin:$PATH
# The repository's `packageManager` names an older pnpm; this one installs its lockfile the same, and pnpm mustn't
# download that one at run time. Nor check the install before each `pnpm run` and reinstall: the packages are the
# image's.
ENV pnpm_config_manage_package_manager_versions=false \
  pnpm_config_verify_deps_before_run=false \
  pnpm_config_update_notifier=false

#===== The Repository's Packages =====
# Installed as `box`, so the dev server and the agent can write their caches beside them (Vite's `node_modules/.vite`);
# what a box writes there lands in its own layer. `--ignore-scripts` skips `prepare` (git hooks: no repository yet);
# esbuild and sharp ship prebuilt binaries, as in the app's Dockerfile.
WORKDIR /work/repo
COPY --from=repo --chown=box:box / ./
USER box
RUN pnpm_config_registry=${NPM_REGISTRY:-https://registry.npmjs.org}/ \
  pnpm install --frozen-lockfile --ignore-scripts --store-dir /tmp/pnpm-store \
  && rm -rf /tmp/pnpm-store /home/box/.cache /home/box/.local/share/pnpm \
  # The lockfile the packages came from: the bridge compares a chat's with it.
  && sha256sum pnpm-lock.yaml | cut -d' ' -f1 > /work/packages.sha256
USER root

#===== Bridge, Skills and the Studio's Rules =====
# `page-versions.mts` is the bridge's alone (a request's versions), so it has no command on the PATH.
COPY start.sh dsh/studio.patch.yml bridge/bridge.mjs tools/page-doc.mts tools/page-versions.mts /opt/box/
COPY skills/ /opt/box/skills/
# Skills dsh offers the agent in every chat, read-only.
ENV DSH_BUNDLED_SKILL_DIR=/opt/box/skills
# The studio's rules (agents/AGENTS.md), loaded by dsh as user-global instructions beside the repository's CLAUDE.md.
# Outside the clone, so the agent can't change them and they never reach the chat's branch.
COPY agents/AGENTS.md /opt/box/agents/AGENTS.md
ENV DSH_AGENTS_HOME=/opt/box/agents
# `page-doc`: a page's live document, read and saved with its schema's check (tools/page-doc.mts).
RUN printf '#!/bin/sh\nexec /work/repo/node_modules/.bin/tsx /opt/box/page-doc.mts "$@"\n' > /usr/local/bin/page-doc \
  && chmod 755 /usr/local/bin/page-doc
WORKDIR /work

EXPOSE 5173 7070
ENTRYPOINT ["/opt/box/start.sh"]

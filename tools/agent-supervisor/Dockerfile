# The supervisor on a server (compose.prod.yaml → studio-supervisor, docs/studio.md → On the Server). Locally it runs
# on the host instead (README.md → Running It). It drives the host's Docker through its socket, and runs git on the
# checkout, which Compose mounts at the same path as on the host: the gateway's bind mounts are host paths.

# Both from Docker Hub, with no package manager run: a server that pulls the stack's images can build this. Build
# arguments only so a machine with other images cached can stand them in for a check.
ARG CLI_IMAGE=docker:29.9.3-cli
ARG BASE_IMAGE=alpine/git:v2.54.0

# ===== Build =====
FROM golang:1.26-alpine AS build
WORKDIR /src
# No modules to download: the supervisor uses the standard library only.
COPY go.mod *.go ./
RUN --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/agent-supervisor .

FROM ${CLI_IMAGE} AS cli

# ===== Runtime =====
# git for the requests' code, and the docker CLI the supervisor runs (never the API): one static binary.
FROM ${BASE_IMAGE}
COPY --from=cli /usr/local/bin/docker /usr/local/bin/docker
# The checkout belongs to the server's account, and the supervisor runs as root here (the socket is root anyway):
# without this, git refuses to read it.
RUN git config --system --add safe.directory '*'
COPY --from=build /out/agent-supervisor /usr/local/bin/agent-supervisor
EXPOSE 7420
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 CMD ["agent-supervisor", "healthcheck"]
ENTRYPOINT ["agent-supervisor"]

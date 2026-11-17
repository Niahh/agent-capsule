<p align="center">
  <img src="logo.png" alt="agent-capsule logo" width="200">
</p>

# agent-capsule

[![lint][lint-badge]][lint-workflow]

Run a coding agent, [Claude Code](https://code.claude.com/docs) by
default, [OpenAI Codex CLI](https://github.com/openai/codex), or
[opencode](https://opencode.ai), inside a rootless
[Podman](https://podman.io/) container that shares a single project directory with the host.

One shell script, one Dockerfile. The container uses the project's resolved host path
as its working directory and also exposes it at `/workspace` for compatibility. It
gets an isolated home at `/home/dev`, a Node and Go toolchain, and hard resource
limits. Everything else on the host stays out of reach.

## What you get

- Rootless containment: container root maps to your host UID, so files written in
  the project are owned by you. All capabilities dropped, no-new-privileges,
  memory/CPU/pids limits.
- One login for all sessions: authenticate once per agent with `--auth-login`
  (`--agent codex --auth-login` for Codex); the selected credentials file is
  live-shared into every session for that agent, token refreshes included.
- Isolated sessions: each project or named session gets its own `/home/dev`, so
  parallel agents do not trample each other's transcripts or settings.
- Shared knowledge: one global rules file (`~/.agent-capsule/CLAUDE.md`) is mounted
  into every session at the agent's expected path, and Claude's per-project memory
  is pooled across sessions and linked worktrees of the same repo.
- Tools you list, extensions you turn on: each agent's image holds the CLIs you list
  in `AGENT_CAPSULE_TOOLS`, and nobody gets one they did not list. Extensions sit in
  every image, inert until `--with` turns them on, so `--with` never rebuilds.
- Defaults you keep: exported `AGENT_CAPSULE_*` variables hold your usual add-ons
  so they are not retyped on every run.

## Requirements

- Linux with rootless Podman configured, **or** macOS with Podman (see [macOS](docs/macos.md))
- bash 4.4 or later. macOS ships bash 3.2 as `/bin/bash`, so install a current one,
  for example with Homebrew.
- `make` for `make install` (or copy `agent-capsule`, `Dockerfile`,
  `entrypoint.sh`, `install-release.sh`, and the `plugins/` directory manually)

## Install

```sh
make install                    # -> ~/.local/bin/agent-capsule
                                #    ~/.local/share/agent-capsule/{Dockerfile,entrypoint.sh,install-release.sh,plugins/}
make install PREFIX=/usr/local  # alternative destination
make uninstall                  # remove what make install copied
nix profile install github:Niahh/agent-capsule  # or with Nix
```

To update, pull the repository and run `make install` again.

Each agent's image builds on first run, when `AGENT_CAPSULE_TOOLS` changes, and every seven
days to pick up new releases ([details](docs/configuration.md#tool-versions-and-upgrades)). Each
rebuild removes the image it replaced unless a running container uses it. `--build` rebuilds at once.

## Quick start

```sh
agent-capsule --auth-login          # once: log in, credentials are shared afterwards
agent-capsule ~/code/myapp          # run Claude Code in a capsule on a project
agent-capsule --shell .             # a shell inside the capsule instead of the agent
agent-capsule --agent opencode .    # run opencode instead of Claude Code
agent-capsule --session fix-auth ~/code/myapp   # named session for parallel agents
agent-capsule --with superpowers .              # activate bundled development skills
agent-capsule --with explain-diff .             # explain a change as interactive HTML
agent-capsule --vault="$HOME/Notes" .                 # Obsidian vault over MCP
agent-capsule --with worklog --vault="$HOME/Notes" .  # log significant work
export AGENT_CAPSULE_TOOLS=gh,glab,kubernetes,talos   # CLIs in your image: gh, glab, kubectl, helm, talosctl
agent-capsule --with github .                   # gh with the host gh login, git over HTTPS
agent-capsule --with gitlab .                   # glab with the host glab login, git over HTTPS
agent-capsule --with ca .                       # trust a private CA to reach self-hosted resources
agent-capsule . -- -p "explain this repo"       # args after -- go to the agent
agent-capsule . -- -p "list the TODOs" > out.md # only the answer reaches stdout
agent-capsule --agent codex --auth-login        # once: log in to Codex instead
agent-capsule --agent codex ~/code/myapp        # run Codex CLI in a capsule on a project
```

## Agents

Claude Code is the default. `--agent codex` runs the OpenAI Codex CLI and `--agent
opencode` runs [opencode](https://opencode.ai); `AGENT_CAPSULE_AGENT` sets the same
default, and `--agent list` prints the known agents.

Logins, API keys and how the agents differ: [Agents](docs/agents.md).

## Tools and integrations

Tools are CLIs built into the image, listed once in `AGENT_CAPSULE_TOOLS`. A change to
the list rebuilds the image once.

| Tool | What it installs | Details |
|---|---|---|
| `gh` | the GitHub CLI | [GitHub](docs/integrations.md#github) |
| `glab` | the GitLab CLI | [GitLab](docs/integrations.md#gitlab) |
| `golangci-lint` | golangci-lint | [Go](docs/integrations.md#go) |
| `hurl` | Hurl and hurlfmt | [Task, jq, yq, Hurl and sops](docs/integrations.md#task-jq-yq-hurl-and-sops) |
| `jq` | jq | [Task, jq, yq, Hurl and sops](docs/integrations.md#task-jq-yq-hurl-and-sops) |
| `kubernetes` | kubectl and helm | [Clusters](docs/integrations.md#kubernetes-and-talos) |
| `sops` | sops and age | [Task, jq, yq, Hurl and sops](docs/integrations.md#task-jq-yq-hurl-and-sops) |
| `talos` | talosctl | [Clusters](docs/integrations.md#kubernetes-and-talos) |
| `task` | Task, the Taskfile runner | [Task, jq, yq, Hurl and sops](docs/integrations.md#task-jq-yq-hurl-and-sops) |
| `yq` | yq | [Task, jq, yq, Hurl and sops](docs/integrations.md#task-jq-yq-hurl-and-sops) |

Integrations are turned on per run with `--with`, or by default with
`AGENT_CAPSULE_WITH`. They never rebuild the image.

| Integration | What it does | Agents | Details |
|---|---|---|---|
| `superpowers` | Superpowers development skills | all | [Superpowers](docs/integrations.md#superpowers) |
| `explain-diff` | explains a change as interactive HTML | all | [explain-diff](docs/integrations.md#explain-diff) |
| `anydoc` | converts documents to Markdown | all | [anydoc](docs/integrations.md#anydoc) |
| `vault` | mounts the Obsidian vault, served over MCP | all | [Vault](docs/integrations.md#obsidian-vault-over-mcp) |
| `worklog` | logs work in the vault; needs `vault` | claude | [Work log](docs/integrations.md#work-log-in-obsidian) |
| `github` | lends gh the host's login, git over HTTPS; needs `gh` | all | [GitHub](docs/integrations.md#github) |
| `gitlab` | lends glab the host's login, git over HTTPS; needs `glab` | all | [GitLab](docs/integrations.md#gitlab) |
| `ca` | trusts the CAs in `AGENT_CAPSULE_CA_CERTS` | all | [Private CA](docs/integrations.md#private-ca) |

## Flags

`agent-capsule --help` lists every flag. Defaults that persist are `AGENT_CAPSULE_*` variables:
see [Configuration](docs/configuration.md).

## Documentation

- [Configuration](docs/configuration.md): persistent defaults, every environment variable, tool versions, state
  layout and pruning.
- [Integrations](docs/integrations.md): Superpowers, explain-diff, anydoc, the Obsidian vault, the work
  log, Go, Kubernetes and Talos, Task, jq, yq, Hurl and sops, GitHub, GitLab, private CAs, your own skills and plugins.
- [Agents](docs/agents.md): logins, API keys, and how Codex and opencode differ from Claude Code.
- [Profiles](docs/profiles.md): a second login for the same agent, side by side.
- [Shell completion](docs/shell-completion.md): bash and zsh setup.
- [macOS](docs/macos.md): the Podman machine volumes.
- [Upgrading](docs/upgrading.md): from 0.4 and from 0.3.

## License

MIT, see [LICENSE](LICENSE).

## Contributors

- [@linouxis9](https://github.com/linouxis9): original script concept.
- [@Niahh](https://github.com/Niahh): core launcher, multi-agent support, image,
  integrations, and tests.
- [@alcelafranque](https://github.com/alcelafranque): Nix flake, dev shell, and CI.
- [@citizen8](https://github.com/citizen8): macOS support in the Nix flake.

[lint-badge]: https://github.com/Niahh/agent-capsule/actions/workflows/lint.yml/badge.svg
[lint-workflow]: https://github.com/Niahh/agent-capsule/actions/workflows/lint.yml

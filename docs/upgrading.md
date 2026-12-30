# Upgrading

## Upgrading from 0.5

- `--prune-sessions` is gone. `--prune` lists every session that is not running, whatever its age, and removes
  them all once you confirm. `--prune-caches` still frees space by age and keeps the transcripts.

## Upgrading from 0.4

- `--ca` is gone. Use `--with ca` for one run, or `ca` in `AGENT_CAPSULE_WITH`. `--with`
  replaces the exported list, so a one-off addition is `--with "$AGENT_CAPSULE_WITH,ca"`.
- These variables are no longer read, and the launcher names any that is still set:
  - `AGENT_CAPSULE_SHARED_RULES_ENABLED=0` and `AGENT_CAPSULE_SHARED_RULES_READONLY=0`:
    pass `--no-shared-rules` or `--shared-rules-rw` instead.
  - `AGENT_CAPSULE_SHARED_MEMORY_ENABLED=0` and `AGENT_CAPSULE_SHARED_MEMORY_READONLY=1`:
    pass `--no-shared-memory` or `--shared-memory-ro` instead.
  - `AGENT_CAPSULE_PRUNE`: superseded images are always pruned.

  To pass a flag on every run, wrap the launcher in a shell function, as
  [Profiles](profiles.md) does.
- The image is built in place from the Dockerfile's directory, which now also needs
  `install-release.sh`. Copy it there if you installed by hand or set `AGENT_CAPSULE_DOCKERFILE`.
  `~/.agent-capsule/build/` is no longer used; delete it.
- `agent-capsule --versions` ends each line with the variable that sets the pin.
- `make install` no longer checks whether shell completion is active. If Tab does not complete
  `agent-capsule`, follow [Shell completion](shell-completion.md).
- golangci-lint is a tool now, so only images that list it have it. Add `golangci-lint` to
  `AGENT_CAPSULE_TOOLS` to keep it.

## Upgrading from 0.3

0.4 splits what the image holds from what a run turns on: the CLIs you list in
`AGENT_CAPSULE_TOOLS` are built in, and `--with` only switches integrations, so it never
rebuilds the image. A typical profile goes from

```sh
export AGENT_CAPSULE_WITH=superpowers,mcpvault,worklog,github,kubernetes
export AGENT_CAPSULE_MOUNT_VAULT=1
export AGENT_CAPSULE_VAULT="$HOME/Notes"
```

to

```sh
export AGENT_CAPSULE_TOOLS=gh,kubernetes
export AGENT_CAPSULE_WITH=superpowers,vault,worklog,github
export AGENT_CAPSULE_VAULT="$HOME/Notes"
```

- `kubernetes` and `talos` are tools now, not integrations. Move them from
  `AGENT_CAPSULE_WITH` to `AGENT_CAPSULE_TOOLS`; in `--with` they fail and say so.
- `github` and `gitlab` need their CLI in the image: add `gh` or `glab` to
  `AGENT_CAPSULE_TOOLS`.
- Each agent has its own image tag, `agent-capsule-dev:<agent>`. Remove the old one with
  `podman rmi agent-capsule-dev:latest`.
- `vault` and `ca` are integrations. Replace `AGENT_CAPSULE_MOUNT_VAULT=1` and
  `mcpvault` with `vault` in `AGENT_CAPSULE_WITH`: `mcpvault` fails as unknown, and the
  variable is no longer read. `--vault` and `--no-vault` still work for one run, and
  now add to the list instead of replacing it.
- anydoc works with every agent: its skill is linked like explain-diff's instead of
  being loaded as a Claude plugin. `AGENT_CAPSULE_SKILLS_VERSION` is no longer read.
- `--with` errors say "integration" instead of "extra tool": `Unknown integration: NAME`.
- New, nothing to change: your own skills and Claude plugins under `~/.agent-capsule/`
  ([Integrations](integrations.md#your-own-skills-and-plugins)), and `AGENT_CAPSULE_GH_USER`
  for [profiles](profiles.md).

## Older versions

The notes for upgrading from 0.2 and from 0.1 are in the
[0.4.0 version of this file](https://github.com/Niahh/agent-capsule/blob/fa29c3b5d0fa23cb785f5eead254218fbbd7c5a3/docs/upgrading.md).

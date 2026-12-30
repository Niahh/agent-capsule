# Upgrading

## Upgrading from 0.5

- `--prune-sessions` is gone. `--prune` lists every session that is not running, whatever its age, and removes
  them all once you confirm. `--prune-caches` still frees space by age and keeps the transcripts.
- `--prune-caches` asks before it removes anything, like `--prune`, instead of only listing. `--yes` still skips the
  question.
- The worklog hook keeps its state in the container's `/tmp`. Nothing reads or prunes the old state any more, so
  delete it: `rm -rf ~/.agent-capsule/homes/*/.cache/worklog ~/.agent-capsule/homes/*/.claude/worklog`.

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

## Older versions

The notes for upgrading from 0.3 are in the
[0.5.0 version of this file](https://github.com/Niahh/agent-capsule/blob/f150344f0bcdb274472ea0bcf958de0c416da470/docs/upgrading.md),
and those for 0.2 and 0.1 in the
[0.4.0 version](https://github.com/Niahh/agent-capsule/blob/fa29c3b5d0fa23cb785f5eead254218fbbd7c5a3/docs/upgrading.md).

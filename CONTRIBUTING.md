# Contributing

## Before pushing

Run the behavior tests and linters. CI runs the same checks, plus image builds:

```sh
make test
make lint      # shellcheck and hadolint
```

The tests need bash 4.4 or later, git, node and perl. `nix develop` provides them
with make, shellcheck and hadolint. `nix flake check` runs the linters and builds the package.

## Commits and branches

- [Conventional Commits](https://www.conventionalcommits.org): `type(scope): subject`,
  imperative mood, lower-case, no trailing period.
- One logical change per commit, one topic per pull request.
- Branch naming: `<type>/<short-description>`, e.g. `fix/userns-flag`.

## Documentation

Keep the short `--help` summary aligned with the option parser. Document detailed
behavior in the README or the `docs/` files, and update them with every user-visible change.

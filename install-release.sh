#!/usr/bin/env bash
# Install a CLI from a GitHub or GitLab release, checked against the SHA-256 sums the
# release publishes beside it. Runs at image build time only.
#
# Usage: install-release RELEASES TAG ASSET SUMS [BIN]
#   RELEASES  the project's releases page, such as https://github.com/cli/cli/releases
#   TAG       the release tag; empty means the latest release
#   ASSET     the release file: a bare binary, a .tar.gz, or a .deb
#   SUMS      the release file that holds ASSET's SHA-256
#   BIN       the name a bare binary is installed under, or the binary's path inside
#             a .tar.gz; a .deb takes none
# In ASSET, SUMS and BIN, {tag} stands for the tag, {v} for the tag without a leading v,
# and {arch} for the Debian architecture.
set -euo pipefail

releases="$1"
tag="$2"
arch="$(dpkg --print-architecture)"

case "$releases" in
  */-/releases)
    latest="$releases/permalink/latest"
    download="$releases/{tag}/downloads"
    ;;
  *)
    latest="$releases/latest"
    download="$releases/download/{tag}"
    ;;
esac

if [[ -z "$tag" ]]; then
  tag="$(curl -sSfL -o /dev/null -w '%{url_effective}' "$latest")"
  tag="${tag##*/}"
fi

expand() {
  local text="$1"

  text="${text//"{tag}"/$tag}"
  text="${text//"{v}"/${tag#v}}"
  printf '%s' "${text//"{arch}"/$arch}"
}

download="$(expand "$download")"
asset="$(expand "$3")"
sums="$(expand "$4")"
bin="$(expand "${5:-}")"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

curl -sSfL "$download/$asset" -o "$work/$asset"
curl -sSfL "$download/$sums" -o "$work/sums"

# Sums files differ: one hash, "HASH  FILE" lines, or yq's one line per file with a digest
# of every algorithm it knows. Finding the computed SHA-256 on the line that names the
# asset covers all three, and is as strong as reading its column: the file comes from the
# same release, so whoever could forge one of its fields controls all of them.
hash="$(sha256sum "$work/$asset" | awk '{print $1}')"
if ! awk -v file="$asset" -v hash="$hash" '
  NR == 1 && NF == 1 && $1 == hash { found = 1 }
  {
    named = 0
    matched = 0
    for (i = 1; i <= NF; i++) {
      if ($i == file) named = 1
      if ($i == hash) matched = 1
    }
    if (named && matched) found = 1
  }
  END { exit !found }
' "$work/sums"; then
  echo "install-release: $asset does not match its SHA-256 in $sums" >&2
  exit 1
fi

case "$asset" in
  *.deb)
    # apt reads local packages as its _apt user.
    chmod 0755 "$work"
    apt-get update
    apt-get install -y --no-install-recommends "$work/$asset"
    rm -rf /var/lib/apt/lists/*
    ;;
  *.tar.gz)
    tar -xzf "$work/$asset" -C "$work" --no-same-owner "$bin"
    install -m 0755 "$work/$bin" "/usr/local/bin/${bin##*/}"
    ;;
  *)
    install -m 0755 "$work/$asset" "/usr/local/bin/$bin"
    ;;
esac

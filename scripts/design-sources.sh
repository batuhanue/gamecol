#!/bin/sh
# Optional local references only. Never run upstream scripts or auto-install plug-ins.
set -eu
cd "$(dirname "$0")/.."
mkdir -p .design-sources
pin() {
  dest=.design-sources/$1
  if [ ! -e "$dest" ]; then
    git init -q "$dest"
    git -C "$dest" fetch --depth 1 "https://github.com/$2.git" "$3"
    git -C "$dest" checkout -q --detach FETCH_HEAD
  fi
  test "$(git -C "$dest" rev-parse HEAD)" = "$3" || { echo "Unexpected revision at $dest" >&2; exit 1; }
  test -z "$(git -C "$dest" status --porcelain)" || exit 1
}
pin wu dickwu/apple-design-skill 244c4464ceac61de5aedbf5e406fe4734bade999
pin emil emilkowalski/skills 8660acef2380863cd8a6f40febd208e4f396d0d2

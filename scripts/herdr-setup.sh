#!/usr/bin/env bash
# Herdr won't hot-reload symlinked mods or import files outside a mod folder.
set -euo pipefail
app=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
cd "$(dirname "$0")/../.config/herdr-app"

copy_changed() {
    cmp -s "$1" "$2" || cp "$1" "$2"
}

mkdir -p "$app/layouts" "$app/themes"
for file in layouts/matrix.json themes/*.json; do
    copy_changed "$file" "$app/$file"
done

for mod in agent-matrix quadrant-header context-boxes; do
    dest="$app/mods/$mod"
    mkdir -p "$dest"
    copy_changed lib/quadrant.js "$dest/quadrant.js"
    copy_changed "mods/$mod/mod.json" "$dest/mod.json"
    copy_changed "mods/$mod/main.js" "$dest/main.js"
    if command -v herdr-app >/dev/null; then
        herdr-app check "$dest"
    fi
done

# Herdr launches argv directly. Expand $HOME only in our entries, not local ones.
for file in keys.json programs.json; do
    dest="$app/$file"
    existing=/dev/null
    if [[ -f $dest ]]; then existing=$dest; fi
    tmp=$(mktemp "$app/.$file.XXXXXX")
    trap 'rm -f "$tmp"' EXIT
    jq -e --slurpfile config "$file" -s '
        (.[0] // {}) * ($config[0] | walk(if type == "string" then
            gsub("\\$HOME"; env.HOME) else . end))
    ' "$existing" > "$tmp"
    if cmp -s "$tmp" "$dest"; then
        rm "$tmp"
    else
        mv "$tmp" "$dest"
    fi
done

#!/usr/bin/env bash
# Checks scripts/project.py on made-up projects: what it says a project is
# called and does is what a video gets written from, so a comment in a code
# block mustn't become the name, nor an unreleased feature the news.
set -euo pipefail
cd "$(dirname "$0")/../.."

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
expect() {
  local name=$1 pattern=$2
  grep -qF -- "$pattern" <<<"$out" || { echo "FAIL: $name (expected: $pattern)"; echo "$out"; exit 1; }
  echo "ok: $name"
}
refuse() {
  local name=$1 pattern=$2
  if grep -qF -- "$pattern" <<<"$out"; then echo "FAIL: $name (didn't expect: $pattern)"; echo "$out"; exit 1; fi
  echo "ok: $name"
}

# a web app: an HTML title, a code block with comments, news that isn't out yet
mkdir -p "$tmp/web"
cat > "$tmp/web/README.md" <<'EOF'
<!-- # draft title -->
```bash
# install the thing
npm i tidewater
```

<h1 align="center"><img src="logo.svg" alt="logo"> Tidewater</h1>

[![CI](https://example.com/ci.svg)](https://example.com/ci)

- [Install](#install)

> **Tidewater** exports any report from `my_app` in [one click](https://example.com), on a schedule.
EOF
cat > "$tmp/web/CHANGELOG.md" <<'EOF'
# Changelog

## [Unreleased]

- Dashboards nobody has seen yet

## [1.4.0] - 2026-11-01

### Added
- Scheduled exports
EOF
cat > "$tmp/web/index.html" <<'EOF'
<html><head><title>
  Tidewater &amp; Co</title><meta content="Reports that don't wait for you" name="description"></head></html>
EOF
out=$(python3 scripts/project.py "$tmp/web")
expect "an HTML title is the name" "- Name: Tidewater"
expect "the landing page's own words, whole" '"Tidewater & Co", "Reports that don'"'"'t wait for you"'
expect "the newest release is the news" "- What's new (CHANGELOG.md): [1.4.0] - 2026-11-01"
expect "what isn't released is listed apart" "- Waiting for the next release (CHANGELOG.md), so not out yet:"
rm "$tmp/web/index.html"
out=$(python3 scripts/project.py "$tmp/web")
expect "the first real paragraph says what it is" '- What it says it is: "Tidewater exports any report from my_app in one click, on a schedule."'

# a Python package: single quotes inside double ones, its links in a section of their own
mkdir -p "$tmp/py"
cat > "$tmp/py/pyproject.toml" <<'EOF'
[build-system]
requires = ["hatchling"]

[project]
name = "tide_tools"
description = "It's the command line for Tidewater's reports"

[project.urls]
Homepage = "https://example.com/tide"
Repository = "https://example.com/tide/source"
EOF
printf 'Tide tools\n==========\n\nA command line.\n' > "$tmp/py/README.rst"
printf '## Unreleased\n\n- A first version\n' > "$tmp/py/CHANGELOG.md"
out=$(python3 scripts/project.py "$tmp/py")
expect "a package's name" "- Name: tide_tools"
expect "a description with an apostrophe, whole" "\"It's the command line for Tidewater's reports\""
expect "a package's links" "- Links: https://example.com/tide, https://example.com/tide/source"
refuse "nothing released is no news" "What's new"
expect "only what's waiting" "  - A first version"
out=$(python3 scripts/project.py --json "$tmp/py" | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["readme"]["title"], "|", d["readme"]["summary"])')
expect "an underlined title" "Tide tools | A command line."

# a logo and nothing else for a title, and a folder with nothing to say
mkdir -p "$tmp/logo" "$tmp/empty"
printf '# ![Quarry](logo.png)\n\n![shot](shot.png)\n\nInvoices that chase themselves.\n' > "$tmp/logo/README.md"
out=$(python3 scripts/project.py "$tmp/logo")
expect "a logo's alt text names it" "- Name: Quarry"
out=$(python3 scripts/project.py "$tmp/empty")
expect "a folder with nothing in it asks for the name" "what the project is called"
if out=$(python3 scripts/project.py "$tmp/nowhere"); then echo "FAIL: a missing folder exited 0"; exit 1; fi
expect "and a missing one says so" "not a folder"

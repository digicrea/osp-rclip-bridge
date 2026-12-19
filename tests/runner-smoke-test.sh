#!/usr/bin/env bash
set -euo pipefail

runner="${1:-./build/osp-rclip-runner}"
if [[ ! -x "$runner" ]]; then
  echo "Runner is not executable: $runner" >&2
  exit 1
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/project"
cat > "$tmp/rclip-stub" <<'STUB'
#!/bin/sh
printf '%s\n' "$PWD"
printf '%s\n' "$@"
STUB
chmod +x "$tmp/rclip-stub"

check_output() {
  local top="$1"
  local output expected
  output="$("$runner" --rclip "$tmp/rclip-stub" --project-root "$tmp/project" --query 'owl in tree stump' --top "$top")"
  expected="$(printf '%s\n' "$tmp/project" --json --top "$top" -- 'owl in tree stump')"
  if [[ "$output" != "$expected" ]]; then
    printf 'FAIL: unexpected RClip arguments for top=%s\nExpected:\n%s\nActual:\n%s\n' "$top" "$expected" "$output" >&2
    exit 1
  fi
}

check_output 1
check_output 10
check_output 99

for invalid in 0 100; do
  if "$runner" --rclip "$tmp/rclip-stub" --project-root "$tmp/project" --query 'test' --top "$invalid" >/dev/null 2>&1; then
    echo "FAIL: Runner accepted invalid --top $invalid" >&2
    exit 1
  fi
done

echo 'PASS: Runner changes to the project, forwards --json and --top 1/10/99, preserves the complete query, and rejects 0/100.'

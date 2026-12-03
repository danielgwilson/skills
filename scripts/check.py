#!/usr/bin/env python3
"""Checks every skill before it ships. Run from anywhere: python3 scripts/check.py

1. Each skills/<name>/SKILL.md has frontmatter that follows the Agent Skills spec
   (https://agentskills.io/specification): name matches the folder, lowercase-hyphen,
   1-64 chars; description 1-1024 chars.
2. The Claude plugin manifest lists exactly the skills that exist, so a new skill
   can't ship to skills.sh but be missing from the plugin, or the reverse.
3. No absolute home paths (/Users/<name>, /home/<name>) anywhere in tracked files.
4. If LEAK_TERMS_FILE points at a file of private terms (one regex per line), none
   of them appear. That list lives outside this repo on purpose: a public list of
   private names would itself be the leak.
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
HOME_RE = re.compile(r"/(Users|home)/[A-Za-z0-9_.-]+/")
failures = []


def fail(msg):
    failures.append(msg)


def frontmatter(path):
    with open(path, encoding="utf-8") as f:
        text = f.read()
    if not text.startswith("---\n"):
        return None
    end = text.find("\n---", 4)
    if end < 0:
        return None
    fields = {}
    for line in text[4:end].splitlines():
        m = re.match(r"^([A-Za-z_-]+):\s*(.*)$", line)
        if m:
            value = m.group(2).strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                value = value[1:-1]
            fields[m.group(1)] = value
    return fields


def tracked_files():
    out = subprocess.run(
        ["git", "-C", ROOT, "ls-files", "--cached", "--others", "--exclude-standard"],
        capture_output=True, text=True, check=True,
    ).stdout
    return [f for f in out.splitlines() if f]


skills_dir = os.path.join(ROOT, "skills")
skills = sorted(d for d in os.listdir(skills_dir) if os.path.isdir(os.path.join(skills_dir, d)))

for name in skills:
    path = os.path.join(skills_dir, name, "SKILL.md")
    if not os.path.isfile(path):
        fail(f"skills/{name}: no SKILL.md")
        continue
    fm = frontmatter(path)
    if fm is None:
        fail(f"skills/{name}/SKILL.md: missing --- frontmatter")
        continue
    if fm.get("name") != name:
        fail(f"skills/{name}/SKILL.md: name is {fm.get('name')!r}, must equal the folder name")
    if not NAME_RE.match(name) or len(name) > 64:
        fail(f"skills/{name}: folder name must be lowercase letters, digits and single hyphens, 64 chars max")
    desc = fm.get("description", "")
    if not 1 <= len(desc) <= 1024:
        fail(f"skills/{name}/SKILL.md: description is {len(desc)} chars, must be 1-1024")

for manifest in [".claude-plugin/plugin.json", ".claude-plugin/marketplace.json", ".codex-plugin/plugin.json"]:
    try:
        with open(os.path.join(ROOT, manifest), encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError) as e:
        fail(f"{manifest}: {e}")
        continue
    if manifest == ".claude-plugin/plugin.json":
        listed = sorted(p.rstrip("/").split("/")[-1] for p in data.get("skills", []))
        if listed != skills:
            fail(f"{manifest}: skills list {listed} does not match skills/ folders {skills}")

files = tracked_files()
terms = []
terms_file = os.environ.get("LEAK_TERMS_FILE")
if terms_file:
    with open(os.path.expanduser(terms_file), encoding="utf-8") as f:
        terms = [re.compile(t.strip(), re.I) for t in f if t.strip() and not t.startswith("#")]

for rel in files:
    if rel == "scripts/check.py":
        continue
    try:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
            lines = f.read().splitlines()
    except (UnicodeDecodeError, OSError):
        continue
    for i, line in enumerate(lines, 1):
        if HOME_RE.search(line):
            fail(f"{rel}:{i}: absolute home path")
        for t in terms:
            if t.search(line):
                fail(f"{rel}:{i}: private term /{t.pattern}/")

if failures:
    print("\n".join("FAIL " + f for f in failures))
    sys.exit(1)
extra = f", {len(terms)} private terms" if terms else ""
print(f"OK: {len(skills)} skills, {len(files)} files checked{extra}")

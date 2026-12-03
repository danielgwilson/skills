# Agent guide for this repo

This repo is a public set of agent skills. Three install routes read it: the Claude Code plugin (`.claude-plugin/`), the Codex plugin (`.codex-plugin/`) and skills.sh (`npx skills add danielgwilson/skills`, which reads `skills/` and the Claude manifest).

## Layout

- `skills/<name>/SKILL.md`, one folder per skill, flat. Support folders: `references/`, `scripts/`, `assets/`, `templates/`, `examples/`, plus `bench/` or `evals/` when the skill has a quality gate.
- Real files only, no symlinks. Codex drops symlinks when it copies a plugin into its cache, and skills.sh skips links that point outside a skill.
- Generated output (`node_modules/`, `bench/out/`, screenshots) stays untracked.

## Adding or renaming a skill

1. The folder name and the frontmatter `name` are the same: lowercase letters, digits and single hyphens. That is the Agent Skills spec, and `scripts/check.py` enforces it.
2. Add the folder to the `skills` list in `.claude-plugin/plugin.json`. The check fails if the list and the folders differ.
3. Add a row to the README table.
4. Bump `version` in both plugin manifests when a release changes what users get.

## Public by default

Everything here ships to strangers.

- No personal or company names, internal repo names, account ids or absolute home paths.
- No real customer, patient or business data. Examples are fictional and say so.
- A skill may name another skill only if that skill is in this repo, or it says the other skill is optional.

The check fails on absolute home paths. Maintainers also keep a private term list outside the repo and run the check with `LEAK_TERMS_FILE=<path>`.

## Before every PR

```
python3 scripts/check.py
gitleaks git .
```

For iso-diagrams, any change to `assets/iso-map.js` also goes through `skills/iso-diagrams/bench/`; its README has the commands.

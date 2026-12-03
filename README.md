# Skills

Agent skills by [Daniel G Wilson](https://github.com/danielgwilson). Each one is a folder with a `SKILL.md` in the open [Agent Skills](https://agentskills.io) format, so they work in Claude Code, Codex, Cursor, Gemini CLI and any other agent that reads `SKILL.md`.

## Skills

| Skill | What it does |
|---|---|
| [iso-diagrams](skills/iso-diagrams) | Isometric 3D diagrams drawn as inline SVG for HTML pages and decks. Covers architecture with trust boundaries, pipelines, funnels, migrations, incidents, team ownership and who-decides maps. Each diagram gets hover detail, a step-through walk of one real item, phone zoom and a self-check that screenshots the result. |

![An isometric diagram of an agent platform: an ops agent writes through one approval gateway, except for email, which skips it](docs/iso-diagrams.png)

## Install

**Claude Code**

```
/plugin marketplace add danielgwilson/skills
/plugin install danielgwilson@danielgwilson-skills
```

**Codex**

```
codex plugin marketplace add danielgwilson/skills
```

Then add the `danielgwilson` plugin from Codex's plugin list.

**Any other agent** (Cursor, Gemini CLI, OpenCode, Copilot and about 70 more), through [skills.sh](https://skills.sh):

```
npx skills add danielgwilson/skills
```

Add `--skill iso-diagrams` to install one skill.

Pick one route per agent. If you install both the plugin and the skills.sh copy into the same agent, every skill shows up twice.

## Using iso-diagrams

Ask in plain words, for example "draw this repo's architecture as an isometric diagram" or "add a who-decides map to this report". The skill copies a template, writes the scene as data and lets the engine handle layout, arrows and labels.

Its checker needs Playwright the first time it runs. The agent will run this for you, or you can run it yourself:

```
cd <skill folder>/scripts && npm run setup
```

## Contributing

Issues and pull requests are welcome. Run `python3 scripts/check.py` before opening a PR. [AGENTS.md](AGENTS.md) has the repo rules.

## License

[MIT](LICENSE)

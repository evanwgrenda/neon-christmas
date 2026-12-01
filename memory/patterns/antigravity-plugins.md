---
type: pattern
title: Antigravity Plugin Packaging & Hook Contracts
updated: 2026-12-01
source_day: "[[ship-logs/day-01-neon-christmas]]"
tags:
  - pattern
  - antigravity
  - plugins
---

# ✦ Pattern: Antigravity Plugin Packaging & Hook Contracts

## 1. Zero-Duplication Repo Layout
When publishing a GitHub repo meant to work **both** via `agy plugin install https://github.com/<owner>/<repo>` **and** when cloned locally as an Antigravity workspace:

```text
<repo-root>/
├── plugin.json                 # Native manifest (strict top-level keys only)
├── hooks.json                  # Must sit at plugin root (never hooks/hooks.json)
├── rules/AGENTS.md             # Plain markdown (no frontmatter), always-on when enabled
├── skills/<name>/SKILL.md      # YAML frontmatter: name (kebab-case) + description
├── assets/logo.svg             # Relative path, square >=128px, ~10% margin
└── .agents/skills.json         # {"entries":[{"path":"skills"}]} -> local discovery
```

## 2. Valid `plugin.json` Top-Level Keys
Only these top-level keys are recognized by Antigravity (unknown keys are silently dropped):
`name`, `displayName`, `version`, `description`, `logo`, `suggestedPrompts` (up to 3), `author`, `homepage`, `repository`, `disabled`.

## 3. `SessionStart` Hook I/O Contract
- Working directory is the directory containing `hooks.json` (`PLUGIN_ROOT` env var also set).
- `stdin` receives camelCase JSON (`conversationId`, `workspacePaths`, `cwd`, `hookEventName`, `modelName`).
- `stdout` must emit valid JSON:
  ```json
  {
    "injectSteps": [
      {
        "systemMessage": {
          "systemMessage": "Compact context injected at session boot."
        }
      }
    ]
  }
  ```
- Fail-safe rule: catch all errors in hook scripts and print `{}` so a missing file never stalls an agent session.

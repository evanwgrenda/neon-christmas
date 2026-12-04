# Architectural Decisions — {{TITLE}}

*(Record durable "why" decisions here so future sessions never undo intentional trade-offs.)*

## {{DATE}} — Initial Architecture
- **Decision:** Packaged as a standalone Antigravity plugin (`{{REPO_NAME}}`) with zero-duplication `.agents/skills.json` wiring and repo-local progressive context disclosure (`knowledge/index.yaml`).
- **Why:** Keeps installation one-command (`{{INSTALL_CMD}}`) and makes durable context portable across any AI coding tool.

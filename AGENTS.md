# Agent Instructions — Progressive Context Disclosure

This repository maintains its durable knowledge via [`knowledge/index.yaml`](./knowledge/index.yaml).

## Mandatory Context Protocol (Works With Any Tool)
1. **Always read [`knowledge/index.yaml`](./knowledge/index.yaml) FIRST** before exploring files or making changes.
2. **Load selectively:** Open **only** the specific `.md` files relevant to your current task — do not bulk-load the entire `knowledge/` or `memory/` tree.
3. **Keep knowledge current:** After significant architectural changes, new drops, or hard-won bug fixes, update the matching `.md` file and keep `knowledge/index.yaml` accurate (prune stale notes; never store secrets or `memory/private/` data).

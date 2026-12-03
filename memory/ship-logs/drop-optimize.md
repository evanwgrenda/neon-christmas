---
type: ship-log
day: null
date: 2026-12-03
slug: optimize
title: Neon Optimize (Guided App Optimization Loop)
repo: https://github.com/evanwgrenda/neon-optimize
status: banked
tags:
  - ship-log
  - banked
  - factory-organ
  - optimization
  - benchmark
  - skill
---

# ◐ Banked Drop — Neon Optimize (Guided App Optimization Loop)

- **Status:** `banked` (published to GitHub Dec 3, 2026 — held in the Banked Release Buffer ready to promote to any upcoming day via `npm run assign -- --slug optimize --day <N> --ship`)
- **Public Repo:** `https://github.com/evanwgrenda/neon-optimize`
- **Install:** `agy plugin install https://github.com/evanwgrenda/neon-optimize`
- **Category:** Factory Organ
- **Related:** [[MEMORY]] · [[TASTE]] · [[DECISIONS]]

## What Shipped
- **Adaptive Optimization Interviewer Skill (`skills/optimize-app/SKILL.md`):** Runs silent repo recon first, then interviews the user in 4–6 tailored questions to lock the exact optimization target (`latency`, `throughput`, `build-time`, `bundle-size`, `cost`, `core-web-vitals`, `memory`), exact benchmark command, regression & visual check gate, hard boundaries, stop goal, and execution mode (**Solo Loop**, **`/goal`**, or **`/swarm`**).
- **Zero-Dependency Stack Recon (`detect-stack.mjs`):** Auto-detects git state, languages, frameworks (Next.js, Vite, React, Python/FastAPI, Go, Rust, Docker), build/test/typecheck scripts, bundle dirs (`.next/static`, `dist`), and installed CLI benchmark tools (`hyperfine`, `autocannon`, `lighthouse`, `curl`, `docker`) before asking a single question.
- **Deterministic Keep-or-Revert Harness (`bench-runner.mjs`):** Refuses to optimize over failing tests, executes warmup + `N` measured runs (`median`, `p95`, `stdev`, `CV%` noise floor), supports 5 built-in extractors (`wall-ms`, `regex:`, `json:`, `bytes:`, `gzip-bytes:` via native `node:zlib`), enforces `--auto-revert` on regressions/test failures/noise, and generates both `.neon-optimize/REPORT.md` and a self-contained offline visual **`.neon-optimize/REPORT.html`** (before/after comparison bar, inline SVG optimization trajectory chart, KPI summary, and XSS-escaped experiment ledger; also exportable via `bench-runner.mjs report --out <file.html>`).
- **Playbooks & Fork-Ready Team Setup:** Progressive-disclosure `targets-playbook.md` and `execution-modes.md` (with sequential merge-and-rebenchmark discipline for `/swarm` to avoid CPU contention), plus `skills/setup-optimize/SKILL.md` for team forks.

## What Worked Cleanly
- **Testing recon on real repos caught real edge cases:** Running `detect-stack.mjs` against `personal-website` and `neon-live-avatar` caught sub-directory `public/index.html` web-app detection and a `curl %{time_total}` seconds-vs-ms label mismatch before shipping.
- **Deterministic E2E verification:** Verified the full `init -> baseline -> KEEP (+30%) -> REVERT (regression + auto-revert) -> REVERT (broken test gate + auto-revert) -> REPORT.md` lifecycle in an isolated git repo with zero npm dependencies.

## Hard & Soft Edges
- **Parallel `/swarm` benchmark contention:** Workers can code and run unit tests in parallel across isolated `workspace: "share"` worktrees, but final wall-clock/CPU benchmark scoring must run **sequentially** on the coordinator so competing processes never poison baseline comparisons.
- **Noisy external dependencies:** Benchmarks hitting live third-party APIs inflate `CV%` variance; `bench-runner.mjs` flags `CV > 5%` at baseline so users pin fixtures or mock external network calls before iterating.

---
type: taste
title: Visual Brand System & Anti-Slop Constitution
status: live
updated: 2026-12-01
tags:
  - neon-christmas
  - taste
  - design-system
---

# ✦ TASTE — Visual Constitution & Anti-Slop Rules

> **Aesthetic:** Warm amber incandescent glass-tube neon mounted in a pitch-black void.
> **Anti-Reference:** Never ship generic purple-to-cyan AI gradients, glassmorphic rainbow blobs, or cliché cyberpunk magenta.

## 1. Color Tokens

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-void` | `#070301` | Primary background (warm pitch-black, never sterile `#000000`) |
| `--surface-wire` | `#160D08` | Cards, code blocks, mounted hardware surfaces |
| `--neon-core` | `#FFF3D6` | Active headlines, icons, white-hot glass tube filament |
| `--neon-amber` | `#FF7A1A` | Primary accent, links, active borders, progress states |
| `--neon-ember` | `#B83800` | Ambient outer halation / outer glow layer |
| `--text-body` | `#E8DDD2` | Primary readable warm parchment body copy |
| `--text-muted` | `#8C7365` | Secondary copy, timestamps, unlit/locked nodes |

## 2. Canonical Glow Utilities

```css
.neon-text {
  color: #FFF3D6;
  text-shadow:
    0 0 6px rgba(255, 122, 26, 0.9),
    0 0 18px rgba(255, 122, 26, 0.6),
    0 0 40px rgba(184, 56, 0, 0.45);
}

.neon-border {
  border: 1px solid rgba(255, 122, 26, 0.7);
  box-shadow:
    inset 0 0 8px rgba(255, 122, 26, 0.25),
    0 0 16px rgba(255, 122, 26, 0.35);
}
```

## 3. Typography & Motifs

- **Display / UI Sans:** `Plus Jakarta Sans` or `Outfit` (weights `300`–`500` to preserve the continuous monoline glass-tube feel; avoid heavy bloated display fonts).
- **Monospace:** `JetBrains Mono` for day counters (`DAY 01 / 25`), timestamps, CLI commands, and code blocks.
- **Status Indicator:** Four-point star spark — `✧` (unlit / locked) → `✦` (lit / shipped).
- **The 90% Quiet Void Rule:** Keep roughly 85–90% of every viewport or social slide dark and quiet so glowing headlines and primary actions pop like a physical neon sign in a dark room.

## 4. Product & Engineering Anti-Slop Rules

1. **No 2-Minute Clones:** Ban generic to-do lists, CRUD wrappers, and thin "chat with X" UIs.
2. **Real Friction Only:** Every daily drop must either upgrade the autonomous factory or push into weird/physical/real-world execution.
3. **Deterministic Over Fragile:** Prefer zero-build / zero-bloat scripts with strict validation gates over fragile 50-package boilerplates.
4. **Honest Build-in-Public Voice:** Never hype or hide failures. Always publish what actually broke alongside what shipped.

## 5. UI Corrections Log

*(Appended automatically by `neon-ship` whenever a visual defect is caught and fixed.)*

- **2026-12-01 (`[[day-01-neon-christmas]]`):** Never use harsh pure `#000000` or cool gray `#888` borders—always warm every shadow, border, and hairline into the amber/ember hue range (`rgba(255, 122, 26, ...)`).
- **2026-12-01 (`[[day-01-neon-christmas]]`):** On `1080×1350` Instagram slides, keep display headlines weight `300` (glass-tube feel) but bump body copy to weight `400` (`#EFE5DA`) for crisp mobile legibility, and size monospace install commands at `<= 19px` with `overflow-wrap: anywhere` (never `word-break: break-all`) so repo slugs never orphan a single trailing character.
- **2026-12-04 (CatLabs Carousel):** **Visual-first, fewest possible words.** Never make slides text-heavy or say the same point twice (e.g. a body paragraph PLUS 3 summary cards PLUS stage headers/footers). Communicate one crystal-clear message in the least amount of words and let bold photography or one clean minimalist visual do the heavy lifting.

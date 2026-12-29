# openmotion-cards

> Open-source **60fps** Remotion procedural motion card library & AI Agent Skill — built on **109 curated shots (`M001–M100` core + `M101–M109` expansion openers)**, **single-source physics/palette tokens**, **`BrandKit` one-click skinning**, **offline SIL OFL commercial fonts**, **stereo `-1 dBTP` material Foley SFX**, and **7-gate automated QA + Independent Critic rubric**.

[中文文档](./README_CN.md)

## Why `openmotion-cards` v2.0?

Most AI-generated motion clips look like flat slide decks: default `linear` easing, full-frame opacity fades, zero depth, OS font drift, and no quality gate. `openmotion-cards` fixes that at the architecture level:

- **Native 60fps & Dual-Aspect (`16:9` & `9:16`)**: Every shot is authored with normalized timing (`toF30` / `t`), Hold-to-End framing (no forced closing curtain), and automatic safe-zone insets (`16:9` 8% margin, `9:16` platform UI clearance).
- **Single-Source Tokens (`tokens/`)**: 10 calibrated easing & analytical spring curves, 15 rule-based 2/3/4/5-color anti-compression palettes (`recommendPalette()`), and **`BrandKit`** (`tokens/brand-kit.ts`) for instant brand/logo/palette re-skinning across the entire library.
- **Commercial-Safe Typography & Extreme-Copy Fit**: Bundled offline SIL OFL variable fonts (`OM Display Sans`, `OM Sans SC`, `OM Serif`, `OM Mono`) paired with `fitDisplayFontSize()` so short words, long taglines, and mixed CN/EN headlines never overflow.
- **Stereo Material Foley SFX (`public/audio/`)**: 17 deterministic CC0 procedural WAV assets synthesized at 44.1kHz stereo with `-1.0 dBTP` true-peak headroom (`alpenglow-swell`, `filament-spark`, `card-whip-lock`, `paper-deboss`, `crane-hydraulic-rise`, `data-horizon-swell`, `glass-tile-lock`, `signal-sub-hit`, etc.).
- **7-Gate QA & Zero-Jitter Lock**: `typecheck` → `test` → `validate` (Anti-Slop + schema + font/copy guards) → `qa:jitter` (**0 pixels shifted** during settled hold) → `qa:frames --critic` → Independent 7-dim Critic rubric (`>= 60/70`, all dims `>= 7.5`) → native `1080p @ 60fps` CRF 16 previews.

## Quick Start

```bash
npm install
npm run gen:sfx          # Generate 17 CC0 stereo -1 dBTP WAV SFX into public/audio/
npm run typecheck        # Strict TypeScript check
npm test                 # Vitest physics, BrandKit, TextFit & registry tests
npm run validate         # Schema + Anti-Slop + Anti-Jitter static gate
npm run qa:jitter        # Verify 0-pixel foreground lock across 10 consecutive hold frames
npm run qa:frames        # Render dual-aspect keyframe contact sheets (add --critic for 8 frames)
npm run render:previews  # Render native 1080p@60fps MP4 previews & poster PNGs
npm run studio           # Open Remotion Studio (all shipped shots + Showreel)
npm run workbench        # Launch local workbench at http://127.0.0.1:4180
```

## Shipped Shots (16 S-Tier)

### Core Flagships (`M001–M100`)

| ID | Shot | Category | Palette | Dual Aspect |
|---|---|---|---|---|
| `M001` | Dolly Zoom (Vertigo) | `camera` | `obsidian-studio` | 16:9 & 9:16 |
| `M002` | Whip Pan Blur | `camera` | `editorial-sage` → `obsidian-studio` | 16:9 & 9:16 |
| `M009` | Speed Ramp Freeze-Hold | `camera` | `obsidian-studio` | 16:9 & 9:16 |
| `M011` | Baseline Mask Rise *(Golden #1)* | `typography` | `editorial-sage` | 16:9 & 9:16 + α |
| `M013` | Staggered Glyph Cascade | `typography` | `editorial-sage` | 16:9 & 9:16 + α |
| `M047` | Dynamic Spotlight Reveal | `lighting` | `amber-darkroom` | 16:9 & 9:16 |
| `M083` | Mac Window Lift-In *(Golden #2)* | `product-demo` | `porcelain-saas` | 16:9 & 9:16 |

### Opening & Brand Expansion (`M101–M109`)

| ID | Shot | Batch | Palette | Highlights |
|---|---|---|---|---|
| `M101` | Letterspace Materialize | B21 | `alpenglow-dawn` | Dawn alpine horizon, tracking collapse wordmark |
| `M102` | Magician Card Flourish | B21 | `midnight-sapphire` | Sapphire spotlight card flip & starburst lock |
| `M103` | Orbit Ring Title Open | B21 | `amber-darkroom` | Sub-pixel vector orbit ring + crisp hero title |
| `M104` | Overhead Tabletop Drop | B22 | `obsidian-studio` | 3-board 62° tabletop pan dropping to native 2D |
| `M105` | Stroke Segment Build | B22 | `amber-darkroom` | Arbitrary-word tungsten filament suspense builder |
| `M106` | Brand Ink Open | B22 | `terracotta-press` | Warm cotton letterpress serif brand opener |
| `M107` | Crane Rise Reveal | B23 | `porcelain-saas` | 3D crane-arm lift from macro row to full studio UI |
| `M108` | Dataviz Landscape Open | B23 | `cinema-teal-amber` | True pinhole perspective seamless tapered streams |
| `M109` | Fracture Reassemble | B23 | `midnight-sapphire` | 5×5 Manhattan-ripple shards locking to 2D monolith |

## Scaffold the Next Shot

```bash
npm run new:shot -- --id M110
```

## License

MIT — bundled fonts under SIL Open Font License (OFL); generated SFX are CC0.

# 🎭 Visual Playwright

**A Claude Code skill that combines Playwright's speed with visual screenshot feedback.**

The missing middle ground between Claude in Chrome (visual but slow, single-instance) and raw Playwright (fast but blind). Claude gets to *see* the page while controlling it programmatically.

## Why?

| | Chrome Extension | Raw Playwright | Visual Playwright |
|---|---|---|---|
| Speed | Slow | Fast | Fast |
| Visual awareness | ✅ | ❌ | ✅ |
| Parallel instances | ❌ | ✅ | ✅ |
| Claude Code native | ❌ | ✅ | ✅ |
| Exploratory browsing | ✅ | ❌ | ✅ |
| Deterministic tests | ❌ | ✅ | ✅ |
| Works with Agent Teams | ❌ | ✅ | ✅ |

**File upload testing** — generate test PNGs, PDFs, fetch stock photos (Pexels), upload to file inputs

## Quick Start

```bash
bash setup.sh
node scripts/vp.mjs goto "http://localhost:3000" --screenshot shots/home.png
node scripts/vp.mjs click "#login-btn" --screenshot shots/login-page.png
node scripts/vp.mjs fill "#email" "test@test.com"
node scripts/vp.mjs fill "#password" "pass123" --screenshot shots/filled.png
node scripts/vp.mjs click "button[type=submit]" --screenshot shots/result.png
node scripts/vp.mjs close
```

## Parallel Sessions (Agent Teams)

Each session runs its own browser — no conflicts:

```bash
node scripts/vp.mjs --session auth goto "http://localhost:3001" --screenshot shots/auth.png
node scripts/vp.mjs --session dash goto "http://localhost:3002" --screenshot shots/dash.png
node scripts/vp.mjs --session api goto "http://localhost:3003" --screenshot shots/api.png
```

## As a Claude Code Skill

Copy the `SKILL.md` and `scripts/` folder into your project's `.claude/skills/` directory.

## Commands

| Command | Description |
|---|---|
| `goto <url>` | Navigate to URL |
| `click <selector>` | Click an element |
| `fill <selector> <value>` | Fill input field |
| `type <text>` | Type into focused element |
| `select <selector> <value>` | Select dropdown option |
| `scroll <dir> [px]` | Scroll the page |
| `wait <selector>` | Wait for element |
| `text` | Get page text |
| `title` | Get page title |
| `url` | Get current URL |
| `eval <expr>` | Run JS in page |
| `html [selector]` | Get innerHTML |
| `attrs <selector>` | Get element attributes |
| `screenshot <path>` | Take screenshot |
| `upload <sel> <file...>` | Upload files to input |
| `makeimg <path> [w] [h] [color]` | Generate test PNG |
| `makepdf <path> [text]` | Generate test PDF |
| `stock <query> [path]` | Fetch Pexels stock photo |
| `close` | End session |
| `status` | Check session |

## Options

- `--session <n>` — Named session for parallel browsers
- `--screenshot <path>` — Auto-screenshot after any command
- `--fullpage` — Full page screenshot

## Environment Variables

- `VP_BROWSER` — `chromium` (default), `firefox`, `webkit`
- `VP_HEADLESS` — `true` (default) or `false`
- `VP_WIDTH` / `VP_HEIGHT` — Viewport size (default: 1280x720)
- `VP_TIMEOUT` — Timeout in ms (default: 30000)
- `VP_DEVICE` — Device emulation (e.g. `"iPhone 13"`)

## License

MIT

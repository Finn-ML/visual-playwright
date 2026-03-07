# Visual Playwright

**A Claude Code skill for visual browser automation with error monitoring.**

The missing middle ground between Claude in Chrome (visual but slow, single-instance) and raw Playwright (fast but blind). Claude sees the page, checks for errors, and controls it programmatically.

## Why?

| | Chrome Extension | Raw Playwright | Visual Playwright |
|---|---|---|---|
| Speed | Slow | Fast | Fast |
| Visual awareness | Yes | No | Yes |
| Error monitoring | No | No | Yes |
| Parallel instances | No | Yes | Yes |
| Works with Agent Teams | No | Yes | Yes |

## Quick Start

```bash
# Navigate and screenshot
~/.claude/skills/visual-playwright/vp goto "http://localhost:3000" --screenshot shots/home.png

# Check for errors (console + network)
~/.claude/skills/visual-playwright/vp errors

# Interact
~/.claude/skills/visual-playwright/vp click "#login-btn" --screenshot shots/login.png
~/.claude/skills/visual-playwright/vp fill "#email" "test@test.com"
~/.claude/skills/visual-playwright/vp fill "#password" "pass123" --screenshot shots/filled.png
~/.claude/skills/visual-playwright/vp click "button[type=submit]" --screenshot shots/result.png

# Check for errors again
~/.claude/skills/visual-playwright/vp errors

# Done
~/.claude/skills/visual-playwright/vp close
```

## v0.5.0: Error Monitoring

```bash
# Browser console messages (errors, warnings, logs)
~/.claude/skills/visual-playwright/vp console
~/.claude/skills/visual-playwright/vp console --errors

# Failed network requests (4xx, 5xx, CORS)
~/.claude/skills/visual-playwright/vp network

# Combined quick check — the one-liner for post-edit verification
~/.claude/skills/visual-playwright/vp errors
```

## Parallel Sessions

Each session runs its own browser — no conflicts:

```bash
~/.claude/skills/visual-playwright/vp --session auth goto "http://localhost:3001"
~/.claude/skills/visual-playwright/vp --session dash goto "http://localhost:3002"
```

## Commands

| Command | Description |
|---|---|
| `goto <url>` | Navigate (SPA-aware) |
| `click <selector>` | Click element |
| `fill <selector> <value>` | Fill input |
| `type <text>` | Type into focused element |
| `select <selector> <value>` | Select dropdown option |
| `scroll <dir> [px]` | Scroll the page |
| `wait <selector>` | Wait for element |
| `waiturl <pattern>` | Wait for URL change |
| `text [selector]` | Get page text |
| `title` | Get page title |
| `url` | Get current URL |
| `eval <expr>` | Run JS in page |
| `html [selector]` | Get innerHTML |
| `attrs <selector>` | Get element attributes |
| `screenshot <path>` | Take screenshot |
| `assert <type> <val>` | Assert text/url/title/element |
| `console [--errors]` | Browser console messages |
| `network [--clear]` | Failed network requests |
| `errors` | Quick error check (console + network) |
| `upload <sel> <file...>` | Upload files to input |
| `makeimg <path> [w] [h]` | Generate test PNG |
| `makepdf <path> [text]` | Generate test PDF |
| `stock <query> [path]` | Fetch Pexels stock photo |
| `reload` | Reload page |
| `close` | End session |
| `status` | Check session |

## Environment Variables

- `VP_BROWSER` — `chromium` (default), `firefox`, `webkit`
- `VP_HEADLESS` — `true` (default) or `false`
- `VP_WIDTH` / `VP_HEIGHT` — Viewport size (default: 1280x720)
- `VP_TIMEOUT` — Timeout in ms (default: 30000)
- `VP_DEVICE` — Device emulation (e.g. `"iPhone 13"`)

## License

MIT

---
name: visual-playwright
description: Use when developing or modifying any UI, frontend code, or web application. After editing UI-related files, always verify changes visually and check for errors. Also use when exploring unfamiliar UIs, testing flows, or debugging visual issues. Triggers on frontend development, not just explicit browser automation requests.
---

# Visual Playwright

Browser automation with visual feedback and error monitoring. Uses a persistent background daemon — page state, cookies, and JS context survive between commands.

`vp` refers to `~/.claude/skills/visual-playwright/vp` — works from any directory. Screenshots save relative to the current working directory.

## Post-Edit Verification Loop

After editing any UI-related file (components, pages, styles, layouts, routes), run a quick verify cycle:

1. `vp goto <url> --screenshot shots/<name>.png` — navigate and screenshot
2. `vp errors` — check for console errors + failed network requests
3. If errors found, fix before continuing. If clean, move on.

This is a fast feedback loop, not a test suite. Run it after every meaningful UI change.

## Dev Server Monitoring

At the start of a frontend development session:

1. Start tailing the dev server output in the background (via Bash `run_in_background`)
2. Check it after edits for build errors, compilation warnings, or runtime exceptions
3. This catches things the browser can't — SSR errors, API crashes, bundler failures

## Quick Reference

| Action | Command |
|---|---|
| Navigate + screenshot | `vp goto <url> --screenshot shots/name.png` |
| Screenshot only | `vp screenshot shots/name.png` |
| Click | `vp click <selector>` |
| Fill input | `vp fill <selector> <value>` |
| Type keys | `vp type <text>` |
| Select dropdown | `vp select <selector> <value>` |
| Scroll | `vp scroll down 500` |
| Console errors | `vp console --errors` |
| Network failures | `vp network` |
| Quick error check | `vp errors` |
| Get page text | `vp text` |
| Run JS | `vp eval <expression>` |
| Wait for element | `vp wait <selector>` |
| Wait for URL | `vp waiturl "/path"` |
| Assert text | `vp assert text "expected"` |
| Assert element | `vp assert element ".selector"` |
| Upload file | `vp upload <selector> <file>` |
| Reload | `vp reload` |
| Close session | `vp close` |

Add `--screenshot shots/name.png` to any command to capture state after the action.

**Selectors:** CSS (`#id`, `.class`), text (`text=Sign In`), role (`role=button[name="X"]`), filtered (`button:has-text('X')`)

**Parallel sessions:** `vp --session name <command>` — each gets its own browser instance.

**Full reference:** See `references/commands.md` for all options, file uploads, config, script files, and troubleshooting.

# Visual Playwright — Full Command Reference

> `vp` refers to `~/.claude/skills/visual-playwright/vp` throughout this document.

---

## 1. Setup

Visual Playwright is globally installed at `~/.claude/skills/visual-playwright/` with Playwright and Chromium pre-installed. No per-project setup is needed.

The `vp` wrapper script handles module resolution automatically. Run it from any project directory — screenshots and session files are stored relative to the current working directory.

```bash
# Create a screenshots directory in your project
mkdir -p shots

# First command auto-starts the daemon
vp goto "http://localhost:3000" --screenshot shots/home.png
```

---

## 2. Command Reference

### Global Flags

| Flag | Description |
|------|-------------|
| `--session <name>` | Run against a named session (separate browser instance) |
| `--screenshot <path>` | Take a screenshot after the command completes |
| `--fullpage` | Make the screenshot capture the full scrollable page |
| `--file <path>` | Run a script file instead of a single command |

### Navigation & Page

| Command | Usage | Description |
|---------|-------|-------------|
| `goto` | `vp goto <url>` | Navigate to URL. SPA-aware — waits for hydration. Prints DOM sanity check. |
| `reload` | `vp reload` | Reload the current page. Waits for hydration. |
| `url` | `vp url` | Print the current URL. |
| `title` | `vp title` | Print the page title. |
| `status` | `vp status` | Check if daemon is running and show current URL. |
| `close` | `vp close` | Stop the daemon and close the browser. |

### Interaction

| Command | Usage | Description |
|---------|-------|-------------|
| `click` | `vp click <selector>` | Click an element. |
| `fill` | `vp fill <selector> <value>` | Clear and fill an input field. |
| `type` | `vp type <text>` | Type text into the currently focused element. |
| `select` | `vp select <selector> <value>` | Select an option from a dropdown. |
| `scroll` | `vp scroll <direction> [pixels]` | Scroll the page. Direction: `up`, `down`, `left`, `right`. Default: 500px. |
| `upload` | `vp upload <selector> <file1> [file2...]` | Upload file(s) to a file input. Uses Playwright's `setInputFiles()`. |

### Inspection

| Command | Usage | Description |
|---------|-------|-------------|
| `text` | `vp text [selector]` | Get text content. Defaults to `body` if no selector given. |
| `html` | `vp html [selector]` | Get innerHTML. Defaults to `body`. |
| `attrs` | `vp attrs <selector>` | Get all attributes of an element (CSS selectors only). Returns JSON. |
| `eval` | `vp eval <expression>` | Evaluate arbitrary JS in the page. State persists across calls. |
| `screenshot` | `vp screenshot <path> [--fullpage]` | Take a screenshot without running another command. |

### Waiting

| Command | Usage | Description |
|---------|-------|-------------|
| `wait` | `vp wait <selector>` | Wait for an element to become visible. |
| `waiturl` | `vp waiturl <pattern>` | Wait for the URL to match a pattern. Supports glob (`**`) or substring. |

### Assertions

| Command | Usage | Description |
|---------|-------|-------------|
| `assert text` | `vp assert text <expected>` | Fail (exit 1) if body text does not contain `<expected>`. |
| `assert url` | `vp assert url <expected>` | Fail if URL does not contain `<expected>`. |
| `assert title` | `vp assert title <expected>` | Fail if page title does not contain `<expected>`. |
| `assert element` | `vp assert element <selector>` | Fail if no element matches `<selector>`. |

### Diagnostics (v0.5.0)

These commands tap into buffers that the daemon maintains automatically from the moment the browser launches.

| Command | Usage | Description |
|---------|-------|-------------|
| `console` | `vp console [--errors] [--clear]` | Show captured browser console messages. `--errors` filters to errors/warnings only. `--clear` drains the buffer. |
| `network` | `vp network [--clear]` | Show failed network requests (HTTP 4xx/5xx and connection failures). `--clear` drains the buffer. |
| `errors` | `vp errors` | Combined view — console errors/warnings + failed network requests in one output. |

### File Generators (CLI-side, no daemon needed)

| Command | Usage | Description |
|---------|-------|-------------|
| `makeimg` | `vp makeimg <path.png> [width] [height] [#hexcolor]` | Generate a PNG test image. Default: 800x600 indigo gradient. Zero dependencies. |
| `makepdf` | `vp makepdf <path.pdf> [text...]` | Generate a PDF test document. Uses pdfkit if installed, otherwise a minimal fallback. |
| `stock` | `vp stock <query> [output-path] [--size small\|medium\|large]` | Fetch a royalty-free stock photo from Pexels. Requires `VP_PEXELS_KEY`. |

---

## 3. Selector Types

All commands that accept a `<selector>` support these formats:

### CSS Selectors

```bash
vp click "button.submit"
vp click "#login-btn"
vp click "[data-testid='login']"
```

### Text Selectors

Find elements by visible text content:

```bash
vp click "text=Sign In"
```

### Role Selectors

Find elements by ARIA role:

```bash
vp click "role=button[name=\"Submit\"]"
vp click "role=link[name=\"Home\"]"
```

### :has-text() Filter

CSS selector filtered by text content:

```bash
vp click "button:has-text('Submit')"
```

---

## 4. Daemon Architecture

The helper runs a **persistent background daemon** that holds the browser and page object in memory. The CLI sends commands to it over HTTP on `127.0.0.1`.

### How It Works

1. The first command auto-starts the daemon by spawning a detached Node process.
2. The daemon picks a random free port, launches the browser, and writes connection details to a session file.
3. Subsequent CLI calls read the session file, POST a JSON command to the daemon, and print the response.
4. The daemon keeps the page alive — JS variables, cookies, DOM state, and auth all persist between commands.
5. `close` sends a shutdown command and removes the session file.

### Session Files

- Default session: `.vp-session.json`
- Named session: `.vp-session-{name}.json`
- Contains: `port`, `pid`, `sessionName`, `browser`, `startedAt`

### Lifecycle

- If the daemon dies (crash, manual kill), the next command detects it's unresponsive and auto-restarts.
- Orphaned daemons can be cleaned up by deleting the session file and killing the PID.
- Always call `vp close` when done to free memory.

---

## 5. SPA / Hydration

The `goto` command automatically waits for SPA frameworks to hydrate. After `DOMContentLoaded`, it polls until:

- `document.body.innerText` has more than 10 characters, OR
- `document.body` has more than 5 descendant elements

Then it waits an additional 500ms for any final renders. This handles React, Vue, Svelte, Next.js, Vite, and similar frameworks without manual `wait` calls.

After navigation, the command prints a DOM sanity check:

```
Navigated to: http://localhost:3001/auth
   DOM: 47 elements, 3241 chars
```

If you see `DOM: 0 elements, 0 chars`, the page did not hydrate — check your dev server.

`reload` also uses the same hydration wait.

---

## 6. Assert Commands

Assertions exit with code 1 on failure, making them safe for CI and script files.

```bash
# Page body contains text
vp assert text "Welcome back"

# URL contains substring
vp assert url "/dashboard"

# Page title contains substring
vp assert title "Home"

# Element exists on the page
vp assert element ".user-avatar"
```

On success, each prints a PASS message. On failure, the error message includes what was expected vs. what was found.

---

## 7. Wait Commands

### wait — Wait for Element

Waits for an element matching the selector to become visible:

```bash
vp wait "#loading-complete" --screenshot shots/loaded.png
```

Subject to `VP_TIMEOUT` (default 30s).

### waiturl — Wait for URL Change

Waits for the current URL to match a pattern. Useful after clicking links that trigger client-side navigation:

```bash
vp click "text=Dashboard"
vp waiturl "/dashboard"
```

If the pattern contains `*`, it's used as a glob directly. Otherwise, it's wrapped in `**pattern**` for substring matching.

---

## 8. Script Files

Run a sequence of commands from a text file:

```bash
vp --file tests/login-flow.txt --session e2e
```

### Format

- One command per line (same syntax as CLI, without the `vp` prefix).
- Lines starting with `#` or `//` are comments.
- Blank lines are ignored.
- `--screenshot` and `--fullpage` flags work within script lines.
- Execution stops on the first failure (exit code 1).

### Example Script

```
# tests/login-flow.txt
goto "http://localhost:3000/login"
fill "#email" "test@example.com"
fill "#password" "secret123"
click "text=Sign In" --screenshot shots/login-submit.png
waiturl "/dashboard"
assert text "Welcome back"
assert element ".user-avatar"
screenshot shots/dashboard.png
close
```

---

## 9. Parallel Sessions

Use `--session <name>` to run multiple independent browser instances. Each session gets its own daemon process, port, and session file.

```bash
# Three worktrees, three browsers
vp --session wt1 goto "http://localhost:3001" --screenshot shots/wt1.png
vp --session wt2 goto "http://localhost:3002" --screenshot shots/wt2.png
vp --session wt3 goto "http://localhost:3003" --screenshot shots/wt3.png

# Clean up all sessions
vp --session wt1 close
vp --session wt2 close
vp --session wt3 close
```

Session files: `.vp-session-wt1.json`, `.vp-session-wt2.json`, etc.

This enables agent teams to test in parallel — each teammate uses its own session name with no conflicts.

---

## 10. File Upload Testing

### upload

Uses Playwright's `setInputFiles()` on any `<input type="file">` element:

```bash
# Single file
vp upload "input[type=file]" path/to/photo.jpg

# Multiple files
vp upload "#documents" doc1.pdf doc2.pdf doc3.pdf
```

### makeimg — Generate Test PNG

Zero dependencies. Creates a gradient PNG:

```bash
# Default: 800x600 indigo gradient
vp makeimg test/photo.png

# Custom size and color
vp makeimg test/banner.png 1200 400 "#FF0000"
```

### makepdf — Generate Test PDF

Uses pdfkit if installed (`npm install pdfkit`), otherwise falls back to a minimal valid PDF with zero dependencies:

```bash
# Default test document
vp makepdf test/document.pdf

# Custom content
vp makepdf test/report.pdf "Property Inspection Report - 123 Main St"
```

### stock — Fetch Stock Photos

Downloads royalty-free photos from Pexels. Requires a free API key:

```bash
export VP_PEXELS_KEY="your-key-here"   # get one at pexels.com/api/new
vp stock "house exterior" shots/house.jpg
vp stock "modern kitchen" shots/kitchen.jpg --size large
```

Sizes: `small`, `medium` (default), `large`, `original`.

### Complete Upload Workflow

```bash
# Generate test files
vp makeimg test/floorplan.png 1000 800 "#2563EB"
vp makepdf test/inspection.pdf "Property Inspection Report"

# Navigate, upload, verify
vp goto "http://localhost:3000/upload" --screenshot shots/upload-page.png
vp upload "#photo-input" test/floorplan.png --screenshot shots/uploaded.png
vp assert text "floorplan.png"
vp click "text=Submit" --screenshot shots/submitted.png
```

---

## 11. Diagnostics: console, network, errors

*Added in v0.5.0.* The daemon automatically captures browser console output and network failures from the moment the browser launches.

### console

Shows captured `console.log`, `console.error`, `console.warn`, etc. from the page:

```bash
# All console messages
vp console

# Errors and warnings only
vp console --errors

# Read and clear the buffer
vp console --errors --clear
```

Buffer holds up to 500 messages (oldest evicted first). Each entry shows the log level, message text, and source location.

### network

Shows failed network requests — HTTP 4xx/5xx responses and connection failures (CORS, DNS, etc.):

```bash
# Show all failed requests
vp network

# Show and clear
vp network --clear
```

Buffer holds up to 200 entries.

### errors

Combined one-shot view of console errors/warnings AND failed network requests:

```bash
vp errors
```

Output is grouped under `-- Console --` and `-- Network --` headings. Returns "No errors detected" when both buffers are clean.

### Diagnostic Workflow

```bash
vp goto "http://localhost:3000" --screenshot shots/home.png
vp click "text=Submit"
vp errors                    # quick health check after interaction
vp console --errors --clear  # drain errors after reviewing
```

---

## 12. Configuration

All settings via environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `VP_BROWSER` | `chromium` | Browser engine: `chromium`, `firefox`, or `webkit` |
| `VP_HEADLESS` | `true` | Set to `false` to show the browser window |
| `VP_WIDTH` | `1280` | Viewport width in pixels |
| `VP_HEIGHT` | `720` | Viewport height in pixels |
| `VP_TIMEOUT` | `30000` | Default timeout in milliseconds |
| `VP_DEVICE` | *(none)* | Device emulation profile (e.g., `"iPhone 13"`) — overrides width/height |
| `VP_PEXELS_KEY` | *(none)* | Pexels API key for the `stock` command |

```bash
# Example: mobile testing with Firefox
VP_DEVICE="iPhone 13" VP_BROWSER=firefox vp goto "http://localhost:3000" --screenshot shots/mobile.png

# Example: headed mode for debugging
VP_HEADLESS=false vp goto "http://localhost:3000"
```

---

## 13. Troubleshooting

**"Browser not found"**
Run `npx playwright install chromium` from the skill directory to download browser binaries.

**Stale session / daemon won't start**
Delete `.vp-session*.json` files in your working directory and try again. If a process is still running, kill it by PID (found in the session file).

**Timeout on wait**
Increase timeout with `VP_TIMEOUT=60000` or verify the selector is correct. Use `vp text` or `vp html` to inspect what's actually on the page.

**Port conflicts**
Each `--session` creates a separate daemon on a random port. If you see conflicts, close all sessions and delete session files.

**Screenshots are blank**
The page may not have finished loading. Add `vp wait <selector>` for a key element before screenshotting.

**DOM: 0 elements, 0 chars after goto**
The page did not hydrate. Check that your dev server is running and serving content on the expected port.

**eval returns undefined**
`page.evaluate()` returns the expression's value. Wrap multiple statements in an IIFE or end with the value you want returned.

**attrs only works with CSS selectors**
The `attrs` command uses `document.querySelector()` internally, so `text=` and `role=` selectors are not supported for this command. Use `eval` for complex attribute inspection.

**Console/network buffers are empty**
Buffers only capture events that occur *after* the daemon starts. If you need to catch errors during initial load, start the daemon first with `vp goto` and then reload.

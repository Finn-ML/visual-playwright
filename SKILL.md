---
name: visual-playwright
description: Hybrid browser automation combining Playwright's speed and parallelism with visual screenshot feedback. Use when tasks need browser interaction with visual awareness — testing UIs, exploring pages, verifying layouts, or any browser automation where seeing the page matters. Replaces the need for a browser extension while giving Claude visual context. Works in parallel across multiple instances.
---

# Visual Playwright

A hybrid browser automation skill that gives Claude Code visual awareness of web pages while using Playwright for fast, reliable, parallelisable browser control.

## When to Use This Skill

- Testing UI features across multiple dev servers in parallel
- Exploring unfamiliar UIs where you need to see what's on screen
- Verifying visual layout, styling, or responsive behaviour
- Any browser automation where Claude needs to see the page to decide what to do next
- Running browser tests alongside agent teams (no Chrome extension conflicts)

## When NOT to Use This Skill

- Pure API testing (use curl/fetch instead)
- Simple HTTP checks (use curl)
- When you already have deterministic Playwright tests written (just run them)
- Static content extraction (use fetch + parse)

## Setup

Before first use, ensure Playwright is installed in the project:

```bash
npm install -D playwright @playwright/test
npx playwright install chromium
```

If the project doesn't have a `package.json`, initialise one first:

```bash
npm init -y
npm install -D playwright @playwright/test
npx playwright install chromium
```

## Core Pattern: Screenshot → Reason → Act

The fundamental loop is:

1. **Navigate** to a URL using Playwright
2. **Screenshot** the page (saved to a temp file)
3. **View** the screenshot (Claude sees the image)
4. **Reason** about what's visible and decide the next action
5. **Act** using Playwright (click, fill, scroll, etc.)
6. **Screenshot** again to verify the result
7. **Repeat** until the task is complete

### Using the Helper Script

The skill includes `scripts/vp.mjs` — a lightweight Node.js helper that wraps Playwright with a simple command interface. Run it from the terminal:

```bash
# Navigate and screenshot
node scripts/vp.mjs goto "http://localhost:3000" --screenshot shots/home.png

# Click an element and screenshot the result
node scripts/vp.mjs click "button.submit" --screenshot shots/after-click.png

# Fill a form field
node scripts/vp.mjs fill "#email" "test@example.com" --screenshot shots/filled.png

# Type into the focused element
node scripts/vp.mjs type "Hello world"

# Select from a dropdown
node scripts/vp.mjs select "#country" "United Kingdom"

# Scroll down and screenshot
node scripts/vp.mjs scroll down 500 --screenshot shots/scrolled.png

# Wait for a specific element to appear
node scripts/vp.mjs wait "#loading-complete" --screenshot shots/loaded.png

# Get all text content from the page (for quick non-visual checks)
node scripts/vp.mjs text

# Get the page title
node scripts/vp.mjs title

# Evaluate arbitrary JS in the page
node scripts/vp.mjs eval "document.querySelectorAll('.item').length"

# Take a full-page screenshot (not just viewport)
node scripts/vp.mjs screenshot shots/fullpage.png --fullpage

# Close the browser session
node scripts/vp.mjs close
```

### Important: Daemon Architecture (v0.3.0)

The helper runs a **persistent background daemon** that holds the browser and page in memory. The CLI sends commands to it over HTTP. This means:

- **Page context persists** — JS variables, cookies, DOM mutations, and auth state survive between commands. `eval "window.x = 42"` followed by `eval "window.x"` returns `42`.
- **No reconnection bugs** — the same process holds the same page object. No about:blank issues.
- The first command auto-starts the daemon. Use `close` to stop it.
- Session info is stored in `.vp-session.json` (daemon port + PID).
- If the daemon dies, the next command auto-restarts it.

### Selector Types

All commands that take a selector support multiple formats:

```bash
# CSS selectors (standard)
node scripts/vp.mjs click "button.submit"
node scripts/vp.mjs click "#login-btn"
node scripts/vp.mjs click "[data-testid='login']"

# Text selectors — find elements by visible text
node scripts/vp.mjs click "text=Sign In"
node scripts/vp.mjs click "text=Submit Order"

# Role selectors — find by ARIA role
node scripts/vp.mjs click "role=button[name=\"Submit\"]"
node scripts/vp.mjs click "role=link[name=\"Home\"]"

# :has-text() — CSS selector filtered by text content
node scripts/vp.mjs click "button:has-text('Submit')"
node scripts/vp.mjs click "a:has-text('Login')"
```

### SPA / React / Vite Hydration

The `goto` command automatically waits for SPA hydration — it doesn't just wait for the HTML to load, it waits until the page has meaningful rendered content (text or DOM elements). This handles React, Vue, Svelte, Next.js, Vite, and similar frameworks without needing manual `wait` calls after navigation.

After `goto`, the command prints a DOM sanity check so you can verify the page rendered:

```
🌐 Navigated to: http://localhost:3001/auth
   DOM: 47 elements, 3241 chars
```

If you see `DOM: 0 elements, 0 chars`, the page didn't hydrate — check your dev server.

### Debugging Commands

```bash
# Check what page the session is connected to
node scripts/vp.mjs status

# Get current URL
node scripts/vp.mjs url

# Get raw HTML of an element
node scripts/vp.mjs html "#app"

# Get attributes of an element
node scripts/vp.mjs attrs "button.submit"

# Get text content of a specific element (not full page)
node scripts/vp.mjs text ".error-message"

# Eval with persistent state
node scripts/vp.mjs eval "window.testData = {user: 'finn', loggedIn: true}; 'stored'"
node scripts/vp.mjs eval "window.testData.loggedIn"  # → true (persists!)
```

### Assert Commands

Validate page state after actions — assertions throw errors (exit code 1) on failure, making them safe for CI and scripts:

```bash
# Assert page contains text
node scripts/vp.mjs assert text "Welcome back"

# Assert URL contains path
node scripts/vp.mjs assert url "/dashboard"

# Assert page title
node scripts/vp.mjs assert title "Home"

# Assert element exists
node scripts/vp.mjs assert element ".user-avatar"
```

### Wait for URL Changes

After clicking a link that triggers client-side navigation:

```bash
node scripts/vp.mjs click "text=Dashboard"
node scripts/vp.mjs waiturl "/dashboard"   # waits for URL to contain /dashboard
node scripts/vp.mjs waiturl "**/dashboard**"  # glob pattern also works
```

### Reload Page

```bash
node scripts/vp.mjs reload --screenshot shots/after-reload.png
```

### Script Files

Run a sequence of commands from a file:

```bash
node scripts/vp.mjs --file tests/login-flow.txt --session e2e
```

Script file format (`tests/login-flow.txt`):
```
# Login test script
# Lines starting with # are comments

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

### Multiple Parallel Sessions

For running multiple browsers (e.g., testing 3 worktrees on different ports), use the `--session` flag:

```bash
# Session for worktree 1
node scripts/vp.mjs --session wt1 goto "http://localhost:3001"
node scripts/vp.mjs --session wt1 screenshot shots/wt1-home.png

# Session for worktree 2 (separate browser instance)
node scripts/vp.mjs --session wt2 goto "http://localhost:3002"
node scripts/vp.mjs --session wt2 screenshot shots/wt2-home.png

# Session for worktree 3
node scripts/vp.mjs --session wt3 goto "http://localhost:3003"
node scripts/vp.mjs --session wt3 screenshot shots/wt3-home.png

# Clean up all
node scripts/vp.mjs --session wt1 close
node scripts/vp.mjs --session wt2 close
node scripts/vp.mjs --session wt3 close
```

Each session gets its own `.vp-session-{name}.json` file and independent browser instance.

## Workflow Examples

### Example 1: Explore and Test a Feature

```
User: "Test the login flow on localhost:3001"

Claude's approach:
1. node scripts/vp.mjs goto "http://localhost:3001/login" --screenshot shots/01-login-page.png
2. [View shots/01-login-page.png] → Sees email/password fields, a "Sign In" button, "Forgot password" link
3. node scripts/vp.mjs fill "#email" "test@example.com"
4. node scripts/vp.mjs fill "#password" "password123" --screenshot shots/02-filled.png
5. [View shots/02-filled.png] → Confirms fields are filled
6. node scripts/vp.mjs click "button[type=submit]" --screenshot shots/03-after-submit.png
7. [View shots/03-after-submit.png] → Sees dashboard loaded, login successful
8. node scripts/vp.mjs close
```

### Example 2: Visual Regression Check

```
User: "Compare the header on port 3001 vs 3002"

Claude's approach:
1. node scripts/vp.mjs --session a goto "http://localhost:3001" --screenshot shots/header-a.png
2. node scripts/vp.mjs --session b goto "http://localhost:3002" --screenshot shots/header-b.png
3. [View both screenshots side by side]
4. Report differences observed
5. node scripts/vp.mjs --session a close
6. node scripts/vp.mjs --session b close
```

### Example 3: Agent Team with Visual Testing

```
Lead agent coordinates. Each teammate uses its own session:

Teammate 1 (auth features, port 3001):
  node scripts/vp.mjs --session auth goto "http://localhost:3001/login" --screenshot ...

Teammate 2 (dashboard, port 3002):
  node scripts/vp.mjs --session dash goto "http://localhost:3002/dashboard" --screenshot ...

Teammate 3 (settings, port 3003):
  node scripts/vp.mjs --session settings goto "http://localhost:3003/settings" --screenshot ...

No Chrome extension needed. No conflicts. Full visual awareness.
```

## File Upload Testing

VP includes built-in tools for generating test files and uploading them to file inputs — no manual file prep needed.

### Upload Files

The `upload` command uses Playwright's `setInputFiles()` API, which works on any `<input type="file">` element:

```bash
# Upload a single file
node scripts/vp.mjs upload "input[type=file]" path/to/photo.jpg

# Upload multiple files (multi-file input)
node scripts/vp.mjs upload "#documents" doc1.pdf doc2.pdf doc3.pdf

# Upload with text selector
node scripts/vp.mjs upload "text=Choose File" invoice.pdf
```

### Generate Test Images (Zero Dependencies)

Create PNG test images instantly — no API key or external packages needed:

```bash
# Default: 800×600 indigo gradient
node scripts/vp.mjs makeimg test/photo.png

# Custom size
node scripts/vp.mjs makeimg test/banner.png 1200 400

# Custom color (hex)
node scripts/vp.mjs makeimg test/red.png 400 300 "#FF0000"
```

### Generate Test PDFs

Create PDF test documents — uses pdfkit if installed, falls back to minimal PDF generation with zero deps:

```bash
# Default test document
node scripts/vp.mjs makepdf test/document.pdf

# Custom content
node scripts/vp.mjs makepdf test/report.pdf "Property Inspection Report - 123 Main St"
```

For richer PDFs: `npm install pdfkit` — VP will automatically use it for formatted output with headers, body text, and timestamps.

### Fetch Stock Photos (Pexels)

Grab royalty-free stock photos for realistic upload testing:

```bash
# Set your free API key (get one at pexels.com/api/new)
export VP_PEXELS_KEY="your-key-here"

# Fetch a landscape photo
node scripts/vp.mjs stock "house exterior" shots/house.jpg

# Specify size: small, medium, large, original
node scripts/vp.mjs stock "modern kitchen" shots/kitchen.jpg --size large
```

### Complete Upload Workflow

```bash
# 1. Generate or fetch test files
node scripts/vp.mjs stock "property photo" test/photo.jpg
node scripts/vp.mjs makepdf test/inspection.pdf "Property Inspection Report"
node scripts/vp.mjs makeimg test/floorplan.png 1000 800 "#2563EB"

# 2. Navigate to the upload page
node scripts/vp.mjs goto "http://localhost:3000/upload" --screenshot shots/01-upload-page.png

# 3. Upload files
node scripts/vp.mjs upload "#photo-input" test/photo.jpg --screenshot shots/02-photo-uploaded.png
node scripts/vp.mjs upload "#document-input" test/inspection.pdf --screenshot shots/03-doc-uploaded.png

# 4. Verify
node scripts/vp.mjs assert text "photo.jpg"
node scripts/vp.mjs assert text "inspection.pdf"
node scripts/vp.mjs click "text=Submit" --screenshot shots/04-submitted.png
```

This also works in script files:

```
# tests/upload-flow.txt
goto "http://localhost:3000/upload"
upload "#photo-input" test/photo.jpg --screenshot shots/photo-uploaded.png
upload "#doc-input" test/report.pdf
assert text "2 files selected"
click "text=Upload" --screenshot shots/upload-done.png
assert text "Upload successful"
```

## Configuration Options

The helper accepts environment variables for customisation:

```bash
# Custom viewport size (default: 1280x720)
VP_WIDTH=1920 VP_HEIGHT=1080 node scripts/vp.mjs goto "http://localhost:3000"

# Use Firefox instead of Chromium
VP_BROWSER=firefox node scripts/vp.mjs goto "http://localhost:3000"

# Use WebKit (Safari)
VP_BROWSER=webkit node scripts/vp.mjs goto "http://localhost:3000"

# Headed mode (show the actual browser window for debugging)
VP_HEADLESS=false node scripts/vp.mjs goto "http://localhost:3000"

# Custom timeout (default: 30000ms)
VP_TIMEOUT=60000 node scripts/vp.mjs wait "#slow-element"

# Device emulation
VP_DEVICE="iPhone 13" node scripts/vp.mjs goto "http://localhost:3000" --screenshot shots/mobile.png
```

## Tips for Best Results

1. **Always screenshot after actions** — use `--screenshot` on every command that changes the page state. This is your visual feedback loop.

2. **Use descriptive filenames** — `shots/03-after-login.png` is better than `shots/s3.png`. It helps when reviewing the sequence later.

3. **Clean up sessions** — always `close` when done. Orphaned browser processes eat RAM.

4. **Use `text` for quick checks** — if you just need to verify text content exists, `vp.mjs text` is faster than a screenshot.

5. **Combine with curl** — for API-level checks, use curl alongside visual checks. Visual testing is for things you need to see.

6. **Screenshot directory** — create a `shots/` directory in your project. Add it to `.gitignore`.

7. **Mobile testing** — use `VP_DEVICE` for responsive testing. Playwright supports all common device profiles.

## Troubleshooting

**"Browser not found"** — Run `npx playwright install chromium` to download browser binaries.

**Stale session** — Delete `.vp-session*.json` files and try again.

**Timeout on wait** — Increase timeout with `VP_TIMEOUT=60000` or check if the selector is correct.

**Port conflicts** — Each `--session` flag creates a separate browser. Make sure your dev servers are on different ports.

**Screenshots are blank** — The page might not have loaded yet. Add a `wait` command for a key element before screenshotting.

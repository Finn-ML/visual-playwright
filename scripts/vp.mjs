#!/usr/bin/env node

/**
 * Visual Playwright (vp.mjs) v0.3.0
 * 
 * DAEMON ARCHITECTURE: A background server holds the browser + page in memory.
 * CLI commands talk to it over HTTP. This means:
 *   - Page context (JS variables, cookies, DOM state) persists across commands
 *   - No reconnection = no about:blank bug
 *   - Playwright locator API available (text selectors, role selectors, etc.)
 * 
 * Usage:
 *   node vp.mjs [--session name] <command> [args] [--screenshot path] [--fullpage]
 * 
 * Lifecycle:
 *   First command auto-starts the daemon. Use `close` to stop it.
 */

import { chromium, firefox, webkit, devices } from 'playwright';
import { readFileSync, writeFileSync, unlinkSync, existsSync, mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { createServer } from 'http';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);

const CONFIG = {
  browser: process.env.VP_BROWSER || 'chromium',
  headless: process.env.VP_HEADLESS !== 'false',
  width: parseInt(process.env.VP_WIDTH) || 1280,
  height: parseInt(process.env.VP_HEIGHT) || 720,
  timeout: parseInt(process.env.VP_TIMEOUT) || 30000,
  device: process.env.VP_DEVICE || null,
};

const args = process.argv.slice(2);
let sessionName = 'default';
let commandArgs = [...args];

const sessionIdx = commandArgs.indexOf('--session');
if (sessionIdx !== -1) {
  sessionName = commandArgs[sessionIdx + 1];
  commandArgs.splice(sessionIdx, 2);
}

let screenshotPath = null;
const ssIdx = commandArgs.indexOf('--screenshot');
if (ssIdx !== -1) {
  screenshotPath = commandArgs[ssIdx + 1];
  commandArgs.splice(ssIdx, 2);
}

let fullPage = false;
const fpIdx = commandArgs.indexOf('--fullpage');
if (fpIdx !== -1) {
  fullPage = true;
  commandArgs.splice(fpIdx, 1);
}

const command = commandArgs[0];
const commandArgsRest = commandArgs.slice(1);

const sessionFile = sessionName === 'default'
  ? '.vp-session.json'
  : `.vp-session-${sessionName}.json`;

// ============================================================
// DAEMON MODE
// ============================================================

if (command === '__daemon') {
  const port = parseInt(commandArgsRest[0]);
  const configJson = commandArgsRest[1] ? JSON.parse(commandArgsRest[1]) : CONFIG;

  let browser, context, page;

  async function initBrowser() {
    const browserTypes = { chromium, firefox, webkit };
    const browserType = browserTypes[configJson.browser] || chromium;
    browser = await browserType.launch({ headless: configJson.headless });
    let contextOptions = {
      viewport: { width: configJson.width, height: configJson.height },
    };
    if (configJson.device && devices[configJson.device]) {
      contextOptions = { ...devices[configJson.device] };
    }
    context = await browser.newContext(contextOptions);
    page = await context.newPage();
    page.setDefaultTimeout(configJson.timeout);
  }

  function resolveLocator(selector) {
    if (selector.startsWith('text=')) {
      return page.getByText(selector.slice(5));
    }
    if (selector.startsWith('role=')) {
      const match = selector.match(/^role=(\w+)(?:\[name="(.+)"\])?$/);
      if (match) {
        const opts = match[2] ? { name: match[2] } : {};
        return page.getByRole(match[1], opts);
      }
    }
    if (selector.includes(':has-text(')) {
      const match = selector.match(/^(.+?):has-text\(['"](.+?)['"]\)$/);
      if (match) {
        return page.locator(match[1]).filter({ hasText: match[2] });
      }
    }
    return page.locator(selector);
  }

  async function waitForSPAHydration(timeoutMs = 10000) {
    try {
      await page.waitForFunction(() => {
        const body = document.body;
        if (!body) return false;
        const text = body.innerText?.trim() || '';
        const childCount = body.querySelectorAll('*').length;
        return text.length > 10 || childCount > 5;
      }, { timeout: timeoutMs });
    } catch {}
    await page.waitForTimeout(500);
  }

  async function handleRequest(cmd) {
    const { action, args: cmdArgs } = cmd;

    switch (action) {
      case 'goto': {
        const url = cmdArgs[0];
        if (!url) throw new Error('Usage: goto <url>');
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await waitForSPAHydration();
        const actualUrl = page.url();
        const bodyLen = await page.evaluate(() => document.body?.innerHTML?.length || 0);
        const elCount = await page.evaluate(() => document.body?.querySelectorAll('*').length || 0);
        return `🌐 Navigated to: ${actualUrl}\n   DOM: ${elCount} elements, ${bodyLen} chars`;
      }
      case 'click': {
        const selector = cmdArgs[0];
        if (!selector) throw new Error('Usage: click <selector>');
        await resolveLocator(selector).click();
        await page.waitForTimeout(300);
        return `🖱️  Clicked: ${selector}`;
      }
      case 'fill': {
        const selector = cmdArgs[0];
        const value = cmdArgs.slice(1).join(' ');
        if (!selector || value === '') throw new Error('Usage: fill <selector> <value>');
        await resolveLocator(selector).fill(value);
        return `✏️  Filled "${selector}" with "${value}"`;
      }
      case 'type': {
        const text = cmdArgs.join(' ');
        if (!text) throw new Error('Usage: type <text>');
        await page.keyboard.type(text);
        return `⌨️  Typed: "${text}"`;
      }
      case 'select': {
        const selector = cmdArgs[0];
        const value = cmdArgs.slice(1).join(' ');
        if (!selector || !value) throw new Error('Usage: select <selector> <value>');
        await resolveLocator(selector).selectOption(value);
        return `📋 Selected "${value}" in ${selector}`;
      }
      case 'scroll': {
        const direction = cmdArgs[0] || 'down';
        const pixels = parseInt(cmdArgs[1]) || 500;
        const scrollMap = { down: [0, pixels], up: [0, -pixels], right: [pixels, 0], left: [-pixels, 0] };
        const [x, y] = scrollMap[direction] || [0, pixels];
        await page.mouse.wheel(x, y);
        await page.waitForTimeout(300);
        return `📜 Scrolled ${direction} ${pixels}px`;
      }
      case 'wait': {
        const selector = cmdArgs[0];
        if (!selector) throw new Error('Usage: wait <selector>');
        await resolveLocator(selector).waitFor({ state: 'visible' });
        return `✅ Element visible: ${selector}`;
      }
      case 'text': {
        const selector = cmdArgs[0] || 'body';
        return await resolveLocator(selector).innerText();
      }
      case 'title': {
        return `📄 Title: ${await page.title()}`;
      }
      case 'url': {
        return page.url();
      }
      case 'html': {
        const selector = cmdArgs[0] || 'body';
        return await resolveLocator(selector).innerHTML();
      }
      case 'attrs': {
        const selector = cmdArgs[0];
        if (!selector) throw new Error('Usage: attrs <selector>');
        const attrs = await page.evaluate((sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const result = {};
          for (const attr of el.attributes) { result[attr.name] = attr.value; }
          result._tag = el.tagName.toLowerCase();
          result._text = el.textContent?.slice(0, 200);
          return result;
        }, selector);
        return attrs ? JSON.stringify(attrs, null, 2) : `❌ No element found: ${selector}`;
      }
      case 'eval': {
        const expression = cmdArgs.join(' ');
        if (!expression) throw new Error('Usage: eval <expression>');
        const result = await page.evaluate(expression);
        return typeof result === 'string' ? result : JSON.stringify(result, null, 2);
      }
      case 'screenshot': {
        const path = cmdArgs[0];
        const isFullPage = cmdArgs.includes('--fullpage');
        if (!path) throw new Error('Usage: screenshot <path>');
        mkdirSync(dirname(resolve(path)), { recursive: true });
        await page.screenshot({ path: resolve(path), fullPage: isFullPage });
        return `📸 Screenshot saved: ${path}`;
      }
      case 'status': {
        return `✅ Daemon running. Page URL: ${page.url()}`;
      }
      case 'close': {
        await browser.close();
        return '__SHUTDOWN__';
      }
      default:
        throw new Error(`Unknown action: ${action}`);
    }
  }

  await initBrowser();

  const server = createServer(async (req, res) => {
    if (req.method !== 'POST') { res.writeHead(405); res.end('Method not allowed'); return; }
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      try {
        const cmd = JSON.parse(body);
        const postScreenshot = cmd.screenshot;
        const postFullPage = cmd.fullPage || false;
        const result = await handleRequest(cmd);
        if (result === '__SHUTDOWN__') {
          res.writeHead(200);
          res.end(JSON.stringify({ ok: true, result: '🔒 Session closed.' }));
          setTimeout(() => process.exit(0), 100);
          return;
        }
        if (postScreenshot) {
          mkdirSync(dirname(resolve(postScreenshot)), { recursive: true });
          await page.screenshot({ path: resolve(postScreenshot), fullPage: postFullPage });
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, result, screenshot: postScreenshot ? `📸 Screenshot saved: ${postScreenshot}` : null }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    });
  });

  server.listen(port, '127.0.0.1', () => { console.log(`VP_READY:${port}`); });
  process.on('SIGTERM', async () => { try { await browser.close(); } catch {} process.exit(0); });
  process.on('SIGINT', async () => { try { await browser.close(); } catch {} process.exit(0); });
  setInterval(() => {}, 60000);
  await new Promise(() => {});
}

// ============================================================
// CLI MODE
// ============================================================

function getSessionInfo() {
  try { if (existsSync(sessionFile)) return JSON.parse(readFileSync(sessionFile, 'utf-8')); } catch {}
  return null;
}
function saveSessionInfo(info) { writeFileSync(sessionFile, JSON.stringify(info, null, 2)); }
function clearSession() { try { if (existsSync(sessionFile)) unlinkSync(sessionFile); } catch {} }

async function isDaemonAlive(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', args: [] }),
      signal: AbortSignal.timeout(2000),
    });
    return (await res.json()).ok;
  } catch { return false; }
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => { const port = srv.address().port; srv.close(() => resolve(port)); });
    srv.on('error', reject);
  });
}

async function startDaemon() {
  const port = await findFreePort();
  const child = spawn(process.execPath, [__filename, '__daemon', String(port), JSON.stringify(CONFIG)], {
    detached: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Daemon startup timeout')), 15000);
    child.stdout.on('data', (data) => { if (data.toString().includes('VP_READY:')) { clearTimeout(timeout); resolve(); } });
    child.stderr.on('data', (data) => { const err = data.toString(); if (err.includes('Error')) { clearTimeout(timeout); reject(new Error(`Daemon error: ${err.trim()}`)); } });
    child.on('exit', (code) => { clearTimeout(timeout); reject(new Error(`Daemon exited with code ${code}`)); });
  });
  child.unref();
  child.stdout.destroy();
  child.stderr.destroy();
  saveSessionInfo({ port, pid: child.pid, sessionName, browser: CONFIG.browser, startedAt: new Date().toISOString() });
  return port;
}

async function getOrStartDaemon() {
  const info = getSessionInfo();
  if (info && info.port) { const alive = await isDaemonAlive(info.port); if (alive) return info.port; clearSession(); }
  return await startDaemon();
}

async function sendCommand(port, action, cmdArgs, screenshot, isFullPage) {
  const res = await fetch(`http://127.0.0.1:${port}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, args: cmdArgs, screenshot: screenshot || null, fullPage: isFullPage || false }),
    signal: AbortSignal.timeout(CONFIG.timeout + 5000),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Unknown daemon error');
  return data;
}

async function main() {
  if (!command) {
    console.log(`Visual Playwright v0.3.0 — Hybrid browser automation for Claude Code

DAEMON ARCHITECTURE: Page context persists across all commands.

Usage: node vp.mjs [--session name] <command> [args] [--screenshot path]

Commands:
  goto <url>              Navigate (SPA-aware)    click <selector>          Click element
  fill <selector> <val>   Fill input              type <text>               Type keys
  select <sel> <val>      Select option           scroll <dir> [px]         Scroll
  wait <selector>         Wait for element        text [selector]           Get text
  title                   Page title              url                       Current URL
  eval <expr>             Run JS (persists!)      html [sel]                innerHTML
  attrs <selector>        Element attributes      screenshot <path>         Screenshot
  close                   Stop daemon             status                    Check daemon

Selectors: CSS | text=Sign In | role=button[name="X"] | button:has-text('X')`);
    process.exit(0);
  }

  if (command === 'close') {
    const info = getSessionInfo();
    if (info?.port) { try { await sendCommand(info.port, 'close', []); } catch {} }
    clearSession();
    console.log(`🔒 Session "${sessionName}" closed.`);
    return;
  }

  if (command === 'status') {
    const info = getSessionInfo();
    if (info?.port && await isDaemonAlive(info.port)) {
      console.log((await sendCommand(info.port, 'status', [])).result);
    } else { console.log(`❌ Session "${sessionName}" is not active.`); }
    return;
  }

  const port = await getOrStartDaemon();
  try {
    const data = await sendCommand(port, command, commandArgsRest, screenshotPath, fullPage);
    if (data.result) console.log(data.result);
    if (data.screenshot) console.log(data.screenshot);
  } catch (err) {
    console.error(`❌ Error: ${err.message}`);
    process.exit(1);
  }
}

main().catch(err => { console.error(`❌ Fatal: ${err.message}`); process.exit(1); });

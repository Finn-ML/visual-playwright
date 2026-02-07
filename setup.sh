#!/bin/bash

# Visual Playwright — Quick Setup
# Run this in your project root to install the skill

set -e

echo "🎭 Setting up Visual Playwright..."

# Check for Node.js
if ! command -v node &> /dev/null; then
  echo "❌ Node.js is required. Install it first."
  exit 1
fi

# Init package.json if needed
if [ ! -f "package.json" ]; then
  echo "📦 Initialising package.json..."
  npm init -y > /dev/null 2>&1
fi

# Ensure type: module for ESM imports
if ! grep -q '"type": "module"' package.json; then
  echo "📝 Adding type: module to package.json..."
  node -e "
    const pkg = JSON.parse(require('fs').readFileSync('package.json', 'utf-8'));
    pkg.type = 'module';
    require('fs').writeFileSync('package.json', JSON.stringify(pkg, null, 2));
  "
fi

# Install Playwright
echo "📥 Installing Playwright..."
npm install -D playwright @playwright/test

# Install browser
echo "🌐 Installing Chromium..."
npx playwright install chromium

# Create scripts dir if needed
mkdir -p scripts

# Copy vp.mjs to scripts/
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ ! -f "scripts/vp.mjs" ]; then
  # Try scripts/ subdir first, then root of skill dir
  if [ -f "$SCRIPT_DIR/scripts/vp.mjs" ]; then
    cp "$SCRIPT_DIR/scripts/vp.mjs" scripts/vp.mjs
  elif [ -f "$SCRIPT_DIR/vp.mjs" ]; then
    cp "$SCRIPT_DIR/vp.mjs" scripts/vp.mjs
  else
    echo "⚠️  Could not find vp.mjs — copy it manually to scripts/vp.mjs"
  fi
  [ -f "scripts/vp.mjs" ] && echo "📄 Copied vp.mjs to scripts/"
fi

# Create shots directory
mkdir -p shots

# Add to .gitignore
if [ -f ".gitignore" ]; then
  grep -q "shots/" .gitignore 2>/dev/null || echo -e "\n# Visual Playwright screenshots\nshots/\n.vp-session*.json" >> .gitignore
else
  echo -e "# Visual Playwright screenshots\nshots/\n.vp-session*.json" > .gitignore
fi

echo ""
echo "✅ Visual Playwright is ready!"
echo ""
echo "Quick start:"
echo "  node scripts/vp.mjs goto \"http://localhost:3000\" --screenshot shots/home.png"
echo ""
echo "Then view shots/home.png to see what Claude sees."

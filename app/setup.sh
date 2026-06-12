#!/bin/bash
# ================================================================
# Brevard Intelligence Platform — Setup Script
# ================================================================
# Run this ONCE on your development machine to:
#   1. Copy PHP app files into the Electron bundle
#   2. Install Electron and electron-builder
#   3. Test the app locally
#
# Usage:
#   chmod +x setup.sh && ./setup.sh
# ================================================================

set -e
APP_DIR="$(cd "$(dirname "$0")" && pwd)"
WWW_DIR="$APP_DIR/www"
APACHE_ROOT="/var/www/html"

echo "================================================"
echo "  Brevard Intelligence Platform — Setup"
echo "================================================"
echo ""

# ── Step 1: Create www directory ─────────────────────────────
echo "[ 1/4 ] Copying PHP app files..."
mkdir -p "$WWW_DIR"

# Copy the three apps
for app in brevard_report brevard brevard_matchmaker; do
    if [ -d "$APACHE_ROOT/$app" ]; then
        echo "  Copying $app..."
        cp -r "$APACHE_ROOT/$app" "$WWW_DIR/"
    else
        echo "  WARNING: $APACHE_ROOT/$app not found — skipping"
    fi
done

# Copy shared db.php include into each app
DB_PHP="$APACHE_ROOT/sarasota/includes/db.php"
if [ -f "$DB_PHP" ]; then
    for app in brevard_report brevard brevard_matchmaker; do
        mkdir -p "$WWW_DIR/$app/includes"
        cp "$DB_PHP" "$WWW_DIR/$app/includes/db.php"
    done
    echo "  db.php copied to all apps"
fi

echo "  Done. $(find "$WWW_DIR" -name "*.php" | wc -l) PHP files bundled."
echo ""

# ── Step 2: Create placeholder icon ──────────────────────────
echo "[ 2/4 ] Creating app icons..."
mkdir -p "$APP_DIR/assets"

# Create a simple SVG icon and convert if possible
cat > "$APP_DIR/assets/icon.svg" << 'SVGEOF'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="40" fill="#060D1A"/>
  <circle cx="128" cy="128" r="90" fill="none" stroke="#2ABFB0" stroke-width="8"/>
  <text x="128" y="148" text-anchor="middle" font-size="80" fill="#2ABFB0">🚀</text>
</svg>
SVGEOF

# Try to convert SVG to PNG using ImageMagick or Inkscape
if command -v convert &>/dev/null; then
    convert -background none "$APP_DIR/assets/icon.svg" -resize 256x256 "$APP_DIR/assets/icon.png" 2>/dev/null
    convert -background none "$APP_DIR/assets/icon.svg" -resize 16x16  "$APP_DIR/assets/tray.png"  2>/dev/null
    echo "  Icons created with ImageMagick"
elif command -v inkscape &>/dev/null; then
    inkscape --export-png="$APP_DIR/assets/icon.png" --export-width=256 "$APP_DIR/assets/icon.svg" 2>/dev/null
    echo "  Icons created with Inkscape"
else
    # Copy a minimal 1x1 PNG as placeholder
    echo "  WARNING: No image converter found. Using placeholder icon."
    echo "  Install ImageMagick (sudo apt install imagemagick) for proper icons."
    # Create minimal valid PNG
    printf '\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00\x00\x01\x01\x00\x05\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82' > "$APP_DIR/assets/icon.png"
    cp "$APP_DIR/assets/icon.png" "$APP_DIR/assets/tray.png"
fi
echo ""

# ── Step 3: Install Node dependencies ────────────────────────
echo "[ 3/4 ] Installing Electron..."
cd "$APP_DIR"
npm install 2>&1 | tail -5
echo ""

# ── Step 4: Test run ─────────────────────────────────────────
echo "[ 4/4 ] Setup complete!"
echo ""
echo "================================================"
echo "  To RUN the app:"
echo "    cd brevard-app && npm start"
echo ""
echo "  To BUILD installers:"
echo "    Linux:   npm run build:linux"
echo "    Windows: npm run build:win   (requires Wine on Linux)"
echo "    macOS:   npm run build:mac   (requires macOS)"
echo "    All:     npm run build:all"
echo ""
echo "  Built installers will be in: brevard-app/dist/"
echo "================================================"

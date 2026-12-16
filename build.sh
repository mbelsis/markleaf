#!/bin/bash
# Builds "Markleaf.app" into ./build; with --install, moves it to /Applications.
# Usage: ./build.sh [--install]
set -euo pipefail
cd "$(dirname "$0")"

APP="build/Markleaf.app"
RES="$APP/Contents/Resources"
WEB="$RES/web"

[ -d node_modules ] || npm install --no-audit --no-fund

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$WEB"

echo "→ Bundling editor"
npx esbuild web/src/main.js --bundle --minify --format=iife --target=safari16 \
  --loader:.woff2=file --loader:.woff=file --loader:.ttf=file \
  --asset-names=fonts/[name] --outfile="$WEB/app.js" --log-level=warning
cp web/index.html web/preview.css web/ui.css "$WEB/"
cp node_modules/mermaid/dist/mermaid.min.js "$WEB/"
cp app/Resources/Guide.md "$RES/"

echo "→ Compiling app"
swiftc -O -swift-version 5 -target "$(uname -m)-apple-macos13.0" -module-name Markleaf \
  app/Sources/*.swift -o "$APP/Contents/MacOS/Markleaf"

KATEX_VERSION=$(node -p "require('katex/package.json').version")
sed "s/__KATEX_VERSION__/$KATEX_VERSION/" app/Info.plist > "$APP/Contents/Info.plist"

if [ ! -f build/AppIcon.icns ]; then
  echo "→ Drawing icon"
  SET=build/AppIcon.iconset
  mkdir -p "$SET"
  swift scripts/make-icon.swift build/icon-1024.png
  for s in 16 32 128 256 512; do
    sips -z $s $s build/icon-1024.png --out "$SET/icon_${s}x${s}.png" >/dev/null
    sips -z $((s * 2)) $((s * 2)) build/icon-1024.png --out "$SET/icon_${s}x${s}@2x.png" >/dev/null
  done
  iconutil -c icns "$SET" -o build/AppIcon.icns
  rm -rf "$SET"
fi
cp build/AppIcon.icns "$RES/AppIcon.icns"

xattr -cr "$APP"
codesign --force --sign - "$APP"
echo "✓ Built $APP"

LSREGISTER=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister

if [ "${1:-}" = "--install" ]; then
  rm -rf "/Applications/Markleaf.app"
  # Move rather than copy, so Spotlight and Launchpad only ever see one Markleaf.
  "$LSREGISTER" -u "$PWD/$APP" >/dev/null 2>&1 || true
  mv "$APP" /Applications/
  echo "✓ Installed to /Applications/Markleaf.app"

  # Register the app with macOS and make it the default for Markdown files.
  "$LSREGISTER" -f "/Applications/Markleaf.app"
  if swift scripts/set-default.swift "/Applications/Markleaf.app"; then
    echo "✓ Markleaf is now the default app for Markdown files"
  else
    echo "! Could not set Markleaf as the default app; see README to do it in Finder"
  fi
fi

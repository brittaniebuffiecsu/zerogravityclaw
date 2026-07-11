#!/bin/bash
set -e

BUILD_TYPE=${1:-public}
ROOT_DIR=$(pwd)
DESKTOP_DIR="$ROOT_DIR/gravityclaw-desktop"
TEMP_BACKEND="$DESKTOP_DIR/temp-backend-build"

echo "=== Building ZeroGravityClaw Desktop App ($BUILD_TYPE) ==="

# 1. Staging directory setup
rm -rf "$TEMP_BACKEND"
mkdir -p "$TEMP_BACKEND"

# 2. Copy backend files
echo "Copying backend files..."
cp -r src "$TEMP_BACKEND/src"
cp package.json "$TEMP_BACKEND/package.json"
cp tsconfig.json "$TEMP_BACKEND/tsconfig.json"

if [ "$BUILD_TYPE" = "personal" ]; then
  if [ -f ".env" ]; then
    echo "Copying .env file for Personal God Mode build..."
    cp .env "$TEMP_BACKEND/.env"
  else
    echo "WARNING: .env not found, building Personal without it."
  fi
fi

# 3. Create build-config.json
echo "{\"buildType\": \"$BUILD_TYPE\"}" > "$TEMP_BACKEND/build-config.json"

# Copy system node binary for the backend to use inside electron
mkdir -p "$TEMP_BACKEND/bin"
cp $(which node) "$TEMP_BACKEND/bin/node"

# 4. Install production dependencies for the backend (shed dev bloat)
echo "Installing backend production dependencies..."
cd "$TEMP_BACKEND"
# Ensure we have tsx for backend execution without the rest of the devDependencies
npm install tsx@latest
npm install --omit=dev
cd "$ROOT_DIR"

# 5. Generate builder.config.json for electron-builder
if [ "$BUILD_TYPE" = "personal" ]; then
  APP_NAME="ZeroGravityClaw-Personal"
  APP_ID="com.gravityclaw.personal"
else
  APP_NAME="ZeroGravityClaw-Desktop"
  APP_ID="com.gravityclaw.desktop"
fi

cat > "$DESKTOP_DIR/builder.config.json" <<EOF
{
  "appId": "$APP_ID",
  "productName": "$APP_NAME",
  "directories": {
    "output": "release"
  },
  "files": [
    "dist/**/*",
    "dist-electron/**/*"
  ],
  "extraResources": [
    {
      "from": "temp-backend-build",
      "to": "backend-app",
      "filter": ["**/*"]
    }
  ],
  "mac": {
    "target": "dir",
    "extendInfo": {
        "NSHighResolutionCapable": true
    }
  }
}
EOF

# 6. Build frontend and Electron app
echo "Building frontend and packaging Electron app..."
cd "$DESKTOP_DIR"
npm run build
npx electron-builder --mac --config builder.config.json

# 7. Move bundle to /Applications
echo "Locating app bundle..."
APP_BUNDLE=$(find "release" -name "$APP_NAME.app" -type d | head -n 1)

if [ -n "$APP_BUNDLE" ] && [ -d "$APP_BUNDLE" ]; then
  echo "Moving $APP_NAME.app to /Applications..."
  # Clean up existing app
  rm -rf "/Applications/$APP_NAME.app"
  cp -r "$APP_BUNDLE" "/Applications/"
  echo "Successfully deployed to /Applications/$APP_NAME.app"
else
  echo "Error: App bundle not found."
  exit 1
fi

# 8. Clean up
echo "Cleaning up..."
rm -rf "$TEMP_BACKEND"
rm "$DESKTOP_DIR/builder.config.json"

echo "=== Build Complete ==="

#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
DIST_DIR="${PROJECT_ROOT}/dist"
BUILD_TYPE="${BUILD_TYPE:-personal}"

case "${BUILD_TYPE}" in
  personal)
    APP_NAME="ZeroGravityClaw-Personal"
    BUNDLE_ID="com.gravityclaw.personal"
    ZIP_NAME="ZeroGravityClaw-Personal-macOS.zip"
    LSUIELEMENT_VALUE="true"
    ;;
  public)
    APP_NAME="ZeroGravityClaw-Public"
    BUNDLE_ID="com.gravityclaw.public"
    ZIP_NAME="ZeroGravityClaw-Public-macOS.zip"
    LSUIELEMENT_VALUE="false"
    ;;
  *)
    echo "Unsupported BUILD_TYPE='${BUILD_TYPE}'. Use 'personal' or 'public'."
    exit 1
    ;;
esac

APP_BUNDLE="${DIST_DIR}/${APP_NAME}.app"
APP_CONTENTS="${APP_BUNDLE}/Contents"
APP_MACOS="${APP_CONTENTS}/MacOS"
EXECUTABLE="${APP_MACOS}/${APP_NAME}"
INFO_PLIST="${APP_CONTENTS}/Info.plist"
START_SCRIPT="${PROJECT_ROOT}/scripts/start-gravityclaw.sh"
NODE_BIN="$(command -v node || true)"
ZIP_OUTPUT="${DIST_DIR}/${ZIP_NAME}"

APP_RESOURCES="${APP_CONTENTS}/Resources"
APP_BIN="${APP_RESOURCES}/bin"
APP_APP="${APP_RESOURCES}/app"

# Clean and create directories
rm -rf "${APP_BUNDLE}"
rm -f "${ZIP_OUTPUT}"
mkdir -p "${APP_MACOS}"
mkdir -p "${APP_BIN}"
mkdir -p "${APP_APP}"

# Copy Node.js binary if available
if [[ -n "${NODE_BIN}" && -x "${NODE_BIN}" ]]; then
  echo "Bundling Node: ${NODE_BIN}"
  cp "${NODE_BIN}" "${APP_BIN}/node"
fi

# Copy project files (excluding massive junk)
echo "Bundling project source..."
if [[ ! -d "${PROJECT_ROOT}/node_modules" ]]; then
  echo "Missing node_modules in ${PROJECT_ROOT}. Run 'npm ci' before building the app bundle."
  exit 1
fi

rsync -a \
  --exclude=".git" \
  --exclude="dist" \
  --exclude=".DS_Store" \
  --exclude=".gemini" \
  --exclude=".agent" \
  --exclude="gravityclaw-desktop/node_modules" \
  --exclude="gravityclaw-desktop/dist" \
  --exclude="gravityclaw-desktop/dist-electron" \
  --exclude=".env" \
  --exclude="data" \
  --exclude="src/tts-server/venv" \
  --exclude="node_modules/.cache" \
  --exclude="__pycache__" \
  --exclude="*.pyc" \
  --exclude="*.pyo" \
  --exclude="*.log" \
  "${PROJECT_ROOT}/" "${APP_APP}/"

# Create the wrapper executable
cat > "${EXECUTABLE}" <<EOF
#!/usr/bin/env bash
set -euo pipefail

# Find bundle paths relative to executable
MACOS_DIR="\$(cd "\$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
CONTENTS_DIR="\$(cd "\${MACOS_DIR}/.." && pwd)"
RESOURCES_DIR="\${CONTENTS_DIR}/Resources"
BUNDLED_NODE="\${RESOURCES_DIR}/bin/node"
BUNDLED_START="\${RESOURCES_DIR}/app/scripts/start-gravityclaw.sh"

export GRAVITYCLAW_NODE_BIN="\${BUNDLED_NODE}"
export BUILD_TYPE="${BUILD_TYPE}"
export GRAVITYCLAW_APP_BUNDLE=1
export GRAVITYCLAW_AUTO_INSTALL_LAUNCH_AGENT=1

if [[ ! -f "\${BUNDLED_NODE}" ]]; then
  /usr/bin/osascript -e 'display alert "ZeroGravityClaw error" message "Bundled Node.js binary not found." as critical'
  exit 1
fi

if [[ ! -x "\${BUNDLED_START}" ]]; then
  /usr/bin/osascript -e 'display alert "ZeroGravityClaw error" message "Bundled start script not found at \${BUNDLED_START}" as critical'
  exit 1
fi

# Execute bundled start script
exec /bin/bash "\${BUNDLED_START}"
EOF

chmod +x "${EXECUTABLE}"

# Create Info.plist
cat > "${INFO_PLIST}" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple Computer//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>${APP_NAME}</string>
  <key>CFBundleDisplayName</key>
  <string>${APP_NAME}</string>
  <key>CFBundleIdentifier</key>
  <string>${BUNDLE_ID}</string>
  <key>CFBundleVersion</key>
  <string>1.0.0</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleExecutable</key>
  <string>${APP_NAME}</string>
  <key>LSUIElement</key>
  <${LSUIELEMENT_VALUE}/>
</dict>
</plist>
EOF

# Produce single downloadable artifact for web distribution
(
  cd "${DIST_DIR}"
  /usr/bin/zip -qry "${ZIP_NAME}" "${APP_NAME}.app"
)

echo "Built portable app bundle:"
echo "${APP_BUNDLE}"
echo "Built downloadable zip:"
echo "${ZIP_OUTPUT}"

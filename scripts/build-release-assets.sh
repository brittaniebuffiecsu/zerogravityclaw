#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
DIST_DIR="${PROJECT_ROOT}/dist"
RELEASES_DIR="${DIST_DIR}/releases"
DATE_UTC="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
SKIP_BUILD="${SKIP_BUILD:-0}"

mkdir -p "${RELEASES_DIR}"

if [[ "${SKIP_BUILD}" != "1" ]]; then
  echo "[1/4] Building personal app artifact..."
  (
    cd "${PROJECT_ROOT}"
    npm run app:build:personal
  )

  echo "[2/4] Building public app artifact..."
  (
    cd "${PROJECT_ROOT}"
    npm run app:build:public
  )
else
  echo "[1/4] SKIP_BUILD=1, reusing existing zip artifacts in dist/."
  echo "[2/4] Skipped app builds."
fi

PERSONAL_ZIP="${DIST_DIR}/ZeroGravityClaw-Personal-macOS.zip"
PUBLIC_ZIP="${DIST_DIR}/ZeroGravityClaw-Public-macOS.zip"

for artifact in "${PERSONAL_ZIP}" "${PUBLIC_ZIP}"; do
  if [[ ! -f "${artifact}" ]]; then
    echo "Missing artifact: ${artifact}"
    exit 1
  fi
done

cp -f "${PERSONAL_ZIP}" "${RELEASES_DIR}/"
cp -f "${PUBLIC_ZIP}" "${RELEASES_DIR}/"

# ... exists in original script until line 41

mkdir -p "${RELEASES_DIR}/internal"
mkdir -p "${RELEASES_DIR}/public"

cp -f "${PERSONAL_ZIP}" "${RELEASES_DIR}/internal/"
cp -f "${PUBLIC_ZIP}" "${RELEASES_DIR}/public/"

echo "[3/4] Generating checksums..."
(
  cd "${RELEASES_DIR}/internal"
  /usr/bin/shasum -a 256 ZeroGravityClaw-Personal-macOS.zip > checksums.txt
)
(
  cd "${RELEASES_DIR}/public"
  /usr/bin/shasum -a 256 ZeroGravityClaw-Public-macOS.zip > checksums.txt
)

# Generating release-manifest.json in the root for metadata
cat > "${RELEASES_DIR}/release-manifest.json" <<JSON
{
  "generatedAt": "${DATE_UTC}",
  "internal": {
    "file": "internal/ZeroGravityClaw-Personal-macOS.zip",
    "sha256": "$(grep 'ZeroGravityClaw-Personal-macOS.zip' "${RELEASES_DIR}/internal/checksums.txt" | awk '{print $1}')"
  },
  "public": {
    "file": "public/ZeroGravityClaw-Public-macOS.zip",
    "sha256": "$(grep 'ZeroGravityClaw-Public-macOS.zip' "${RELEASES_DIR}/public/checksums.txt" | awk '{print $1}')"
  }
}
JSON

# Create Internal Download Page
cat > "${RELEASES_DIR}/internal/index.html" <<'HTML'
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ZGC Internal Download</title>
    <style>
      :root { color-scheme: dark; }
      body { margin: 0; font-family: Inter, sans-serif; background: #090a12; color: #f5f7ff; display: grid; place-items: center; min-height: 100vh; }
      .shell { width: min(440px, 92vw); background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 40px; text-align: center; }
      .btn { display: inline-block; margin-top: 20px; text-decoration: none; color: #000; background: #fff; border-radius: 12px; padding: 14px 24px; font-weight: 700; }
      h1 { font-weight: 800; letter-spacing: -0.02em; }
    </style>
  </head>
  <body>
    <div class="shell">
      <h1>Personal Build</h1>
      <p>God Mode enabled. Direct distribution only.</p>
      <a class="btn" href="./ZeroGravityClaw-Personal-macOS.zip" download>Download .zip</a>
    </div>
  </body>
</html>
HTML

# Create Public Download Page in the root
cat > "${RELEASES_DIR}/index.html" <<'HTML'
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ZeroGravityClaw Public Release</title>
    <style>
      :root { color-scheme: dark; }
      body { margin: 0; font-family: Inter, sans-serif; background: radial-gradient(circle at top, #2a1140, #090a12 60%); color: #f5f7ff; display: grid; place-items: center; min-height: 100vh; }
      .shell { width: min(600px, 92vw); background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 24px; padding: 48px; text-align: center; backdrop-filter: blur(20px); }
      .btn { display: inline-block; margin-top: 24px; text-decoration: none; color: #fff; background: linear-gradient(135deg, #d44df0, #f3a646); border-radius: 14px; padding: 16px 32px; font-weight: 800; box-shadow: 0 10px 20px rgba(0,0,0,0.3); }
      h1 { font-size: 2.4rem; font-weight: 900; }
      p { color: #a0a8d0; line-height: 1.6; }
    </style>
  </head>
  <body>
    <div class="shell">
      <h1>ZGC Public Beta</h1>
      <p>Experience the next generation of AI operations. This build is the official App Store release candidate.</p>
      <a class="btn" href="./public/ZeroGravityClaw-Public-macOS.zip" download>Get ZeroGravityClaw</a>
    </div>
  </body>
</html>
HTML

echo "[4/4] Multi-tier release assets ready: ${RELEASES_DIR}"
echo "Public entry: ${RELEASES_DIR}/index.html"
echo "Internal entry: ${RELEASES_DIR}/internal/index.html"

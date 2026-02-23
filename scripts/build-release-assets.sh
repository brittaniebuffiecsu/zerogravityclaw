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

echo "[3/4] Generating checksums..."
(
  cd "${RELEASES_DIR}"
  /usr/bin/shasum -a 256 ZeroGravityClaw-Personal-macOS.zip ZeroGravityClaw-Public-macOS.zip > checksums.txt
)

PERSONAL_SHA="$(grep 'ZeroGravityClaw-Personal-macOS.zip' "${RELEASES_DIR}/checksums.txt" | awk '{print $1}')"
PUBLIC_SHA="$(grep 'ZeroGravityClaw-Public-macOS.zip' "${RELEASES_DIR}/checksums.txt" | awk '{print $1}')"

cat > "${RELEASES_DIR}/release-manifest.json" <<JSON
{
  "generatedAt": "${DATE_UTC}",
  "artifacts": [
    {
      "channel": "personal",
      "file": "ZeroGravityClaw-Personal-macOS.zip",
      "sha256": "${PERSONAL_SHA}"
    },
    {
      "channel": "public",
      "file": "ZeroGravityClaw-Public-macOS.zip",
      "sha256": "${PUBLIC_SHA}"
    }
  ]
}
JSON

cat > "${RELEASES_DIR}/index.html" <<'HTML'
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ZeroGravityClaw Downloads</title>
    <style>
      :root { color-scheme: dark; }
      body {
        margin: 0;
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: radial-gradient(circle at top, #2a1140, #090a12 55%);
        color: #f5f7ff;
        min-height: 100vh;
        display: grid;
        place-items: center;
      }
      .shell {
        width: min(840px, 92vw);
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 18px;
        padding: 24px;
        backdrop-filter: blur(14px);
      }
      h1 { margin: 0 0 10px; font-size: 1.6rem; }
      p { color: #c3c8df; }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 12px;
        margin-top: 18px;
      }
      .card {
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 14px;
        padding: 16px;
        background: rgba(6, 8, 16, 0.5);
      }
      .btn {
        display: inline-block;
        margin-top: 10px;
        text-decoration: none;
        color: #fff;
        background: linear-gradient(135deg, #d44df0, #f3a646);
        border-radius: 10px;
        padding: 10px 14px;
        font-weight: 600;
      }
      code {
        display: block;
        margin-top: 8px;
        font-size: 0.75rem;
        color: #9fa8d0;
        overflow-wrap: anywhere;
      }
    </style>
  </head>
  <body>
    <main class="shell">
      <h1>ZeroGravityClaw Downloads</h1>
      <p>
        Pick your distribution channel. "Personal" is your private build. "Public" is your store-style build candidate.
      </p>

      <section class="grid">
        <article class="card">
          <h2>Personal Build</h2>
          <p>Private direct-download release for your own usage and trusted users.</p>
          <a class="btn" href="./ZeroGravityClaw-Personal-macOS.zip" download>Download Personal (.zip)</a>
          <code>SHA256: see checksums.txt</code>
        </article>

        <article class="card">
          <h2>Public Build</h2>
          <p>Pre-App-Store candidate for broad distribution and external testing.</p>
          <a class="btn" href="./ZeroGravityClaw-Public-macOS.zip" download>Download Public (.zip)</a>
          <code>SHA256: see checksums.txt</code>
        </article>
      </section>
    </main>
  </body>
</html>
HTML

echo "[4/4] Release assets ready: ${RELEASES_DIR}"
echo "Open ${RELEASES_DIR}/index.html locally or upload this folder to free static hosting."

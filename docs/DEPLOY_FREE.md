# Zero-Cost Launch Guide (Personal + Public Channels)

This workspace now supports a **two-channel release flow** with no paid infrastructure:

- **Personal channel** → direct download for you / trusted users.
- **Public channel** → pre-App-Store candidate build for external testing.

---

## 1) One-time local setup

```bash
npm ci
cp .env.example .env
```

Fill your required values in `.env` (at minimum: Telegram token, Groq key, allowed user IDs).

---

## 2) Build both downloadable apps

```bash
npm run app:build:all
```

This creates:

- `dist/ZeroGravityClaw-Personal-macOS.zip`
- `dist/ZeroGravityClaw-Public-macOS.zip`
- `dist/releases/index.html`
- `dist/releases/checksums.txt`
- `dist/releases/release-manifest.json`

If you need to keep `.app` bundles too (for local inspection), run:

```bash
npm run app:build:all:keep-apps
```

---

## 3) Preview your download website locally

```bash
npm run app:release:serve
```

Open: `http://localhost:8080`

---

## 4) Publish for free (recommended)

Upload the **contents of `dist/releases/`** to any free static host:

- **Cloudflare Pages (free)**
- **GitHub Pages (free)**
- **Netlify free tier**

No backend required for the download page itself.

---

## 5) Keep backend self-sustaining on your Mac

Install launch agent so backend auto-starts on login:

```bash
npm run app:launchd:install
```

Useful commands:

```bash
npm run app:launchd:remove
bash scripts/install-launch-agent.sh --status
npm run app:status
```

---

## 5.5) Low-disk-space rescue

If packaging fails with **"No space left on device"**, clean artifacts and rebuild:

```bash
npm run app:release:clean
npm run app:build:all
```

---

## 6) Channel strategy (what to ship where)

### Personal Channel

- Use: `ZeroGravityClaw-Personal-macOS.zip`
- Distribution: private URL from your static site.
- Purpose: your own daily driver.

### Public Channel

- Use: `ZeroGravityClaw-Public-macOS.zip`
- Distribution: public URL for testers.
- Purpose: stabilize before App Store packaging/signing/notarization.

---

## 7) App Store reality check (important)

Mac App Store release eventually requires:

- Apple Developer Program membership (paid by Apple)
- code signing + notarization / App Store Connect workflow

Until then, your **fully free path** is:

1. host public zip on free static hosting,
2. gather feedback,
3. prepare App Store submission later.

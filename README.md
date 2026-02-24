# GravityClaw

## One-click launch (Cloudflare, no password page)

1. In Terminal:
```bash
npm run app:one-click
```
2. The script will:
- start the app on `http://localhost:3333`
- create a Cloudflare quick tunnel (`*.trycloudflare.com`)
- save URL to `tunnel.txt`
- copy URL to clipboard automatically

## Copy the last generated URL again

```bash
npm run app:one-click:copy
```

## Finder double-click launcher

Use `Launch-ZGC.command` from this folder. It now uses Loki/UI mode:
- Cloudflare only (no `loca.lt` password interstitial)
- Telegram bot disabled for lighter UI editing startup

## Stop / status

```bash
npm run app:stop
npm run app:status
```

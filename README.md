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

## Remote access token (required for tunnels)

The dashboard controls terminals, macros and stored provider keys, so it only
serves requests that come straight from the host machine. To use the tunnel URL
set a token first:

```bash
export GRAVITY_DASHBOARD_TOKEN="$(openssl rand -hex 24)"
npm run app:one-click
```

Then open `https://<your-tunnel>.trycloudflare.com/?token=<token>` once — the
token is stored in a session cookie. API clients can instead send
`Authorization: Bearer <token>` or `x-gravity-token: <token>`.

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

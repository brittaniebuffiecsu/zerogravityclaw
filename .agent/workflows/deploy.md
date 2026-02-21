---
description: Deploy Gravity Claw to Railway (pause → test → deploy → verify)
---

# Deploy to Railway

Follow these steps to deploy Gravity Claw to Railway.

// turbo-all

## 1. Pause the live Railway service

This prevents two bot instances from fighting over Telegram messages.

```bash
railway down
```

## 2. Type-check before deploying

```bash
npx tsc --noEmit
```

If there are errors, fix them before continuing.

## 3. Deploy to Railway

```bash
railway up --detach
```

Wait ~60–90 seconds for the build to finish.

## 4. Verify the deployment

```bash
railway logs --lines 40
```

Look for these success indicators:

- `🪐 GRAVITY CLAW v1.0.0`
- `Bot: @BGravityclaw_bot`
- `🟢 Listening for messages via long-polling…`
- `🎨 Dashboard:`
- No crash traces or unhandled errors

## 5. Confirm the bot responds

Send a test message to @BGravityclaw_bot on Telegram and confirm it responds.

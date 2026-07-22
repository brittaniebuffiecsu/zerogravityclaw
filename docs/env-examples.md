Environment examples for ZeroZeroGravityClaw

1) .env.local.example (developer)

# Primary LLM
OPENAI_API_KEY=your-openai-key
LLM_MODEL=gpt-4o-mini

# Telegram
TELEGRAM_BOT_TOKEN=your-telegram-token
ALLOWED_USER_IDS=123456789

# Dashboard
DASHBOARD_PUBLIC_URL=http://localhost:3333

# Mac optimization
GRAVITYCLAW_LOW_MEMORY_BOOT_MB=1024
GRAVITYCLAW_DISABLE_TELEGRAM=0

2) .env.ci.example (CI)

OPENAI_API_KEY=${{ secrets.OPENAI_API_KEY }}
LLM_MODEL=gpt-4o-mini
TELEGRAM_BOT_TOKEN=${{ secrets.TELEGRAM_BOT_TOKEN }}
SCHEDULER_ENABLED=false

3) .env.mac-builder.example (mac build environment)

# Keys
OPENAI_API_KEY=your-openai-key
GROQ_API_KEY=your-groq-key

# Build flags
KEEP_APP_BUNDLE=1
BUILD_TYPE=personal

# mac packaging
MAC_SIGNING_IDENTITY=Developer ID Application: Your Name (TEAMID)
MAC_NOTARIZE=true

Notes:
- Never commit real keys to the repo. Use CI secrets or local env files that are in .gitignore.

# Free Developer Resources, Tools, Services, and Free/Unlimited APIs

Last updated: February 24, 2026

## 1) Free resources, tools, and services for developers

- GitHub Free: https://github.com/pricing  
  Includes free repositories and CI/CD usage limits.

- GitLab Free: https://about.gitlab.com/pricing  
  Includes source control, CI/CD, and free monthly compute/storage limits.

- Cloudflare Workers Free: https://developers.cloudflare.com/workers/platform/limits/  
  Free edge/serverless runtime with usage quotas.

- Netlify Free: https://www.netlify.com/pricing/  
  Free static hosting, deploy previews, and free-tier usage limits.

- Vercel Hobby: https://vercel.com/docs/plans/hobby  
  Free personal deployment tier with defined limits.

- Supabase Free: https://supabase.com/docs/guides/platform/billing-on-supabase  
  Free projects with quotas for database, storage, and functions.

- Neon Free: https://neon.com/pricing  
  Free serverless Postgres tier with usage limits.

- MongoDB Atlas M0: https://www.mongodb.com/docs/atlas/cluster-tier/  
  Free shared cluster tier.

- Sentry Developer (Free): https://sentry.io/pricing/  
  Free error monitoring/tracing tier.

- Firebase Spark: https://firebase.google.com/pricing  
  No-cost plan with product-specific quotas.

- Google Cloud Free Program: https://docs.cloud.google.com/free/docs/free-cloud-features  
  Includes trial credits and always-free products.

- AWS Free Tier: https://aws.amazon.com/free/  
  Free tier options with service-specific limits and timelines.

- Oracle Cloud Always Free: https://docs.oracle.com/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm  
  Always-free compute/database/storage resources.

## 2) Free APIs with explicit unlimited / no-rate-limit claims

- ipify (IP address API): https://www.ipify.org/  
  Publicly states usage without limit.

- Nager.Date (Public Holiday API): https://date.nager.at/Api  
  Publicly states no rate limit.

- PokéAPI (REST): https://pokeapi.co/docs/v2  
  Public docs note REST rate limiting was removed (fair-use still applies).

## 3) Important note on "free unlimited APIs"

- Fully unlimited + guaranteed free APIs are rare.
- Many free APIs still enforce fair-use, anti-abuse, or infrastructure protections.
- For high or unlimited workloads, prefer self-hostable/open-source APIs when available.

## 4) Quick selection guide (practical default stack)

- Hosting: Netlify Free or Vercel Hobby
- Backend/DB: Supabase Free or Neon + your own API layer
- Monitoring: Sentry Free
- Edge/API Gateway: Cloudflare Workers Free
- Source control/CI: GitHub Free

This combination is commonly enough for MVPs and early production testing at zero cost.

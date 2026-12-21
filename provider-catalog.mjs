export const PROVIDERS = Object.freeze([
  {
    "id": "cloudflare",
    "name": "Cloudflare Workers AI",
    "state": "pilot",
    "detail": "GPT-OSS 20B on the existing private Tumlio pilot.",
    "url": "https://developers.cloudflare.com/workers-ai/"
  },
  {
    "id": "groq",
    "name": "GroqCloud",
    "state": "setup",
    "detail": "First independent backup. Needs a Wholewren project and approved model access.",
    "url": "https://console.groq.com/"
  },
  {
    "id": "openrouter",
    "name": "OpenRouter",
    "state": "setup",
    "detail": "Choose an approved free route or connect an OpenRouter account when supported.",
    "url": "https://openrouter.ai/docs/use-cases/oauth-pkce"
  },
  {
    "id": "vercel",
    "name": "Vercel AI Gateway",
    "state": "evaluation",
    "detail": "Selected models have evaluation credit. Commercial terms still need confirmation.",
    "url": "https://vercel.com/docs/ai-gateway/pricing"
  },
  {
    "id": "claude",
    "name": "Claude",
    "state": "business",
    "detail": "Optional Linked Billing for eligible Claude API organizations. Claude Pro does not fund this connection.",
    "url": "https://platform.claude.com/docs/en/manage-claude/oauth-apps/linked-billing"
  },
  {
    "id": "gemini",
    "name": "Gemini on Google Cloud",
    "state": "billing",
    "detail": "Uses a Google Cloud project and its credits or billing, not a Gemini subscription.",
    "url": "https://cloud.google.com/model-garden/pricing"
  },
  {
    "id": "fireworks",
    "name": "Fireworks AI",
    "state": "billing",
    "detail": "Paid hosted model backup. No billing enabled.",
    "url": "https://fireworks.ai/pricing"
  },
  {
    "id": "together",
    "name": "Together AI",
    "state": "billing",
    "detail": "Paid serverless models. No billing enabled.",
    "url": "https://www.together.ai/pricing"
  },
  {
    "id": "mistral",
    "name": "Mistral AI Studio",
    "state": "billing",
    "detail": "Current Free mode does not include API inference.",
    "url": "https://docs.mistral.ai/admin/billing-usage/usage-limits"
  },
  {
    "id": "huggingface",
    "name": "Hugging Face",
    "state": "billing",
    "detail": "Requires eligible paid plan credits or purchased inference credits.",
    "url": "https://huggingface.co/docs/inference-providers/en/pricing"
  },
  {
    "id": "scaleway",
    "name": "Scaleway",
    "state": "evaluation",
    "detail": "Starter tokens are limited. Keep off until billing controls are reviewed.",
    "url": "https://www.scaleway.com/en/generative-apis/"
  },
  {
    "id": "pollinations",
    "name": "Pollinations",
    "state": "evaluation",
    "detail": "Evaluate with fictional prompts only until routing and data terms are reviewed.",
    "url": "https://gen.pollinations.ai/docs/tag/text"
  }
].map(Object.freeze));

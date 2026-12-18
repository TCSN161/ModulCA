# Telegram bot (pilot, 17 Dec 2026)

A free Telegram bot that answers visitors with the existing AI consultant, as a cheap test before WhatsApp Business.

## Code

| File | What |
|---|---|
| `src/app/api/telegram/webhook/route.ts` | Webhook. Checks `X-Telegram-Bot-Api-Secret-Token`, returns the reply in the response body (no token needed to reply). |
| `src/features/telegram/bot.ts` | Commands, limits, consultant call, `/oferta` lead. |
| `src/features/telegram/texts.ts` | Bot texts in RO + EN + NL, language detection. |
| `src/app/api/consultant/engine.ts` | Prompts + RAG shared with the web consultant. |
| `scripts/telegram-set-webhook.mjs` | `setWebhook` + command list (`--info`, `--delete`). |

## Rules

- Every chat is a guest: free consultant prompt, one question at a time, no chat history stored.
- Model: Claude Haiku first, then the free pool (Groq, Pollinations), then the local knowledge base. Never Sonnet.
- Limits (quota counters in Supabase, memory fallback): 20 messages per chat per day, 300 per day for the whole bot.
  The per-account € budget does not cover guests, so the total daily cap is the budget guard (~$0.30/day at most with Haiku).
- `CONSULTANT_DISABLE_ANTHROPIC=1` also switches the bot to the free pool.
- `/oferta` asks for name + phone with a Telegram "force reply" (no state kept) and saves a lead through the existing
  lead path (`leads` table, `kind=feedback`, `page=/telegram`, email "Cerere de ofertă din Telegram"). Max 2 per chat per day.
- Group chats are ignored.

## Environment variables (Vercel, Production)

| Name | Value |
|---|---|
| `TELEGRAM_BOT_TOKEN` | From @BotFather. Only the setup script uses it. |
| `TELEGRAM_WEBHOOK_SECRET` | Long random string (16-256 chars: letters, digits, `_`, `-`). Empty = bot off (503). |
| `TELEGRAM_DAILY_PER_CHAT` | Optional, default 20. |
| `TELEGRAM_DAILY_TOTAL` | Optional, default 300. |

## Setup

1. @BotFather → `/newbot` → copy the token.
2. Vercel → Settings → Environment Variables: add `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET`, then redeploy.
3. Put the same two values in `.env.local` and run `node scripts/telegram-set-webhook.mjs`.
4. Check with `node scripts/telegram-set-webhook.mjs --info`.

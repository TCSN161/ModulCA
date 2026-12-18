#!/usr/bin/env node
/**
 * Connect the Telegram bot to the site (once, and again if the secret or the domain changes).
 *
 *   TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... node scripts/telegram-set-webhook.mjs
 *   node scripts/telegram-set-webhook.mjs --info     # show the current webhook
 *   node scripts/telegram-set-webhook.mjs --delete   # disconnect the bot
 *
 * Reads the two values from the environment (or .env.local), never from arguments, so they
 * do not land in the shell history. Prints neither of them.
 * Optional: TELEGRAM_WEBHOOK_URL (default https://www.modulca.eu/api/telegram/webhook).
 */
import { readFileSync, existsSync } from "node:fs";

function loadEnvLocal() {
  if (!existsSync(".env.local")) return;
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(TELEGRAM_[A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
loadEnvLocal();

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const url = process.env.TELEGRAM_WEBHOOK_URL || "https://www.modulca.eu/api/telegram/webhook";
const mode = process.argv.includes("--info") ? "info" : process.argv.includes("--delete") ? "delete" : "set";

if (!token) {
  console.error("Missing TELEGRAM_BOT_TOKEN (from @BotFather).");
  process.exit(1);
}
const api = (method, body) =>
  fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  }).then((r) => r.json());

if (mode === "info") {
  const r = await api("getWebhookInfo");
  const { url: u, pending_update_count, last_error_message, last_error_date } = r.result ?? {};
  console.log({ ok: r.ok, url: u, pending_update_count, last_error_message, last_error_date });
} else if (mode === "delete") {
  console.log(await api("deleteWebhook", { drop_pending_updates: true }));
} else {
  if (!secret || !/^[A-Za-z0-9_-]{16,256}$/.test(secret)) {
    console.error("TELEGRAM_WEBHOOK_SECRET must be 16-256 characters: letters, digits, _ or -.");
    process.exit(1);
  }
  const set = await api("setWebhook", {
    url,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
    max_connections: 10,
  });
  console.log("setWebhook:", set.ok ? "ok" : set.description);
  const cmds = [
    { command: "start", description: "Start" },
    { command: "oferta", description: "Ofertă / Quote / Offerte" },
  ];
  const c = await api("setMyCommands", { commands: cmds });
  console.log("setMyCommands:", c.ok ? "ok" : c.description);
  if (!set.ok) process.exit(1);
}

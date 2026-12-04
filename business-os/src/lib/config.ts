// Integration settings: environment variable first, then the value saved in Admin → Integrations
// (app_settings, AES-256-GCM encrypted with a key derived from AUTH_SECRET). Cached for 30 s.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { prisma } from './prisma';

export type ConfigKey = (typeof CONFIG_FIELDS)[number]['key'];
export const CONFIG_FIELDS = [
  { key: 'ANTHROPIC_API_KEY', label: 'Anthropic API key', group: 'AI', secret: true, help: 'console.anthropic.com → API keys' },
  { key: 'ANTHROPIC_MODEL', label: 'Model (chat + inbox)', group: 'AI', secret: false, help: 'default claude-haiku-5-5' },
  { key: 'ANTHROPIC_MODEL_COMPLEX', label: 'Model (gobhir chinta + weekly jobs)', group: 'AI', secret: false, help: 'default claude-opus-5-5' },
  { key: 'AI_JOBS', label: 'Weekly AI jobs (on/off)', group: 'AI', secret: false, help: 'on = growth plan, competitor research, loan plan, learning nudge' },
  { key: 'OPENAI_API_KEY', label: 'OpenAI (ChatGPT) API key', group: 'AI models (Universal Chat)', secret: true, help: 'platform.openai.com → API keys' },
  { key: 'DEEPSEEK_API_KEY', label: 'DeepSeek API key', group: 'AI models (Universal Chat)', secret: true, help: 'platform.deepseek.com → API keys' },
  { key: 'GEMINI_API_KEY', label: 'Google Gemini API key', group: 'AI models (Universal Chat)', secret: true, help: 'aistudio.google.com → Get API key' },
  { key: 'XAI_API_KEY', label: 'xAI (Grok) API key', group: 'AI models (Universal Chat)', secret: true, help: 'console.x.ai → API keys' },
  { key: 'META_MODEL_API_KEY', label: 'Meta Muse (Muse Spark) API key', group: 'AI models (Universal Chat)', secret: true, help: 'dev.meta.ai → Meta Model API → API keys (public preview)' },
  { key: 'OPENROUTER_API_KEY', label: 'OpenRouter API key (onek model ek key e)', group: 'AI models (Universal Chat)', secret: true, help: 'openrouter.ai → Keys' },
  { key: 'RAKAZO_URL', label: 'Bot server address (Rakazo)', group: 'AI bots (Rakazo)', secret: false, help: 'default https://bots.easyfounder.si' },
  { key: 'RAKAZO_API_KEY', label: 'Bot server API key', group: 'AI bots (Rakazo)', secret: true, help: 'bots.easyfounder.si → Settings → API keys → Create key (shown once)' },
  { key: 'RAKAZO_BRAIN_BOT', label: 'Brain bot name (controls teams)', group: 'AI bots (Rakazo)', secret: false, help: 'default Brain' },
  { key: 'HOSTINGER_API_TOKEN', label: 'Hostinger API token (VPS CPU/RAM/disk)', group: 'Hostinger VPS', secret: true, help: 'hPanel → VPS → API (left menu) → Generate token' },
  { key: 'HOSTINGER_VM_ID', label: 'VPS id (optional)', group: 'Hostinger VPS', secret: false, help: 'faka rakhle 189.31.42.82 IP er VPS nijei khuje nebe' },
  { key: 'N8N_URL', label: 'n8n address', group: 'n8n (automations)', secret: false, help: 'default https://n8n.easyfounder.si' },
  { key: 'WHATSAPP_PROVIDER', label: 'Daily Brief WhatsApp: callmebot ba cloud', group: 'WhatsApp (Daily Brief)', secret: false, help: 'callmebot = nijer number e free (5 min setup). cloud = Meta WhatsApp Cloud API (business number + template lage)' },
  { key: 'WHATSAPP_TO', label: 'Kon number e jabe (country code shoho)', group: 'WhatsApp (Daily Brief)', secret: false, help: 'jemon 8801XXXXXXXXX — + ar space chara' },
  { key: 'CALLMEBOT_APIKEY', label: 'CallMeBot API key', group: 'WhatsApp (Daily Brief)', secret: true, help: 'callmebot.com/blog/free-api-whatsapp-messages → oikhane dewa bot number ke WhatsApp e "I allow callmebot to send me messages" pathan, reply e key ashbe' },
  { key: 'WHATSAPP_TOKEN', label: 'WhatsApp Cloud API token (cloud hole)', group: 'WhatsApp (Daily Brief)', secret: true, help: 'Meta Business → System user token, whatsapp_business_messaging permission' },
  { key: 'WHATSAPP_PHONE_ID', label: 'WhatsApp phone number ID (cloud hole)', group: 'WhatsApp (Daily Brief)', secret: false, help: 'developers.facebook.com → WhatsApp → API setup → Phone number ID' },
  { key: 'WHATSAPP_TEMPLATE', label: 'Template name (cloud, 24 ghonta par hole)', group: 'WhatsApp (Daily Brief)', secret: false, help: 'approved template (kono variable chara), jemon daily_brief_ready; language en' },
  { key: 'SOCIAL_ALERT_WEBHOOK', label: 'Social alert webhook (n8n)', group: 'n8n (automations)', secret: true, help: 'n8n e "EasyFounder social alerts" workflow er Production webhook URL — post fail, account disconnect hole ekhane jabe' },
  { key: 'N8N_API_KEY', label: 'n8n API key', group: 'n8n (automations)', secret: true, help: 'n8n → Settings → n8n API → Create an API key' },
  { key: 'WEBSITE_URL', label: 'Prothom website (AI porbe)', group: 'AI knowledge', secret: false, help: 'https://… — AI customer er proshner uttor ei site theke dey; protidin nijei abar pore' },
  { key: 'WEBSITE_URL_2', label: 'Second website / shop (shob product, variation, dam)', group: 'AI knowledge', secret: false, help: 'https://… — product, variation ar dam ekhan theke nijei sync hoy' },
  { key: 'META_APP_ID', label: 'Meta App ID (one-click social connect er jonno)', group: 'Meta (InboxPilot)', secret: false, help: 'Meta app → Settings → Basic → App ID; app secret nichei ache' },
  { key: 'META_PAGE_ID', label: 'Facebook Page ID', group: 'Meta (InboxPilot)', secret: false, help: 'Kids Care BD page' },
  { key: 'META_PAGE_TOKEN', label: 'Page access token', group: 'Meta (InboxPilot)', secret: true, help: 'Meta app → Messenger → Access tokens' },
  { key: 'META_APP_SECRET', label: 'App secret', group: 'Meta (InboxPilot)', secret: true, help: 'Meta app → Settings → Basic' },
  { key: 'META_VERIFY_TOKEN', label: 'Webhook verify token', group: 'Meta (InboxPilot)', secret: false, help: 'same text in Meta app → Webhooks' },
  { key: 'META_ADS_TOKEN', label: 'Ads token (ads_read, free Supermetrics bikolpo)', group: 'Meta (InboxPilot)', secret: true, help: 'Business Settings → System users → Generate token' },
  { key: 'META_ADS_TOKEN_2', label: 'Ads token 2 (onno business portfolio er ad account er jonno)', group: 'Meta (InboxPilot)', secret: true, help: 'Prothom token diye je ad account pora jay na (onno portfolio), segulo ei token diye try hobe — Business Settings → System users → Generate token (ads_read)' },
  { key: 'META_SOCIAL_TOKEN', label: 'Social media token (post + insights; faka = Ads token use hobe)', group: 'Meta (InboxPilot)', secret: true, help: 'System user token: pages_manage_posts, pages_read_engagement, read_insights, instagram_basic, instagram_content_publish, instagram_manage_insights' },
  { key: 'YOUTUBE_CLIENT_ID', label: 'YouTube (Google) OAuth client ID', group: 'YouTube + TikTok', secret: false, help: 'Google Cloud → APIs & Services → Credentials → OAuth client (Web)' },
  { key: 'YOUTUBE_CLIENT_SECRET', label: 'YouTube (Google) OAuth client secret', group: 'YouTube + TikTok', secret: true, help: 'same OAuth client' },
  { key: 'TIKTOK_CLIENT_KEY', label: 'TikTok client key', group: 'YouTube + TikTok', secret: false, help: 'developers.tiktok.com → your app → Credentials' },
  { key: 'TIKTOK_CLIENT_SECRET', label: 'TikTok client secret', group: 'YouTube + TikTok', secret: true, help: 'same app' },
  { key: 'PINTEREST_APP_ID', label: 'Pinterest App ID', group: 'Pinterest', secret: false, help: 'developers.pinterest.com → your app → App ID' },
  { key: 'PINTEREST_APP_SECRET', label: 'Pinterest App secret', group: 'Pinterest', secret: true, help: 'same app → App secret' },
  { key: 'LINKEDIN_CLIENT_ID', label: 'LinkedIn Client ID', group: 'LinkedIn', secret: false, help: 'linkedin.com/developers → your app → Auth → Client ID' },
  { key: 'LINKEDIN_CLIENT_SECRET', label: 'LinkedIn Client secret', group: 'LinkedIn', secret: true, help: 'same app → Auth → Client secret' },
  { key: 'TWITTER_CLIENT_ID', label: 'X (Twitter) OAuth 2.0 Client ID', group: 'X (Twitter)', secret: false, help: 'developer.x.com → your app → Keys and tokens → OAuth 2.0 Client ID' },
  { key: 'TWITTER_CLIENT_SECRET', label: 'X (Twitter) OAuth 2.0 Client Secret', group: 'X (Twitter)', secret: true, help: 'same app → OAuth 2.0 Client Secret (User authentication settings e OAuth 2.0 on korte hobe)' },
  { key: 'NUPORT_API_KEY', label: 'Nuport API key', group: 'Nuport', secret: true, help: 'Kids Care orders' },
  { key: 'NUPORT_START_SO', label: 'First run: last SO number already counted', group: 'Nuport', secret: false, help: 'e.g. 12345 (only used once)' },
  { key: 'SHEETS_PUSH_ENABLED', label: 'Accept pushes from the Google Apps Script', group: 'Google Sheets', secret: false, help: 'on/off (default on)' },
  { key: 'GOOGLE_SERVICE_ACCOUNT_JSON', label: 'Service account JSON (optional)', group: 'Google Sheets', secret: true, help: 'only if not using the Apps Script push' },
  { key: 'KC_SHEET_CALL_LIVE', label: 'Call System sheet id', group: 'Google Sheets', secret: false, help: '' },
  { key: 'KC_SHEET_CALL_LIVE_GID', label: 'Live_Dashboard tab gid', group: 'Google Sheets', secret: false, help: '' },
  { key: 'KC_SHEET_UPSALES', label: 'Up-sales tracker sheet id', group: 'Google Sheets', secret: false, help: '' },
  { key: 'KC_SHEET_DAILY', label: 'Daily report sheet id', group: 'Google Sheets', secret: false, help: '' },
  { key: 'KC_SHEET_V6', label: 'Old Call System v6 sheet id', group: 'Google Sheets', secret: false, help: '' },
  { key: 'KC_SHEET_UPS_OLD', label: 'Old Up-sales tracker sheet id', group: 'Google Sheets', secret: false, help: '' },
  { key: 'MAKE_API_TOKEN', label: 'Make.com API token (operation limit dekhte)', group: 'Make.com', secret: true, help: 'Make -> Profile -> API access -> Add token' },
  { key: 'MAKE_ZONE', label: 'Make zone', group: 'Make.com', secret: false, help: 'default us2.make.com' },
  { key: 'SUPERMETRICS_API_KEY', label: 'Supermetrics API key', group: 'Other', secret: true, help: 'FB ads / page data' },
] as const;
const KEYS = new Set<string>(CONFIG_FIELDS.map((f) => f.key));

const encKey = () => createHash('sha256').update('bos-settings:' + (process.env.AUTH_SECRET || process.env.SESSION_SECRET || '')).digest();
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', encKey(), iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return 'v1:' + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
export function decrypt(stored: string): string | null {
  try {
    const raw = Buffer.from(stored.slice(3), 'base64');
    const d = createDecipheriv('aes-256-gcm', encKey(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
  } catch { return null; }
}

/**
 * Env value with any trailing "# comment" removed. Docker's env_file keeps inline comments as part of the value
 * (`KEY=   # note` arrives as "# note"), which must count as unset.
 */
export function envVal(key: string): string | undefined {
  const raw = process.env[key];
  if (raw == null) return undefined;
  const v = raw.replace(/(^|\s+)#.*$/, '').trim();
  return v === '' ? undefined : v;
}

let cache: { at: number; vals: Record<string, string> } | null = null;
async function saved(): Promise<Record<string, string>> {
  if (cache && Date.now() - cache.at < 30000) return cache.vals;
  const rows = await prisma.setting.findMany().catch(() => []);
  const vals: Record<string, string> = {};
  for (const r of rows) { const v = decrypt(r.value); if (v != null) vals[r.key] = v; }
  cache = { at: Date.now(), vals };
  return vals;
}
export const clearConfigCache = () => { cache = null; };

/** Value for a key: env var, else Admin setting, else undefined. */
export async function cfg(key: ConfigKey): Promise<string | undefined> {
  const env = envVal(key);
  if (env) return env;
  const v = (await saved())[key];
  return v != null && v !== '' ? v : undefined;
}
export const isOn = (v?: string) => /^(1|on|true|yes)$/i.test(v || '');

/** Where each key's value comes from (never the value of a secret). */
export async function configStatus() {
  const s = await saved();
  return CONFIG_FIELDS.map((f) => {
    const fromEnv = !!envVal(f.key);
    const val = fromEnv ? envVal(f.key)! : s[f.key];
    return { ...f, source: fromEnv ? 'env' : s[f.key] ? 'admin' : null, display: !val ? '' : f.secret ? '••••' + val.slice(-4) : val };
  });
}

export async function saveConfig(values: Record<string, string>, by: string) {
  for (const [k, v] of Object.entries(values)) {
    if (!KEYS.has(k)) continue;
    if (v === '') await prisma.setting.deleteMany({ where: { key: k } });
    else await prisma.setting.upsert({ where: { key: k }, create: { key: k, value: encrypt(v), updatedBy: by }, update: { value: encrypt(v), updatedBy: by } });
  }
  clearConfigCache();
}

/* Per-account secrets (OAuth tokens for YouTube/TikTok): same encrypted table, keys "secret:<name>", never listed or synced. */
export async function saveSecret(name: string, value: unknown) {
  const key = 'secret:' + name, v = encrypt(JSON.stringify(value));
  await prisma.setting.upsert({ where: { key }, create: { key, value: v, updatedBy: 'system' }, update: { value: v, updatedBy: 'system' } });
  clearConfigCache();
}
export async function readSecret<T = any>(name: string): Promise<T | null> {
  const r = await prisma.setting.findUnique({ where: { key: 'secret:' + name } });
  const v = r ? decrypt(r.value) : null;
  try { return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
export async function deleteSecret(name: string) { await prisma.setting.deleteMany({ where: { key: 'secret:' + name } }); clearConfigCache(); }

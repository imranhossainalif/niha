# EasyFounder (formerly "Business OS") — notes for Claude Code

Self-hosted business OS for Imran Hossain Alif (Bangladesh), branded **EasyFounder** (logo files in `public/brand/`: `logo.png` green, `logo-white.png` for dark backgrounds, `mark*.png`, favicons). The original brief is `docs/ORIGINAL_BRIEF.md`
(build order, product rules, integrations) — read it before large changes. Keep this file current when the architecture changes.

**New AI session?** Read `docs/DEEPSEEK_START.md` first (current server, deploy loop, traps — it wins where older docs differ), then `docs/AI_HANDOFF.md` (from the repo root: `business-os/docs/AI_HANDOFF.md`) — live access,
deploy rules, known issues, sanitized fixtures — and `docs/ai-access-checklist.md` (how Imran hands over access without
pasting secrets into chat).

## Non-negotiable product rules
- Analysis text labels **FACT** (from data) vs **HYPOTHESIS** (inference). No guarantees on CPM, CTR or sales.
- Kids Care is baby food: never health/cure/weight-gain claims; never invent prices or offers.
- Lottery/draw offers need prior Ministry of Commerce permission (BD Digital Commerce Guidelines 2021, 3.1.8).
- Analytics collections hold aggregates only (no customer names/phones). Customer data lives only in `inbox_messages`
  (role-restricted) and goes only to Meta and Anthropic.
- **Never remove an existing tab or option** when refactoring. UI language is Banglish; keep existing labels.
- `data/` and `.env` never go into git (repo visibility can change, but secrets in history stay there).

## Stack
Next.js 15 (App Router, route handlers, server actions) · TypeScript · PostgreSQL 16 + Prisma 6 · Auth.js v5 credentials (JWT)
· Tailwind for native pages · `worker/` process with node-cron · `@anthropic-ai/sdk` server-side only · Docker Compose
(web, worker, postgres, caddy).

## Architecture
- **Data (Phase 1):** one table `docs(collection, id, data jsonb, version, business, seq)` — `src/lib/db.ts`.
  API shape mirrors the legacy page: `db(principal).collection(c).doc(id).get/set/update/delete`, `.add()`,
  `.where(field, op, value).orderBy().limit().offset().get()`. Every write bumps `version` (optimistic lock via
  `expectedVersion`) and `seq` (global sequence → change feed `changes()` / `GET /api/v1/sync`). Deletes leave a row in
  `doc_tombstones`. `business` is derived on write by `docBusiness()` in `src/lib/business.ts`.
- **Access:** `src/lib/access.ts`. Principal = system (worker/webhook) or user (session or API key with scopes).
  owner/admin see everything; staff only docs whose `business` is assigned to them, plus `SHARED_COLLECTIONS`. Enforced
  inside the db layer (SQL filter on reads, checks on writes) — always go through `db(principal)`, never raw SQL for user requests.
- **Old dashboard retired as a separate UI (Dec 2026, owner request):** `/app` without `?embed=1` redirects to `/dashboard`; `/home` too.
  Every legacy screen now opens inside the Command Center: `/workspace/<biz>?tab=<tab>` (business tabs) and `/records/<section>[?tab=]`
  (Money, Today, Goals, Recovery 90, Ideas, Knowledge, …) through `LegacyFrame` = iframe `/app?embed=1#route` with the old sidebar, title
  and tab bar hidden (`EMBED_CSS` in `src/app/app/route.ts`). Tab lists: `src/components/cc/LegacyFrame.tsx` (keep in step with BTABS/ATABS +
  patches). Next: port each tab natively, then drop it from the legacy file.
- **Legacy UI:** `/app` serves `legacy/business-os.html` (the spec, unmodified on disk) with `public/legacy/bos-shim.js`
  providing `window.claude.use('db'|'mcp'|'sample'|'user')` on top of this server, and the small text patches in
  `src/lib/legacy/patches.ts` (each must match exactly once; a test checks them). This is how every tab works today.
  To port a tab natively: build it as a React page/component, then link to it — keep the legacy tab until the native one
  matches, and never drop an option.
- **InboxPilot:** `src/lib/inbox/*`. Webhook `src/app/api/meta/webhook/route.ts` (signature check, 200 at once, processing
  in `after()`). One doc per message in `inbox_messages` (id = Meta `mid`, dedupe by create-only write), config in
  `inbox_config/kidscare` (`ai_on` defaults to false). AI decision: `src/lib/inbox/ai.ts` (structured JSON output).
  Knowledge = `inbox_config.kb/rules` if pushed from the UI ("AI te live koro"), else compiled live (`compile.ts`, port of
  ibCompile/ibRulesCompile). Team replies enforce Meta's 24 h window. `channel` already supports messenger/instagram/whatsapp.
  The shim maps the old Make data-store calls to `/api/inbox/*`.
- **AI:** `/api/ai/sample` streams one Claude turn for the browser (the legacy chat runs its own tools client-side and loops).
  Server-side agent with the same tools/rules: `src/lib/ai/agent.ts` (`askAssistant`, `runAgent`), used by
  `/api/v1/ai/assistant`, `/mcp` and the scheduled jobs. Models: `ANTHROPIC_MODEL` (default `claude-haiku-5-5`),
  `ANTHROPIC_MODEL_COMPLEX` (default `claude-opus-5-5`).
- **Calculations (tested):** `src/lib/calc/nuport.ts` (sales_daily fields = `scripts/nuport_sync.py`), `pl.ts` (P&L, product
  costing versions), `engine.ts` (L×C×M×F, MER/POAS). Ports of the legacy functions — if you change one, change both or port the tab.
- **Worker:** `worker/index.ts` (cron, Asia/Dhaka) + `src/lib/jobs/runner.ts` (registry + `jobs` table queue, claimed with
  `FOR UPDATE SKIP LOCKED`). Jobs: `nuport_sync`, `sheets_sync` (downloads sheets, runs `scripts/kc_sync.py` unchanged),
  `inbox_import`, `backup` (pg_dump), and AI jobs gated by `AI_JOBS=on`.
- **Attendance tab (Kids Care):** `src/lib/legacy/attendance.ts`, from `sales_team/staff` + `staff_<YYYY-MM>` (team daily
  report sheet, parsed in `scripts/kc_sync.py` section 3, incl. office hours/fine rules from its সেটিংস tab).
- **Settings → API o connection** (`/settings`): `src/lib/health.ts` checks every outside service live (Anthropic 1-token call,
  Meta debug_token + ad accounts, Nuport, Make.com org) or by push freshness (Sheets, GA4), stored in `system_health/latest`
  (hourly job `health_check`); `/api/health` feeds the dashboard warning. AI tokens per month: `src/lib/aiUsage.ts` → `system_usage`.
- **Social Media (Kids Care tab, Publer-like):** native page `/social/[business]` (`src/components/social/*`), shown in the legacy
  tab through ONE permanent iframe laid over a placeholder (the legacy page re-draws `#view` on every data update; a re-created
  frame would reload and lose a draft). Graph API in `src/lib/social/meta.ts` (system-user token `META_SOCIAL_TOKEN` → page
  tokens on the fly; FB photo/album/video/link, IG photo/reel/carousel; posts + insights; IG Business Discovery for competitors).
  Jobs `src/lib/jobs/social.ts`: publish due posts (worker checks every minute), `social_sync` (3 h), `social_ideas` (AI plan,
  Wed+Sat). Media files: `src/lib/social/media.ts` → Docker volume `media`, public at `/media/<id>`. Analytics math:
  `src/lib/social/analytics.ts` (BD hours). Collections: social_accounts/posts/insights/daily/audience/competitors/settings/ai.
  Meta does not allow posting to Facebook groups by API: groups are suggestions only.
  YouTube (`src/lib/social/youtube.ts`, Google OAuth) and TikTok (`tiktok.ts`, TikTok OAuth, FILE_UPLOAD chunks, inbox draft or
  direct post) log in through `/api/social/oauth/[provider]/start|callback`; tokens via `saveSecret('oauth:<account>')` (encrypted,
  never in docs), refreshed by `oauth.getAccess`. X/Twitter (`twitter.ts`, OAuth 2.0 + PKCE, text posts only for now) uses the same
  routes — its PKCE verifier rides in the `bos_oauth` state cookie. Pinterest (`pinterest.ts`, image pins) and LinkedIn (`linkedin.ts`, OIDC sign-in +
  Posts API) use the same routes; LinkedIn posts to the member's own profile (no company pages): text, link, 1–20 images (multiImage) or one video
  through LinkedIn's Images/Videos upload flow — a post with media never falls back to text only. Its ~60-day member token has no refresh token at this product tier — on expiry `getAccess` asks for a one-click reconnect.
  Reliability: `publishDue` (worker, every minute) also retries targets that failed only on a network blink (≤3 times, ≥4 min apart, within 24 h of the schedule),
  and releases posts stuck in `publishing` >20 min (unfinished targets → failed with a "check the page" note, never re-sent blindly). `meta.graph` retries reads and
  Instagram container creation on "fetch failed", never calls that publish. An account belongs to exactly ONE business: the OAuth callback and `POST accounts` refuse to
  take one from another business (Disconnect first), and a Facebook login no longer drops every Page it can see into the open business — it opens a picker. Page tokens
  are also stored (`meta:page:<id>`) as a fallback. A Facebook login only covers the Pages ticked in its dialog; the callback flags connected Pages missing from it. UI styles: `src/components/social/social.css` (scoped `.sm`, dashboard fonts/colours).
  `/legal/privacy` and `/legal/terms` exist because TikTok/Google ask for them.
  **Watchdog (Dec 2026):** `src/lib/social/watch.ts`, job `social_watch` every 15 min: checks every account's token (FB/IG page token + 1 read,
  OAuth refresh 10 min early under a Postgres advisory lock in `getAccess` — rotating refresh tokens were logging accounts out when publish and
  sync refreshed at once), pre-flight of posts due in the next 3 h (account broken / media missing), overdue scheduled posts, failed/partial posts,
  and the publish-loop heartbeat (`system_health/social_loop`, written by the worker minute loop). Problems → `social_alerts` (one per key, resent
  every 12 h while open, closed when fixed) + POST to `SOCIAL_ALERT_WEBHOOK` (n8n → phone). Account docs get `health` + `error`. The minute loop now
  runs `publishDue` whenever `publishNeeded()` (due OR stuck OR retryable) — before, retries waited for another post to become due.
  `GET /api/social/status` (API key) for n8n dead-man checks/agents. Only the worker publishes; n8n/agents alert, draft or report, never post.
  Meta: the System User token (`META_SOCIAL_TOKEN`, never expires, assets assigned in Business Manager) is the primary path; Facebook Login is a backup.
- **Outreach CRM (sidebar → Outreach, under Target & Goal):** native page `/outreach` (`src/components/outreach/*`, reuses the Social
  `.sm` styles) in its own permanent frame (`OUTREACH_JS` in `patches.ts`). Manual-assisted social outreach tracking — it never sends
  anything. Logic is pure and tested in `src/lib/outreach/core.ts`: a prospect has several `profiles` (platform, link, request sent /
  accepted-follow back, message count, reply); every button is one row in `outreach_activities` and `applyActivity` moves the prospect
  (Msg 1/2/3 numbering, stage only upward, "reply waiting"); `stats` (dashboard per platform/step/template/rep), `queues` (Today), `rebuild` (undo), `groupBy`
  (report by city/country/industry/size/role/…), `senderUsage` (our accounts' daily limits), duplicate check by normalised link.
  Everything the team picks from (platforms, industries, stages, custom fields, custom action buttons, templates, our accounts, targets)
  lives in `outreach_settings/main` and is edited in its Settings tab. All docs carry `business: 'lrf'` (the access bucket), the brand a
  prospect is for is the `brand` field. Routes `/api/outreach/*`. **This tab is in English** (owner request) — the rest of the dashboard stays Banglish.
  Charts are inline SVG (`Charts.tsx`). Three calculated tabs (`Goals.tsx`, logic in `src/lib/outreach/plan.ts`, tested): **Target & Goal** — the owner saves one
  number (`settings.goal.clients` + workdays) and `plan()` divides it back through the funnel (own conversion rates once the sample is big enough, else the stated
  `BENCH` assumptions) into monthly needs, pace and a catch-up target per remaining workday, which also replaces the per-rep targets on the Dashboard;
  **Tasks** — `tasksFor()` builds today's list (queues to clear + goal numbers) and ticks it off from the log, nothing is stored;
  **Suggestions** — `suggestions()` is a rule engine over the last 30 days (accept/reply rate per platform, message step, templates, warm vs cold first message,
  reply types, lead type, speed, account safety, goal pace, plan checkpoints); every tip has a FACT line and a HYPOTHESIS line. No AI call is involved.
  **Backup:** `deploy/outreach-backup.gs` (Apps Script in Imran's Google account, hourly) pulls `GET /api/outreach/export?mark=1` (`export.ts`, tested) into the sheet
  "EasyFounder Outreach Backup" in his Drive folder + one dated copy a day; the last run is stored in `outreach_settings/backup` and shown in Outreach → Settings. The older LRF → Outreach tab (`outreach_daily` counts) is unchanged.
- **Inbox AI knowledge:** besides the compiled products/offers/delivery/FAQ (`compile.ts`), each reply also gets (`context.ts`)
  the closest passages of our website (`web.ts`: sitemap/links crawl of `WEBSITE_URL` → `inbox_web`, job `inbox_web_sync` daily 06:30,
  BM25 lookup) and the most similar past customer→TEAM reply pairs (`learn.ts`, built from `inbox_messages`, phones scrubbed, 15 min cache).
  Two websites (`WEBSITE_URL`, `WEBSITE_URL_2`, set in InboxPilot → Knowledge base) are read by `webSync`: pages, plus the shop catalogue
  (`products.ts`: Shopify `/products.json`, WooCommerce Store API incl. per-variation prices, else JSON-LD on pages) into `inbox_products`;
  the question's products with every variation + price go into the prompt as SHOP PRODUCTS (they win over KNOWLEDGE for prices).
  Uploaded PDF/TXT/MD/CSV (`files.ts`, route `/api/inbox/files`, job `inbox_file`): a PDF is read by Claude as a document block (scans/tables/Bangla
  work), text goes to `inbox_web` kind "file"; originals in MEDIA_DIR/kb, never served. UI: `__bos.sourcesCard()` in `public/legacy/bos-shim.js`.
  Reply rules (prompt in `ai.ts`, layout enforced by `format.ts`): Bangla script, everyone is "আপু", short paragraphs with blank lines, an information
  question gets ONLY the information (no prices unless asked), product descriptions (ingredients) come from `inbox_products.description`.
  When the AI has no answer / fails / the customer is angry, `process.ts sendFallback` sends the team's standard "please wait" text
  (`inbox_config.fallback_text`, Admin → InboxPilot; not repeated within 15 min); an answer + "team must follow up" is sent and the chat stays waiting.
  Prompt rule: prices/offers/delivery only from KNOWLEDGE (or website); past replies are for tone, never for numbers. Admin → InboxPilot has
  a status line and an "AI test" box (`/api/inbox/test`, sends nothing).
- **Command Center (new main UI, Dec 2026):** route group `src/app/(cc)/*` with its own shell (`src/components/cc/*`, scoped `.cc` styles in
  `cc.css`). `/` and `/home` redirect to `/dashboard`. Pages that still show sample data carry a "SAMPLE DATA" chip
  (`src/components/cc/sample.ts`). Live: Overview, Integrations, API Keys, AI Agents, Universal Chat, Tasks, Approvals, Automations, Logs,
  Cost & Usage, Notifications, Team, Servers (+ Hostinger API), Prompts (`prompts` collection, card library with categories, copy, add/edit;
  starter prompts seeded once in `src/lib/cc/prompts.ts`), Workspaces + Records (embedded business screens).
  Also live (Dec 2026, shared styles `src/components/cc/pages/pages.css`): **Analytics** (`src/lib/cc/analytics.ts`: bot_tasks + agent_flows + jobs +
  system_usage), **Audit Log** (`src/lib/cc/audit.ts`: `audit()` writes `audit_log` from team/memory/workflow/flow/gateway/bot-task actions; older
  history read from ApiKey, User, Setting (key names only), manual jobs, bot_tasks), **Knowledge Base** (`/api/cc/knowledge`: kb_chunks/kb_notes,
  websites, uploaded files; search, upload, re-read), **Memory** (`agent_memory` via `src/lib/cc/memory.ts`; `memoryText()` is added to the assistant
  system prompt, every Team-task step and every bot-server task; owner rules seeded once), **Workflows** (`/api/cc/workflows`: n8n workflow list +
  read-only node map from n8n's node positions, runs, on/off), **AI Gateway** (`src/lib/ai/gateway.ts`, `gateway_settings/main`: monthly token
  limit per provider and a fallback chain; `complete()` applies both and logs to `gateway_events`; Universal Chat streams are not routed).
- **Business workspace (Kids Care first, Dec 2026):** `/workspace/kidscare` = hero brief + every old tab as a module card grouped by department
  (Sales & orders, Customers, Marketing & content, Money, Team & operations, AI & settings) + "Tomar decision lagbe" panel (bot questions,
  stale/unconnected data with Run now / fix link, overdue tasks). Data: `src/lib/cc/workspace/kidscare.ts` (`kidscareCenter`, reuses calc/pl + engine;
  status from data freshness + health). Module page `/workspace/kidscare/m/<id>`: KPIs, chart, table, FACT/HYPOTHESIS notes, Run now, "Bot ke dao"
  (bot_tasks carry `business`/`module`), and the full old screen below (LegacyFrame). Old `?tab=` links redirect to the module. Other businesses
  use the same layout through `genericCenter` (see CEO view entry).
- **CEO view, scorecard, Daily Brief, all workspaces (Dec 2026):** `/workspace/ceo` (`src/lib/cc/ceo.ts` + `CeoClient.tsx`, API `/api/cc/ceo`):
  per business this month's revenue/expense/profit (Kids Care from `plMonth`, others fixed costs + transactions; `ceo_month/<biz>_<YYYY-MM>`
  overrides and hours per week), cash + assets (`assets` collection), loans (`loans`, outstanding/next_due), time vs money, 6-month trend.
  **Scorecard:** `kpis` collection (`src/lib/cc/kpi.ts`, API `/api/cc/kpis`, UI `components/cc/kpi/Scorecard.tsx`): 3-5 KPIs per business seeded
  once WITHOUT targets (the owner sets them); `auto` keys count from our records (calls_daily, sales_daily, tasks, social_posts,
  outreach_activities, CEO revenue/profit), others typed in; status good/warn/bad vs target (week/month pro-rated). **Daily Brief:**
  `src/lib/cc/brief.ts` builds a WhatsApp text (money, loans due, Kids Care calls, scorecard reds, tasks, bots waiting, broken connections);
  `brief_settings/main` {on, time}; the worker minute loop queues job `daily_brief` once a day after the time; sender `src/lib/notify/whatsapp.ts`
  (CallMeBot to the owner's own number, or Meta WhatsApp Cloud API with a template outside 24 h). Config group "WhatsApp (Daily Brief)".
  **Every business workspace** now uses the Kids Care layout: `src/lib/cc/workspace/generic.ts` (`genericCenter`) maps each old tab to a module
  (department, counts, freshness from that business's records), plus money strip + scorecard on the home. **Outreach HQ:** `/workspace/lrf/outreach`
  renders `OutreachApp cc` with `components/outreach/HQ.tsx` on top (funnel, today's queues, goal pace, 14 days); `/outreach` without embed redirects there.
  **Workspace AI team:** every business gets one `bot_teams` doc with `business` (created once by `ensureWorkspaceTeams()` from name rules in
  `TEAM_PICKS`, on `GET /api/bots/teams?ensure=1`); its panel on the workspace home (`WorkspaceTeam.tsx`) sends team tasks tagged with the business;
  `teamBrief` tells the Brain bot which business the team works for and names the members.
- **Team tasks (multi-agent, Dec 2026):** `src/lib/agents/flow.ts` — ONE task, several agents, each on its own provider/model (`agent_flows`,
  business-scoped). Steps run when their `needs` are done (independent ones in parallel); costly steps (`approval: true`, e.g. video) wait for the
  owner's OK; earlier outputs feed later prompts (headings CAPTION / REEL SCRIPT / IMAGE PROMPT / VIDEO PROMPT / FINAL CAPTION, `section()`).
  Template `social_post`: Strategist (Claude) → Script writer (DeepSeek, owner's pick) → Image maker (Grok Imagine; Gemini Nano Banana once that key
  has paid quota) ∥ Compliance checker (Claude Haiku) →
  Video maker (Grok Imagine, image-to-video, needs OK) ∥ Publisher (Social DRAFT, never publishes). Models are picked from the live lists.
  Providers: `complete()`, `generateImage()` (Gemini generateContent IMAGE, or OpenAI-style /images/generations), `generateVideo()` (xAI
  /videos/generations + poll) in `src/lib/ai/providers.ts`; files via `saveBuffer` (media volume, public /media). Runs in the worker as job
  `agent_flow` — drained alongside the queue (never blocks it), one run per task. API `/api/agent-flows[/:id]` (run/approve/retry/skip/model).
  UI: `/tasks` (tab "Team tasks") and `/tasks/team/<id>` (dependency columns, live).
- **Bots (Rakazo, bots.easyfounder.si):** separate Dokploy compose `rakazo-bots` (Rakazo v0.18.0, Apache-2.0, published images,
  `infra/compose/docker-compose.standalone.yml` from github.com/elie222/rakazo). Rakazo owns the bots, their Docker computers
  (desktop + Chromium; 1 at a time, 1.5 GB, because the VPS has ~8 GB), memory, group chats and model connections (keys or
  Claude/ChatGPT sign-in in its Settings → Models). The Command Center talks to it only through its public API with
  `RAKAZO_API_KEY` (`src/lib/bots/rakazo.ts`): bot list, chat stream, task API. Our side stores `bot_tasks` and `bot_teams`
  (`src/lib/bots/store.ts`, routes `/api/bots/*`, owner/admin only). A team task goes to the Brain bot (`RAKAZO_BRAIN_BOT`,
  default "Brain") with `teamBrief()`, and the Brain bot messages the members. OpenBot was not used: PolyForm Noncommercial.
- **AI hub (Universal Chat + AI Agents, Dec 2026):** `/chat` and `/agents` both render `src/components/cc/bots/AIHub.tsx` (styles `hub.css`),
  switching view with the Chat/Agents tabs. Chat view: rail (search, pinned Brain, bots grouped by name rules in `groups.ts`, teams, models) ·
  thread · context panel (status, icon, computer, recent tasks). One composer, two modes: **Chat** (streamed: `/api/bots/chat` or `/api/models/chat`)
  and **Task** (`api.startTask`, tracked inline with status, question + reply, result; tasks poll every 10 s). Teams are task-only, models chat-only.
  `/api/models/chat` sends SSE headers at once and a `: ping` every 5 s (a reasoning model that thinks for a minute never looks frozen), forwards
  `reasoning`/`reasoning_content` as `delta.reasoning` (UI shows "vabche") and **closes on `finish_reason`** (not just `[DONE]`) — OpenRouter ends
  the answer there but keeps the socket open, which used to leave the chat "Likhche…" forever. A 45 s connect timeout (`MODEL_CONNECT_TIMEOUT_MS`)
  turns a stuck endpoint into a clear error.
  History is kept per target in localStorage (`ef-hub-v1`, last 80); all direct models share ONE thread (`model:all`), so the header
  **model switcher** (`ModelSwitcher.tsx`: "kajer jonno best" suggestions via `presetPicks()` from live model lists + search) can change model mid-chat. Agents view: Brain hero, live stats, grouped bot cards (Chat / Task / Computer /
  icon), teams, model providers. Links: `/chat?bot=<id>&mode=task`, `/chat?team=<id>`, `/chat?model=<provider>`. Dialogs in `dialogs.tsx`.
- **Direct models (Universal Chat):** `src/lib/ai/providers.ts` — OpenAI, DeepSeek, Gemini, xAI, OpenRouter, Meta Muse (Meta Model API,
  `https://api.meta.ai/v1`, key `META_MODEL_API_KEY`; all OpenAI-compatible) and Anthropic, keys in Admin → Integrations "AI models (Universal Chat)". Model lists are read live from each provider's /models (10 min
  cache; never hard-code names). `/api/models` (list) and `/api/models/chat` (stream, normalised to OpenAI SSE). Token use goes to
  `system_usage/<provider>_<YYYY-MM>` (Anthropic: `recordUsage`). Health checks `openai/deepseek/gemini/xai/openrouter`; saving keys runs
  `checkAll()` so the dashboard map updates at once. Bots still take their models from the bot server (Rakazo Settings → Models).
- **Config:** `src/lib/config.ts` — `await cfg('KEY')` = env var, else the value saved in Admin → Integrations
  (`app_settings`, AES-256-GCM with a key from AUTH_SECRET, 30 s cache). Use it for every integration key; never read
  those from `process.env` directly. The worker checks keys at run time, so saving in Admin needs no restart.
- **Sheets:** the Apps Script `deploy/sheets-push.gs` (runs in Imran's Google account every 30 min) uploads the sheet
  exports to `POST /api/integrations/sheets`; `runKcSync()` runs `scripts/kc_sync.py` and writes calls_daily/sales_team.
  The service-account pull (`sheets_sync`) is the alternative.
- **Deploy (Dec 2026):** Hostinger VPS 189.31.42.82 (8 GB RAM), Dokploy at `http://189.31.42.82:3000`, compose `easyfounder`
  (composeId `EKtSXlH3fKyUd2PU9Z71N`). **The VPS never builds:** a push to `claude/nice-wright-ngqxec` that touches `business-os/`
  runs `.github/workflows/easyfounder-image.yml`, which builds on GitHub and pushes `ghcr.io/imranhossainalif/easyfounder:latest`
  (+ `:<sha>`). web and worker both use that image (`pull_policy: always`); deploy = Dokploy Deploy button after the Action is green.
  Why: building on the 8 GB VPS (two parallel `next build`s for web + worker) froze the whole server on 4 Dec 2026, taking
  kidscarebd.com, boirag, n8n and Rakazo down until a reboot. Never put `build:` back in the Dokploy compose.
  Run `npm run typecheck && npm test` before pushing.
  Live: https://os.easyfounder.si. The old `/opt/business-os` + `bos-update` timer setup (os.osmanhadi.live) is retired.
- **API:** `/api/v1/docs/:collection[/:id]` (GET/POST/PUT/PATCH/DELETE, `If-Match` versions), `/api/v1/batch`, `/api/v1/sync`,
  `/api/v1/kb/search`, `/api/v1/reports/:business`, `/api/v1/ai/assistant`, `/api/v1/me`. Keys: `src/lib/apikeys.ts`
  (sha256 stored, shown once). Spec: `src/lib/openapi.ts` — **update it when adding endpoints**. MCP: `src/app/mcp/route.ts` + `src/lib/mcp.ts`.

## Conventions
- Server-only secrets; nothing secret in `public/` or client code.
- Throw errors with `{status, code}`; route handlers wrap with `handle()` from `src/lib/http.ts`.
- Dates for business logic are Asia/Dhaka (`src/lib/time.ts`: `bdDate`, `bdToday`).
- Tests: `npm test` (unit). DB tests need `TEST_DATABASE_URL` pointing at a throwaway database (they write and delete rows).
- Data model reference: `docs/DATA_MODEL.md`. Import: `npm run db:import` (idempotent).

## Status / next steps (build order from the brief)
1. Scaffold, Docker, Doc table, auth + roles, import — **done**.
2. Port UI module by module — all tabs run via the legacy shim; native pages so far: Home (counts + KPIs), Admin. Next:
   native Overview, Tasks, Money/Loans, Kids Care Sales/P&L/Costing/Growth Engine (calc modules already exist and are tested).
3. InboxPilot native, Nuport worker, Sheets worker — **done** (needs real keys to verify against Meta/Nuport; Sheets ids go in `.env`).
4. API + keys + OpenAPI + MCP — **done**.
5. Typed Prisma models for hot collections (tasks, sales_daily, calls_daily, transactions, loans, inbox_messages, leads,
   clients) — **not started**; nightly `pg_dump` — **done**; Sentry — **not started** (logs go to stdout).

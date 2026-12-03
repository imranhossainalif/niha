# DeepSeek start file: working on EasyFounder like Claude does

**Imran-er jonno (prothom 3 section):** ki ki dite hobe, kothay rakhte hobe, kivabe chalate hobe.
**DeepSeek-er jonno (section 4 theke):** project, server, rules, deploy, verify. Ei puro file-ta DeepSeek-ke dao.

Last updated: 2026-12-03. Jodi `AI_HANDOFF.md`, `ai-access-checklist.md` ba `DEEPSEEK_GUIDE.md` er sathe kono kotha na mile,
**ei file-tai thik**. Oi file gulo te purono domain (`os.osmanhadi.live`) ar purono deploy (systemd timer) lekha ache.

---

## 1. Sotti kotha age

DeepSeek-er web chat (chat.deepseek.com) nije server e kichu korte pare na. Shudhu kotha bole.
Claude jevabe kaj kore (code edit → test → git push → Dokploy deploy → live check), DeepSeek ke diye seta korate hole
DeepSeek-ke ekta **agent tool** er bhitore chalate hobe, je tool tomar computer e command chalate pare.

Shobcheye shohoj path: **Claude Code CLI, kintu model DeepSeek.** DeepSeek nijer docs e eita official bhabe support kore
(`https://api.deepseek.com/anthropic` endpoint). Tool same thakbe, brain hobe DeepSeek, bill jabe DeepSeek account e.

Ja DeepSeek parbe: code porbe/likhbe, test chalabe, GitHub e push korbe, Dokploy API diye deploy korbe, live site check korbe
(curl diye), EasyFounder API diye data porbe.
Ja parbe na: tomar Chrome e click kora (Dokploy UI, Meta Business Manager, ityadi). Oigulo API key diye korbe, na hole tumi korbe.

---

## 2. Ki ki dite hobe (checklist)

| # | Ki | Kothay pabe | Kothay rakhbe | Lagbe ki? |
|---|---|---|---|---|
| 1 | **DeepSeek API key** | platform.deepseek.com → API keys | `~/.config/easyfounder/ai.env` → `DEEPSEEK_API_KEY=` | Must |
| 2 | **GitHub access** (repo `imranhossainalif/niha`) | Mac e already ache: `~/.ssh/id_ed25519` | kichu korte hobe na | Must |
| 3 | **Dokploy API key** (deploy er jonno) | Dokploy (`http://189.31.42.82:3000`) → Profile/Settings → API/CLI → Generate | `ai.env` → `DOKPLOY_API_KEY=` | Must, nijer deploy korte chaile |
| 4 | **EasyFounder API key** (live data porte) | os.easyfounder.si → Admin → API keys → `ai-read` (write box off) | `ai.env` → `EASYFOUNDER_API_KEY=bos_...` | Live data lagle |
| 5 | `ai-write` key | same jaygay, write box on | same file | Shudhu data change er kaj e, kaj sheshe Revoke |
| 6 | VPS SSH (deploy user, root na) | Hostinger panel / nijer key | `~/.ssh/` | Optional, shudhu log debug er jonno |

**Golden rule:** kono key, password, token chat e paste korbe na — DeepSeek-er chat e o na, Claude-er chat e o na.
Tumi nije file e likhbe, DeepSeek shudhu file-er **path** janbe.

```bash
mkdir -p ~/.config/easyfounder && chmod 700 ~/.config/easyfounder
nano ~/.config/easyfounder/ai.env      # nicher 4 line nije likho, save koro
chmod 600 ~/.config/easyfounder/ai.env
```

`ai.env` er bhitore (value gulo tomar):
```
DEEPSEEK_API_KEY=sk-...
DOKPLOY_API_KEY=...
DOKPLOY_URL=http://189.31.42.82:3000
EASYFOUNDER_API_KEY=bos_...
```

Kokhono dibe na: `.env` file, `AUTH_SECRET`, database password, Meta/Nuport/Google token, root password, customer data
(`inbox_messages`), InboxPilot chat er screenshot.

---

## 3. Chalano (Mac e, ekbar setup)

```bash
# 1) Node 22+ thakte hobe:  node -v
# 2) Claude Code CLI install
npm install -g @anthropic-ai/claude-code

# 3) DeepSeek diye chalanor launcher (ekbar banao)
cat > ~/.config/easyfounder/deepseek-agent.sh <<'EOF'
#!/bin/bash
set -a; . ~/.config/easyfounder/ai.env; set +a
export ANTHROPIC_BASE_URL=https://api.deepseek.com/anthropic
export ANTHROPIC_AUTH_TOKEN="$DEEPSEEK_API_KEY"
export ANTHROPIC_MODEL=deepseek-v4-pro
export ANTHROPIC_DEFAULT_OPUS_MODEL=deepseek-v4-pro
export ANTHROPIC_DEFAULT_SONNET_MODEL=deepseek-v4-pro
export ANTHROPIC_DEFAULT_HAIKU_MODEL=deepseek-v4-flash
export CLAUDE_CODE_SUBAGENT_MODEL=deepseek-v4-flash
cd ~/niha/business-os && exec claude "$@"
EOF
chmod 700 ~/.config/easyfounder/deepseek-agent.sh

# 4) Repo clone (ekbar)
cd ~ && git clone git@github.com:imranhossainalif/niha.git && cd niha/business-os && npm install

# 5) Protidin chalano
~/.config/easyfounder/deepseek-agent.sh
```

Prothom message e DeepSeek-ke likho:
> `docs/DEEPSEEK_START.md` ar `CLAUDE.md` puro poro. Tarpor ei kaj ta koro: ...

Model name bodle gele: `curl -s https://api.deepseek.com/models -H "Authorization: Bearer $DEEPSEEK_API_KEY"` diye list dekho,
launcher e bosao. `ANTHROPIC_BASE_URL` er sheshe `/v1` dibe na (Claude Code nije `/v1/messages` jog kore).

---

## 4. For DeepSeek: who you work for, and how to talk

- Owner: **Imran Hossain Alif**, Bangladesh. Runs Kids Care BD (baby food), Itevs Digital, Local Revenue Flow,
  LocalServiceHQ, Insafia, Matrikotha, Hajj, personal brand. Time zone Asia/Dhaka.
- Reply to Imran in **Banglish** (Bangla words, English letters), short, step by step. He wants one clear path,
  not a menu of options. When he must click something, say exactly where.
- Never claim something works that you did not check. Say **"verify kora hoyni"** when you only read the code.
- In any analysis, label **FACT** (from data) and **HYPOTHESIS** (your guess). Never promise CPM, CTR or sales numbers.

## 5. What the project is now (Dec 2026)

**EasyFounder = "Alif Command Center"**: Imran's self-hosted business OS with AI agents, bots and automations.

| Thing | Where |
|---|---|
| Live app | https://os.easyfounder.si (Command Center at `/dashboard`) |
| VPS | Hostinger, IP `189.31.42.82`, **8 GB RAM — tight**, everything runs on it |
| Hosting panel | Dokploy, `http://189.31.42.82:3000` |
| Our app in Dokploy | project EasyFounder → environment production → compose **`easyfounder`**, composeId **`EKtSXlH3fKyUd2PU9Z71N`** |
| Other stacks on the same VPS | n8n (`https://n8n.easyfounder.si`), Rakazo bots (`https://bots.easyfounder.si`, compose `rakazo-bots`), kidscarebd.com, boirag.com |
| Repo | `github.com/imranhossainalif/niha`, app code in `business-os/` |
| Deploy branch | **`claude/nice-wright-ngqxec`** (Dokploy builds from this branch) |

Stack: Next.js 15 App Router · TypeScript · PostgreSQL 16 + Prisma 6 (one `docs` JSONB table) · Auth.js v5 ·
worker process (`worker/index.ts`, node-cron + `jobs` table queue) · Docker Compose (web, worker, postgres).

**Read before any change:** `business-os/CLAUDE.md` (architecture map, kept current), then `docs/DATA_MODEL.md`.
`docs/ORIGINAL_BRIEF.md` for big features.

Main areas you will touch:
- Command Center UI: `src/app/(cc)/*`, `src/components/cc/*` (scoped `.cc` styles in `cc.css`). Overview + Connections map:
  `src/components/cc/overview/*`.
- Business workspace pattern (Kids Care done, copy it for the others): `src/lib/cc/workspace/kidscare.ts`,
  `src/components/cc/workspace/*`, routes `/workspace/[id]` and `/workspace/[id]/m/[module]`.
- Team tasks (multi-agent, several models in one task): `src/lib/agents/flow.ts`, UI `/tasks`, job `agent_flow`.
- Model providers (OpenAI, DeepSeek, Gemini, xAI, OpenRouter, Anthropic): `src/lib/ai/providers.ts`.
- Social media + watchdog: `src/lib/social/*`, `src/lib/jobs/social.ts`.
- Config/keys: always `await cfg('KEY')` from `src/lib/config.ts`, never `process.env` directly.
- Data: always `db(principal)` from `src/lib/db.ts`, never raw SQL for user requests.

## 6. Rules you must never break

1. **Never remove an existing tab, page or option.** Add the new thing; keep the old one until the new one matches.
2. UI language is **Banglish**; keep existing labels. (Outreach tab is English — leave it English.)
3. **Kids Care is baby food:** no health, cure or weight-gain claims. Never invent prices or offers.
4. No secret in code, commits, logs, chat or prompts. `.env` and `data/` never go into git. Check `git status` before every commit.
5. Customer data (`inbox_messages`: names, phones, addresses) never goes into a prompt or anywhere except Meta and Anthropic.
   Ask Imran before you query it.
6. Do not edit `legacy/business-os.html`. Legacy changes go through `src/lib/legacy/patches.ts` (each `find` must match exactly once).
7. Dates are Asia/Dhaka (`src/lib/time.ts`).
8. When you add an API endpoint, update `src/lib/openapi.ts`. When architecture changes, update `CLAUDE.md`.
9. Ask Imran **before**: creating any account, access key or persistent webhook/n8n workflow; deleting data, volumes or
   databases; `git reset --hard` on shared branches or force-push; editing `.env` on the server; restarting other stacks
   (n8n, Rakazo, kidscarebd, boirag); spending money (paid API calls like video generation).
10. Only the worker publishes social posts. Agents and n8n may draft, alert or report — never post.

## 7. How a change goes live (the exact loop Claude uses)

```bash
set -a; . ~/.config/easyfounder/ai.env; set +a
cd ~/niha && git fetch origin && git checkout claude/nice-wright-ngqxec && git pull --ff-only
cd business-os

# ... make the change ...

npm run typecheck; echo "TC=$?"        # must print TC=0
npm test;          echo "TEST=$?"      # must print TEST=0  (check the exit code, never through a pipe)
git -C .. status --short               # .env / data/ must NOT appear
git -C .. add -A business-os
git -C .. commit -m "Short clear message"
git -C .. push origin claude/nice-wright-ngqxec
```

**Deploy (manual, through the Dokploy API):**

```bash
# 1) Make sure no deploy is already running and no team task (agent_flow) is mid-run:
curl -s -H "x-api-key: $DOKPLOY_API_KEY" \
  "$DOKPLOY_URL/api/deployment.allByCompose?composeId=EKtSXlH3fKyUd2PU9Z71N" | head -c 800

# 2) Deploy
curl -s -X POST -H "x-api-key: $DOKPLOY_API_KEY" -H "Content-Type: application/json" \
  "$DOKPLOY_URL/api/compose.deploy" \
  -d '{"composeId":"EKtSXlH3fKyUd2PU9Z71N","title":"<what changed>"}'

# 3) Wait ~4.5 minutes (the build takes that long on this VPS), then check status again with step 1.
```

**If a deploy is stuck** at "Creating an optimized production build" for >10 min (RAM full):
```bash
curl -s -X POST -H "x-api-key: $DOKPLOY_API_KEY" -H "Content-Type: application/json" \
  "$DOKPLOY_URL/api/compose.cleanQueues" -d '{"composeId":"EKtSXlH3fKyUd2PU9Z71N"}'
```
then deploy again. If it still fails, stop and tell Imran (in the UI: Settings → Web Server → Server menu →
"Clean all deployment queue", then "Reload").

Build memory is already capped (`next.config.mjs`: `cpus: 1`, `workerThreads: false`, `webpackMemoryOptimizations`;
Dockerfile `NODE_OPTIONS=--max-old-space-size=2048`). Do not raise these, and do not add heavy build-time dependencies.

## 8. Verify after every deploy

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://os.easyfounder.si/login          # 200
curl -sI https://os.easyfounder.si/dashboard | grep -i location                   # redirect to /login when logged out
curl -s -H "Authorization: Bearer $EASYFOUNDER_API_KEY" https://os.easyfounder.si/api/v1/me
curl -s -H "Authorization: Bearer $EASYFOUNDER_API_KEY" https://os.easyfounder.si/api/health
```
A 502 for a minute right after deploy = still restarting; wait and retry.
For UI changes you cannot see the page yourself: tell Imran which page to open and what he should see.

## 9. Live data through the API (no browser needed)

```bash
BASE=https://os.easyfounder.si
H="Authorization: Bearer $EASYFOUNDER_API_KEY"
curl -s -H "$H" "$BASE/api/v1/docs/tasks?limit=5"
curl -s -H "$H" "$BASE/api/v1/reports/kidscare"
curl -s -H "$H" "$BASE/api/jobs?limit=5"                                  # owner/admin key
curl -s -X POST -H "$H" -H 'content-type: application/json' \
  -d '{"kind":"health_check","params":{}}' "$BASE/api/jobs"              # run a job now
curl -s -H "$H" "$BASE/api/social/status"                                 # social watchdog state
```
Full list: `GET $BASE/api/v1/openapi.json`. Writes need the `ai-write` key and `If-Match: <version>`.

## 10. Known facts and traps (learned the hard way)

- **AI provider state (Dec 2026):** OpenAI direct key has no credits (429) · Gemini key is free tier, no image quota ·
  OpenRouter, DeepSeek, xAI (Grok), Anthropic work. If a step fails with 429/402, switch the step's model, don't retry blindly.
- `complete()` must send `max_tokens` (OpenAI: `max_completion_tokens`), else OpenRouter asks for 65k tokens and returns 402.
- Images: xAI `grok-imagine-image` works; video: `grok-imagine-video-1.5-lite` (costly, always behind an approval step).
- Model names are read live from each provider's `/models` — never hard-code a list.
- Tailwind has a `ring` utility: never name your own CSS class `ring` (it drew a blue box once). Prefix custom classes.
- Kids Care data: calls + attendance are live; Nuport orders, Meta and ads stopped in Oct because keys were not moved to
  the new server. Show it as "data purono", never as today's numbers.
- No social account is connected on the new server yet: needs the Meta System User token (`META_SOCIAL_TOKEN`) in
  Admin → Integrations (Imran adds it) and the Google OAuth app published.
- The VPS has ~8 GB for everything: don't start extra containers, don't run `next build` while a deploy is running.

## 11. When you finish a task

Tell Imran in Banglish: what changed, which page to open, what he must click or add (if anything), and what you
could not verify. One natural next step at most. No long recap.

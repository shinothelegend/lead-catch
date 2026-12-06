<p align="center"><img src="app/assets/brand/catchy-wordmark.webp" alt="Catchy" height="96"></p>

# Catchy: catch every lead at GITEX

**Snap or NFC-tap a business card. AI fills in the lead. Swipe to rank it. Send the follow-up in one tap.**

**Live:** https://catchy.hackfeed.fun · Docs: [/docs](https://catchy.hackfeed.fun/docs) · Agent skill: [/skill.md](https://catchy.hackfeed.fun/skill.md) · [/agents.md](https://catchy.hackfeed.fun/agents.md)
(fallback URL: https://lead-catcher-ten.vercel.app)

Built at the GITEX "Lead Catcher" workshop (Dubai, 6 Dec 2026, [guide](https://gitex-workshop-guide.web.app)) by
[@shinothelegend](https://github.com/shinothelegend) (Stages 1–4) and [@nickthelegend](https://github.com/nickthelegend) (Catchy features, backend, design).

## Features

| Area | What it does |
|---|---|
| AI card scan | Photo or upload → client-side resize to 1024 px → **Gemini 2.5 Flash** with a JSON `responseSchema`; English, Arabic and bilingual cards; empty string for anything not on the card (never invents) |
| Shared key, safely | `/api/extract` uses the server's `GEMINI_API_KEY` (never sent to the browser) with a daily cap (800/day total, 60/day per IP); users can paste their own key to skip the cap |
| Mini-CRM | Review & edit, Hot / Warm / Cold tags, search, filter, lead detail, edit, delete, live counters |
| AI follow-up writer | WhatsApp (< 60 words, `wa.me`), Email (subject + body, `mailto:`), LinkedIn (< 300 chars, live counter); tones Friendly / Professional / Short |
| Swipe triage | Tinder-style deck: right = Hot, left = Cold, up = Warm (drag, buttons or arrow keys) |
| People here | Everyone who signed up appears as a swipe deck; right saves them as a lead, left passes |
| Continue with Google | Server OAuth 2.0 code flow (state check, signed HttpOnly session cookie); your card is pre-filled and listed as verified |
| My Card + Web NFC | Write your vCard to an NFC tag; tap someone's tag to capture them; Web Share / `.vcf` fallback. Web NFC needs Chrome on Android over HTTPS, and the app says so elsewhere |
| On-device storage | Leads live in **IndexedDB** (old `localStorage` leads migrate once); nothing about your leads leaves the phone unless you export |
| Export | CSV (UTF-8 BOM, opens Arabic correctly in Excel) and vCard 3.0, all leads or one |
| Onboarding | 5 steps with **Saqr**, a clay falcon mascot (16-frame sprite animation) |
| Ask Saqr agent | Floating chat built with the **Vercel AI SDK** (`generateText` + `tool()` + `stepCountIs`): searches your phone's leads and the people who signed up, shows every tool call |
| Languages | English, Arabic (right-to-left), Hindi, Russian |
| Design | Dark clay theme (indigo `#5B6CFF`, pink `#F0468C`, gold `#FFC94A`), icon-only clay tab bar; all art generated with ChatGPT |

## For AI agents

Any agent can read the opt-in attendee list:

```bash
curl -s "https://catchy.hackfeed.fun/api/leads?q=fintech&limit=20"
# { "source": "catchy", "count": 1, "leads": [ { "id", "name", "title", "company", "email", "phone", "linkedin", "verified", "joinedAt" } ] }
```

- [`/skill.md`](app/skill.md): agent skill with YAML frontmatter (`catchy-leads`)
- [`/agents.md`](app/agents.md): project guide for coding agents
- [`/docs`](app/docs.html): human-readable API reference

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/leads?q=&limit=` | Opt-in attendee cards, shaped for agents (CORS open) |
| GET | `/api/people` | Same people, raw |
| POST | `/api/people` | Publish a card `{id,name,jobTitle,company,email,phone,linkedin}` |
| POST | `/api/extract` | Base64 JPEG → 10 contact fields (Gemini 2.5 Flash, capped) |
| GET | `/api/auth/google` → `/api/auth/callback` | Google sign-in |
| GET / POST | `/api/me` | Session status / sign out |
| POST | `/api/agent` | **Ask Saqr**: Vercel AI SDK agent (Gemini 2.5 Flash) with tools `my_leads`, `search_people`, `lead_stats`; returns `{text, steps[]}` |
| POST | `/api/followup` | AI follow-up `{subject, message}` (Gemini, Claude Haiku fallback) |

## Architecture

```
 phone browser (app/)                         Vercel functions (api/)             services
 ┌──────────────────────────────┐   fetch   ┌───────────────────────────┐
 │ index.html · style.css        │ ───────▶ │ /api/extract  ─────────────┼──▶ Gemini 2.5 Flash
 │ app.js      scan, CRM, follow-│          │ /api/people, /api/leads ───┼──▶ MongoDB Atlas (db leadcatcher:
 │             ups (Stages 1–4)  │          │ /api/auth/*, /api/me ──────┼──▶ Google OAuth   people, usage)
 │ features.js onboarding, NFC,  │          └───────────────────────────┘
 │             swipe, people     │
 │ db.js       IndexedDB         │  Web NFC · Web Share · camera input
 │ i18n.js     EN / AR / HI / RU │
 └──────────────────────────────┘
```

## Run and deploy

```bash
python3 -m http.server 8781 --directory app     # UI only
vercel dev                                       # UI + API
```

Server secrets (names only) go in the gitignored `.env`: `MONGODB_URI`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`. `scripts/push-env.sh` pushes them to Vercel without printing them.
Google OAuth redirect URIs: `https://catchy.hackfeed.fun/api/auth/callback`, `https://lead-catcher-ten.vercel.app/api/auth/callback`.

```
app/        index.html, style.css, app.js, features.js, db.js, i18n.js, docs.html, skill.md, agents.md, assets/
api/        _lib.js, extract.js, people.js, leads.js, me.js, auth/google.js, auth/callback.js
scripts/    push-env.sh
```

## Workshop stages

| Guide stage | Status |
|---|---|
| 1 Brief & plan: 3-tab shell | Done (now 4 icon tabs: Scan, Leads, My Card, Settings) |
| 2 AI reads the card | Done (plus server key with a cap) |
| 3 Mini-CRM | Done (IndexedDB instead of localStorage) |
| 4 AI follow-up writer | Done |
| 5 Branding, CSV + vCard | Done (Catchy brand, clay art, CSV/vCard) |
| 6 Deploy | Done on Vercel (instead of Firebase Hosting) |

## Status and proof

| Claim | How to verify | Status |
|---|---|---|
| App is deployed | Open https://lead-catcher-ten.vercel.app | ✅ verified 6 Dec 2026 |
| Leads API answers from MongoDB Atlas | `curl https://lead-catcher-ten.vercel.app/api/leads` → `{"source":"catchy","count":0,…}` | ✅ verified (0 people at time of writing) |
| One-row icon tab bar, no horizontal overflow at 390 px | Headless Chrome run on the live site | ✅ verified |
| Swipe triage saves Hot / Cold | Headless run: drag right → Hot, ❄️ button → Cold | ✅ verified locally |
| Web NFC | Needs Chrome on Android; on desktop the app shows the "not supported" message | ✅ message verified; tag read/write needs a phone + tag |
| Server Gemini scan | `POST /api/extract` | ⏳ needs `GEMINI_API_KEY` in Vercel |
| Google sign-in | Continue with Google on the live site | ⏳ needs `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` |
| `catchy.hackfeed.fun` | DNS A record `catchy → 76.76.21.21` | ⏳ attached in Vercel, DNS record pending |

## Credits

Art (mascot, icons, wordmark) generated with ChatGPT. Card reading and follow-ups by Google Gemini 2.5 Flash.
Fonts: Readex Pro and Inter (Google Fonts).

## License

MIT

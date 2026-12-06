# AGENTS.md: Catchy

Catchy is a mobile web app for catching business-card leads at GITEX Dubai: snap or NFC-tap a card,
Gemini fills in the contact, swipe to rank it Hot/Warm/Cold, write an AI follow-up, export CSV/vCard.

## Public API (for AI agents)
| Method | Path | What |
|---|---|---|
| GET | `/api/leads?q=&limit=` | Opt-in attendee cards, agent-shaped (`{source,count,leads[]}`) |
| GET | `/api/people` | Same people, raw (`{people[]}`) |
| POST | `/api/people` | Publish a card `{id,name,jobTitle,company,email,phone,linkedin}` |
| POST | `/api/extract` | Business-card photo (base64 JPEG) → 10 contact fields (Gemini 2.5 Flash) |
| POST | `/api/agent` | Ask Saqr agent (Vercel AI SDK): `{messages, leads}` → `{text, steps[]}` |
| GET | `/api/me` | Session + whether Google sign-in and the shared Gemini key are configured |
| GET | `/api/auth/google` → `/api/auth/callback` | Google OAuth sign-in (signed HttpOnly session cookie) |

Human docs: `/docs`. Skill file: `/skill.md`.

## File map
- `app/index.html`, `app/style.css`: all screens; dark clay theme; icon-only tab bar.
- `app/app.js`: scan → Gemini → review → save, lead list/detail, AI follow-up writer (Stages 1–4).
- `app/features.js`: onboarding (Saqr mascot), Google sign-in, My Card, Web NFC read/write, swipe triage, people-here swipe, CSV/vCard export.
- `app/db.js`: IndexedDB (`leads`, `meta`); migrates old `localStorage` leads once.
- `app/i18n.js`: English, Arabic (RTL), Hindi, Russian via `data-i18n` keys.
- `api/*.js`: Vercel functions; MongoDB Atlas database `leadcatcher` (`people`, `usage`).

## Run
- UI only: `python3 -m http.server 8781 --directory app`
- With API: `vercel dev` (needs `MONGODB_URI`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`).

## Conventions
Vanilla JS, no build step. Fail loudly with readable errors ("Setup required: …"), never fake data.
Secrets live only in the gitignored `.env` and Vercel env (`scripts/push-env.sh`); never commit or print them.

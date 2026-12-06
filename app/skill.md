---
name: catchy-leads
description: Get GITEX Dubai attendee leads from Catchy (opt-in business cards people published themselves), search them, add a card, or read a business-card photo into structured contact fields.
---

# Catchy leads skill

Base URL: `https://catchy.hackfeed.fun`

## Get leads
`GET /api/leads?q=<text>&limit=<1-500>`

```bash
curl -s "https://catchy.hackfeed.fun/api/leads?q=fintech&limit=20"
```

Response:
```json
{ "source": "catchy", "count": 1, "leads": [
  { "id": "g_1234", "name": "…", "title": "…", "company": "…", "email": "…", "phone": "…",
    "linkedin": "…", "verified": true, "joinedAt": "2026-12-06T08:10:00.000Z" } ] }
```
`verified: true` means the person signed in with Google and the email is their Google email.

## Add a card
`POST /api/people` with JSON `{ "id": "<8-64 chars [A-Za-z0-9_-]>", "name": "…", "jobTitle": "…", "company": "…", "email": "…", "phone": "…", "linkedin": "…" }` → `{ "ok": true }`.

## Read a business-card photo
`POST /api/extract` with JSON `{ "image": "<base64 JPEG, max ~1.5 MB>" }` → `{ name, nameArabic, jobTitle, company, email, phone, website, linkedin, address, language }`.
Gemini 2.5 Flash, English/Arabic. Empty string for anything not on the card; it never invents fields.
Limits: 800 scans/day in total and 60/day per IP (HTTP 429 with a message when exceeded).

## Rules
- These are opt-in attendee cards. Use them to follow up with people you met; don't bulk-message or resell.
- Errors are JSON `{ "error": "…" }`; `503` means a server key isn't configured.
- Full docs: `/docs`. Project guide for coding agents: `/agents.md`.

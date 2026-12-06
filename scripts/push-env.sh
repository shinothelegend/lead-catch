#!/bin/zsh
# Push server secrets from the gitignored .env to the Vercel project (production) without printing them.
# SESSION_SECRET is generated once if .env doesn't have one.
set -e
cd "${0:A:h}/.."
[ -f .env ] || { echo "No .env file"; exit 1; }
grep -q '^SESSION_SECRET=.\+' .env || echo "SESSION_SECRET=$(openssl rand -base64 48 | tr -d '\n')" >> .env
for name in GEMINI_API_KEY GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET SESSION_SECRET; do
  value=$(grep "^${name}=" .env | tail -1 | cut -d= -f2-)
  value=${value#\"}; value=${value%\"}
  if [ -z "$value" ]; then echo "skip   $name (empty in .env)"; continue; fi
  vercel env rm "$name" production --yes >/dev/null 2>&1 || true
  printf '%s' "$value" | vercel env add "$name" production --yes --sensitive >/dev/null 2>&1 && echo "pushed $name" || echo "FAILED $name"
done

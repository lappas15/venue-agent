# 🏛 Venue Outreach Agent — Aliyah Dance Event

A secure, deployable venue research & outreach tool. The Anthropic API key lives server-side only — safe to share the URL with collaborators.

---

## Deploy to Vercel (5 minutes, free)

### Option A — Via GitHub (recommended)

1. Push this folder to a new GitHub repo
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your repo
3. In **Environment Variables**, add:
   - Key: `ANTHROPIC_API_KEY`
   - Value: your key from [console.anthropic.com](https://console.anthropic.com)
4. Click **Deploy** — you'll get a shareable URL

### Option B — Via Vercel CLI

```bash
# Install dependencies first
npm install

# Install Vercel CLI
npm i -g vercel

# Deploy (follow prompts)
vercel

# When asked about environment variables, add ANTHROPIC_API_KEY
# Or add it afterwards in the Vercel dashboard under Project → Settings → Environment Variables
```

---

## Run locally

```bash
npm install

# Copy the env template and add your key
cp .env.local.example .env.local
# Edit .env.local and replace the placeholder with your real key

npm run dev
# Open http://localhost:3000
```

---

## How it works

- `/pages/index.js` — the full React UI
- `/pages/api/claude.js` — the secure server-side proxy that calls Anthropic
- The browser never sees your API key — all calls go through `/api/claude`

---

## Sharing safely

Once deployed, you can share the Vercel URL with Aliyah or anyone on the team. They can use the tool fully without ever needing the API key.

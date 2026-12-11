# ska-NVDA

NVIDIA investments, exposure and the field. Published by Seeking Alpha Advisors, Research.

## What is here

- `index.html`: the whole report. Sections 1 to 13 are the SEC Form 13F exposure study. Section 14, "NVIDIA vs the Field", is the Seeking Alpha Advisors research note on chips, China and the leadership change.
- `src/`: the interactive charts, audio studio and reader telemetry.
- `server.ts`: local server and the audio API routes. `api/index.ts` exposes the same routes as a Vercel function.
- `public/research/nvidia-vs-the-field-sources.json`: the source register for section 14, with the time each page was opened in UTC.

## Deployment (Vercel)

Vercel builds the site with `vite build` and serves `dist/`. Pushing to `main` deploys to production.

## What the site depends on

| Dependency | Used for | If it is missing |
| --- | --- | --- |
| `GEMINI_API_KEY` (Vercel environment variable) | Podcast and narration audio at `/api/audio/*` | The page loads; audio buttons return an error |
| Firebase project in `firebase-applet-config.json` | Reader telemetry and comments (Google sign-in) | The page loads; the telemetry drawer does not work |
| Supabase table `research_room_leads` | Recording the name and email entered at the reader gate | Readers are still let in; the entry is not recorded |
| Google Fonts | Plus Jakarta Sans and IBM Plex Mono | System fonts are used |
| Source pages linked in section 14 | Proof for each figure | The sentence keeps its wording but loses its proof |

## Local development

```
npm install
npm run dev
```

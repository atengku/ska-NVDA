# ska-NVDA

NVIDIA investments, exposure and the field. Published by Seeking Alpha Advisors, Research.

## What is here

- `index.html`: the whole report. Sections 1 to 13 are the SEC Form 13F exposure study. Section 14, "NVIDIA vs the Illusion of Demand", is the Seeking Alpha Advisors research note on chips, China and the leadership change.
- Section 15, "Scorecard", scores five November calls against the Form 10-Q filed 9 December 2026 and sets cash in against cash out. Its source register is `public/research/nvidia-scorecard-sources.json`. It depends on one SEC EDGAR page; if that page moves, the figures keep their wording but lose their proof.
- `src/`: the interactive charts, audio studio and reader telemetry.
- `server.ts`: local server and the audio API routes. `api/index.ts` exposes the same routes as a Vercel function.
- `public/research/nvidia-vs-the-field-sources.json`: the source register for section 14, with the time each page was opened in UTC.
- `public/research/nvidia-capital-graph.cypher` and `nvidia-capital-graph-audits.cypher`: the capital graph behind section 12 as Neo4j Cypher, with its audit queries. Load the first, then run the second.

## Deployment (Vercel)

Vercel builds the site with `vite build` and serves `dist/`. Pushing to `main` deploys to production.

## What the site depends on

| Dependency | Used for | If it is missing |
| --- | --- | --- |
| `GEMINI_API_KEY` (Vercel environment variable) | Podcast and narration audio at `/api/audio/*` | The page loads; audio buttons return an error |
| Firebase project in `firebase-applet-config.json` | Reader telemetry and comments (Google sign-in) | The page loads; the telemetry drawer does not work |
| Supabase table `agentic_briefs_leads` (slug `ska-nvda`) | Recording the name, email, firm and date of birth (column `date_of_birth`, required at the gate from 12 Dec 2026, readers must be 18 or older; the gate carries no data notice, by instruction of the owner on 12 Dec 2026) entered at the reader gate | Readers are let in on the second try; the unlock event below still carries their name, email and date of birth |
| Supabase table `research_reader_events` | Reader telemetry: gate views, unlocks, section views and dwell time, audio plays, source clicks | The page works; reading activity is not recorded |
| Supabase table `agentic_briefs_opens` | Funnel stages (gate_view, unlocked, return_view) alongside the other research sites | The funnel count is missed |
| `public/audio/behind-the-wall.mp3` | The one minute audio brief on the gate (ElevenLabs, voice "Luke") | The play button reports that the brief is unavailable |
| Google Fonts | Plus Jakarta Sans and IBM Plex Mono | System fonts are used |
| Source pages linked in section 14 | Proof for each figure | The sentence keeps its wording but loses its proof |

## Local development

```
npm install
npm run dev
```

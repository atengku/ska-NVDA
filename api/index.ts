/* Vercel function: serves /api/audio/* using the same Express routes as server.ts. Needs GEMINI_API_KEY set in the Vercel project. */
import { createApiApp } from '../server.js';

export default createApiApp();

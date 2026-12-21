# BriefFlow frontend

The Next.js app proxies `/api/*` requests to the backend so browser requests
remain same-origin and the backend's httpOnly session cookie works without
browser CORS configuration.

1. Start the backend on `http://127.0.0.1:8000`.
2. Optionally copy `.env.example` to `.env.local` and set `BACKEND_URL` if the
   backend is running elsewhere.
3. Run `npm install` and `npm run dev`, then open `http://localhost:3000`.

The demo password is the `DEMO_PASSWORD` value used when running the backend
seed script. To generate briefs, set `ANTHROPIC_API_KEY` in the backend
environment; the model defaults to `claude-sonnet-5-5`.

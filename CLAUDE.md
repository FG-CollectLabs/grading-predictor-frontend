# grading-predictor-frontend: notes for Claude Code sessions

The pre-grader's website (grading.futuregadgetlabs.com): React 18 + TypeScript + Vite + Tailwind,
served from GitHub Pages. It only talks to the backend API
(FG-CollectLabs/grading-predictor-backend); it has no server or database of its own.

## Layout
- `src/App.tsx`: the routes (`HashRouter`, so URLs look like `/#/copies/123`) and the nav.
- `src/pages/`: one file per page (Factory, CopyReview, Settings, Developer, ...); `src/pages/analytics/` for the analytics pages.
- `src/components/`: shared pieces (CenteringEditor, AIRushButton, ConditionStep, ...).
- `src/api.ts`: **every** API call goes through the `api` object here (`get` / `post` / `patch` / `send`); add new calls there, not `fetch` in a page.
- `src/types.ts`: the API's response shapes. Keep them in step with the backend's JSON (`internal/predictor/*.go`); a field the backend may leave out is optional (`?`).
- `src/lib/`: logic without React (auth, `corners.ts` = a port of the engine's corner check). `src/utils/`, `src/data/`, `src/brand/`: helpers, static data, brand mark.
- `src/pages/Developer.tsx` is the architecture guide shown on the site: update it when the pipeline or infrastructure changes.

## Run and test
```
npm ci                 # install (Node 22)
npm test               # unit tests (Vitest), no browser or network
npm run typecheck      # tsc -b (strict, noUnusedLocals/Parameters)
npm run build          # typecheck + production build into dist/
npm run dev            # local dev server; VITE_API_URL defaults to http://localhost:8084
```
The checks a change must pass (from the repo root): `npm ci --no-audit --no-fund`, `npm test`, `npm run build`.

## Tests
- Vitest, files next to what they test: `src/foo.ts` → `src/foo.test.ts` (see `src/api.test.ts`, `src/lib/corners.test.ts`).
- Test logic that has no React or DOM: parsing, formatting, geometry, decisions moved out of a component into a plain function. Build inputs in the test (e.g. a synthetic image, as `corners.test.ts` does); never call the real API, Firebase or the network.
- Use `it.each` tables for input → output cases.
- There are no component or browser tests. When a change is mostly UI, pull the logic into a function and test that.

## Conventions
- Match the code around you: function components and hooks, Tailwind classes, the colour tokens in `tailwind.config.js` (`text-muted`, `bg-surface`, `text-accent`, ...).
- Plain, short UI text. Say what happened and what to do next ("AI limit reached (not retried; check it yourself)").
- A page that needs a new backend field: change `types.ts`, and make the page work when the field is missing, since the backend may deploy later.
- Comments say why, not what.

## Hard rules
- **No secrets in the build.** Nothing secret goes in `VITE_*` variables, the source or `localStorage` defaults: the built site is public. The admin token is typed by the user (Settings › API token) or comes from Google sign-in. Never put a token in a URL.
- Never commit `.env*` files or credentials.
- The site never writes to production directly. It only calls the API, and the bot doesn't run it against production.
- Phil reviews and merges every PR. Merging to `master` deploys the site (`.github/workflows/deploy.yml` pushes `dist/` to the `gh-pages` branch).
- A change that needs a backend change: say so in the PR, link the backend PR, and say which merges first.

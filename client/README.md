# TeamFlow client

React 19 + Vite single-page application for TeamFlow. See the
[root README](../README.md) for the full project overview, setup, and API documentation.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173 (proxies /api to http://127.0.0.1:5000)
```

The server must be running separately (`cd ../server && npm run dev`).

## Scripts

- `npm run dev` — start the Vite dev server
- `npm run build` — production build into `dist/`
- `npm run preview` — preview the production build
- `npm run lint` — ESLint

## Structure

`src/api/` (Axios wrappers), `src/pages/` (route screens), `src/components/`
(shared UI plus `dashboard/`, `teams/`, `projects/`, `tasks/`, `notifications/`),
`src/context/` (auth session), `src/routes/` (route guards), `src/styles/`
(design tokens and per-area stylesheets), `src/utils/` and `src/hooks/`.

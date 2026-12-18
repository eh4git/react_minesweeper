# Retro Minesweeper

A React and TypeScript Minesweeper game styled with Sass.

## Development

Use Node.js 24, then run:

```sh
npm install
npm start
```

Run `npm run build` to type-check and produce a Vite build in `dist/`. Run `npm run preview` to serve that build locally.

## Score API

Create `server/.env` from `server/.env.example` and set `MONGODB_URI` to your Atlas connection string. `DB_NAME` defaults to `minesweeper` and `PORT` defaults to `3001`. Start the API with `npm run server`. The database user needs access to the configured database. Scores are stored in its `high_scores` collection.

- `POST /api/scores`: JSON body `{ "difficulty": "easy", "time": 42, "name": "Erik" }`. Time is an integer in seconds (0–604800); difficulty is `easy`, `intermediate`, `hard`, or `expert`. Name is optional (defaults to `Anonymous`) and must contain 1–15 characters when provided. A UUIDv4 `submissionId` may be supplied to make retries safe. Returns the saved score with status 201, or 200 for an identical retry.
- `GET /api/scores?difficulty=easy`: returns `{ "scores": [...] }`, with up to ten fastest scores, ordered by time and then submission time. Omit the difficulty parameter for the ten fastest scores across all difficulties.

The game submits completed wins and shows the shared leaderboard alongside local personal bests. In development, Vite proxies `/api` to the server on port 3001; in production, route `/api` to the Express server on the same origin. These endpoints store client-submitted scores; they do not verify gameplay.


## Vercel deployment

Vercel builds the Vite frontend into `dist` and runs `api/scores.js` as a Node.js function. Set `MONGODB_URI` as a Vercel environment variable for each deployment environment; `DB_NAME` is optional and defaults to `minesweeper`. The local `server/.env` file is not deployed. If the project framework is not auto-detected, select Vite in the Vercel project settings. Use Node.js 24. Atlas network access must permit Vercel's connections. The function reuses a MongoDB connection within each warm instance.

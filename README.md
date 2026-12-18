# Star Cards

A mobile-first React/Vite prototype for a fictional Indian cinema trump-card game.

## Run locally
```bash
npm install
npm run dev
```

## Build for hosting
```bash
npm run build
```
The production site is generated in `dist/`.

## Deploy on Cloudflare Pages
1. Push this repository to GitHub.
2. In Cloudflare Dashboard, open Workers & Pages → Create → Pages → Connect to Git.
3. Select `Star-cards`.
4. Framework preset: **Vite**.
5. Build command: `npm run build`.
6. Build output directory: `dist`.
7. Deploy.

## Prototype scope
- 52 fictional character cards with fictional stats.
- Five stats: age, years of experience, number of movies, highest-grossing film amount, and total collection.
- Online multiplayer for 2–4 players, with private hands and server-resolved rounds.
- Deck browser, industry filters, search, quick rules and round history.

Online multiplayer uses authenticated users, room codes, private player hands, atomic server-side round resolution and realtime synchronization. Rooms support 2–4 players. Cards are dealt as evenly as possible; each round compares every active player's top card, and the round winner collects all cards played.

All character names, portraits and statistics are fictional placeholders. Portrait graphics are abstract CSS silhouettes, not depictions of real actors or movie characters.

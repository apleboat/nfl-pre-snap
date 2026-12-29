# Homepage walkthrough

The homepage lets a visitor try PRESNAP before reading about it. The demo card in the hero sends real requests to the engine, and the sections below it explain why the numbers can be trusted. The request bar, code tabs, charts and Example/Live label are separate components, so the [playground](playground.md) can share them.

It renders at `/dev` during local development. The coming soon page stays at `/`, and production builds redirect `/dev` to it.

## 1. Run it

Start the engine and the web app, then open http://localhost:3000/dev.

```sh
docker compose up --build -d
```

```sh
npm --prefix web run dev
```

`NEXT_PUBLIC_API_URL` in `web/.env.local` must be `http://localhost:8080`. Use `localhost` in the browser too, because the engine only accepts browser requests from `http://localhost:3000` and `http://localhost:5173`.

## 2. Follow the page from top to bottom

[`dev/page.tsx`](../web/app/dev/page.tsx) lists the sections in order. Most of them live in [`home-sections.tsx`](../web/app/home-sections.tsx).

Two kinds of components are at work:

- A **server component** is turned into HTML ahead of time and sends no JavaScript of its own to the browser. Text, tables and the season chart are server components.
- A **client component** starts with `"use client"` and also runs in the browser, because it reacts to clicks. The demo card, Quickstart, navigation and Copy button are client components.

## 3. Follow one request

1. Pick a preset. `demo-card.tsx` keeps the preset and week as **state**, which is data React remembers between renders. The request path is computed from that state, so the request bar always shows what Run will send.
2. Press Run. `request` in `playground-client.ts` calls the engine and stops waiting after 10 seconds.
3. In the engine, the request goes from a controller to a service to a repository, which reads PostgreSQL. The answer comes back as JSON.
4. The card saves the answer under the exact path that asked for it, then draws whichever answer matches the current path.

Step 4 is why a slow answer never appears under the wrong request. If you press Run and then switch presets, the late answer is saved under the old path and the new preset ignores it.

## 4. Tell Example from Live

The files in `web/app/examples/` are real engine responses. `replay.json` keeps only the fields the season chart uses.

| Situation | What the card shows |
|---|---|
| Preset at its original week, before Run | The saved response, labeled Example |
| After a successful request | The engine's response, labeled Live |
| Another week, before Run | No result, and a prompt to press Run |
| Failed request | What went wrong. The example stays only if it answers that same request |

To refresh a full example, save the engine's response over the old file:

```sh
curl 'http://localhost:8080/api/players/00-0036963/matchup?season=2025&week=6' -o web/app/examples/matchup.json
```

## 5. Read the charts

The charts are plain `div` elements whose height or width comes from the data. The season replay uses one set of elements for both layouts: CSS draws columns on wide screens and rows on phones.

Null and zero mean different things. Week 1 has no earlier games, so its average is null and no marker is drawn. Week 8 is a bye, shown as text. Week 13 is a real 0-yard game, shown as `0`.

## 6. Change something

- Presets: the `presets` list in `demo-card.tsx`.
- API reference rows: `endpointGroups` in `requests.ts`.
- Homepage layout: `home.module.css`. Shared component styles: `research.module.css`. A **CSS module** keeps its class names private to the files that import it, so the homepage can't restyle `/docs` by accident.
- Players: `illustrations.tsx` draws them, `stadium.tsx` and `home-sections.tsx` place them. The hero uses `<Stadium redrawn />` for the new player art. The coming soon page leaves `redrawn` out, so it keeps the old art. At launch, delete the old `Quarterback`, `Defender` and `Receiver` along with that prop.

Then check your work from `web/`:

```sh
npx tsc --noEmit
```

```sh
npm run build
```

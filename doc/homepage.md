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

`NEXT_PUBLIC_API_URL` in `web/.env.local` must be `http://localhost:8080`. The site's server sends the API requests. Use `localhost` in the browser too, because the footer's status check goes straight to the engine, which only accepts the addresses in `PRESNAP_ALLOWED_ORIGINS`.

## 2. Follow the page from top to bottom

[`dev/page.tsx`](../web/app/dev/page.tsx) lists the sections in order. Most of them live in [`home-sections.tsx`](../web/app/home-sections.tsx).

Two kinds of components are at work:

- A **server component** is turned into HTML ahead of time and sends no JavaScript of its own to the browser. Text and tables are server components. The season chart is a client component, because it reacts to the pointer and the keyboard.
- A **client component** starts with `"use client"` and also runs in the browser, because it reacts to clicks. The demo card, Quickstart, navigation and Copy button are client components.

## 3. Follow one request

1. Pick a preset. `demo-card.tsx` keeps the preset and week as **state**, which is data React remembers between renders. The request path is computed from that state, so the request bar always shows what Run will send.
2. Press Run. `request` in `playground-client.ts` calls the engine through the site's own [server route](api-keys.md#6-how-the-website-uses-keys) and stops waiting after 10 seconds.
3. In the engine, the request goes from a controller to a service to a repository, which reads PostgreSQL. The answer comes back as JSON.
4. The card saves the answer under the exact path that asked for it, then draws whichever answer matches the current path.

Step 4 is why a slow answer never appears under the wrong request. If you press Run and then switch presets, the late answer is saved under the old path and the new preset ignores it.

## 4. Tell Example from Live

The files in `web/app/examples/` are real engine responses. `replay.json` keeps only the fields the season chart uses, including each week’s opponent.

| Situation | What the card shows |
|---|---|
| Preset at its original week, before Run | The saved response, labeled Example |
| After a successful request | The engine's response, labeled Live |
| Another week, before Run | No result, and a prompt to press Run |
| Failed request | What went wrong. The example stays only if it answers that same request |

To refresh a full example, save the engine's response over the old file:

```sh
curl 'http://localhost:8080/api/v1/players/00-0036963/matchup?season=2025&week=6' -o web/app/examples/matchup.json
```

## 5. Read the charts

The charts are plain `div` elements whose height or width comes from the data. The season replay puts a soft block behind each bar for the average before that game. It uses one set of elements for both layouts: CSS draws columns on wide screens and rows on phones. Pointing at a week, tapping it or using the arrow keys shows its opponent, yards and average. The playground uses the same component; [How a weekly chart is drawn](playground.md#how-a-weekly-chart-is-drawn) explains it.

Null and zero mean different things. Week 1 has no earlier games, so its average is null and no block is drawn. Week 8 is a bye, shown as text. Week 13 is a real 0-yard game, shown as `0`.

## 6. See how the hero fits every screen

The hero has two stadiums, and CSS shows one of them:

- **1200px and wider:** [`hero-stadium.tsx`](../web/app/hero-stadium.tsx). Each piece keeps its size and is pinned to the left or right edge. A wider window adds field between the two sides instead of making the pixels bigger. The dashes of the pass are placed by percentage, so the pass always runs from the quarterback's hand to the ball.
- **Below 1200px:** `<Stadium redrawn />` from `stadium.tsx`, one picture that scales with the window. The demo card sits under the players.

Desktop uses one layout from 1200px up. The 72px nav sits over a 764px hero. From the top of that hero, the headline starts at 40px, the 816px-wide card starts at 306px and the field begins at 380px. Switching tabs keeps the card at 350px. Code scrolls inside it. The week and request share one row, with the week strip under “Games used”.

At 1600px only the players, their shadows and the endpoints of the pass change. The players use Paper’s 0.56 and 0.67 scales. The original SVGs use three pixels per square, so the CSS applies those scales to the four-pixel grid dimensions in the design. Below 1280px the defender hides to leave room for the catch.

`--page-width` in `globals.css` caps content at 1184px. The same file defines the headline, title, body, control, code and chart sizes shared with the playground and docs. The phone rules change those variables at 760px. Keep the stadium’s painted yard numbers separate from interface text.

By day the same pieces show a blue sky, sun and clouds. [Light mode and footer](light-mode.md) explains how the drawings change.

## 7. Check the layout

At 1440×800, the card should end at y = 728. Switch between all presets and response tabs, then press Run. The card should stay still and GET should stay on one line. At 1728px the field gets wider while the card keeps its width. At 390px check the pass above the stacked controls. Scroll to the cutoff field and check that both teams stand above the week labels.

## 8. Change something

- Presets: the `presets` list in `demo-card.tsx`.
- API reference rows: `endpointGroups` in `requests.ts`.
- Colors: the variables in `globals.css`. Each has a light and a dark value.
- Top bar links: `items` in `site-nav.tsx`. Addresses it shares with the footer are in `site-links.ts`.
- Footer links: `columns` and `legal` in `site-footer.tsx`.
- Homepage layout: `home.module.css`. Shared component styles: `research.module.css`. A **CSS module** keeps its class names private to the files that import it, so the homepage can't restyle `/docs` by accident.
- Players: `illustrations.tsx` draws them, `stadium.tsx` and `home-sections.tsx` place them, and `hero-stadium.module.css` places the wide hero. Every height there counts from `--field`, the top of the grass. The hero uses `<Stadium redrawn />` for the new player art on small screens. The coming soon page leaves `redrawn` out, so it keeps the old art. At launch, delete the old `Quarterback`, `Defender` and `Receiver` along with that prop.

Then check your work from `web/`:

```sh
npx tsc --noEmit
```

```sh
npm run build
```

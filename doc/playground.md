# Playground walkthrough

The playground is where a visitor picks a player and a week, sees the answer drawn as a chart, and copies the request into their own code. The homepage shows one example. The playground lets people ask their own question, which makes it the step between reading about PRESNAP and building with it. Similar matchups and Teammate absence come next and will use the same page, URL and code panel.

It renders at `/playground` during local development. Production builds redirect it to `/`.

## 1. Run it

Start the engine and the web app, then open http://localhost:3000/playground.

```sh
docker compose up --build -d
```

```sh
npm --prefix web run dev
```

Use port 3000. The engine only accepts browser requests from `http://localhost:3000` and `http://localhost:5173`, so any other port shows "Couldn't reach the API".

## 2. Keep the request in the URL

Open this link and the page rebuilds the same result:

```text
/playground?feature=matchup&player=00-0036963&season=2025&week=6
```

[`url-state.ts`](../web/app/playground/url-state.ts) reads and writes that URL. `parse` checks every value, because anyone can type anything into an address bar. A bad value falls back to a default.

There are two copies of the choices:

- The **URL** holds the request whose result is on screen.
- The **draft** holds what the visitor is choosing now. The request bar shows the draft.

Run copies the draft into the URL. That adds a browser history entry, so reload, Back and shared links work. While the two differ, a yellow line says the result is for the earlier request.

| Feature | Choices in the URL |
|---|---|
| Matchup, Stats | player, season, week |
| Signals | season, week, position, team |
| Replay | player, season |

## 3. Search for a player

[`player-picker.tsx`](../web/app/playground/player-picker.tsx) calls `/api/players?name=`. It waits until typing stops for a quarter of a second, so a nine-letter name sends one request and not nine. This is called **debouncing**.

The box is a **combobox**: a text field with a list attached. Focus stays in the text field while the arrow keys move a highlight through the list. `aria-activedescendant` tells screen readers which row is highlighted.

The list itself is [`menu.tsx`](../web/app/menu.tsx). Season, position and team use the same list through [`dropdown.tsx`](../web/app/dropdown.tsx), which replaces the browser's own select:

- Arrow keys, Page Up, Page Down, Home and End move. Enter picks, Escape closes, and typing jumps to a match.
- The menu opens above its field when there is no room below.
- The list still scrolls natively. The browser's scrollbar is hidden, and the column of blocks next to it is drawn from the scroll position. Dragging the blocks sets that position.

[`team-helmet.tsx`](../web/app/team-helmet.tsx) holds one 13 by 11 pixel drawing and colors it from `teams.ts`, so there are no 32 image files.

## 4. Pick a week

[`week-field.tsx`](../web/app/playground/week-field.tsx) draws the season as a football field with 18 weeks. The first down marker stands before the chosen week. Weeks to its left count. Later weeks stay dark, because the answer can't use them.

Pointing at a week is only a **preview**. The crew runs the marker there, and the weeks change one by one as it passes them. Clicking, or letting go after a drag, sets the week in the draft. Moving the mouse away runs the marker back.

Three things decide what you see:

- `week` is the week that's set. It belongs to `playground.tsx`, which builds the request from it.
- The **goal** is where the marker should go: the previewed week, or else the set week.
- `--at` is where the marker is now. The colors, the week number and the text all follow it.

[`use-run.ts`](../web/app/playground/use-run.ts) moves the marker with a **spring**: the further away the goal is, the harder it pulls. This one is critically damped, which means it arrives as fast as it can without bouncing. It keeps its speed when the goal changes, so changing your mind mid-run bends the run instead of restarting it. A drag skips the spring, so the marker stays exactly under the pointer.

The marker moves on every frame, but React only renders when the week, pose or direction changes. In between, `use-run.ts` writes `--at` straight to the field, and CSS moves the marker.

The keyboard and screen readers use a **range input**, the browser's own slider, which is there but invisible. It already handles the arrow keys, Home and End, and it can't go below Week 9 in Signals. With reduced motion turned on, the marker moves without running. Replay covers every week, so its field is all green and has nothing to press.

[`chain-crew.tsx`](../web/app/playground/chain-crew.tsx) holds the crew's pixels, exported from the ChainCrew component in Paper. If the art changes there, export it again instead of editing the paths.

Below 960px the week arrows come back, because 18 weeks no longer fit at a size that is easy to tap. Tapping and dragging the field still work.

## 5. Follow one request

1. The URL changes, so `playground.tsx` computes a new API path from it.
2. `use-request.ts` sends that path with `request` from `playground-client.ts`.
3. In the engine, the request goes from a controller to a service to a repository, which reads PostgreSQL. The answer comes back as JSON.
4. The answer is saved together with the path that asked for it. The page draws it only while that path is still the current one.

The last step stops a slow answer from replacing a newer one.

## 6. Read the results

[`results.tsx`](../web/app/playground/results.tsx) has one component per feature. Each opens with a band in the team's color, with the player and the main numbers on it. The charts follow, then the code card.

- **Matchup** draws rushing yards for running backs, passing yards for quarterbacks and receiving yards for receivers and tight ends. The defense side follows: yards allowed on the ground or through the air.
- **Stats** takes its averages from `trends`. The last 3 and last 5 show `n/a` until the player has that many games.
- **Signals** shows one player at a time, biggest change first. The signals response has averages for the earlier weeks but no weekly values, so the page also requests that player's stats to draw those bars.
- **Replay** shares the homepage chart. Here the weeks he beat his average use his team's color, and the chart keeps its columns on phones.

A null average draws no number. A real zero shows as `0`. "none" means the player has no game that week. The stats response doesn't say whether that was a bye or a missed game, so the page doesn't guess.

`code-panel.tsx` shows the request as curl, JavaScript or Python next to the response. Its docs link opens the [docs site](docs-site.md) for Stats and Matchup. Signals and Replay go to the files in `doc/` on GitHub until the docs site covers them. It shortens long lists in the JSON, because a season replay is over 800 KB. Copy still gives the full response.

## 7. Color a team

[`teams.ts`](../web/app/teams.ts) lists 32 teams under the engine's team codes. Each has a jersey, gloves, a background (`side`) and a color for numbers and bars (`chart`). `kit` turns those into sprite colors and darkens the jersey for trim and shadow.

Two teams can have jerseys that look alike, such as Kansas City and San Francisco. `jerseysClash` measures how different they look in **OKLab**, a color space where distance matches what the eye sees. Under a distance of 12, the defense wears white.

CSS receives the colors as variables. An unknown team sets none, so the matchup falls back to green and purple.

## 8. Change something

- A new feature: add its choices to `fields` and its path to `toPath` in `url-state.ts`, a tab in `playground.tsx`, and a component in `results.tsx`.
- Positions in the signals filter: `positions` in `url-state.ts`.
- Layout: `playground.module.css`. Crowded bars use **container queries**, which react to the width of their own chart instead of the whole window.
- The stadium behind the title: `Stadium` in `page.tsx`. Each piece is placed on its own, so wide screens get more field without larger art.

Then check your work from `web/`:

```sh
npx tsc --noEmit
```

```sh
npm run build
```

Try these by hand: Week 8 for Amon-Ra St. Brown (bye), Week 1 (no earlier games), Week 3 (small sample), and the page with the engine stopped.

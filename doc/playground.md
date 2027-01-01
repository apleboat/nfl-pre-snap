# Playground walkthrough

The homepage, playground and docs share one text scale. The playground puts six live NFL endpoints beside a week picker so you can change the cutoff, compare results and copy the request without losing your place. The two new comparisons reuse the existing Spring API, so you can check the numbers against the response in Code.

Open `/playground` in development or production.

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

The controls update the address as soon as you make a choice. Browser **history** is the list of addresses that Back and Forward visit. The first week change adds an entry with `pushState`. Further changes within 300ms replace that entry with `replaceState`. Dragging commits once on release. Next’s `useSearchParams` reads the address again on navigation. The `merge` function keeps choices the current endpoint does not need.

| Feature | Choices in the URL |
|---|---|
| `stats`, `matchup` | player, season, week, stat |
| `similar` | player, season, week |
| `absence` | player, season, week, without, stat |
| `signals` | season, week, position, team |
| `replay` | player, season, stat |

`stat` is `passing`, `rushing` or `receiving`, and only appears after you switch. It's the one choice that never reaches the engine: `toHref` writes it to the address and `toPath` leaves it out, so switching sends no request.

## 3. Search for a player

[`player-picker.tsx`](../web/app/playground/player-picker.tsx) calls `/api/v1/players?name=`. It waits until typing stops for a quarter of a second, so a nine-letter name sends one request and not nine. This is called **debouncing**.

The field only searches. It never shows the chosen player, so nobody mistakes it for a dropdown. Pressing `/` anywhere outside a text field focuses it. When it opens empty, it shows up to three Recent players, which the browser keeps in localStorage. A blocked storage setting only means Recent is forgotten on reload. The engine sorts matches by the last season each player was in the league, newest first, and then by name. So "josh allen" lists Buffalo's quarterback before a center who left years ago. The part of the name that matches is bold.

### The team list

[`team-list.tsx`](../web/app/playground/team-list.tsx) shows the chosen player's team below the search, so switching to a teammate takes one click. It makes up to two requests:

1. `/api/v1/seasons/{season}/players?playerId=...&week=...` returns the team this player was on before the picked week. Search only knows the latest team, which is wrong for a player who was traded later. Jakobi Meyers in 2025 is with Las Vegas in Week 10 and with Jacksonville from Week 11.
2. `/api/v1/teams/{team}/players?season=...&week=...` returns that team's players, most targets first. The list shows the top four. A chosen player outside the top four goes first, followed by the top three.

Picking someone already in the list keeps the list as it is, so names don't move under the pointer. A new week, season or outside player loads it again. After a week change the list waits one second, because nobody reads it while stepping through weeks. It then asks for the same team's players first. If the chosen player is among them, the first request isn't needed. Replay leaves `week` out and counts the whole season. If a request fails, the chosen player still shows and search keeps working. Teammate absence shows only the chosen player, and Signals has no player.

A player without a team gets a plain gray helmet and "No team". The page never says "Free agent", because the data doesn't: every row in `nfl.players` has a `latest_team`, and statuses such as `CUT` stay on players who left the league years ago.

The box is a **combobox**: a text field with a list attached. Focus stays in the text field while the arrow keys move a highlight through the list. `aria-activedescendant` tells screen readers which row is highlighted.

The list itself is [`menu.tsx`](../web/app/menu.tsx). Season, position and team use the same list through [`dropdown.tsx`](../web/app/dropdown.tsx), which replaces the browser's own select:

- Arrow keys, Page Up, Page Down, Home and End move. Enter picks, Escape closes, and typing jumps to a match.
- The menu opens above its field when there is no room below.
- The list still scrolls natively. The browser's scrollbar is hidden, and the column of blocks next to it is drawn from the scroll position. Dragging the blocks sets that position.

[`team-helmet.tsx`](../web/app/team-helmet.tsx) holds one 13 by 11 pixel drawing and colors it from `teams.ts`, so there are no 32 image files. An empty or unknown team code gets the gray helmet with white tape.

## 4. Pick a week

[`week-field.tsx`](../web/app/playground/week-field.tsx) draws the season as a football field with 18 weeks. The chain crew stands before the chosen week and carries an orange sign with its number. Weeks to its left count. Later weeks stay dark, because the answer can't use them.

There are four ways to set the week: drag the sign, press an arrow on the sign, press a week on the field, or use the Week control beside Season. All four change the same draft, so they always show the same week. `WeekPicker` creates the Week control and hands it to `playground.tsx`, which places it among the dropdowns.

Pointing at a week is only a **preview**. The chain crew runs there and the sign counts the weeks on the way. Weeks being added light up and weeks being dropped go dark, and arrows on the turf point to the target. On longer runs, faded copies of the crew trail behind. Clicking, or letting go after a drag, sets the week in the draft. Moving the mouse away runs the crew back.

On a first visit, a bubble says "Drag to change the week" and the crew steps one week back and returns. Both stop for good after the first move, which the browser remembers in **localStorage**, a small store that survives closing the page.

### The week being played now

The season in progress has one more marker. A white "This week" tag stands on a pole at the current week. Going back leaves the pole where it is and pulls the chain out from it, like a loss of yards. The weeks given up turn brown and say how many weeks back you are. Coming forward turns them green again. Clicking the tag returns to the current week, and with the sign already there the tag joins it. Finished seasons have no tag, no chain at rest and no brown weeks.

The page can't know the current week by itself, so it asks once:

1. `useCalendar` in [`playground.tsx`](../web/app/playground/playground.tsx) requests the season list and `/api/v1/seasons/current`, which answers `{"season": 2026, "week": 17}`.
2. [`SeasonDirectoryController`](../engine/src/main/java/com/presnap/engine/player/SeasonDirectoryController.java) finds the next regular-season game in `nfl.schedules`, counting games today in US Eastern time, and returns its week. Week 17 therefore starts the day after Week 16's last game and lasts through its own last game. If no game is within seven days, the season is over or hasn't started, and both values are null.
3. If the answer is for the season you picked, `WeekPicker` gets it as `current`. For any other season, or if the request fails, `current` is undefined and the picker works as it does for a finished season.

`tagAt` in `week-field.tsx` works out from the field's width whether the tag fits beside the sign. If it doesn't, which is common on phones, the text at the top says it instead, like "1 week back. Data through Week 15". The tag is also a button, so Tab and Enter reach it.

To try it, open [Week 12 of 2026](http://localhost:3000/playground?feature=stats&player=00-0036963&season=2026&week=12) and click the tag. Then switch the season to 2025, and the tag and brown weeks disappear.

### Where the playground opens

A URL that names a season always gets that season. Without one, `startFrom` in `playground.tsx` picks the season being played and its current week, so a plain `/playground` opened on Week 17 of 2026 at the end of December 2026. A URL that names the current season but no week opens on the current week too. Signals still can't start before Week 9.

Two cases use the newest season in `/api/v1/seasons` instead, at the usual opening week (10, or 13 for Signals): the months between seasons, and the first days of a new season, when the schedule is known but no games have been loaded. The page waits for these answers before it asks for anything else, so it never shows one season and then jumps to another. If neither request works, it falls back to the season in `defaults` in `url-state.ts`, and the result shows the error.

The examples on the homepage are saved 2025 answers, so they keep their season.

### How the crew moves

Three things decide what you see:

- `week` is the week that's set. It belongs to `playground.tsx`, which builds the request from it.
- The **goal** is where the crew should go: the previewed week, or else the set week.
- `--at` is where the crew is now. The colors, the week number and the text all follow it.

[`use-run.ts`](../web/app/playground/use-run.ts) moves the crew with a **spring**: the further away the goal is, the harder it pulls. This one is critically damped, which means it arrives as fast as it can without bouncing. It keeps its speed when the goal changes, so changing your mind mid-run bends the run instead of restarting it. A drag skips the spring, so the sign stays under the pointer.

The crew moves on every frame, but React only renders when the week, pose, direction or number of copies changes. In between, `use-run.ts` writes `--at` straight to the field, and CSS moves the crew.

The keyboard and screen readers use a **range input**, the browser's own slider, which is there but invisible. It already handles the arrow keys, Home and End, and it can't go below Week 9 in Signals. With reduced motion turned on, the crew moves without running, and there are no copies and no first visit step. Replay covers every week, so its field is all green and has no sign.

[`chain-crew.tsx`](../web/app/playground/chain-crew.tsx) holds the crew's pixels, exported from the ChainCrew component in Paper. If the art changes there, export it again instead of editing the paths.

"12 weeks used" and "Not used" are painted on the grass, and each one hides when its side is too narrow. Replay only needs a season. Phones show a small field first, which opens this one; see [On a phone](#8-on-a-phone).

## 5. Follow one request

1. `playground.tsx` updates the controls and URL. `toPath` turns those choices into the engine path.
2. `useAnswer` in [use-request.ts](../web/app/playground/use-request.ts) sends the first request and endpoint switches immediately. Week changes wait 300ms so several quick steps send only the last week. The loading timers start when the request goes out.
3. `request` in `playground-client.ts` calls `/api/playground/...` on the site, which adds the API key and calls Spring. `recall` in the same file wraps `request` and keeps up to 60 answers for five minutes, so going back to a week doesn't send anything. The controller reads the parameters, the service applies the cutoff, and repositories supply the records for the calculation. Spring serializes the Java records into JSON.
4. Every load shows the same thin bar, [loading-bar.tsx](../web/app/playground/loading-bar.tsx), along the top edge of the result box. On the first visit it shows at once, with only the endpoint's name and the loading text below it. Later requests change nothing for the first 200ms, so fast replies don't flash. The bar runs to 60%, slows down and waits at 90%. It can't know how long the engine needs, so it only shows that work is going on.
5. For a new endpoint, player, week or season, the last result stays in the box at 50%, with the choice it was loaded for, and then changes once. The HTML `inert` attribute blocks clicks on those old values and hides them from screen readers. The line under the headline says what is loading: "Loading stats" for a new endpoint, or "Loading data through Week 9" for the rest. Result and Code stay usable. Code shows the new request at once, next to the old response at 50%.
6. The result carries `aria-busy` while pending. A single status outside that busy area announces the loading text, which changes to “Still loading” after five seconds. With reduced motion the bar stands still at 60%.
7. A response replaces the old result immediately. The bar runs to the end in 150ms and fades on top of it. A new choice during a load restarts the bar. React cleans up the previous effect when the choice changes, cancelling timers and marking outstanding work stale so a late reply cannot overwrite the latest answer. A failure removes the bar and the old result, and offers Try again. At the limit of 30 requests a minute, the box says so. The server's `Retry-After` header gives the seconds to wait, and the page then sends the request again by itself.

To try this, throttle requests in browser developer tools. Switch from Stats to Similar matchups and open Code while the bar runs. Return to Result, wait for the answer, then step forward several weeks quickly. Check that only the last week wins. Block the API request, change weeks, unblock it and retry to see the empty box after an error.

## 6. Read the results

`results.tsx` derives a headline and sample from the same answer as the charts. Result and Code share the panel. A small sample turns the sample line yellow. Week 1 has no earlier games.

- **Similar matchups** uses `similarMatchups.games` in engine order. The bar in front shows the game value. The soft block behind it shows that player’s average entering the game. Changing metrics switches the value, prior, difference and summary together. The limits describe how closely roles had to match. An empty list retains the band and warnings. See [Similar matchups](similar-matchups.md).
- **Teammate absence** first requests the directory without a teammate ID. Only this response has suggestions. The first suggestion fills an unspecified choice. Without suggestions, it is the teammate with the most targets before the picked week, because the options are in alphabetical order. The menu lists quarterbacks, backs, receivers and tight ends before other positions. The page replaces the URL with the selected ID and requests the split and Stats in parallel. Stats supplies weekly bars. The split supplies the two averages, counts and changes. Gray unconfirmed weeks stay out of both groups. A zero count means the average is unavailable. See [Teammate absence](teammate-absence.md).
- **Matchup** compares the player's yards with what the defense allows. The defense side follows the player's: yards allowed on the ground or through the air.
- **Stats** takes its averages from `trends`. The last 3 and last 5 show `n/a` until the player has that many games.
- **Signals** shows one player at a time, biggest change first. The signals response has averages for the earlier weeks but no weekly values, so the page also requests that player's stats to draw those bars.
- **Replay** shares the homepage chart. Here the weeks he met or beat his average use his team's color, and the chart keeps its columns on phones.

### Switch between rushing, receiving and passing

Stats, Matchup, Teammate absence and Replay open on the yards the position is known for. A switch beside Result and Code changes them, so you can see a running back's receiving yards.

The switch only offers what the player has. `yardsFor` in `results.tsx` looks through the games in the response for a carry, a target or a pass attempt, so the same rule covers every position:

- A receiver who ran the ball gets Rushing. One who never did gets no switch.
- A defender who also plays offense, such as Travis Hunter in 2025, gets the yards he has. Any other defender has nothing to chart, and the page says so.
- The position's own yards come first, then the kind with the most tries. A skill player with no yards at all keeps his position's chart, with zeros.

Only games before the picked week count, so a receiver's Rushing appears the week after his first run. Replay counts the whole season. Teammate absence also needs the kind in the engine's `difference`, which follows the same rule. `pickYards` uses the kind in the URL if this player has it, and the first one otherwise. That's why your choice survives a new week, player or endpoint, but nobody gets a chart of something they never did. Similar matchups has its own list of metrics for each position, because it compares other players, and Signals picks the metric that changed.

### How a weekly chart is drawn

Every weekly chart is one component, [`week-bars.tsx`](../web/app/week-bars.tsx). It draws divs, and the CSS in `research.module.css` sizes them from two numbers per week: the value and the average, each as a share of the largest one in the chart.

| Chart | Block behind the bar | Bar color |
|---|---|---|
| Replay | The average before that game | Team color at or above it, gray below it, dark green with no earlier games |
| Stats, Matchup | One average for the whole chart | Team color |
| Teammate absence, Signals | None, so the bar fills the column | The key explains it |

A null average draws no block. A real zero is a 2px bar with `0` above it. On a player's chart, "bye" means the team was off, from `byeWeeks` in the stats response. "n/a" means the team may have played without the player. Around a trade the engine only calls a week a bye when both teams were off.

Games a teammate missed are orange. A team whose own bars are close to orange, such as Cincinnati, gets yellow instead. `outColors` in `teams.ts` compares the colors for each theme.

In a replay, pointing at a week or tapping it opens a card with the opponent, the yards and the average before the game. The keyboard gets one **slider**, a control with one Tab stop whose value changes with the arrow keys. Left and right move a week, Home and End jump to the ends, and Escape closes the card. Screen readers also get a sentence for every week.

A chart with more than 12 weeks in 400px or less has no room for numbers, so it hides them. On the homepage and in a narrow desktop column, a line above the chart shows the picked week, starting with the latest one played. Its space is always reserved, so nothing moves. On the phone playground, tapping a week opens the same card as in a replay.

`code-panel.tsx` shows the request as curl, JavaScript or Python next to the response. Its docs link opens the [docs site](docs-site.md) for Stats and Matchup. The other four endpoints go to the files in `doc/` on GitHub until the docs site covers them. It shortens long lists in the JSON, because a season replay is over 800 KB. Copy still gives the full response.

## 7. Color a team

[`teams.ts`](../web/app/teams.ts) lists 32 teams under the engine's team codes. Each has a jersey, gloves, a background (`side`) and a color for numbers and bars (`chart`). `kit` turns those into sprite colors and darkens the jersey for trim and shadow.

Two teams can have jerseys that look alike, such as Kansas City and San Francisco. `jerseysClash` measures how different they look in **OKLab**, a color space where distance matches what the eye sees. Under a distance of 12, the defense wears white.

CSS receives the colors as variables. An unknown team sets none, so the matchup falls back to green and purple.

The listed `side` and `chart` are for dark mode. `daylight` works out the light ones with one rule for every team; see [Light mode and footer](light-mode.md#3-work-out-32-light-teams).

## 8. On a phone

A result only makes sense next to the choices that made it, so at 760px and narrower both fit on one screen. The page is still the same page: the same address, state and requests. Only the layout changes.

[`use-phone.ts`](../web/app/playground/use-phone.ts) asks the browser whether the phone layout is on. `playground.tsx` then draws [`phone-controls.tsx`](../web/app/playground/phone-controls.tsx) instead of the sidebar and the week panel. It hands over the season, position, team and teammate dropdowns it already has, so a field can't behave differently in the two layouts.

**The controls** are two rows. The first says what to look at, the second says when. The player field opens a panel with the search and the team list. The week field has arrows on both sides, and pressing it or dragging along it opens the full field with the chain crew. In the season being played, a white line marks the current week.

**Sticking** is done by CSS. `position: sticky` keeps an element at the top of the screen for as long as its parent is visible. The parent here is the box around the controls and the result, so the rows leave together with the result and never cover the footer. It's one element before and after scrolling, which is why an open menu and half-typed text survive. A small IntersectionObserver only notices that it's stuck, to stretch it to the full width.

**Nothing jumps.** The rows have a fixed height and the last result keeps its place while the next one loads. One case needs help: a result can become so much shorter that it ends above the screen. A `useLayoutEffect`, which runs before the browser draws, then scrolls back to the top of the result.

**The result** comes from the same functions in `results.tsx`. Each returns a headline, the colored band with the main numbers, and a list of parts. Desktop shows the parts side by side. A phone shows one, with a tab for each in [`tabs.tsx`](../web/app/playground/tabs.tsx). They are real tabs: one Tab stop, arrow keys to move, and a screen reader says which one is open. Rushing, Receiving and Passing are tabs here too, in place of the desktop switch, because a second row of buttons would push the chart off the screen. Switching sends no request, and a new week keeps the tab you were on. The headlines are shorter, but they're built from the same data.

To try it, open the browser's device toolbar at 390 by 664 and open [the matchup](http://localhost:3000/playground?feature=matchup&player=00-0036963&season=2025&week=10). Switch to Allowed, scroll down and press the next arrow a few times. The page stays where it is and so does the tab.

## 9. Try the comparisons

- Open [Jahmyr Gibbs](http://localhost:3000/playground?feature=stats&player=00-0039139&season=2025&week=10) and press Receiving. The average goes from 68.9 rushing yards to 24.6 receiving yards. Press Back to return to rushing.
- Open [similar receivers](http://localhost:3000/playground?feature=similar&player=00-0036963&season=2025&week=13). Switch to Targets and Catches. Check the same names stay in order. Try Week 2 for no qualifying matches.
- Open [Pittman in 2023](http://localhost:3000/playground?feature=absence&player=00-0036252&season=2023&week=12). Check the suggested teammate and compare the yellow bar with the weeks in `didNotPlay`.
- Open [Chase without Burrow](http://localhost:3000/playground?feature=absence&player=00-0036900&season=2025&week=18&without=00-0036442). Compare the gray bars with `unknownWeeks`. Without Burrow shows n/a.
- Open [St. Brown’s 2025 replay](http://localhost:3000/playground?feature=replay&player=00-0036963&season=2025). Point at Week 12, then press Tab until the chart has the focus ring and use the arrow keys. Week 1 has no block, Week 8 is a bye and Week 13 is 0 yards. Narrow the window to a phone and tap a week.
- Click Next week several times quickly on Stats, then press Back. Check that Back returns to the original week. Use the range input’s Home key for Week 1.

## 10. Change something

- A new feature: add its choices to `fields` and its path to `toPath` in `url-state.ts`, an entry in `features` in `site-links.ts`, and a view in `results.tsx`.
- Positions in the signals filter: `positions` in `url-state.ts`.
- Layout: `playground.module.css`, and `phone-controls.module.css` for the phone's two rows. Chart colors are the `--bar-…` variables in `globals.css`, each with a light and a dark value. Crowded bars use **container queries**, which react to the width of their own chart instead of the whole window.
- The stadium behind the title: `Stadium` in `page.tsx`. Each piece is placed on its own, so wide screens get more field without larger art.

Then check your work from `web/`:

```sh
npx tsc --noEmit
```

```sh
npm run build
```

Try these by hand: Week 8 for Amon-Ra St. Brown (bye), Week 1 (no earlier games), Week 3 (small sample), and the page with the engine stopped.

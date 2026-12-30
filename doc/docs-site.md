# Docs site walkthrough

The docs site teaches people to use the PRESNAP API: how to send a first request, what the pregame cutoff does, and what every field means. It replaces the old single page at `/docs`. The homepage shows what PRESNAP is, the playground lets people ask a question, and the docs help them build with the answer. The words live apart from the layout, so later content changes don't touch any page code.

It renders at `/docs`, in development and in production.

## 1. Run it

Start the engine and the web app, then open http://localhost:3000/docs.

```sh
docker compose up --build -d
```

```sh
npm --prefix web run dev
```

The pages work without the engine. Only **Send request** needs it.

## 2. Follow a page from its address to the screen

Open `/docs/pregame-cutoff`.

1. Next.js opens `web/app/docs/[[...slug]]/page.tsx`. The double brackets make this an **optional catch-all route**: one file answers `/docs` and every address below it.
2. The file looks the address up in `content/index.ts`, which matches each address to a page file. An address that isn't there is a 404.
3. `content/pregame-cutoff.ts` holds the title, the lead and a list of **blocks**. A block is a small object such as a section, table, note or code sample.
4. `blocks.tsx` draws each block. `figures.tsx` draws the pictures. The two guide charts reuse `WeekBars` from the playground, so both places draw bars the same way.
5. `layout.tsx` adds the header, sidebar and footer around every page.

The sidebar's right line continues into the footer's first divider. Both read `--footer-edge` and `--footer-column` in `globals.css`, so they move together at every width. The values use `cqw`, a unit that measures the **container**, which here is the page frame or the footer. The usual `vw` would also count the scrollbar and put the lines out of step.

## 3. Change the words

Edit the page's file in `web/app/docs/content/`. Text understands three marks:

- Backticks around `code`.
- Two stars around `**bold**` words.
- Square brackets around a page's name, such as `[Sample sizes]`, make a link. A misspelled name stops the page with an error, so a broken link can't go unnoticed.

To add a page:

1. Create its file in `content/`.
2. Add its address to `content/index.ts`.
3. Add its name to `nav.ts`.

`nav.ts` is the only list of pages. The sidebar, phone menu, search, links and previous/next buttons all read it.

The **Project** pages repeat three Markdown files in the repository root: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` and `SECURITY.md`. GitHub shows the files and the site shows the pages, so change both.

`DATA_NOTICE.md` has a page too, at `/data-credits`. It sits outside the docs with the FAQ, Roadmap, Terms of use and Privacy policy. `web/app/[slug]/page.tsx` draws all five with the docs blocks, and their words are in `web/app/[slug]/content/`. When plans change, update both `roadmap.ts` there and [`ROADMAP.md`](../ROADMAP.md). Production shows these pages even before the docs are released.

## 4. Pick a language once

`use-language.ts` saves the chosen language in **localStorage**, a small store the browser keeps for each site. Every code sample listens to it, so choosing Python changes all of them, on every page and after a reload.

`request-code.ts` writes the curl, TypeScript and Python versions of a request from its path. Most samples need only the path.

## 5. Send a real request

`try-it.tsx` sends a real GET when someone presses **Send request**.

- The sample code shows `https://api.presnap.dev/api/v1`, the public address, with an `X-API-Key` header.
- The request goes to `/api/playground/api/v1/...` on our own site, which adds the site's API key and passes it on to `NEXT_PUBLIC_API_URL`. [API keys](api-keys.md#6-how-the-website-uses-keys) explains this step.
- An API error appears in the response box, and its message appears under the field that caused it.
- Long lists are shortened on screen. Copy gives the full answer.

## 6. Open and close the objects

`/docs/api/objects` lists 14 objects. `content/objects.ts` holds their fields in one `objects` block, and `objects.tsx` draws each object as a row that opens and closes. The number of fields is counted from the list.

- **Several can be open.** The page remembers a list of open names, starting with Player.
- **Links open their row.** The page checks the `#name` in the address, clicks on `#` links, and results picked in search.
- **Closed rows can still be found.** They use `hidden="until-found"`. The browser's own search looks inside, then sends a `beforematch` event, and the page opens the row. React only writes a plain `hidden`, so `objects.tsx` sets this attribute itself.
- **Without JavaScript, every row is open.** The closing styles only apply when scripts can run.
- **Copy page and search see every field.** `plainBlocks` in `markdown.ts` turns the rows back into sections and tables.

## 7. Search and copy

- **Search:** ⌘K, Ctrl+K or a click opens `search-dialog.tsx`. The text of the pages loads the first time it opens, so it doesn't slow down normal reading. `find-entries.ts` puts matches in headings above matches in the text.
- **Copy page:** `markdown.ts` turns the same blocks into Markdown, with the code in all three languages.

## 8. Sizes

| Width | What changes |
| --- | --- |
| Above 1240px | Sidebar, page and right column |
| 961 to 1240px | The page list goes away and Try it moves under the endpoint |
| 761 to 960px | The sidebar moves into the menu |
| 760px and below | Smaller type, and each table row becomes a stack |

## 9. Check your work

From `web/`:

```sh
node --test app/docs/docs.test.mjs
```

```sh
npm run build
```

## 10. Before release

- Set the site's [server variables](api-keys.md#6-how-the-website-uses-keys), or Try it and `/get-key` answer 503.
- The response examples were compared with real `/api/v1` answers on December 30, 2026. Compare them again when a field changes. `…` marks the parts an example leaves out.
- `api.presnap.dev` doesn't answer yet. A local engine answers under `/api/v1`.
- **CORS** is the rule that decides which sites may read an API from the browser. The deployed engine allows every site by default. If you set `PRESNAP_ALLOWED_ORIGINS` to a list, include the public site address, or the browser will block the footer's status check. Send request doesn't need it.
- The last import date in `content/coverage.ts` and `lastSeason` in `content/seasons.ts` are typed by hand.
- `openapi.json` and `llms.txt` are left out.
- Merging to the production branch publishes the docs. No page redirects visitors away anymore.

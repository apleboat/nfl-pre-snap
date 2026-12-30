# Light mode and footer walkthrough

Visitors can read the site in light, dark or the theme their device uses. It starts in dark. The switch for it is in the new footer, which also links to every endpoint and says whether the API is working. The two were built together because the footer holds the switch. Later pages get both themes by using the same color variables, and a new page needs one line to appear in the footer.

## 1. Try it

Start the engine and the web app, then open http://localhost:3002.

```sh
docker compose up --build -d
```

```sh
npm --prefix web run dev -- -p 3002
```

Scroll to the footer. Pick Light, reload, then pick System and change your device's theme. The page follows it without a reload.

The engine needs the rebuild (`--build`). An older one works for the playground but doesn't let the website read its health check, so the footer says "API unavailable".

## 2. Give each color two values

Every color that changes is a **CSS variable** in [`globals.css`](../web/app/globals.css), named by its job:

```css
--panel: light-dark(#ffffff, #0d140e);
```

**`light-dark()`** is a CSS function that holds both values. The browser picks one from `color-scheme`, a property that says which themes an element supports. It is `dark` unless the visitor picks something else. Light sets it to `light`, and System sets it to `light dark`, so the device decides. Changing one property therefore changes every color, and also the browser's own scrollbars and form controls.

In a CSS file, write `var(--panel)` and never a color. The exceptions are players, helmets and jerseys, which look the same in both themes.

A variable name can only have one meaning. `--note` is the size of small text, so the color of a docs note is `--note-panel`.

## 3. Work out 32 light teams

`teams.ts` lists each team's dark background and bar color. `daylight()` works out the light ones, so there is no second list to maintain:

- The background keeps its hue and becomes pale enough for dark text. A background with almost no color, such as Las Vegas's gray, takes the hue of the bars.
- The bars become darker, so they stand out 3 to 1 on white.

It uses **OKLab**, a way to write colors where equal steps in lightness look equal. `results.tsx` gives CSS both sets of colors and CSS picks one, so switching the theme doesn't draw the page again.

## 4. Turn night into day

The drawings in `illustrations.tsx` use variables too, so there is one drawing for both themes. Grass, seats, fans, lights and the goal post change color. The moon and stars are transparent by day, and the sun, clouds and blue sky are transparent at night. The players stay the same.

`DaySky` is seven bands that fill the space from the top to the horizon. The final field and the docs banner have the class `mown`, which keeps the mowing stripes. Elsewhere the grass fades into the page.

## 5. Remember the choice without a flash

The server doesn't know which theme a visitor picked, because the choice is in the browser's **local storage**. If React applied it, the page would show the wrong colors for a moment. So [`theme.ts`](../web/app/theme.ts) has a tiny script that `layout.tsx` puts in the page's head. The browser runs it before it draws anything. Dark needs no work, because the CSS starts there. For Light and System the script sets `data-theme` on the page and adds a light `theme-color`, which colors the browser's own bars on phones. To change the default, edit `defaultTheme` in `theme.ts`, the first `color-scheme` in `globals.css` and `themeColor` in `layout.tsx`, and let `applyTheme` skip the new default.

React would normally warn that the page no longer matches what the server sent. `suppressHydrationWarning` on the `html` element allows this one difference. **Hydration** is the step where React takes over the HTML from the server.

[`theme-switch.tsx`](../web/app/theme-switch.tsx) uses real radio buttons. The browser gives them one tab stop, arrow keys and names for screen readers, so there is no code for that. A second open tab changes too.

## 6. Line up the footer with its field

[`site-footer.module.css`](../web/app/site-footer.module.css) has one variable, `--column`. It is the width of a column of links and the distance between two yard lines, so the lines always meet. `--middle` is where the links end and the logo begins, and the 50-yard line is there.

| Window | Column | Green or yellow line |
| --- | --- | --- |
| 1000px and wider | 148px | On the 50, below the logo's edge |
| 861px to 999px | 140px | On the 50, below the logo's edge |
| 860px and narrower | A fifth of the screen | On the next 40. The 50 is in the middle |

**Container query units** (`cqw`) make this possible. `100cqw` is the width of the footer, and every part inside it can use that number.

At 860px and narrower the columns become four rows. Each title is a button that opens its links, one section at a time, so the whole footer fits on most phone screens. `footer-links.tsx` keeps which one is open. It has both the heading and the button, and the CSS shows one of them.

The `legal` row in `site-footer.tsx` holds up to four links and is full. To add another, move one of them to `columns` first.

## 7. Ask the engine how it is

[`system-status.tsx`](../web/app/system-status.tsx) follows this path:

1. An **intersection observer** notices when the footer is within 400px of the screen. Visitors who never scroll there send no request.
2. The browser asks `/actuator/health`. **Actuator** is the part of Spring Boot that reports on the app itself, and this answer includes the database.
3. `ApiCorsConfiguration` allows it. **CORS** decides which websites may read an answer in the browser. Spring's usual CORS setting covers controllers but not Actuator, so it is now a **filter**, which sees every request before Spring chooses who handles it. Both paths share one list of websites.
4. `UP` shows "All systems normal". Another answer, or none within 5 seconds, shows "API unavailable".

Without `NEXT_PUBLIC_API_URL` there is no status. "Game data is delayed" waits until there is a scheduled import to compare with.

## 8. Check your work

- Compare a page in both themes at 1440 and 390 pixels. Only colors and the sky should differ.
- Stop the engine and reload. The status changes to "API unavailable".
- Tab to the switch and use the arrow keys.

```sh
npx --prefix web tsc --noEmit -p web
```

```sh
npm --prefix web run build
```

```sh
(cd engine && ./mvnw test)
```

# text-motion

Text that moves by the letter, word or line. Split from HTML attributes,
read aloud once, played in as it comes into view or from code:

- **Letters** — each from the right, on a spring, one after another
  (Poppr's titles and menu).
- **Lines** — each rises from a mask.
- **A stripe** — on hover, three stripes run through the letters, over one
  and under the next (Poppr's menu).
- **Scramble** — the letters shuffle through random characters and settle,
  on hover or as they come into view.
- **Type** — a typewriter behind a blinking caret; given words, each typed,
  held, erased, and the next.
- **Appear** — a paragraph, letter after letter, line after line.
- **Flap** — a departures board: each letter a tile that turns until it
  shows its own; change the text from code and only those tiles turn.
- **Gather** — a logo as Poppr's: while the page scrolls its letters tilt,
  gather into the middle and fade; as it stops, back.
- **Only split** — the pieces, each with its index, for your own CSS or
  for GSAP.

The motion is CSS; zero dependencies. With or without Lenis.

```sh
npm install @plusguard/text-motion
```

## Quick start

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plusguard/text-motion@1.2.5/index.css" />

<h1 data-pg-text-motion="letters">Custom virtual tours</h1>
<p data-pg-text-motion="lines">A long paragraph, line by line…</p>
<a href="/work" data-pg-text-motion="stripe">work</a>

<script type="module">
    import { initTextMotion } from "https://cdn.jsdelivr.net/npm/@plusguard/text-motion@1.2.5/dist/index.js";
    initTextMotion();
</script>
```

`initTextMotion()` once for the page: it splits every marked element and
plays it as it comes into view. Elements added later — by React, say — are
found and split too.

## The attributes

| Attribute | |
| --- | --- |
| `data-pg-text-motion` | `letters`, `lines`, `stripe`, `scramble`, `type`, `appear`, `flap`, `gather` — or several: `"letters stripe"` |
| `data-pg-text-motion-on` | `view` (default) — once, as it comes into view · `code` — from `playTextMotion()` · `hover` — scramble and flap, on the mouse |
| `data-pg-text-motion-chars` | scramble's characters: `upper` (default), `lower`, `digits`, or a string of your own: `"01"` · flap's drum, in order |
| `data-pg-text-motion-length` | flap: how many tiles — the text padded with blank ones |
| `data-pg-text-motion-words` | type's words, `"websites\|virtual tours\|menus"` |
| `data-pg-text-motion-split` | `chars`, `words`, `lines` (or several) — only split, no motion |

Set by the package:

| | |
| --- | --- |
| `data-pg-text-motion-state` | `ready` (hidden, waiting) · `in` (played) |
| `data-pg-text-motion-mask` | its lines are in a mask |
| `data-pg-text-motion-scrolling` | on `<html>`, while the page scrolls |

### Letters

Each letter slides in from the right and fades in, 20ms after the one
before, on Poppr's spring — it overshoots and settles.
Without the bounce — in, and stop — an ease-out in place of the spring:

```html
<h1 data-pg-text-motion="letters" style="--pg-text-motion-ease: cubic-bezier(0.19, 1, 0.22, 1)">…</h1>
```

The letters wait 150px to the right of their place
(`--pg-text-motion-distance`): near the screen's edge — on a phone, say —
that is wider than the page. Cut it on what is as wide as the screen, or the
page scrolls sideways:

```css
.page {
    overflow-x: clip; /* not hidden: that would make a scroller of it */
}
```

### Lines

The text is split where it wraps; each line is a box that clips (the
mask), and the line inside rises into it. The lines are measured once the
fonts are in and measured again as the element's width or font size
changes — a played element stays played.

One line after another, each rising once the one before is nearly in:

```html
<p data-pg-text-motion="lines" style="--pg-text-motion-stagger: 250ms">…</p>
```

### The stripe

Mouse over it — or over the link or button it is in — and three stripes
grow from the left, one colour after another, and shrink to the right as
the mouse leaves. The letters are drawn twice: the copy above shows every
other letter, so the stripes run over one letter and under the next.
The current page — `aria-current` on it or on its link — keeps the stripe;
so does keyboard focus. With letters too, the current page's stripe waits
while they come in, and sweeps in once the last one has arrived. For a single line: a menu item, a button.

Hover only on devices with a mouse (`@media (hover: hover)`).

### Scramble

```html
<a href="/work" data-pg-text-motion="scramble" data-pg-text-motion-on="hover">work</a>
<p data-pg-text-motion="scramble" data-pg-text-motion-chars="01">ACCESS GRANTED</p>
```

Every letter shuffles through random characters for a third of the time,
then they settle from left to right — 0.8s in all
(`--pg-text-motion-duration`). Each letter keeps its own width meanwhile, so
the word does not jitter. On hover, it runs as the mouse comes over it — or
over the link or button it is in — and on keyboard focus; a touch does not
start it. With the stripe as well: `"scramble stripe"`.

### Type

```html
<p>We build <span data-pg-text-motion="type"
    data-pg-text-motion-words="websites|virtual tours|menus that move">websites</span></p>
```

A letter every 60ms (`--pg-text-motion-stagger`) behind a caret that blinks
while it waits. With words, each is typed, held for 1.4s
(`--pg-text-motion-hold`), erased at twice the speed, and the next — round
and round. Without, the element's own text is typed once. A screen reader
reads the words once: "websites, virtual tours, menus that move". Letters
not typed yet take no room. The caret is `.pg-text-motion-caret`:
`--pg-text-motion-caret-color`, `--pg-text-motion-caret-width`.

### Appear

```html
<p data-pg-text-motion="appear">Every project starts with a walk through the place itself…</p>
```

For a paragraph: each letter where it stands, on the line — it only
switches on, in 0.25s (`--pg-text-motion-fade`), 12ms after the one before
(`--pg-text-motion-stagger`), in reading order: to the end of a line, then
the next.

### Flap

```html
<table>
    <tr>
        <td><span data-pg-text-motion="flap">08:45</span></td>
        <td><span data-pg-text-motion="flap" data-pg-text-motion-length="11">AMSTERDAM</span></td>
        <td><span class="remarks" data-pg-text-motion="flap" data-pg-text-motion-length="10">BOARDING</span></td>
    </tr>
</table>
```

```js
flapText(row.querySelector(".remarks"), "FINAL CALL");
```

A departures board. Each letter is a tile; its top half folds down on the
line through the middle and the next character's lower half comes down
with it — round the drum, `A` to `Z`, `0` to `9`, `.:-/`, until the tile
shows its own. Spaces are blank tiles, and `data-pg-text-motion-length`
pads the text with them, so a column lines up whatever its word. Played,
the tiles start blank and turn left to right; `flapText(el, text)` turns
them to new text — only those that change, as a board does.

| | Default | |
| --- | --- | --- |
| `--pg-text-motion-flip` | `140ms` | one turn |
| `--pg-text-motion-flips` | `12` | at most, for a tile — it starts that far back on the drum |
| `--pg-text-motion-stagger` | `25ms` | from one tile to the next |
| `--pg-text-motion-tile-width`, `-height` | `0.9em`, `1.3em` | |
| `--pg-text-motion-tile-bg`, `-color` | near black, off-white | |
| `--pg-text-motion-tile-gap`, `-split`, `-radius` | `0.08em`, `0.035em`, `0.12em` | between tiles, between a tile's two halves, their corners |

A letter not on the drum — a lowercase one, an accent — turns a few times
and lands; write the board in capitals (`text-transform` is fine), or give
a drum of your own: `data-pg-text-motion-chars`.

### Gather

```html
<a href="/" class="logo" aria-label="motion — home">
    <span data-pg-text-motion="gather">motion</span>
    <span class="pg-imageGroup logo-icon" aria-hidden="true"><svg>…</svg></span>
</a>
```

```css
.logo-icon {
    opacity: 0;
    transition: opacity 0.2s;
}
html[data-pg-text-motion-scrolling] .logo-icon {
    opacity: 1;
    transition: opacity 0.22s 0.2s;
}
```

As the page starts to scroll, the letters tilt out (±12°,
`--pg-text-motion-tilt`) and step away from the middle; then they gather on
it and fade, in 0.45s (`--pg-text-motion-duration`). As the page stops — no
scroll for 150ms — they come back the same way, from wherever they had
got to. `--pg-text-motion-gather` is how far: `1` all the way to the middle,
`0.5` half.

While the page scrolls the package marks it,
`<html data-pg-text-motion-scrolling>` — the icon that takes the letters'
place above is the page's own CSS on that. It is the window's own scroll
events: Lenis or not, the same.

## Tuning — custom properties

On the element, or on any parent:

| Property | Default | |
| --- | --- | --- |
| `--pg-text-motion-delay` | `0ms` | before the first piece moves |
| `--pg-text-motion-stagger` | `20ms` · `60ms` type · `12ms` appear · `25ms` flap | between one piece and the next |
| `--pg-text-motion-duration` | `1.29s` letters, `1.4s` lines, `0.8s` scramble, `0.45s` gather | |
| `--pg-text-motion-ease` | the spring · an ease-out | letters · lines |
| `--pg-text-motion-distance` | `150px` | how far right a letter starts |
| `--pg-text-motion-fade` | `0.4s` · `0.25s` appear | a letter's fade in |
| `--pg-text-motion-stripe-1`, `-2`, `-3` | yellow, turquoise, purple | the stripes |
| `--pg-text-motion-stripe-raise` | `0.5ex` | their middle, above the baseline — the middle of the lowercase letters, in any font |
| `--pg-text-motion-stripe-height` | `0.115em` | how thick |
| `--pg-text-motion-hold` | `1.4s` | type: how long a word stays |
| `--pg-text-motion-caret-color`, `-width` | the text's, `0.06em` | type: the caret |
| `--pg-text-motion-gather` | `1` | gather: how far to the middle |
| `--pg-text-motion-tilt` | `12deg` | gather: how far the outer letters tilt |

`--pg-text-motion-spring` is the spring as a CSS easing (`linear()`), for
anything else of yours that should bounce the same way:

```css
.badge {
    transition: scale 1.29s var(--pg-text-motion-spring);
}
```

A menu whose rows start one after another, each further right — as
Poppr's:

```html
<a data-pg-text-motion="letters stripe" data-pg-text-motion-on="code"
   style="--pg-text-motion-delay: 200ms; --pg-text-motion-distance: 150px">work</a>
<a data-pg-text-motion="letters stripe" data-pg-text-motion-on="code"
   style="--pg-text-motion-delay: 250ms; --pg-text-motion-distance: 300px">solutions</a>
```

## From code

```ts
initTextMotion(): () => void
playTextMotion(target: Element | string): void
resetTextMotion(target: Element | string): void
flapText(target: Element | string, text: string): void
splitText(target: Element | string, options?: SplitOptions): Split
```

**`playTextMotion(target)`** plays every marked element in `target` (or
`target` itself) — played already, it plays again: a scramble shuffles
again, a typewriter starts over, a board turns from blank. **`resetTextMotion`** hides them at once,
ready to play. A menu:

```js
openButton.addEventListener("click", () => {
    menu.setAttribute("data-open", "");
    playTextMotion(menu);
});
closeButton.addEventListener("click", () => {
    menu.removeAttribute("data-open");
    setTimeout(() => resetTextMotion(menu), 350); // once it has faded out
});
```

**`initTextMotion()`** returns its cleanup: every element back to its text.
Called again, the newest call counts.

### The pieces

```html
<span class="pg-text-motion-word" style="--pg-text-motion-w: 0">
    <span class="pg-text-motion-char" style="--pg-text-motion-i: 0">h</span>…
</span>
```

| Class | Index | |
| --- | --- | --- |
| `pg-text-motion-char` | `--pg-text-motion-i` | a letter — counted through the whole element |
| `pg-text-motion-word` | `--pg-text-motion-w` | a word: its letters never part |
| `pg-text-motion-line` › `-line-inner` | `--pg-text-motion-l` | a line, and what moves in it |

The text stays among its own elements — an `<em>`, a `<span>` of yours —
so your selectors still find them; with lines, those elements are cloned
into each line they cross. A wave of your own, from the index alone:

```html
<p class="wave" data-pg-text-motion-split="chars">hello there</p>
```

```css
.wave .pg-text-motion-char {
    transition: translate 0.5s var(--pg-text-motion-spring) calc(var(--pg-text-motion-i) * 25ms);
}
@media (hover: hover) {
    .wave:hover .pg-text-motion-char {
        translate: 0 -0.18em;
    }
}
```

### React

```jsx
useEffect(() => initTextMotion(), []);
```

Once, in the layout: elements that mount later are split as they appear.
Let React not change the text of a split element — key it, so a new text is
a new element.

## Read aloud once

The pieces are `aria-hidden`, and a visually hidden copy of the text
stands beside them — a screen reader reads "Custom virtual tours", not
"C, u, s, t…". Selected with a mouse and copied, the text is there once: the
copy is not selected. An element with links or buttons inside keeps them as they
are: its pieces are not hidden, and no copy is added. A board's copy
follows `flapText()` — the new text, not its tiles.

## Before the script, and reduced motion

Elements that will move are hidden from the first frame
(`@media (scripting: enabled)`), so nothing is seen and then taken away;
should the script never run, they show after 3 seconds. Under
`prefers-reduced-motion: reduce` nothing is hidden and nothing moves — the
text is simply there; the stripe appears without its sweep. A scramble does
not shuffle, a typewriter shows its first word whole, without a caret, a
board's tiles show their letters without turning, and a logo does not
gather.

An element above the screen when the page opens — a reload low down — is
shown at once, not left waiting for you to scroll back up to it.

## Lenis

Nothing to connect: the package sees elements come into view through an
IntersectionObserver, and the page scroll through the window's scroll
events — whatever scrolls the page. Both examples run with and
without Lenis — the switch at the top of each.

## With GSAP

text-motion splits; GSAP can do the moving. `splitText()` gives the pieces
— each read aloud once, lines in a mask — and splits the lines again as the
width or the font size changes, calling `onSplit` each time:

```js
import { splitText } from "@plusguard/text-motion";

const title = splitText("#title", { type: "chars" });
gsap.from(title.chars, { yPercent: 110, opacity: 0, stagger: 0.03, ease: "back.out(1.6)" });

let tween;
splitText("#story", {
    type: "lines",
    onSplit({ lines }) {
        tween?.scrollTrigger?.kill();
        tween?.kill();
        tween = gsap.from(lines.map((l) => l.firstElementChild), {
            yPercent: 115,
            stagger: 0.15,
            scrollTrigger: { trigger: "#story", start: "top 85%", end: "bottom 45%", scrub: true },
        });
    },
});
```

| `SplitOptions` | Default | |
| --- | --- | --- |
| `type` | `"chars"` | `"chars"`, `"words"`, `"lines"` — or several: `"lines, chars"` |
| `mask` | with lines | lines in a box that clips them |
| `onSplit(parts)` | — | after each split |

It returns `{ chars, words, lines, revert() }`.

GSAP has text tools of its own — free for everyone since 2025:

- **SplitText** — GSAP's splitter: chars, words, lines, masks, re-splitting
  on resize. Choose it when GSAP is on the page anyway and you want its
  tweens to resync on each split by themselves; choose text-motion when the
  motion can be CSS — no GSAP to load — or for the ready effects here.
- **ScrambleTextPlugin** — the letters shuffle through random characters
  and settle on the text, like a code being broken. A hover on a link, a
  number counting in.
- **TextPlugin** — writes text a letter (or a word) at a time: a typewriter.

ScrambleText and TextPlugin rewrite the text themselves — no splitting.
text-motion has both without GSAP — `scramble` and `type` — read aloud once,
each scrambled letter keeping its width.
[`examples/gsap`](examples/gsap/index.html) shows all of them beside
text-motion.

## Examples

- [`examples/static`](examples/static/index.html) — letters, lines, the
  stripe, scramble, type, a departures board, a paragraph that appears, a
  logo that gathers as you scroll, only split, a full-screen menu as
  Poppr's.
- [`examples/gsap`](examples/gsap/index.html) — `splitText()` with GSAP
  tweens and ScrollTrigger, ScrambleText, TextPlugin.

Each opens by double-clicking, with or without Lenis.

- [`examples/react/Example.tsx`](examples/react/Example.tsx) — the static
  example as components for Next (App Router): the start for the root
  layout, letters, lines, the stripe, scramble, type, the departures board
  (its remarks turned with `flapText()`), a paragraph that appears, the
  gathering logo, only split and the menu — and the same page put
  together from them, its texts, its Lenis switch (`?lenis`) and its colour
  scheme as the static one's.

## In practice, with our other packages

The same page once more, the way we would build it on a site — start from
this one: [`examples/in-practice/static`](examples/in-practice/static/index.html),
[`examples/in-practice/react`](examples/in-practice/react/Example.tsx), and
the look they share, [`example.css`](examples/in-practice/example.css).

| Package | What it does there |
| --- | --- |
| `skeleton` | Grey before the text — the titles, the paragraphs, the board — each the size of the real one |
| `loading-progress` | The line along the top, until nothing on the page is `aria-busy` |
| `target-functions` | Opens and closes the menu: the page still, Escape, and the focus in and back |
| `anchor` | The logo: back to the top |
| `scrollbar`, Lenis | The page's scroll and its bar; both step aside while the menu is open |

- **Text that comes later moves too.** Marked text put on the page is all it
  takes: text-motion finds it, splits it and plays it — at once if it is in
  view, or as you come to it. There is nothing to call again.

  ```js
  box.innerHTML = `<h2 data-pg-text-motion="letters">${title}</h2>`;
  box.setAttribute("aria-busy", "false");
  ```

- **Nothing moves out of its place.** A `data-pg-skeleton="text"` with the
  text's own class is as tall as its lines. A board's cell is as wide as its
  tiles: `calc(var(--tiles) * 0.98em - 0.08em)` — 0.9em a tile, 0.08em between.
- **In React, the grey is one element and the text another.** The package
  rewrites a marked element's children, so do not fill the grey one in: put the
  marked one in its place, with a `key` of its own.
- **A menu another script opens.** `target-functions` writes
  `data-pg-target-active`; the letters listen to that alone — so they play and
  hide whoever closes the menu: the button, a link, Escape.

  ```js
  const isOpen = () => menu.getAttribute("data-pg-target-active") === "true";
  let was = isOpen();
  let closing = 0;
  new MutationObserver(() => {
      if (isOpen() === was) return;
      was = !was;
      clearTimeout(closing);
      if (was) {
          resetTextMotion(menu);
          playTextMotion(menu);
      } else closing = setTimeout(() => resetTextMotion(menu), 350); // once it has faded out
  }).observe(menu, { attributeFilter: ["data-pg-target-active"] });
  ```

Lenis and our bar are recommended, not needed: `?lenis=0`, `?bar=0`. The page
stands on the skeleton every site of ours has — the page in `.pg-bodyUp`, the
footer in `.pg-bodyDown`, both in `.pg-body`.

The box at the top left is the example's, not the page's: how long the
made-up server takes, from 0 to 5 seconds. On a site, leave out its files —
`demo.css`, `static/demo.js` and `react/DemoWait.tsx`.

## License

MIT. The letters, the lines, the stripe and the gathering logo follow
poppr.be's menu, titles and logo.

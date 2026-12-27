/*
 * text-motion — text that moves by the letter, word or line.
 *
 *   <h1 data-pg-text-motion="letters">…</h1>        letters slide in, on a spring
 *   <p data-pg-text-motion="lines">…</p>             lines rise from a mask
 *   <a data-pg-text-motion="stripe">work</a>         a stripe through the letters on hover
 *   <a data-pg-text-motion="letters stripe" data-pg-text-motion-on="code">…</a>
 *                                                    both — played from code (a menu)
 *   <a data-pg-text-motion="scramble" data-pg-text-motion-on="hover">…</a>
 *                                                    letters shuffle, then settle
 *   <span data-pg-text-motion="type" data-pg-text-motion-words="a|b">…</span>
 *                                                    a typewriter, word after word
 *   <a data-pg-text-motion="gather">poppr</a>        while the page scrolls, the
 *                                                    letters tilt, gather and fade
 *   <p data-pg-text-motion="appear">…</p>            a paragraph, letter after letter
 *   <span data-pg-text-motion="flap">AMSTERDAM</span>
 *                                                    a departures board's tiles
 *   <h2 data-pg-text-motion-split="chars">…</h2>     only split: the motion is yours
 *
 *   initTextMotion()            once, for the page: splits, watches — and
 *                               finds elements added later (React)
 *   playTextMotion(menu)        plays every marked element in it
 *   resetTextMotion(menu)       hides them again, ready to play
 *   flapText(el, "BOARDING")    a board's tiles turned to new text
 *   splitText(el, { type })     the pieces, for your own CSS or GSAP
 *
 * The motion is CSS (index.css): each piece carries its index —
 * --pg-text-motion-i for a letter, -w for a word, -l for a line — and the
 * element its state, data-pg-text-motion-state="ready" (hidden, waiting)
 * or "in" (played). Timing and colours are custom properties.
 *
 * Read aloud once: the pieces are aria-hidden, and a visually hidden copy
 * of the text stands beside them. Lines are measured once the fonts are in,
 * and measured again as the width changes. Reduced motion: shown at once.
 */

export type SplitType = "chars" | "words" | "lines";

export type SplitParts = {
    chars: HTMLElement[];
    words: HTMLElement[];
    lines: HTMLElement[];
};

export type SplitOptions = {
    /* "chars", "words" or "lines" — or several: "lines, chars". Words are
       always split with either. Default "chars". */
    type?: string;
    /* Lines in a box that clips them, for a reveal. Default: with lines. */
    mask?: boolean;
    /* After each split — lines split again as the width changes. */
    onSplit?(parts: SplitParts): void;
};

export type Split = SplitParts & {
    /* Back to the text as it was. */
    revert(): void;
};

const ATTR = "data-pg-text-motion";
const SPLIT_ATTR = "data-pg-text-motion-split";
const ON = "data-pg-text-motion-on";
const STATE = "data-pg-text-motion-state";
const CHARS_ATTR = "data-pg-text-motion-chars";
const WORDS_ATTR = "data-pg-text-motion-words";
const SCROLLING = "data-pg-text-motion-scrolling";
const LENGTH_ATTR = "data-pg-text-motion-length";
const P = "pg-text-motion";
const C = {
    sr: `${P}-sr`,
    split: `${P}-split`,
    layer: `${P}-layer`,
    top: `${P}-top`,
    stripes: `${P}-stripes`,
    stripe: `${P}-stripe`,
    line: `${P}-line`,
    lineInner: `${P}-line-inner`,
    word: `${P}-word`,
    char: `${P}-char`,
    charOff: `${P}-char-off`,
    wordOff: `${P}-word-off`,
    caret: `${P}-caret`,
    caretBusy: `${P}-caret-busy`,
    board: `${P}-board`,
    tile: `${P}-tile`,
};
/* An element with these inside keeps them working: its pieces are not
   hidden from screen readers and no copy is read in their place. */
const INTERACTIVE = "a, button, input, select, textarea, label, [tabindex], [contenteditable]";

const segmenter =
    typeof Intl !== "undefined" && "Segmenter" in Intl
        ? new (Intl as unknown as { Segmenter: new (l?: string, o?: object) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter(undefined, { granularity: "grapheme" })
        : null;

function graphemes(text: string): string[] {
    return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
}

/* Each letter's own glyph — while a scramble shows another. */
const glyphs = new WeakMap<Element, string>();

function span(className: string): HTMLSpanElement {
    const s = document.createElement("span");
    s.className = className;
    return s;
}

function parseTypes(type: string | undefined): Set<SplitType> {
    const set = new Set<SplitType>();
    (type || "chars").split(/[\s,]+/).forEach((t) => {
        if (t === "chars" || t === "words" || t === "lines") set.add(t);
    });
    if (!set.size) set.add("chars");
    set.add("words");
    return set;
}

/* Words — and letters — in place of each text node under root. */
function splitWords(root: Element, chars: boolean, out: SplitParts): void {
    const texts: Text[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) texts.push(walker.currentNode as Text);
    texts.forEach((node) => {
        const frag = document.createDocumentFragment();
        node.data.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
                frag.append(" ");
                return;
            }
            const word = span(C.word);
            word.style.setProperty("--pg-text-motion-w", String(out.words.length));
            out.words.push(word);
            if (chars) {
                graphemes(part).forEach((g) => {
                    const char = span(C.char);
                    char.textContent = g;
                    glyphs.set(char, g);
                    char.style.setProperty("--pg-text-motion-i", String(out.chars.length));
                    out.chars.push(char);
                    word.append(char);
                });
            } else word.textContent = part;
            frag.append(word);
        });
        node.replaceWith(frag);
    });
}

/* The words regrouped into lines by where they sit — each line a block,
   any element they were in (an <em>, a link) cloned into it. */
function splitLines(root: Element, out: SplitParts): void {
    const groups: HTMLElement[][] = [];
    let top = -Infinity;
    out.words.forEach((word) => {
        const t = word.getBoundingClientRect().top;
        if (Math.abs(t - top) > 2) {
            groups.push([]);
            top = t;
        }
        groups[groups.length - 1].push(word);
    });
    const lines = groups.map((group, l) => {
        const line = span(C.line);
        const inner = span(C.lineInner);
        line.style.setProperty("--pg-text-motion-l", String(l));
        line.append(inner);
        let from: Element[] = [];
        let to: Element[] = [inner];
        group.forEach((word, i) => {
            const chain: Element[] = [];
            for (let el = word.parentElement; el && el !== root; el = el.parentElement) chain.unshift(el);
            let k = 0;
            while (k < from.length && k < chain.length && from[k] === chain[k]) k++;
            from = from.slice(0, k);
            to = to.slice(0, k + 1);
            // The space before a word, outside any element it opens.
            if (i) to[to.length - 1].append(" ");
            for (let j = k; j < chain.length; j++) {
                const copy = chain[j].cloneNode(false) as Element;
                to[to.length - 1].append(copy);
                from.push(chain[j]);
                to.push(copy);
            }
            to[to.length - 1].append(word);
        });
        out.lines.push(line);
        return line;
    });
    root.replaceChildren(...lines);
}

/* --- One split element --- */

type Handle = {
    el: HTMLElement;
    /* What it is split from — and what it was, to go back to. */
    html: string;
    orig: string;
    /* Read aloud in place of the text, when not the text itself. */
    sr?: string;
    types: Set<SplitType>;
    mask: boolean;
    stripe: boolean;
    parts: SplitParts;
    split: Split;
    width: number;
    /* The font size the lines were found at: vw in it changes with the
       window, where the element's width may not. */
    size: string;
    resize: ResizeObserver | null;
    onSplit?: (parts: SplitParts) => void;
    dead: boolean;
};

function build(h: Handle): void {
    const { el, types } = h;
    el.innerHTML = h.html;
    const parts: SplitParts = { chars: [], words: [], lines: [] };
    const plain = !el.querySelector(INTERACTIVE);
    const text = h.sr ?? (el.textContent || "").replace(/\s+/g, " ").trim();

    // The text stays where it is, among its own elements — so the page's
    // selectors (.title > span) still find them. Only the stripe needs a
    // box of its own: two layers of letters, one over the other.
    let layer: HTMLElement = el;
    let wrap: HTMLElement | null = null;
    if (h.stripe) {
        wrap = span(C.split);
        layer = span(C.layer);
        layer.append(...Array.from(el.childNodes));
        wrap.append(layer);
        if (plain) wrap.setAttribute("aria-hidden", "true");
        el.append(wrap);
    }

    splitWords(layer, types.has("chars"), parts);
    // Lines need the element laid out: with no width (display: none) they
    // wait for one — the resize observer brings them.
    h.width = el.getBoundingClientRect().width;
    h.size = getComputedStyle(el).fontSize;
    if (types.has("lines") && h.width > 0) {
        splitLines(layer, parts);
        if (h.mask) el.setAttribute(`${ATTR}-mask`, "");
    }

    // Read once, whole: the pieces hidden, a copy of the text read instead —
    // after the lines, which take the element's children for themselves.
    if (plain) {
        if (!wrap) parts.words.forEach((w) => w.setAttribute("aria-hidden", "true"));
        const sr = span(C.sr);
        sr.textContent = text;
        el.append(sr);
    }

    // The stripe: the letters twice — a second layer over the first that
    // shows every other letter — and the stripes between the two.
    if (h.stripe) {
        const stripes = span(C.stripes);
        for (let i = 1; i <= 3; i++) stripes.append(span(`${C.stripe} ${C.stripe}-${i}`));
        const top = layer.cloneNode(true) as HTMLElement;
        top.classList.add(C.top);
        top.querySelectorAll(`.${C.char}`).forEach((c, i) => {
            if (i % 2 === 0) c.classList.add(`${C.char}-under`);
        });
        // The stripes first: a line of no width on the text's baseline, so
        // they sit by the letters whatever the font and the line height.
        wrap?.prepend(stripes);
        // How many letters: the current page's stripe waits for them all.
        wrap?.style.setProperty("--pg-text-motion-n", String(parts.chars.length));
        wrap?.append(top);
    }

    h.parts = parts;
    h.split.chars = parts.chars;
    h.split.words = parts.words;
    h.split.lines = parts.lines;
    h.onSplit?.(parts);
    el.dispatchEvent(new CustomEvent("pg-text-motion:split", { detail: parts }));
}

const handles = new WeakMap<Element, Handle>();
const lineHandles = new Set<Handle>();

function onFonts(): void {
    lineHandles.forEach((h) => {
        if (!h.dead) build(h);
    });
}
let fontsHooked = false;
function hookFonts(): void {
    if (fontsHooked || typeof document === "undefined" || !document.fonts) return;
    fontsHooked = true;
    void document.fonts.ready.then(onFonts);
    document.fonts.addEventListener("loadingdone", onFonts);
}

function makeSplit(el: HTMLElement, options: SplitOptions & { stripe?: boolean }): Split {
    const known = handles.get(el);
    if (known && !known.dead) known.split.revert();
    const types = parseTypes(options.type);
    const split = {
        chars: [],
        words: [],
        lines: [],
        revert() {
            if (h.dead) return;
            h.dead = true;
            h.resize?.disconnect();
            lineHandles.delete(h);
            el.innerHTML = h.orig;
            el.removeAttribute(`${ATTR}-mask`);
            handles.delete(el);
        },
    } as Split;
    const h: Handle = {
        el,
        html: el.innerHTML,
        orig: el.innerHTML,
        types,
        mask: options.mask ?? types.has("lines"),
        stripe: !!options.stripe,
        parts: { chars: [], words: [], lines: [] },
        split,
        width: 0,
        size: "",
        resize: null,
        onSplit: options.onSplit,
        dead: false,
    };
    handles.set(el, h);
    build(h);
    if (types.has("lines")) {
        lineHandles.add(h);
        hookFonts();
        if (typeof ResizeObserver !== "undefined") {
            let queued = 0;
            h.resize = new ResizeObserver(() => {
                if (queued) return;
                queued = requestAnimationFrame(() => {
                    queued = 0;
                    const w = el.getBoundingClientRect().width;
                    if (h.dead) return;
                    if (Math.abs(w - h.width) > 0.5 || getComputedStyle(el).fontSize !== h.size) build(h);
                });
            });
            h.resize.observe(el);
        }
    }
    return split;
}

/* The pieces of an element, for your own CSS or GSAP. Lines are split
   again as the width or the font size changes and as fonts arrive —
   onSplit each time. */
export function splitText(target: Element | string, options: SplitOptions = {}): Split {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!(el instanceof HTMLElement)) throw new Error(`text-motion: no element for ${String(target)}`);
    return makeSplit(el, options);
}

/* --- The effects --- */

function effects(el: Element): Set<string> {
    return new Set((el.getAttribute(ATTR) || "").split(/\s+/).filter(Boolean));
}

function targets(target: Element | string): HTMLElement[] {
    const roots =
        typeof target === "string" ? Array.from(document.querySelectorAll(target)) : target ? [target] : [];
    const out: HTMLElement[] = [];
    roots.forEach((root) => {
        if (root instanceof HTMLElement && root.hasAttribute(ATTR)) out.push(root);
        root.querySelectorAll<HTMLElement>(`[${ATTR}]`).forEach((el) => out.push(el));
    });
    return out;
}

function still(): boolean {
    return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/* A time from a custom property, in ms: "0.8s", "800ms". */
function time(el: Element, name: string, fallback: number): number {
    const v = getComputedStyle(el).getPropertyValue(name).trim();
    const n = parseFloat(v);
    if (!v || Number.isNaN(n)) return fallback;
    return /ms$/.test(v) ? n : /s$/.test(v) ? n * 1000 : n;
}

/* Every letter in the element — the stripe's top layer too — each with
   the glyph it stands for. */
function letters(el: HTMLElement): { all: HTMLElement[]; real: string[]; n: number } {
    const h = handles.get(el);
    const n = h ? h.parts.chars.length : 0;
    const all = n ? Array.from(el.querySelectorAll<HTMLElement>(`.${C.char}`)) : [];
    const real = all.map((c, j) => glyphs.get(h!.parts.chars[j % n]) ?? c.textContent ?? "");
    return { all, real, n };
}

/* Scramble: every letter shuffles through random characters, then they
   settle from left to right. Each letter keeps its own width meanwhile,
   so the word does not jitter. */
const SETS: Record<string, string> = {
    upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    lower: "abcdefghijklmnopqrstuvwxyz",
    digits: "0123456789",
};
const scrambles = new Map<HTMLElement, () => void>();

function scramble(el: HTMLElement): void {
    scrambles.get(el)?.();
    if (still()) return;
    const { all, real, n } = letters(el);
    if (!n) return;
    const asked = el.getAttribute(CHARS_ATTR) || "upper";
    const set = Array.from(SETS[asked] ?? asked);
    const duration = time(el, "--pg-text-motion-duration", 800);
    const start = performance.now() + time(el, "--pg-text-motion-delay", 0);
    // All the widths read first, then written — one layout.
    const widths = all.map((c) => c.getBoundingClientRect().width);
    all.forEach((c, j) => {
        c.style.width = `${widths[j]}px`;
        c.style.textAlign = "center";
    });
    let timer = 0;
    const end = () => {
        clearTimeout(timer);
        all.forEach((c, j) => {
            c.textContent = real[j];
            c.style.removeProperty("width");
            c.style.removeProperty("text-align");
        });
        scrambles.delete(el);
    };
    // A new character every 50ms — not every frame; by the clock, so a
    // slow tick only skips characters, never stretches the time.
    const tick = () => {
        const t = performance.now() - start;
        if (t >= duration) return end();
        all.forEach((c, j) => {
            // A third shuffling, then left to right, one by one.
            const settled = t >= duration * (0.35 + (0.65 * ((j % n) + 1)) / n);
            c.textContent = settled ? real[j] : set[Math.floor(Math.random() * set.length)];
        });
        timer = window.setTimeout(tick, 50);
    };
    scrambles.set(el, end);
    tick();
}

/* Type: letter after letter behind a caret — and, given words, each typed,
   held, erased, and the next. A screen reader reads the words once. */
const typers = new Map<HTMLElement, () => void>();

function words(el: Element): string[] {
    return (el.getAttribute(WORDS_ATTR) || "")
        .split("|")
        .map((w) => w.trim())
        .filter(Boolean);
}

/* The element split from one word — or its own text, with no words. */
function typeLoad(el: HTMLElement, k: number): HTMLElement[] {
    const h = handles.get(el);
    if (!h) return [];
    const list = words(el);
    if (list.length) {
        const holder = document.createElement("span");
        holder.textContent = list[k % list.length];
        h.html = holder.innerHTML;
        h.sr = list.join(", ");
        build(h);
    }
    return h.parts.chars;
}

/* The first count letters shown, the caret after them. */
function typeShow(el: HTMLElement, chars: HTMLElement[], count: number, caret: HTMLElement): void {
    chars.forEach((c, i) => c.classList.toggle(C.charOff, i >= count));
    handles.get(el)?.parts.words.forEach((w) => {
        const first = w.firstElementChild;
        w.classList.toggle(C.wordOff, !!first && first.classList.contains(C.charOff));
    });
    const last = chars[count - 1];
    if (last) last.after(caret);
    else if (chars[0]) chars[0].closest(`.${C.word}`)?.before(caret);
    else el.prepend(caret);
}

/* The element's one caret — any earlier one gone. */
function caretSpan(el: HTMLElement): HTMLElement {
    el.querySelectorAll(`.${C.caret}`).forEach((c) => c.remove());
    const caret = span(C.caret);
    caret.setAttribute("aria-hidden", "true");
    return caret;
}

/* Waiting: the first word, no letters yet — only the caret. */
function typeReady(el: HTMLElement): void {
    typers.get(el)?.();
    const chars = typeLoad(el, 0);
    if (still()) return;
    typeShow(el, chars, 0, caretSpan(el));
}

function typeIn(el: HTMLElement): void {
    typers.get(el)?.();
    let chars = typeLoad(el, 0);
    if (still()) return;
    const list = words(el);
    const stagger = time(el, "--pg-text-motion-stagger", 60);
    const hold = time(el, "--pg-text-motion-hold", 1400);
    const caret = caretSpan(el);
    let timer = 0;
    let k = 0;
    let count = 0;
    const later = (ms: number, fn: () => void) => {
        timer = window.setTimeout(fn, ms);
    };
    const type = () => {
        caret.classList.add(C.caretBusy);
        typeShow(el, chars, ++count, caret);
        if (count < chars.length) return later(stagger, type);
        caret.classList.remove(C.caretBusy);
        if (list.length > 1) later(hold, erase);
    };
    const erase = () => {
        caret.classList.add(C.caretBusy);
        typeShow(el, chars, --count, caret);
        if (count > 0) return later(stagger / 2, erase);
        caret.classList.remove(C.caretBusy);
        chars = typeLoad(el, ++k);
        typeShow(el, chars, 0, caret);
        later(stagger * 6, type);
    };
    typeShow(el, chars, 0, caret);
    typers.set(el, () => {
        clearTimeout(timer);
        typers.delete(el);
    });
    later(time(el, "--pg-text-motion-delay", 0), type);
}

/* Gather — Poppr's logo: as the page starts to scroll the letters tilt
   and step apart, then gather to the middle and fade; as it stops, back. */
const gathers = new Map<HTMLElement, Animation[]>();

function gatherMake(el: HTMLElement): Animation[] {
    const { all, n } = letters(el);
    const cs = getComputedStyle(el);
    // How far towards the middle: 1, all the way — each letter on the middle one.
    const reach = parseFloat(cs.getPropertyValue("--pg-text-motion-gather"));
    const share = Number.isNaN(reach) ? 1 : reach;
    const tilt = parseFloat(cs.getPropertyValue("--pg-text-motion-tilt")) || 12;
    const duration = time(el, "--pg-text-motion-duration", 450);
    const ease = "cubic-bezier(0.4, 0, 0.2, 1)";
    const mid = (n - 1) / 2;
    // Where each letter is, and the middle of them all — read before any moves.
    const boxes = all.map((c) => c.getBoundingClientRect());
    const first = boxes[0];
    const last = boxes[n - 1];
    const centre = first && last ? (first.left + last.right) / 2 : 0;
    return all.flatMap((c, j) => {
        // Which side of the middle, in letters: -2, -1, 0, 1, 2.
        const d = (j % n) - mid;
        const turn = d === 0 ? tilt * 0.2 : Math.sign(d) * tilt;
        const box = boxes[j];
        const to = (centre - (box.left + box.width / 2)) * share;
        const move = c.animate(
            [
                { transform: "translateX(0) rotate(0deg)", easing: ease },
                // First a step away from the middle, tilting out.
                { offset: 0.25, transform: `translateX(${-to * 0.08}px) rotate(${turn}deg)`, easing: ease },
                { transform: `translateX(${to}px) rotate(0deg)` },
            ],
            { duration, fill: "both" },
        );
        const fade = c.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], {
            duration,
            fill: "both",
        });
        return [move, fade];
    });
}

function gather(forward: boolean): void {
    managed.forEach((el) => {
        if (!effects(el).has("gather")) return;
        let anims = gathers.get(el);
        if (!anims) {
            if (!forward || still()) return;
            anims = gatherMake(el);
            gathers.set(el, anims);
            const set = anims;
            // Back at the start: gone, the letters as they were.
            anims[0]?.addEventListener("finish", () => {
                if (set[0].playbackRate < 0 && gathers.get(el) === set) gatherStop(el);
            });
        }
        // Turned round where it is — mid-way too.
        anims.forEach((a) => {
            a.playbackRate = forward ? 1 : -1;
            a.play();
        });
    });
}

function gatherStop(el: HTMLElement): void {
    gathers.get(el)?.forEach((a) => a.cancel());
    gathers.delete(el);
}

/* While the page scrolls: <html data-pg-text-motion-scrolling> — for an
   icon of yours, say. Lenis or not: the window's own scroll events. */
let idle = 0;
function onScroll(): void {
    const root = document.documentElement;
    if (!root.hasAttribute(SCROLLING)) {
        root.setAttribute(SCROLLING, "");
        gather(true);
    }
    clearTimeout(idle);
    idle = window.setTimeout(() => {
        root.removeAttribute(SCROLLING);
        gather(false);
    }, 150);
}

/* Flap — a departures board: each letter a tile, its top half folding
   down, one character after another round the drum until it shows its own.
   Spaces are blank tiles; data-pg-text-motion-length pads the text with
   them, so the columns line up. */
const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.:-/";

type Flap = {
    el: HTMLElement;
    orig: string;
    tiles: { box: HTMLElement; top: HTMLElement; bottom: HTMLElement; front: HTMLElement; back: HTMLElement }[];
    shown: string[];
    sr: HTMLElement;
    text: string;
    timers: number[];
    anims: Animation[];
};
const flaps = new Map<HTMLElement, Flap>();
/* The turn each tile is in, if any. */
const turning = new WeakMap<HTMLElement, Animation[]>();

function flapDrum(el: Element): string[] {
    return graphemes(el.getAttribute(CHARS_ATTR) || DRUM);
}

/* The text as tiles: padded to the length asked, never cut. */
function flapGlyphs(el: Element, text: string): string[] {
    const g = graphemes(text.replace(/\s+/g, " ").trim());
    const length = parseInt(el.getAttribute(LENGTH_ATTR) || "", 10) || 0;
    while (g.length < length) g.push(" ");
    return g;
}

function flapSetUp(el: HTMLElement): Flap {
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    const board = span(C.board);
    board.setAttribute("aria-hidden", "true");
    const sr = span(C.sr);
    sr.textContent = text;
    const f: Flap = { el, orig: el.innerHTML, tiles: [], shown: [], sr, text, timers: [], anims: [] };
    flapGlyphs(el, text).forEach((g, i) => {
        const box = span(C.tile);
        box.style.setProperty("--pg-text-motion-i", String(i));
        const half = (name: string) => {
            const h = span(`${C.tile}-${name}`);
            h.textContent = g;
            box.append(h);
            return h;
        };
        // Two halves that stay, and the flap — front and back — that turns.
        f.tiles.push({ box, top: half("top"), bottom: half("bottom"), front: half("front"), back: half("back") });
        f.shown.push(g);
    });
    board.append(...f.tiles.map((t) => t.box));
    el.replaceChildren(board, sr);
    flaps.set(el, f);
    return f;
}

function flapSet(t: Flap["tiles"][number], g: string): void {
    t.top.textContent = t.bottom.textContent = t.front.textContent = t.back.textContent = g;
}

function flapStop(f: Flap): void {
    f.timers.forEach(clearTimeout);
    f.timers = [];
    // Turns cut short: every tile shows, whole, what it has turned to.
    f.anims.forEach((a) => a.cancel());
    f.anims = [];
    f.tiles.forEach((t, i) => {
        turning.delete(t.box);
        flapSet(t, f.shown[i]);
    });
}

/* Every tile blank — waiting to play. */
function flapBlank(f: Flap): void {
    flapStop(f);
    f.tiles.forEach((t, i) => {
        flapSet(t, " ");
        f.shown[i] = " ";
    });
}

/* The tiles turned to show text: each from what it shows, round the drum,
   at most --pg-text-motion-flips turns (12); left to right,
   --pg-text-motion-stagger apart (25ms), each turn --pg-text-motion-flip
   (140ms) — so the tiles stop one by one, each when it gets there. Tiles that show their letter already stay still. */
function flapTo(f: Flap, text: string, again = false): void {
    flapStop(f);
    const { el } = f;
    f.text = text.replace(/\s+/g, " ").trim();
    f.sr.textContent = f.text;
    const want = flapGlyphs(el, text);
    // More letters than tiles: tiles for them.
    while (f.tiles.length < want.length) {
        const box = span(C.tile);
        box.style.setProperty("--pg-text-motion-i", String(f.tiles.length));
        const half = (name: string) => {
            const h = span(`${C.tile}-${name}`);
            h.textContent = " ";
            box.append(h);
            return h;
        };
        f.tiles.push({ box, top: half("top"), bottom: half("bottom"), front: half("front"), back: half("back") });
        f.shown.push(" ");
        el.querySelector(`.${C.board}`)?.append(box);
    }
    const drum = flapDrum(el);
    const turn = time(el, "--pg-text-motion-flip", 140);
    const stagger = time(el, "--pg-text-motion-stagger", 25);
    const delay = time(el, "--pg-text-motion-delay", 0);
    const most = parseInt(getComputedStyle(el).getPropertyValue("--pg-text-motion-flips"), 10) || 12;
    f.tiles.forEach((t, i) => {
        const to = want[i] ?? " ";
        if (still()) {
            flapSet(t, to);
            f.shown[i] = to;
            return;
        }
        // The characters it passes on the way: round the drum, from where it is.
        const path: string[] = [];
        const at = drum.indexOf(f.shown[i].toUpperCase());
        const end = drum.indexOf(to.toUpperCase());
        if (end < 0) {
            // Not on the drum (a lowercase letter, an accent): a few turns, then it.
            for (let k = 0; k < Math.min(most - 1, 5); k++) path.push(drum[(Math.max(at, 0) + k + 1) % drum.length]);
        } else if (at !== end || again) {
            let steps = (end - Math.max(at, 0) + drum.length) % drum.length || (again ? drum.length : 0);
            steps = Math.min(steps, most);
            for (let k = steps - 1; k > 0; k--) path.push(drum[(end - k + drum.length) % drum.length]);
        }
        if (!path.length && f.shown[i] === to) return;
        path.push(to);
        path.forEach((g, k) => {
            const id = window.setTimeout(() => {
                f.timers = f.timers.filter((x) => x !== id);
                flapTurn(f, i, g, turn);
            }, delay + i * stagger + k * turn);
            f.timers.push(id);
        });
    });
}

/* One turn of one tile: the top half of what it shows folds down, and the
   bottom half of the next comes down with it. */
function flapTurn(f: Flap, i: number, g: string, turn: number): void {
    const t = f.tiles[i];
    // A turn still running on this tile: dropped, so they never pile up —
    // the halves are set afresh below.
    const running = turning.get(t.box);
    if (running) {
        running.forEach((a) => a.cancel());
        f.anims = f.anims.filter((a) => !running.includes(a));
    }
    const was = f.shown[i];
    f.shown[i] = g;
    t.top.textContent = g;
    t.back.textContent = g;
    t.front.textContent = was;
    t.bottom.textContent = was;
    const half = turn / 2;
    // The flap darkens as it turns from the light, and lightens as it lands.
    const front = t.front.animate(
        [
            { transform: "rotateX(0deg)", filter: "brightness(1)" },
            { transform: "rotateX(-90deg)", filter: "brightness(0.4)" },
        ],
        {
            duration: half,
            easing: "ease-in",
            fill: "forwards",
        },
    );
    const back = t.back.animate(
        [
            { transform: "rotateX(90deg)", filter: "brightness(0.4)" },
            { transform: "rotateX(0deg)", filter: "brightness(1)" },
        ],
        {
            duration: half,
            delay: half,
            easing: "ease-out",
            fill: "both",
        },
    );
    f.anims.push(front, back);
    turning.set(t.box, [front, back]);
    back.addEventListener("finish", () => {
        turning.delete(t.box);
        t.bottom.textContent = g;
        t.front.textContent = g;
        front.cancel();
        back.cancel();
        f.anims = f.anims.filter((a) => a !== front && a !== back);
    });
}

/* A board's text changed, as a board does — only the tiles that change
   turn. A status: flapText(row.querySelector(".status"), "BOARDING"). */
export function flapText(target: Element | string, text: string): void {
    targets(target).forEach((el) => {
        const f = flaps.get(el);
        if (!f) return;
        el.setAttribute(STATE, "in");
        flapTo(f, text);
    });
}

/* On hover — a scramble, a board that turns again: the mouse over it — or
   over the link or button it is in — or keyboard focus. */
const hovers = new Map<HTMLElement, () => void>();

function hookHover(el: HTMLElement): void {
    const host = (el.closest("a, button") as HTMLElement | null) ?? el;
    const run = () => {
        const f = flaps.get(el);
        if (f) {
            if (!f.timers.length) flapTo(f, f.text, true);
        } else if (!scrambles.has(el)) scramble(el);
    };
    const enter = (e: PointerEvent) => {
        if (e.pointerType === "mouse") run();
    };
    const focus = () => {
        if (host.matches(":focus-visible")) run();
    };
    host.addEventListener("pointerenter", enter);
    host.addEventListener("focus", focus);
    hovers.set(el, () => {
        host.removeEventListener("pointerenter", enter);
        host.removeEventListener("focus", focus);
        hovers.delete(el);
    });
}

function play(el: HTMLElement): void {
    el.setAttribute(STATE, "in");
    const fx = effects(el);
    if (fx.has("scramble")) scramble(el);
    if (fx.has("type")) typeIn(el);
    const f = flaps.get(el);
    if (f) {
        // From blank tiles, as a board switched on.
        if (!still()) flapBlank(f);
        flapTo(f, f.text);
    }
}

/* Plays every marked element in target (or target itself): from hidden,
   letters and lines come in, letters scramble, words are typed. Played
   already: played again. */
export function playTextMotion(target: Element | string): void {
    const els = targets(target).filter((el) => el.getAttribute(STATE));
    const again = els.filter((el) => el.getAttribute(STATE) === "in");
    again.forEach((el) => el.setAttribute(STATE, "ready"));
    // A style read, so "ready" is drawn before "in" and the move runs.
    if (again.length) void again[0].offsetWidth;
    els.forEach(play);
}

/* Hides them again, ready to play — at once, no motion. */
export function resetTextMotion(target: Element | string): void {
    targets(target).forEach((el) => {
        if (!el.getAttribute(STATE)) return;
        el.setAttribute(STATE, "ready");
        scrambles.get(el)?.();
        if (effects(el).has("type")) typeReady(el);
        const f = flaps.get(el);
        if (f) flapBlank(f);
    });
}

/* --- The page --- */

let live: object | null = null;
let viewer: IntersectionObserver | null = null;
let mutations: MutationObserver | null = null;
const managed = new Set<HTMLElement>();

function setUp(el: HTMLElement): void {
    if (managed.has(el)) return;
    managed.add(el);
    const fx = effects(el);
    const on = el.getAttribute(ON) || "view";
    const hover = on === "hover";
    const asked = el.getAttribute(SPLIT_ATTR);
    let type = asked || "";
    if (!asked) {
        const t: string[] = [];
        if (["letters", "stripe", "scramble", "type", "gather", "appear"].some((f) => fx.has(f))) t.push("chars");
        if (fx.has("lines")) t.push("lines");
        type = t.join(",") || "chars";
    }
    // A board is tiles, not letters among the words: its own.
    if (fx.has("flap")) flapSetUp(el);
    else makeSplit(el, { type, stripe: fx.has("stripe") });
    if ((fx.has("scramble") || fx.has("flap")) && hover) hookHover(el);
    const moves =
        ["letters", "lines", "type", "appear"].some((f) => fx.has(f)) ||
        ((fx.has("scramble") || fx.has("flap")) && !hover);
    if (!moves) return;
    el.setAttribute(STATE, "ready");
    if (fx.has("type")) typeReady(el);
    const f = flaps.get(el);
    if (f && !still()) flapBlank(f);
    if (on === "view") {
        if (viewer) viewer.observe(el);
        else play(el);
    }
}

function tearDown(el: HTMLElement): void {
    if (!managed.delete(el)) return;
    viewer?.unobserve(el);
    scrambles.get(el)?.();
    typers.get(el)?.();
    hovers.get(el)?.();
    gatherStop(el);
    const f = flaps.get(el);
    if (f) {
        flapStop(f);
        el.innerHTML = f.orig;
        flaps.delete(el);
    }
    handles.get(el)?.split.revert();
    el.removeAttribute(STATE);
}

function scan(root: ParentNode): void {
    if (root instanceof HTMLElement && (root.hasAttribute(ATTR) || root.hasAttribute(SPLIT_ATTR))) setUp(root);
    root.querySelectorAll?.<HTMLElement>(`[${ATTR}], [${SPLIT_ATTR}]`).forEach(setUp);
}

/* The page's marked elements: split, hidden, played as they come into
   view — or from code. Elements added later are found too. Call it once;
   again, and the newest counts. Returns its cleanup: every element back
   to its text. */
export function initTextMotion(): () => void {
    const self = {};
    if (live) stop();
    live = self;
    viewer =
        typeof IntersectionObserver === "undefined"
            ? null
            : new IntersectionObserver(
                  (entries) =>
                      entries.forEach((e) => {
                          // Above the screen already — a reload low down, a
                          // jump past it: shown, not left hidden up there.
                          if (!e.isIntersecting && e.boundingClientRect.bottom > 0) return;
                          const el = e.target as HTMLElement;
                          viewer?.unobserve(el);
                          if (el.getAttribute(STATE) === "ready") play(el);
                      }),
                  { rootMargin: "0px 0px -8% 0px" },
              );
    scan(document);
    mutations = new MutationObserver((records) =>
        records.forEach((r) => {
            r.addedNodes.forEach((n) => {
                // Not the pieces this package puts in.
                if (n instanceof HTMLElement && !/(^|\s)pg-text-motion-/.test(n.className)) scan(n);
            });
            r.removedNodes.forEach((n) => {
                if (!(n instanceof HTMLElement) || n.isConnected) return;
                managed.forEach((el) => {
                    if (!el.isConnected && (n === el || n.contains(el))) tearDown(el);
                });
            });
        }),
    );
    mutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
        if (live === self) stop();
    };
}

function stop(): void {
    live = null;
    mutations?.disconnect();
    mutations = null;
    viewer?.disconnect();
    viewer = null;
    window.removeEventListener("scroll", onScroll);
    clearTimeout(idle);
    document.documentElement.removeAttribute(SCROLLING);
    Array.from(managed).forEach(tearDown);
}

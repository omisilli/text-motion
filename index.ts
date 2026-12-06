/*
 * text-motion — text that moves by the letter, word or line.
 *
 *   <h1 data-pg-text-motion="letters">…</h1>        letters slide in, on a spring
 *   <p data-pg-text-motion="lines">…</p>             lines rise from a mask
 *   <a data-pg-text-motion="stripe">work</a>         a stripe through the letters on hover
 *   <a data-pg-text-motion="letters stripe" data-pg-text-motion-on="code">…</a>
 *                                                    both — played from code (a menu)
 *   <h2 data-pg-text-motion-split="chars">…</h2>     only split: the motion is yours
 *
 *   initTextMotion()            once, for the page: splits, watches — and
 *                               finds elements added later (React)
 *   playTextMotion(menu)        plays every marked element in it
 *   resetTextMotion(menu)       hides them again, ready to play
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
    html: string;
    types: Set<SplitType>;
    mask: boolean;
    stripe: boolean;
    parts: SplitParts;
    split: Split;
    width: number;
    resize: ResizeObserver | null;
    onSplit?: (parts: SplitParts) => void;
    dead: boolean;
};

function build(h: Handle): void {
    const { el, types } = h;
    el.innerHTML = h.html;
    const parts: SplitParts = { chars: [], words: [], lines: [] };
    const plain = !el.querySelector(INTERACTIVE);
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();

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
            el.innerHTML = h.html;
            el.removeAttribute(`${ATTR}-mask`);
            handles.delete(el);
        },
    } as Split;
    const h: Handle = {
        el,
        html: el.innerHTML,
        types,
        mask: options.mask ?? types.has("lines"),
        stripe: !!options.stripe,
        parts: { chars: [], words: [], lines: [] },
        split,
        width: 0,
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
                    if (!h.dead && Math.abs(w - h.width) > 0.5) build(h);
                });
            });
            h.resize.observe(el);
        }
    }
    return split;
}

/* The pieces of an element, for your own CSS or GSAP. Lines are split
   again as the width changes and as fonts arrive — onSplit each time. */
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

/* Plays every marked element in target (or target itself): from hidden,
   letters and lines come in. Played already: played again. */
export function playTextMotion(target: Element | string): void {
    const els = targets(target).filter((el) => el.getAttribute(STATE));
    const again = els.filter((el) => el.getAttribute(STATE) === "in");
    again.forEach((el) => el.setAttribute(STATE, "ready"));
    // A style read, so "ready" is drawn before "in" and the move runs.
    if (again.length) void again[0].offsetWidth;
    els.forEach((el) => el.setAttribute(STATE, "in"));
}

/* Hides them again, ready to play — at once, no motion. */
export function resetTextMotion(target: Element | string): void {
    targets(target).forEach((el) => {
        if (el.getAttribute(STATE)) el.setAttribute(STATE, "ready");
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
    const moves = fx.has("letters") || fx.has("lines");
    const asked = el.getAttribute(SPLIT_ATTR);
    let type = asked || "";
    if (!asked) {
        const t: string[] = [];
        if (fx.has("letters") || fx.has("stripe")) t.push("chars");
        if (fx.has("lines")) t.push("lines");
        type = t.join(",") || "chars";
    }
    makeSplit(el, { type, stripe: fx.has("stripe") });
    if (!moves) return;
    el.setAttribute(STATE, "ready");
    const on = el.getAttribute(ON) || "view";
    if (on === "view") {
        if (viewer) viewer.observe(el);
        else el.setAttribute(STATE, "in");
    }
}

function tearDown(el: HTMLElement): void {
    if (!managed.delete(el)) return;
    viewer?.unobserve(el);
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
                          if (el.getAttribute(STATE) === "ready") el.setAttribute(STATE, "in");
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
    Array.from(managed).forEach(tearDown);
}

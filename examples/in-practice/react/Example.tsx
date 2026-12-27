"use client";

import {
    Fragment,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type MouseEvent,
    type ReactNode,
} from "react";
import { ReactLenis, useLenis } from "lenis/react";
import { initAnchor, setAnchorScroller } from "@plusguard/anchor";
import { initLoadingProgress, startLoading } from "@plusguard/loading-progress";
import { initScrollbar } from "@plusguard/scrollbar";
import { initTargetFunctions } from "@plusguard/target-functions";
import { flapText, initTextMotion, playTextMotion, resetTextMotion } from "@plusguard/text-motion";
import "lenis/dist/lenis.css";
import "@plusguard/text-motion/index.css";
import "@plusguard/target-functions/index.css";
import "@plusguard/anchor/index.css";
import "@plusguard/skeleton/index.css";
import "@plusguard/loading-progress/index.css";
import "@plusguard/scrollbar/index.css";
import "../example.css";
// Demo only: the box at the top left. On a site, leave both out.
import { DemoWait, readWait } from "./DemoWait";
import "../demo.css";

/*
 * text-motion, in practice: the same page as examples/react, the way we would
 * build it on a site — with our other packages doing their part.
 *
 *   skeleton           grey before the text: the titles, the paragraphs, the
 *                      board — each the size of the real one
 *   loading-progress   the line along the top until all of it is there
 *   target-functions   opens and closes the menu: the page still, Escape, the
 *                      focus in and back. The letters play as it does
 *   anchor             the logo: back to the top
 *   scrollbar, Lenis   Plus Scroll: the page's scroll and its bar — what we
 *                      recommend; the page works the same without them
 *
 * What comes after the page moves as soon as it is there — or, further down, as
 * you come to it: text-motion watches the page, so there is nothing to call
 * again.
 *
 * The package rewrites a marked element's children into its pieces, so React
 * must not change them afterwards. Here it never does: the grey is one element,
 * the text that takes its place another. Where a text can change later, key it
 * — key={text}; a board's changes through flapText().
 *
 * On the skeleton every site of ours has: .pg-body > .pg-bodyUp +
 * .pg-bodyDown.
 *
 * Next (App Router). Mount once, high in the tree — the root layout:
 *
 *   <body>
 *       <LoadingLine />
 *       <PlusGuard />
 *       <SmoothScroll />
 *       <Bar />
 *       <div className="pg-body">…</div>
 *   </body>
 *
 * On Next, loading-progress wants to hear of a route change as well:
 * doneLoading(), in its README.
 */
export function PlusGuard() {
    // A layout effect: it runs before the page is drawn, so nothing comes in
    // before the packages are there to see it.
    useLayoutEffect(() => {
        const stops = [
            initLoadingProgress(),
            initTextMotion(),
            initAnchor(),
            initScrollbar(),
            initTargetFunctions(),
        ];
        return () => stops.reverse().forEach((stop) => stop());
    }, []);
    return null;
}

/* Written "loading": it runs from the first paint, and fills once the page has
   loaded and nothing on it is aria-busy any more. */
export function LoadingLine() {
    return <div data-pg-loading-progress="" data-pg-loading-progress-state="loading" suppressHydrationWarning />;
}

/* Plus Scroll, recommended: Lenis and our own bar. Either works without the
   other, and there is nothing to hand over: the bar reads the real scroll, which
   Lenis moves. autoToggle stops Lenis while the open menu locks the page. */
export function SmoothScroll() {
    return (
        <ReactLenis root options={{ autoRaf: true, autoToggle: true }}>
            <LenisHands />
        </ReactLenis>
    );
}

/* The logo's way back to the top glides with Lenis; the bar taken hold of, a glide still running
   stops there. */
function LenisHands() {
    const lenis = useLenis();
    useEffect(() => {
        if (!lenis) return;
        setAnchorScroller((top, ms, easing) =>
            lenis.scrollTo(top, ms ? { duration: ms / 1000, easing } : { immediate: true }),
        );
        const onPress = (e: PointerEvent) => {
            if ((e.target as Element).closest('[data-pg-scrollbar=""]')) lenis.scrollTo(lenis.scroll, { immediate: true });
        };
        addEventListener("pointerdown", onPress, true);
        return () => {
            removeEventListener("pointerdown", onPress, true);
            setAnchorScroller(null);
        };
    }, [lenis]);
    return null;
}

/* The page's bar: the strip along the edge, the grip you hold, the thumb you
   see. Left out, the browser's own shows. */
export function Bar() {
    return (
        <div data-pg-scrollbar="">
            <div data-pg-scrollbar-grip="">
                <div data-pg-scrollbar-thumb="" />
            </div>
        </div>
    );
}

/* The server, played by a timer: on a site, a fetch — or the server's own HTML,
   with no wait at all. It takes as long as the box at the top left says. The line
   at the top runs meanwhile. */
function useServer(): boolean {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        const done = startLoading();
        const timer = setTimeout(() => {
            setReady(true);
            done();
        }, readWait());
        return () => {
            clearTimeout(timer);
            done();
        };
    }, []);
    return ready;
}

/* Settings are CSS variables: a style prop here, a class or a media query
   in a stylesheet just the same. */
type Vars = CSSProperties & Record<`--${string}`, string | number>;

/* Links here go nowhere. */
const nowhere = (e: MouseEvent) => e.preventDefault();

/* Plays what the selector finds again — played already, it plays again. */
export function PlayAgain({ target }: { target: string }) {
    return (
        <div className="row">
            <button type="button" onClick={() => playTextMotion(target)}>
                Play again
            </button>
        </div>
    );
}

/* What the server sends: grey and aria-busy until it is here — the line at the
   top waits for that. */
function Here({ ready, label, children }: { ready: boolean; label: string; children: ReactNode }) {
    return (
        <div aria-busy={!ready} aria-label={ready ? undefined : label}>
            {children}
        </div>
    );
}

/*
 * Letters: each from the right, on Poppr's spring, 20ms after the one
 * before. smooth: without the bounce — an ease-out in place of the spring.
 * Each line its own span, a space between them: JSX drops the line breaks
 * of HTML, and a screen reader would read "customvirtualtours". width: how long
 * each line's grey is, in em.
 */
type Line = { text: string; width: number };

export function LettersTitle({ id, lines, smooth = false }: { id?: string; lines: Line[]; smooth?: boolean }) {
    const ready = useServer();
    const style: Vars | undefined = smooth ? { "--pg-text-motion-ease": "cubic-bezier(0.19, 1, 0.22, 1)" } : undefined;
    return (
        <Here ready={ready} label="Loading the title">
            {ready ? (
                <h2 key="here" className="big" id={id} data-pg-text-motion="letters" style={style}>
                    {lines.map((line, i) => (
                        <Fragment key={line.text}>
                            {i > 0 && " "}
                            <span>{line.text}</span>
                        </Fragment>
                    ))}
                </h2>
            ) : (
                <h2 key="grey" className="big" aria-hidden="true">
                    {lines.map((line) => (
                        <span key={line.text}>
                            <span data-pg-skeleton="text" style={{ "--w": `${line.width}em` } as Vars} />
                        </span>
                    ))}
                </h2>
            )}
        </Here>
    );
}

/*
 * Lines: each rises from a mask. The lines are found where the text wraps,
 * and found again as the width changes. stagger: one line after another,
 * each once the one before is nearly in (250ms).
 */
export function RisingLines({ id, stagger, children }: { id?: string; stagger?: string; children: ReactNode }) {
    const style: Vars | undefined = stagger ? { "--pg-text-motion-stagger": stagger } : undefined;
    const ready = useServer();
    return (
        <Here ready={ready} label="Loading the text">
            {ready ? (
                <p key="here" className="lines" id={id} data-pg-text-motion="lines" style={style}>
                    {children}
                </p>
            ) : (
                <p key="grey" className="lines" data-pg-skeleton="text" aria-hidden="true" />
            )}
        </Here>
    );
}

/* The stripe, on hover: three stripes run through the letters, over one
   and under the next. The current page — aria-current — keeps it. */
export function StripedLinks({ items, current }: { items: string[]; current?: string }) {
    return (
        <ul className="striped">
            {items.map((item) => (
                <li key={item}>
                    <a
                        href="#"
                        onClick={nowhere}
                        data-pg-text-motion="stripe"
                        aria-current={item === current ? "page" : undefined}
                    >
                        {item}
                    </a>
                </li>
            ))}
        </ul>
    );
}

/* Scramble on hover: the letters shuffle, then settle from left to right.
   The second has the stripe too; the third shuffles digits. */
export function ScrambleLinks() {
    return (
        <ul className="striped scrambled">
            <li>
                <a href="#" onClick={nowhere} data-pg-text-motion="scramble" data-pg-text-motion-on="hover">
                    work
                </a>
            </li>
            <li>
                <a href="#" onClick={nowhere} data-pg-text-motion="scramble stripe" data-pg-text-motion-on="hover">
                    solutions
                </a>
            </li>
            <li>
                <a
                    href="#"
                    onClick={nowhere}
                    data-pg-text-motion="scramble"
                    data-pg-text-motion-on="hover"
                    data-pg-text-motion-chars="digits"
                >
                    insights
                </a>
            </li>
        </ul>
    );
}

/* Scramble as it comes into view, over 1.4s, from a string of your own. */
export function ScrambleCode({ id, chars = "01", children }: { id?: string; chars?: string; children: string }) {
    const style: Vars = { "--pg-text-motion-duration": "1.4s" };
    return (
        <p className="code" id={id} data-pg-text-motion="scramble" data-pg-text-motion-chars={chars} style={style}>
            {children}
        </p>
    );
}

/* Type: a typewriter behind a blinking caret. Given words, each typed,
   held, erased, and the next — a screen reader reads them once. */
export function Typewriter({ words }: { words: string[] }) {
    return (
        <p className="typed">
            We build{" "}
            <span data-pg-text-motion="type" data-pg-text-motion-words={words.join("|")}>
                {words[0]}
            </span>
        </p>
    );
}

/* Typed once, then the caret waits. */
export function TypedOnce({ id, children }: { id?: string; children: string }) {
    return (
        <p className="typed once" id={id} data-pg-text-motion="type">
            {children}
        </p>
    );
}

/*
 * A departures board. Each letter a tile that turns round the drum until
 * it shows its own; data-pg-text-motion-length pads a column so it lines
 * up. Every few seconds a flight moves on: its remarks turned with
 * flapText() — only the tiles that change — not re-rendered by React.
 *
 * Grey until the flights are here, each cell as wide as its tiles; then the tiles
 * start blank and turn to what came.
 */
type Flight = { time: string; destination: string; flight: string; gate: string; remarks: string };

// A flight's day: on time, gate open, boarding, final call, departed —
// and the board's next flight on time again. A delay ends with the gate
// opening.
const NEXT: Record<string, string> = {
    "ON TIME": "GATE OPEN",
    "GATE OPEN": "BOARDING",
    BOARDING: "FINAL CALL",
    "FINAL CALL": "DEPARTED",
    DEPARTED: "ON TIME",
    DELAYED: "GATE OPEN",
};

/* A row's tiles, cell by cell: how wide its grey is. */
const TILES = [5, 11, 6, 3, 10];

export function DeparturesBoard({ id, flights }: { id?: string; flights: Flight[] }) {
    const ready = useServer();
    const remarks = useRef<(HTMLSpanElement | null)[]>([]);
    const status = useRef(flights.map((f) => f.remarks));

    useEffect(() => {
        if (!ready) return;
        let turn = 0;
        const timer = setInterval(() => {
            const k = turn++ % flights.length;
            const el = remarks.current[k];
            if (!el) return;
            status.current[k] = NEXT[status.current[k]] ?? "ON TIME";
            el.toggleAttribute("data-late", status.current[k] === "DELAYED");
            flapText(el, status.current[k]);
        }, 3500);
        return () => clearInterval(timer);
    }, [ready, flights.length]);

    return (
        <div className="board-wrap">
            <table className="board">
                <caption>
                    <span data-pg-text-motion="flap" data-pg-text-motion-on="hover">
                        DEPARTURES
                    </span>
                </caption>
                <thead>
                    <tr>
                        <th scope="col">Time</th>
                        <th scope="col">Destination</th>
                        <th scope="col">Flight</th>
                        <th scope="col">Gate</th>
                        <th scope="col">Remarks</th>
                    </tr>
                </thead>
                <tbody id={id} aria-busy={!ready} aria-label={ready ? undefined : "Loading the departures"}>
                    {!ready &&
                        flights.map((f) => (
                            <tr key={`grey ${f.flight}`} aria-hidden="true">
                                {TILES.map((tiles, i) => (
                                    <td key={i}>
                                        <span data-pg-skeleton="" style={{ "--tiles": tiles } as Vars} />
                                    </td>
                                ))}
                            </tr>
                        ))}
                    {ready && flights.map((f, i) => (
                        <tr key={f.flight}>
                            <td>
                                <span data-pg-text-motion="flap">{f.time}</span>
                            </td>
                            <td>
                                <span data-pg-text-motion="flap" data-pg-text-motion-length="11">
                                    {f.destination}
                                </span>
                            </td>
                            <td>
                                <span data-pg-text-motion="flap">{f.flight}</span>
                            </td>
                            <td>
                                <span data-pg-text-motion="flap">{f.gate}</span>
                            </td>
                            <td>
                                <span
                                    ref={(el) => {
                                        remarks.current[i] = el;
                                    }}
                                    className="remarks"
                                    data-pg-text-motion="flap"
                                    data-pg-text-motion-length="10"
                                    data-late={f.remarks === "DELAYED" ? "" : undefined}
                                >
                                    {f.remarks}
                                </span>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/* Appear: a paragraph, each letter where it stands, switched on 12ms after
   the one before, in reading order. */
export function AppearParagraph({ id, children }: { id?: string; children: ReactNode }) {
    const ready = useServer();
    return (
        <Here ready={ready} label="Loading the text">
            {ready ? (
                <p key="here" className="appear" id={id} data-pg-text-motion="appear">
                    {children}
                </p>
            ) : (
                <p key="grey" className="appear" data-pg-skeleton="text" aria-hidden="true" />
            )}
        </Here>
    );
}

/*
 * Gather: a logo as Poppr's — scroll, and its letters tilt, step apart,
 * gather into the middle and fade; stop, and they come back. The icon in
 * their place is the page's own CSS on <html data-pg-text-motion-scrolling>:
 *
 *   .logo-icon { opacity: 0; transition: opacity 0.2s }
 *   html[data-pg-text-motion-scrolling] .logo-icon { opacity: 1; transition: opacity 0.22s 0.2s }
 *
 * anchor takes the page back to the top; on the way the letters gather, as on
 * any scroll.
 */
export function GatherLogo({ word = "motion" }: { word?: string }) {
    return (
        <a href="#top" className="logo" aria-label={`${word} — back to the top`} data-pg-anchor="top">
            <span data-pg-text-motion="gather">{word}</span>
            <span className="pg-imageGroup logo-icon" aria-hidden="true">
                <svg viewBox="0 0 40 40" fill="none">
                    <circle cx="20" cy="20" r="18" fill="var(--accent)" />
                    <circle cx="14" cy="18" r="5" fill="#fff" />
                    <circle cx="26" cy="18" r="5" fill="#fff" />
                    <circle cx="15" cy="19" r="2.2" fill="#18181b" />
                    <circle cx="27" cy="19" r="2.2" fill="#18181b" />
                </svg>
            </span>
        </a>
    );
}

/*
 * Only split: the pieces and nothing else, each letter with its
 * --pg-text-motion-i. The wave is the page's own CSS:
 *
 *   .wave .pg-text-motion-char {
 *       transition: translate 0.5s var(--pg-text-motion-spring) calc(var(--pg-text-motion-i) * 25ms);
 *   }
 *   @media (hover: hover) { .wave:hover .pg-text-motion-char { translate: 0 -0.18em } }
 */
export function Wave({ children }: { children: string }) {
    return (
        <p className="wave" data-pg-text-motion-split="chars">
            {children}
        </p>
    );
}

/*
 * The menu, as Poppr's: letters and the stripe on each item, played from code —
 * playTextMotion(menu) as it opens, resetTextMotion(menu) once it has faded out.
 * Each row starts 50ms later and further right.
 *
 * Who opens and closes it — the button, a link, Escape — is target-functions':
 * it writes data-pg-target-active, and that is all the letters listen to. React
 * does not write it again, as the prop never changes.
 */
export function MotionMenu({ items }: { items: { label: string; badge?: ReactNode; yellow?: boolean }[] }) {
    const menu = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = menu.current;
        if (!el) return;
        const isOpen = () => el.getAttribute("data-pg-target-active") === "true";
        let was = isOpen();
        let closing = 0;
        const watch = new MutationObserver(() => {
            if (isOpen() === was) return;
            was = !was;
            clearTimeout(closing);
            if (was) {
                resetTextMotion(el);
                playTextMotion(el);
            } else closing = window.setTimeout(() => resetTextMotion(el), 350);
        });
        watch.observe(el, { attributeFilter: ["data-pg-target-active"] });
        return () => {
            watch.disconnect();
            clearTimeout(closing);
        };
    }, []);

    return (
        <>
            <button type="button" className="open-menu" data-pg-target-functions="open-menu">
                Menu
            </button>
            {/* scroll-lock: treated as a dialog — the page still, the focus in and back,
                Escape. */}
            <div
                ref={menu}
                className="menu"
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
                data-pg-target="menu"
                data-pg-target-active="false"
                data-pg-target-scroll-lock="true"
            >
                <button
                    type="button"
                    className="close-menu"
                    aria-label="Close the menu"
                    data-pg-target-functions="close-menu"
                >
                    ×
                </button>
                <div className="menu-info">
                    <small>Get in touch</small>
                    <a href="#" onClick={nowhere} data-pg-target-functions="close-menu">
                        hello@example.com
                    </a>
                    <br />
                    <a href="#" onClick={nowhere} data-pg-target-functions="close-menu">
                        +32 (0)9 000 00 00
                    </a>
                </div>
                <ul>
                    {items.map((item, i) => {
                        const style: Vars = {
                            "--pg-text-motion-delay": `${200 + i * 50}ms`,
                            "--pg-text-motion-distance": `${150 * (i + 1)}px`,
                        };
                        return (
                            <li key={item.label}>
                                <a
                                    href="#"
                                    data-pg-text-motion="letters stripe"
                                    data-pg-text-motion-on="code"
                                    data-pg-target-functions="close-menu"
                                    style={style}
                                    onClick={nowhere}
                                >
                                    {item.label}
                                </a>
                                {item.badge != null && (
                                    <span className={item.yellow ? "badge yellow" : "badge"}>{item.badge}</span>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        </>
    );
}

/* ---------------------------------------------------------------------
 * The example page, as the static one. The switches are links to this page,
 * each keeping the other, read once the page is on screen.
 * ------------------------------------------------------------------- */

function useQuery(): URLSearchParams {
    const [query, setQuery] = useState(() => new URLSearchParams());
    useEffect(() => setQuery(new URLSearchParams(location.search)), []);
    return query;
}

function Switch({ query, name, value, children }: { query: URLSearchParams; name: string; value: string; children: ReactNode }) {
    const next = new URLSearchParams(query);
    if (value) next.set(name, value);
    else next.delete(name);
    return (
        <a href={`?${next}`} aria-current={(query.get(name) ?? "") === value ? "true" : undefined}>
            {children}
        </a>
    );
}

export const FLIGHTS: Flight[] = [
    { time: "08:45", destination: "AMSTERDAM", flight: "PG1958", gate: "B12", remarks: "BOARDING" },
    { time: "09:10", destination: "LONDON", flight: "PG0677", gate: "A04", remarks: "GATE OPEN" },
    { time: "09:35", destination: "NEW YORK", flight: "PG0001", gate: "F07", remarks: "DELAYED" },
    { time: "10:05", destination: "TOKYO", flight: "PG0218", gate: "C21", remarks: "FINAL CALL" },
    { time: "10:20", destination: "BARCELONA", flight: "PG7843", gate: "B03", remarks: "DEPARTED" },
    { time: "10:50", destination: "DUBAI", flight: "PG0124", gate: "E11", remarks: "ON TIME" },
];

export const MENU = [
    { label: "work", badge: 46 },
    { label: "solutions" },
    { label: "about us" },
    { label: "insights" },
    { label: "careers", badge: 3, yellow: true },
    { label: "contact" },
];

const STORY = (
    <>
        We build virtual tours and immersive websites that people <em>actually explore</em> — for hotels, museums,
        factories and whole cities, from the first photograph to the last line of code.
    </>
);

const HERO = [
    { text: "custom", width: 3.3 },
    { text: "virtual", width: 2.7 },
    { text: "tours", width: 2.28 },
];
const LATER = [
    { text: "let's make", width: 4.22 },
    { text: "great work", width: 4.5 },
    { text: "together", width: 3.75 },
];

export default function InPractice() {
    const query = useQuery();
    const withLenis = query.get("lenis") !== "0";
    const withBar = query.get("bar") !== "0";

    return (
        <>
            {/* Demo only: how long the made-up server takes. */}
            <DemoWait />
            <LoadingLine />
            <PlusGuard />
            {withLenis && <SmoothScroll />}
            {withBar && <Bar />}
            <GatherLogo />

            {/* The skeleton: the page in .pg-bodyUp, the footer in .pg-bodyDown. What
                is fixed over the page stands outside it. */}
            <div className="pg-body">
                <div className="pg-bodyUp">
                    <main>
                        <div className="page">
                            <header>
                                <h1 data-pg-text-motion="letters">text-motion</h1>
                                <p className="lead">
                                    Text that moves by the letter, word or line — split from HTML attributes, read aloud once, played
                                    in as it comes into view or from code. The motion is CSS; no dependencies.
                                </p>
                                <p className="lead">
                                    The titles, the paragraphs and the board are fetched after the page: grey until they are here, and
                                    they move in at once, or as you come to them — there is nothing to call.
                                </p>
                                <div className="row">
                                    <SchemeSwitch />
                                </div>
                                <div className="switches">
                                    <div>
                                        <span>Smooth scroll</span>
                                        <Switch query={query} name="lenis" value="">
                                            with Lenis
                                        </Switch>
                                        <Switch query={query} name="lenis" value="0">
                                            without Lenis
                                        </Switch>
                                    </div>
                                    <div>
                                        <span>Scrollbar</span>
                                        <Switch query={query} name="bar" value="">
                                            our scrollbar
                                        </Switch>
                                        <Switch query={query} name="bar" value="0">
                                            the browser&apos;s
                                        </Switch>
                                    </div>
                                </div>
                            </header>

                            <section>
                                <h2>Letters</h2>
                                <p>
                                    <code>data-pg-text-motion=&quot;letters&quot;</code> — each letter from the right, on Poppr&apos;s
                                    spring, 20ms after the one before.
                                </p>
                                <LettersTitle id="hero" lines={HERO} />
                                <PlayAgain target="#hero" />
                                <p className="note">
                                    The same, without the bounce — the letters come in and stop, an ease-out in place of the spring:{" "}
                                    <code>--pg-text-motion-ease: cubic-bezier(0.19, 1, 0.22, 1)</code>.
                                </p>
                                <LettersTitle id="smooth" lines={HERO} smooth />
                                <PlayAgain target="#smooth" />
                            </section>

                            <section>
                                <h2>Lines</h2>
                                <p>
                                    <code>data-pg-text-motion=&quot;lines&quot;</code> — each line rises from a mask. The lines are
                                    found where the text wraps; change the window&apos;s width and they are found again.
                                </p>
                                <RisingLines id="story">{STORY}</RisingLines>
                                <PlayAgain target="#story" />
                                <p className="note">
                                    One line after another — each rises once the one before is nearly in:{" "}
                                    <code>--pg-text-motion-stagger: 250ms</code>.
                                </p>
                                <RisingLines id="story-slow" stagger="250ms">
                                    {STORY}
                                </RisingLines>
                                <PlayAgain target="#story-slow" />
                            </section>

                            <div className="spacer">Further down — these play as they come into view.</div>

                            <section>
                                <h2>Coming into view</h2>
                                <p>The default: played once, as it comes into view — with Lenis or without.</p>
                                <LettersTitle lines={LATER} />
                            </section>

                            <section>
                                <h2>The stripe</h2>
                                <p>
                                    <code>data-pg-text-motion=&quot;stripe&quot;</code> — mouse over one: three stripes run through the
                                    letters, over one and under the next. The current page — <code>aria-current</code> — keeps it.
                                </p>
                                <StripedLinks items={["work", "solutions", "insights"]} current="solutions" />
                            </section>

                            <section>
                                <h2>Scramble</h2>
                                <p>
                                    <code>data-pg-text-motion=&quot;scramble&quot;</code> — the letters shuffle through random
                                    characters, then settle from left to right; each keeps its width, so nothing jitters. With{" "}
                                    <code>data-pg-text-motion-on=&quot;hover&quot;</code>, on the mouse — mouse over these. The second
                                    has the stripe too; the third shuffles digits:{" "}
                                    <code>data-pg-text-motion-chars=&quot;digits&quot;</code>.
                                </p>
                                <ScrambleLinks />
                                <p className="note">
                                    As it comes into view, over 1.4s, from a string of your own — <code>01</code>:
                                </p>
                                <ScrambleCode id="code">ACCESS GRANTED</ScrambleCode>
                                <PlayAgain target="#code" />
                            </section>

                            <section>
                                <h2>Type</h2>
                                <p>
                                    <code>data-pg-text-motion=&quot;type&quot;</code> — a typewriter, a letter every 60ms behind a
                                    blinking caret. Given{" "}
                                    <code>data-pg-text-motion-words=&quot;websites|virtual tours|menus that move&quot;</code>, each word
                                    is typed, held, erased, and the next — a screen reader reads the three once.
                                </p>
                                <Typewriter words={["websites", "virtual tours", "menus that move"]} />
                                <TypedOnce id="once">Typed once, then the caret waits.</TypedOnce>
                                <PlayAgain target="#once" />
                            </section>

                            <section>
                                <h2>Flap — a departures board</h2>
                                <p>
                                    <code>data-pg-text-motion=&quot;flap&quot;</code> — each letter a tile whose top half folds down,
                                    round the drum, until it shows its own; spaces are blank tiles, and{" "}
                                    <code>data-pg-text-motion-length</code> pads a column so it lines up. Every few seconds a row&apos;s
                                    remarks change, from code: <code>flapText(cell, &quot;BOARDING&quot;)</code> — only the tiles that
                                    change turn. Mouse over “Departures”: <code>data-pg-text-motion-on=&quot;hover&quot;</code>.
                                </p>
                                <DeparturesBoard id="departures" flights={FLIGHTS} />
                                <PlayAgain target="#departures" />
                            </section>

                            <section>
                                <h2>Appear — a paragraph</h2>
                                <p>
                                    <code>data-pg-text-motion=&quot;appear&quot;</code> — each letter where it stands, on the line: it
                                    switches on, 12ms after the one before, in reading order — a line, then the next.
                                </p>
                                <AppearParagraph id="appear">
                                    Every project starts with a walk through the place itself — the light at nine in the morning, the
                                    sound of the lobby, the way people find the stairs. We photograph it, we build it again in the
                                    browser, and we keep going until opening the page feels like opening the door.
                                </AppearParagraph>
                                <PlayAgain target="#appear" />
                            </section>

                            <section>
                                <h2>Gather</h2>
                                <p>
                                    <code>data-pg-text-motion=&quot;gather&quot;</code> — the logo at the top left, as Poppr&apos;s:
                                    scroll, and its letters tilt, step apart, gather into the middle and fade; stop, and they come
                                    back. The package marks the page while it scrolls —{" "}
                                    <code>html[data-pg-text-motion-scrolling]</code> — and the icon in their place is this page&apos;s
                                    own CSS on it. With Lenis or without.
                                </p>
                            </section>

                            <section>
                                <h2>Only split</h2>
                                <p>
                                    <code>data-pg-text-motion-split=&quot;chars&quot;</code> — the pieces, and nothing else. Each letter
                                    carries <code>--pg-text-motion-i</code>; this wave is the page&apos;s own CSS. Mouse over it.
                                </p>
                                <Wave>hello there</Wave>
                            </section>

                            <section>
                                <h2>The menu</h2>
                                <p>
                                    The round button: <code>data-pg-text-motion=&quot;letters stripe&quot;</code> and{" "}
                                    <code>data-pg-text-motion-on=&quot;code&quot;</code> on each item; <code>playTextMotion(menu)</code>{" "}
                                    as it opens, <code>resetTextMotion(menu)</code> once it has closed. Each row starts 50ms later and
                                    further right — two custom properties on it.
                                </p>
                            </section>
                        </div>
                    </main>
                </div>
                <div className="pg-bodyDown">
                    <footer className="foot">@plusguard/text-motion</footer>
                </div>
            </div>
            <MotionMenu items={MENU} />
        </>
    );
}

/* ---------- The example's own: the colour scheme, one for every example ---- */

function SchemeSwitch() {
    const [choice, setChoice] = useScheme();
    // Before the paint, not after it: no flash of the other one.
    useLayoutEffect(() => {
        const system = matchMedia("(prefers-color-scheme: dark)");
        const apply = () => {
            const dark = choice === "dark" || (choice === "system" && system.matches);
            document.documentElement.dataset.scheme = dark ? "dark" : "light";
        };
        apply();
        system.addEventListener("change", apply);
        return () => system.removeEventListener("change", apply);
    }, [choice]);
    return (
        <div className="scheme" role="group" aria-label="Colour scheme">
            {["system", "light", "dark"].map((c) => (
                <button key={c} type="button" aria-pressed={c === choice} onClick={() => setChoice(c)}>
                    {c[0].toUpperCase() + c.slice(1)}
                </button>
            ))}
        </div>
    );
}

function useScheme() {
    const value = useSyncExternalStore(
        listen,
        () => localStorage.getItem("pg-example-scheme") || "system",
        () => "system",
    );
    const set = (next: string) => {
        localStorage.setItem("pg-example-scheme", next);
        dispatchEvent(new Event("pg-example:kept"));
    };
    return [value, set] as const;
}
function listen(changed: () => void) {
    addEventListener("storage", changed);
    addEventListener("pg-example:kept", changed);
    return () => {
        removeEventListener("storage", changed);
        removeEventListener("pg-example:kept", changed);
    };
}

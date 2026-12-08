"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { useLenis } from "lenis/react";
import { flapText, initTextMotion, playTextMotion, resetTextMotion } from "@plusguard/text-motion";
import "@plusguard/text-motion/index.css";

/*
 * Next (App Router). Mount once, high in the tree — the root layout:
 *
 *   <body>
 *       <TextMotionInit />
 *       {children}
 *   </body>
 *
 * It splits every element with a data-pg-text-motion… attribute and plays
 * it as it comes into view — those rendered later too, a route change, a
 * list that arrives. Called again before the first cleanup runs (React
 * remounting in development), only the newest call answers.
 *
 * The package rewrites a marked element's children into its pieces, so
 * React must not change them afterwards: keep a marked element's text as
 * it was rendered, and key it — key={text} — where the text can change; a
 * new text is then a new element, split afresh. A departures board's text
 * changes through flapText(), not through React (below). In development,
 * a hot reload that changes what a marked element holds throws ("not a
 * child of this node"): reload the page.
 *
 * Lenis: nothing to connect — the package sees elements come into view and
 * the page scroll whatever scrolls it.
 */
export function TextMotionInit() {
    useEffect(() => initTextMotion(), []);
    return null;
}

/* Settings are CSS variables: a style prop here, a class or a media query
   in a stylesheet just the same. */
type Vars = CSSProperties & Record<`--pg-text-motion${string}`, string | number>;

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

/*
 * Letters: each from the right, on Poppr's spring, 20ms after the one
 * before. smooth: without the bounce — an ease-out in place of the spring.
 * Each line its own span, a space between them: JSX drops the line breaks
 * of HTML, and a screen reader would read "customvirtualtours".
 */
export function LettersTitle({ id, lines, smooth = false }: { id?: string; lines: string[]; smooth?: boolean }) {
    const style: Vars | undefined = smooth ? { "--pg-text-motion-ease": "cubic-bezier(0.19, 1, 0.22, 1)" } : undefined;
    return (
        <h2 className="big" id={id} data-pg-text-motion="letters" style={style}>
            {lines.map((line, i) => (
                <Fragment key={line}>
                    {i > 0 && " "}
                    <span>{line}</span>
                </Fragment>
            ))}
        </h2>
    );
}

/*
 * Lines: each rises from a mask. The lines are found where the text wraps,
 * and found again as the width changes. stagger: one line after another,
 * each once the one before is nearly in (250ms).
 */
export function RisingLines({ id, stagger, children }: { id?: string; stagger?: string; children: ReactNode }) {
    const style: Vars | undefined = stagger ? { "--pg-text-motion-stagger": stagger } : undefined;
    return (
        <p className="lines" id={id} data-pg-text-motion="lines" style={style}>
            {children}
        </p>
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

export function DeparturesBoard({ id, flights }: { id?: string; flights: Flight[] }) {
    const remarks = useRef<(HTMLSpanElement | null)[]>([]);
    const status = useRef(flights.map((f) => f.remarks));

    useEffect(() => {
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
    }, [flights.length]);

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
                <tbody id={id}>
                    {flights.map((f, i) => (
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
    return (
        <p className="appear" id={id} data-pg-text-motion="appear">
            {children}
        </p>
    );
}

/*
 * Gather: a logo as Poppr's — scroll, and its letters tilt, step apart,
 * gather into the middle and fade; stop, and they come back. The icon in
 * their place is the page's own CSS on <html data-pg-text-motion-scrolling>:
 *
 *   .logo-icon { opacity: 0; transition: opacity 0.2s }
 *   html[data-pg-text-motion-scrolling] .logo-icon { opacity: 1; transition: opacity 0.22s 0.2s }
 */
export function GatherLogo({ word = "motion" }: { word?: string }) {
    return (
        <a href="#" onClick={nowhere} className="logo" aria-label={`${word} — home`}>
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
 * The menu, as Poppr's: letters and the stripe on each item, played from
 * code — playTextMotion(menu) as it opens, resetTextMotion(menu) once it
 * has faded out. Each row starts 50ms later and further right. Open, it
 * locks the page behind it — in the stylesheet:
 *
 *   html:has(.menu[data-open]) { overflow: clip }
 *
 * and stops Lenis, if the site has it (useLenis is undefined without).
 */
export function MotionMenu({ items }: { items: { label: string; badge?: ReactNode; yellow?: boolean }[] }) {
    const [open, setOpen] = useState(false);
    const menu = useRef<HTMLDivElement>(null);
    const opener = useRef<HTMLButtonElement>(null);
    const closer = useRef<HTMLButtonElement>(null);
    const closing = useRef(0);
    const lenis = useLenis();

    // After the render that shows or hides it — only on a change, so not on
    // load (an effect runs twice in development).
    const was = useRef(open);
    useEffect(() => {
        if (was.current === open) return;
        was.current = open;
        const m = menu.current;
        if (!m) return;
        if (open) {
            clearTimeout(closing.current);
            resetTextMotion(m);
            playTextMotion(m);
            closer.current?.focus({ preventScroll: true });
        } else {
            closing.current = window.setTimeout(() => resetTextMotion(m), 350);
            opener.current?.focus({ preventScroll: true });
        }
    }, [open]);

    useEffect(() => () => clearTimeout(closing.current), []);

    useEffect(() => {
        if (!open || !lenis) return;
        lenis.stop();
        return () => lenis.start();
    }, [open, lenis]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
        addEventListener("keydown", onKey);
        return () => removeEventListener("keydown", onKey);
    }, [open]);

    return (
        <>
            <button
                ref={opener}
                type="button"
                className="open-menu"
                aria-expanded={open}
                aria-controls="menu"
                onClick={() => setOpen(true)}
            >
                Menu
            </button>
            <div
                ref={menu}
                className="menu"
                id="menu"
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
                data-open={open ? "" : undefined}
            >
                <button
                    ref={closer}
                    type="button"
                    className="close-menu"
                    aria-label="Close the menu"
                    onClick={() => setOpen(false)}
                >
                    ×
                </button>
                <div className="menu-info">
                    <small>Get in touch</small>
                    <a href="#" onClick={nowhere}>
                        hello@example.com
                    </a>
                    <br />
                    <a href="#" onClick={nowhere}>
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
                                    style={style}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        setOpen(false);
                                    }}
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

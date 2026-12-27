import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { EXPERIENCE, EDUCATION, END_YEAR, START_YEAR, entrySpan } from '../../data/timeline';

const LAST_YEAR = Math.max(END_YEAR, new Date().getFullYear());
const YEARS = Array.from({ length: LAST_YEAR - START_YEAR + 1 }, (_, i) => START_YEAR + i);
const ENTRIES = [...EXPERIENCE].reverse().concat(EDUCATION);

const at = (year) => `${((year - START_YEAR) / YEARS.length) * 100}%`;

const DOTS = '.'.repeat(900);
const STATIC_CHARS = '.:-=+*#%@';
const randomChars = () =>
    Array.from({ length: 600 }, () => STATIC_CHARS[Math.floor(Math.random() * STATIC_CHARS.length)]).join('');

/** One role as a strip of the landing page's static, sitting where it happened in time. */
const Strip = ({ entry, active, seen }) => {
    const [chars, setChars] = useState(randomChars);
    const reduced = useReducedMotion();
    const [from, to] = entrySpan(entry);

    useEffect(() => {
        if (!active || reduced) return;
        let ticks = 0;
        const id = setInterval(() => {
            setChars(randomChars());
            ticks += 1;
            if (ticks > 14) clearInterval(id);
        }, 60);
        return () => clearInterval(id);
    }, [active, reduced]);

    return (
        <div className="relative h-[56px] overflow-hidden break-all [line-break:anywhere] font-mono text-[12px] leading-[14px] md:h-[98px]" aria-hidden="true">
            <div className="absolute inset-0 text-ink/30">{DOTS}</div>
            <div
                className={`absolute inset-y-0 overflow-hidden bg-paper transition-[color,clip-path] duration-700 ease-out motion-reduce:transition-none ${
                    active ? 'text-signal' : 'text-ink/60'
                }`}
                style={{
                    left: at(from),
                    width: at(START_YEAR + to - from),
                    clipPath: seen || reduced ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)',
                }}
            >
                {chars}
            </div>
        </div>
    );
};

const Row = ({ entry }) => {
    const ref = useRef(null);
    const active = useInView(ref, { margin: '-45% 0px -45% 0px' });
    const seen = useInView(ref, { once: true, amount: 0.3 });

    return (
        <li
            ref={ref}
            className="grid gap-x-12 gap-y-5 border-b border-ink/10 py-9 last:border-b-0 md:grid-cols-2 md:py-14"
        >
            <Strip entry={entry} active={active} seen={seen} />
            <div>
                <h3
                    className={`font-serif text-[40px] leading-none transition-colors duration-500 sm:text-5xl ${
                        active ? 'text-ink' : 'text-ink-muted'
                    }`}
                >
                    {entry.org}
                </h3>
                <p className="mt-3 text-base text-ink">{entry.title}</p>
                <p className="mt-1 font-mono text-[13px] text-ink-muted">{entry.period}</p>
                {entry.blurb && <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-ink-muted">{entry.blurb}</p>}
                {entry.href && (
                    <a
                        href={entry.href}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block py-2 font-mono text-[13px] text-signal hover:underline"
                    >
                        visit {entry.href.replace('https://', '')} ↗
                    </a>
                )}
            </div>
        </li>
    );
};

const TimelineStory = () => (
    <section className="bg-paper px-4 pb-24 pt-12 sm:px-10">
        <div className="mx-auto max-w-5xl">
            <h2 className="mb-10 font-serif text-4xl text-ink sm:text-5xl">The long version</h2>

            {/* The years stay under the menu, so every strip can be read against them */}
            <div className="sticky top-12 z-10 grid gap-x-12 border-b border-ink/10 bg-paper md:grid-cols-2" aria-hidden="true">
                <div className="relative h-10">
                    {YEARS.map((year) => (
                        <span
                            key={year}
                            className="absolute bottom-0 top-0 flex items-center border-l border-ink/20 pl-1.5 font-mono text-[13px] text-ink-muted"
                            style={{ left: at(year) }}
                        >
                            <span className="sm:hidden">&rsquo;{String(year).slice(2)}</span>
                            <span className="hidden sm:inline">{year}</span>
                        </span>
                    ))}
                </div>
            </div>

            <ol>
                {ENTRIES.map((entry) => (
                    <Row key={entry.org} entry={entry} />
                ))}
            </ol>
        </div>
    </section>
);

export default TimelineStory;

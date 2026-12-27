import { useEffect, useRef, useState } from 'react';
import { TIMELINE } from '../../data/timeline';
import { startCareer } from '../../lib/careerPath';

const PICTURES = [...TIMELINE.map((entry) => entry.picture), 'logo'];

/** The career as one path down the page, with a small picture beside each entry. */
const TimelineStory = () => {
    const roadRef = useRef(null);
    const screenRef = useRef(null);
    const stripsRef = useRef(null);
    const linesRef = useRef(null);
    const charsRef = useRef(null);
    const itemsRef = useRef([]);
    const [reached, setReached] = useState(0);

    useEffect(
        () =>
            startCareer({
                road: roadRef.current,
                screen: screenRef.current,
                strips: stripsRef.current,
                lines: linesRef.current,
                chars: charsRef.current,
                items: itemsRef.current,
                pictures: PICTURES,
                onReach: setReached,
            }),
        [],
    );

    const jumpTo = (i) => {
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        itemsRef.current[i].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    };

    const item = (i) => ({
        ref: (el) => { itemsRef.current[i] = el; },
        className: `career-item ${i < reached ? 'is-reached' : ''}`,
    });

    return (
        <section className="bg-paper pt-12">
            <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-4 px-4 sm:px-10">
                <h2 className="font-serif text-4xl text-ink sm:text-5xl">The short version</h2>
                <div className="flex flex-wrap gap-x-5 font-mono text-sm text-ink">
                    {TIMELINE.map((entry, i) => (
                        <button
                            key={entry.org}
                            type="button"
                            onClick={() => jumpTo(i)}
                            className="min-h-11 border-b border-ink/15 transition-colors hover:text-signal"
                        >
                            {entry.org}
                        </button>
                    )).reverse()}
                </div>
            </div>

            <div ref={roadRef} className="relative">
                <div ref={screenRef} className="career-screen" aria-hidden="true" />
                <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
                    <div ref={stripsRef} />
                    <canvas ref={linesRef} className="absolute left-0 top-0 w-full" />
                    <canvas ref={charsRef} className="absolute left-0 top-0 w-full" />
                </div>
                <ol className="career-list">
                    {TIMELINE.map((entry, i) => (
                        <li key={entry.org} {...item(i)}>
                            <div>
                                <h3 className="font-serif text-[34px] leading-tight text-ink sm:text-5xl">{entry.org}</h3>
                                <p className="mt-2 text-base text-ink">{entry.title}</p>
                                <p className="mt-1 font-mono text-[13px] text-ink-muted">{entry.period}</p>
                                <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">{entry.blurb}</p>
                                {entry.href && (
                                    <a
                                        href={entry.href}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="mt-1 inline-block py-3 font-mono text-[13px] text-signal hover:underline"
                                    >
                                        {entry.link} ↗
                                    </a>
                                )}
                            </div>
                        </li>
                    ))}
                    <li {...item(TIMELINE.length)}>
                        <div>
                            <h3 className="font-serif text-[34px] leading-tight text-ink sm:text-5xl">Today</h3>
                            <p className="mt-2 text-base text-ink">Every path from here is still open.</p>
                        </div>
                    </li>
                </ol>
            </div>

            <div className="px-4 pb-8 pt-16 text-center sm:px-10">
                <h2 className="font-serif text-4xl text-ink sm:text-5xl">The long version</h2>
                <a
                    href="/resume.pdf"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-7 inline-flex min-h-12 items-center bg-ink px-7 font-mono text-[15px] text-paper transition-colors hover:bg-signal"
                >
                    open my resume ↗
                </a>
            </div>
        </section>
    );
};

export default TimelineStory;

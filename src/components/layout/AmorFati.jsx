import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { AF_PATH, AF_VIEWBOX, A_PATH, F_PATH } from '../../lib/afMark';
import LifePaths from './LifePaths';

const WORDS = [
    { word: 'Amor', letter: 'A', path: A_PATH },
    { word: 'Fati', letter: 'F', path: F_PATH },
];
const TURN_MS = 1900;

/** What the logo stands for: each word lights up its own letter in the mark. */
const AmorFati = () => {
    const ref = useRef(null);
    const inView = useInView(ref, { amount: 0.4 });
    const reduced = useReducedMotion();
    const [turn, setTurn] = useState(0);
    const [picked, setPicked] = useState(null); // the visitor's choice wins over the slow alternation

    useEffect(() => {
        if (!inView || reduced || picked !== null) return;
        const id = setInterval(() => setTurn((t) => (t + 1) % 2), TURN_MS);
        return () => clearInterval(id);
    }, [inView, reduced, picked]);

    const lit = picked ?? (reduced ? null : turn);

    return (
        <section ref={ref} className="bg-paper px-4 pb-20 pt-24 sm:px-10 sm:pb-32 sm:pt-40">
            <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2 md:gap-16">
                <svg
                    viewBox={AF_VIEWBOX}
                    className="w-full max-w-[250px] md:max-w-[400px]"
                    role="img"
                    aria-label="AF logo: an A and a slanted F sharing one leg and one bar"
                >
                    <path d={AF_PATH} fillRule="evenodd" className="fill-ink" />
                    {WORDS.map(({ letter, path }, i) => (
                        <path
                            key={letter}
                            d={path}
                            fillRule="evenodd"
                            className={`fill-signal transition-opacity duration-500 ${lit === i ? 'opacity-100' : 'opacity-0'}`}
                        />
                    ))}
                </svg>

                <div>
                    <h2 className="flex flex-wrap gap-x-[0.25em] font-serif text-[clamp(52px,15vw,64px)] italic leading-none text-ink md:text-7xl">
                        {WORDS.map(({ word }, i) => (
                            <button
                                key={word}
                                type="button"
                                onMouseEnter={() => setPicked(i)}
                                onMouseLeave={() => setPicked(null)}
                                onFocus={() => setPicked(i)}
                                onBlur={() => setPicked(null)}
                                onClick={() => setPicked(i)}
                                className={`italic transition-colors duration-500 ${lit === i ? 'text-signal' : ''}`}
                            >
                                {word}
                            </button>
                        ))}
                    </h2>
                    <p className="mt-3 font-mono text-sm text-ink-muted">Latin for &ldquo;love of fate&rdquo;</p>
                    <div className="mt-8 max-w-[24em] space-y-4 font-serif text-xl leading-snug text-ink sm:text-2xl">
                        <p>Everything happens the way it&apos;s supposed to happen.</p>
                        <p>There is something to be learned from every experience.</p>
                        <p>You can make every choice be the right choice.</p>
                    </div>
                </div>
            </div>
            <div className="mt-12 sm:mt-24">
                <LifePaths />
            </div>
        </section>
    );
};

export default AmorFati;

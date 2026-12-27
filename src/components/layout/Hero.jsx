import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { heroPhotoFiles } from '../../data/heroPhotos';
import { startHero } from '../../lib/heroField';
import { PAGE_ORDER, heroSrc } from '../../lib/photoSources';

const BY_FILE = new Map(
    PAGE_ORDER.map((photo, i) => [photo.file, { ...photo, src: heroSrc(photo), number: i + 1 }]),
);

const photosFor = (wide) =>
    heroPhotoFiles(new Date().getHours(), wide).map((file) => BY_FILE.get(file)).filter(Boolean);

const Hero = () => {
    const startedRef = useRef(null);
    const heroRef = useRef(null);
    const photoRef = useRef(null);
    const canvasRef = useRef(null);
    const nameRef = useRef(null);
    const endRef = useRef(null);
    const [current, setCurrent] = useState(null);
    const [stage, setStage] = useState('locked');
    const [intoWhite] = useState(() => new URLSearchParams(window.location.search).get('into') === 'white'); // test only

    useEffect(() => {
        const started = startHero({
            hero: heroRef.current,
            photo: photoRef.current,
            canvas: canvasRef.current,
            nameEl: nameRef.current,
            end: endRef.current,
            photosFor,
            onPhoto: setCurrent,
            onStage: setStage,
            intoWhite,
        });
        startedRef.current = started;
        return started.stop;
    }, [intoWhite]);

    const location = current && current.location !== '—' ? current.location : null;

    const ready = stage === 'ready', gone = stage === 'leaving' || stage === 'through';

    return (
        <section ref={heroRef} className="hero-full relative select-none overflow-hidden bg-paper [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]">
            <canvas ref={photoRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
            <canvas
                ref={canvasRef}
                className="absolute inset-0 h-full w-full cursor-crosshair touch-pan-y"
                role="img"
                aria-label="AF logo in a field of characters, with one of Samy's film photos behind it"
            />

            {/* Darkens the photo behind the closing line */}
            <div
                ref={endRef}
                className={`pointer-events-none absolute inset-0 opacity-0 ${intoWhite ? 'text-ink' : 'bg-gradient-to-b from-transparent from-50% to-ink/80 text-paper'}`}
            >
                <p className="hero-visible flex flex-col justify-end px-4 pb-10 font-serif text-[28px] leading-tight sm:px-10 sm:pb-14 sm:text-[42px]">
                    <span className="block max-w-[20em] [text-wrap:balance]">
                        Love the experience, stay excited for what&apos;s next.
                    </span>
                    <span className="mt-4 font-mono text-sm">keep scrolling ↓</span>
                </p>
            </div>

            <div data-visible className="hero-visible pointer-events-none absolute inset-x-0 top-0">
                {/* data-clear keeps the characters away from the text */}
                <div
                    ref={nameRef}
                    data-clear
                    className="absolute bottom-5 left-4 max-w-[calc(100%-2rem)] sm:bottom-9 sm:left-10"
                >
                    <h1 className="font-serif text-[clamp(34px,11.5vw,52px)] leading-tight text-ink sm:text-6xl">Samy Fallah</h1>
                    <p className="mt-1.5 font-mono text-[13px] leading-normal text-ink-muted sm:text-sm">
                        <span className="italic">Amor Fati</span>, love of fate.
                        <br />
                        <span className="[@media(pointer:coarse)]:hidden">
                            Move to develop, click to scatter.
                        </span>
                        <span className="hidden [@media(pointer:coarse)]:inline">
                            Drag, then tap.
                        </span>
                    </p>
                </div>

                {/* data-floor keeps the logo above it on phones */}
                <div
                    data-floor
                    className="absolute inset-x-0 bottom-[138px] flex justify-center lg:bottom-9 [@media(max-height:500px)]:bottom-5"
                >
                    <button
                        type="button"
                        onClick={() => startedRef.current.enter()}
                        disabled={gone}
                        className={`min-h-12 bg-ink px-8 font-mono text-[15px] text-paper transition duration-500 hover:bg-signal focus-visible:opacity-100 ${
                            ready ? 'pointer-events-auto opacity-100' : 'translate-y-3 opacity-0'
                        }`}
                    >
                        explore
                    </button>
                </div>

                {current && !gone && (
                    <Link
                        to={`/photography?photo=${current.number}`}
                        className="pointer-events-auto absolute bottom-3 right-1 flex min-h-11 flex-col items-end justify-center bg-paper px-3 font-mono text-xs text-ink-muted transition-colors hover:text-signal sm:bottom-9 sm:right-10 sm:min-h-0 sm:flex-row sm:gap-3 sm:py-2"
                        aria-label={`Open photo ${current.number} of ${PAGE_ORDER.length}${location ? `, ${location}` : ''}`}
                    >
                        {location && <span>{location}</span>}
                        <span>{current.number} / {PAGE_ORDER.length}</span>
                    </Link>
                )}
            </div>
        </section>
    );
};

export default Hero;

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
    const trackRef = useRef(null);
    const heroRef = useRef(null);
    const photoRef = useRef(null);
    const canvasRef = useRef(null);
    const nameRef = useRef(null);
    const endRef = useRef(null);
    const [current, setCurrent] = useState(null);

    useEffect(
        () =>
            startHero({
                track: trackRef.current,
                hero: heroRef.current,
                photo: photoRef.current,
                canvas: canvasRef.current,
                nameEl: nameRef.current,
                end: endRef.current,
                photosFor,
                onPhoto: setCurrent,
            }),
        [],
    );

    const location = current && current.location !== '—' ? current.location : null;

    return (
        <div ref={trackRef} className="h-[380vh]">
            <section ref={heroRef} className="sticky top-0 h-screen h-[100svh] overflow-hidden bg-paper">
                <canvas ref={photoRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
                <canvas
                    ref={canvasRef}
                    className="absolute inset-0 h-full w-full cursor-crosshair touch-pan-y"
                    role="img"
                    aria-label="AF logo in a field of characters, with one of Samy's film photos behind it"
                />

                {/* data-clear keeps the characters away from the text */}
                <div
                    ref={nameRef}
                    data-clear
                    className="pointer-events-none absolute bottom-6 left-4 max-w-[calc(100%-2rem)] sm:bottom-9 sm:left-10"
                >
                    <h1 className="font-serif text-[42px] leading-tight text-ink sm:text-6xl">Samy Fallah</h1>
                    <p className="mt-2 font-mono text-[13px] leading-normal text-ink-muted sm:text-sm">
                        <span className="italic">Amor Fati</span>, love of fate.
                        <br />
                        <span className="[@media(pointer:coarse)]:hidden">
                            Move to develop, click to scatter, scroll to go through.
                        </span>
                        <span className="hidden [@media(pointer:coarse)]:inline">
                            Drag to develop, tap to scatter, scroll to go through.
                        </span>
                    </p>
                </div>

                <p
                    ref={endRef}
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent to-ink/70 px-4 pb-10 pt-36 font-serif text-[26px] leading-tight text-paper opacity-0 sm:px-10 sm:pb-14 sm:text-[42px]"
                >
                    <span className="block max-w-[20em] [text-wrap:balance]">
                        Love the experience, stay excited for what&apos;s next.
                    </span>
                </p>

                {current && (
                    <Link
                        to={`/photography?photo=${current.number}`}
                        className="absolute right-4 top-16 bg-paper px-3 py-2 font-mono text-xs text-ink-muted transition-colors hover:text-signal sm:bottom-9 sm:right-10 sm:top-auto"
                        aria-label={`Open photo ${current.number} of ${PAGE_ORDER.length}${location ? `, ${location}` : ''}`}
                    >
                        {location && <span className="mr-3">{location}</span>}
                        {current.number} / {PAGE_ORDER.length}
                    </Link>
                )}
            </section>
        </div>
    );
};

export default Hero;

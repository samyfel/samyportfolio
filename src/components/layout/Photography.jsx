import { useCallback, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Maximize2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { GALLERY_PHOTOS, GRID_PHOTOS, PAGE_ORDER, photoSrc } from '../../lib/photoSources';
import MorphGallery from './MorphGallery';
import PhotoLightbox from './PhotoLightbox';

const frameLabel = (file) => {
    const m = file.match(/R(\d+)-([A-Za-z]?\d+)/);
    return m ? `R${m[1]} · ${m[2]}` : null;
};

const photoAlt = (photo) => (frameLabel(photo.file) ? `Frame ${frameLabel(photo.file)}` : 'Photograph');

const expandClass =
    'absolute z-10 flex items-center justify-center rounded-sm bg-ink/50 text-paper backdrop-blur-sm ' +
    'transition-colors hover:bg-ink/80 focus-visible:outline focus-visible:outline-2 ' +
    'focus-visible:outline-offset-2 focus-visible:outline-signal';

const PhotoCard = ({ photo, onExpand }) => {
    const [flipped, setFlipped] = useState(false);
    const src = photoSrc(photo);
    const label = frameLabel(photo.file);

    return (
        <div style={{ perspective: 1200 }} className="aspect-[4/3]">
            <motion.div
                className="relative w-full h-full"
                whileHover={{ rotateY: flipped ? 0 : -10, scale: flipped ? 1 : 1.02 }}
                transition={{ type: 'spring', stiffness: 220, damping: 22 }}
            >
                <motion.div
                    className="relative w-full h-full cursor-pointer"
                    style={{ transformStyle: 'preserve-3d' }}
                    animate={{ rotateY: flipped ? 180 : 0 }}
                    transition={{ type: 'spring', stiffness: 220, damping: 22 }}
                    onClick={() => setFlipped((f) => !f)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Photo${label ? `, frame ${label}` : ''}. Click to flip for details.`}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setFlipped((f) => !f)}
                >
                    <div
                        className="absolute inset-0 rounded-sm overflow-hidden border border-ink/10 shadow-sm"
                        style={{ backfaceVisibility: 'hidden' }}
                    >
                        <img src={src} alt="" loading="lazy" className="w-full h-full object-cover" draggable={false} />
                        {label && (
                            <span className="absolute bottom-1.5 right-2 font-mono text-[10px] text-paper bg-ink/50 px-1.5 py-0.5 rounded-sm backdrop-blur-sm">
                                {label}
                            </span>
                        )}
                    </div>

                    <div
                        className="absolute inset-0 rounded-sm border border-ink/15 bg-paper shadow-sm p-4 flex flex-col"
                        style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                    >
                        <div className="font-mono text-[10px] text-ink-muted/50">{label ?? '—'}</div>
                        <div className="mt-auto space-y-2.5">
                            <div>
                                <div className="font-mono text-[10px] text-ink-muted/60">location</div>
                                <div className="text-sm text-ink">{photo.location}</div>
                            </div>
                            <div>
                                <div className="font-mono text-[10px] text-ink-muted/60">camera</div>
                                <div className="text-sm text-ink">{photo.camera}</div>
                            </div>
                            <div>
                                <div className="font-mono text-[10px] text-ink-muted/60">note</div>
                                <div className="font-serif italic text-sm text-ink-muted leading-snug">
                                    {photo.note}
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>

                {!flipped && (
                    <button
                        type="button"
                        className={`${expandClass} right-2 top-2 h-9 w-9`}
                        onClick={onExpand}
                        aria-label={`Expand photo${label ? `, frame ${label}` : ''}`}
                    >
                        <Maximize2 size={15} aria-hidden="true" />
                    </button>
                )}
            </motion.div>
        </div>
    );
};

const Photography = () => {
    const [params, setParams] = useSearchParams();
    // Index into lightboxItems, or null. ?photo=14 opens the 14th straight away.
    const [expanded, setExpanded] = useState(() => {
        const n = Number(params.get('photo'));
        return Number.isInteger(n) && n >= 1 && n <= PAGE_ORDER.length ? n - 1 : null;
    });
    const [morphIndex, setMorphIndex] = useState(0);
    const collapse = useCallback(() => {
        setExpanded(null);
        setParams({}, { replace: true, preventScrollReset: true });
    }, [setParams]);

    const morphItems = useMemo(
        () => GALLERY_PHOTOS.map((photo) => ({ src: photoSrc(photo), alt: photoAlt(photo) })),
        [],
    );

    // Same order as the page: the top gallery, then the grid.
    const lightboxItems = useMemo(
        () => PAGE_ORDER.map((photo) => ({ src: photoSrc(photo), alt: photoAlt(photo) })),
        [],
    );

    return (
        <section className="bg-paper pt-32 pb-24">
            <div className="max-w-5xl mx-auto px-6 sm:px-10">
                <h1 className="font-serif text-4xl sm:text-5xl text-ink mb-2">Photography</h1>
                <p className="font-mono text-xs text-ink-muted/60 mb-12">
                    # film, mostly — dissolving between frames, drag or use the arrows
                </p>
            </div>

            <div className="relative w-screen left-1/2 -translate-x-1/2">
                <MorphGallery items={morphItems} height="70vh" autoplay={6000} onIndexChange={setMorphIndex} />
                <button
                    type="button"
                    className={`${expandClass} right-4 top-4 h-11 w-11 sm:right-8`}
                    onClick={() => setExpanded(morphIndex)}
                    aria-label="Expand current photo"
                >
                    <Maximize2 size={18} aria-hidden="true" />
                </button>
            </div>

            <div className="max-w-5xl mx-auto px-6 sm:px-10 mt-16">
                <p className="font-mono text-xs text-ink-muted/60 mb-8">
                    # {GRID_PHOTOS.length} more frames from the roll — click one to flip it, or use the corner button to expand it
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {GRID_PHOTOS.map((photo, i) => (
                        <PhotoCard
                            key={photo.file}
                            photo={photo}
                            onExpand={() => setExpanded(GALLERY_PHOTOS.length + i)}
                        />
                    ))}
                </div>
            </div>

            <PhotoLightbox items={lightboxItems} index={expanded} onChange={setExpanded} onClose={collapse} />
        </section>
    );
};

export default Photography;

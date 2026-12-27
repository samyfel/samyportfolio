import { useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

const SWIPE_DISTANCE = 48;

const buttonClass =
    'absolute z-10 flex h-11 w-11 items-center justify-center rounded-full border border-paper/20 ' +
    'bg-ink/50 text-paper backdrop-blur-md transition-colors hover:bg-ink/80 focus-visible:outline ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal';

/** Full-screen, uncropped view of one photo. `index` is null while closed. */
const PhotoLightbox = ({ items, index, onChange, onClose }) => {
    const open = index !== null;
    const dialogRef = useRef(null);
    const closeRef = useRef(null);
    const swipeStart = useRef(null);
    const swiped = useRef(false);

    const step = useCallback(
        (delta) => onChange((index + delta + items.length) % items.length),
        [index, items.length, onChange],
    );

    // Lock scrolling and move focus in, then hand focus back on close.
    useEffect(() => {
        if (!open) return;
        const opener = document.activeElement;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus();
        return () => {
            document.body.style.overflow = '';
            opener?.focus?.({ preventScroll: true });
        };
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowLeft') step(-1);
            else if (e.key === 'ArrowRight') step(1);
            else if (e.key === 'Tab') {
                const buttons = [...dialogRef.current.querySelectorAll('button')];
                const at = buttons.indexOf(document.activeElement);
                const next = (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
                e.preventDefault();
                buttons[next].focus();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose, step]);

    // Fetch the neighbours so stepping through feels instant.
    useEffect(() => {
        if (!open) return;
        [1, -1].forEach((delta) => {
            new Image().src = items[(index + delta + items.length) % items.length].src;
        });
    }, [open, index, items]);

    const onPointerDown = (e) => {
        swipeStart.current = e.clientX;
        swiped.current = false;
    };
    const onPointerUp = (e) => {
        if (swipeStart.current === null) return;
        const dx = e.clientX - swipeStart.current;
        swipeStart.current = null;
        if (Math.abs(dx) > SWIPE_DISTANCE) {
            swiped.current = true;
            step(dx < 0 ? 1 : -1);
        }
    };

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    ref={dialogRef}
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Photo ${index + 1} of ${items.length}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="fixed inset-0 z-[100] flex touch-pinch-zoom select-none items-center justify-center bg-ink/95 px-4 py-16 sm:px-20"
                    onPointerDown={onPointerDown}
                    onPointerUp={onPointerUp}
                    onClick={() => !swiped.current && onClose()}
                >
                    <motion.img
                        key={items[index].src}
                        src={items[index].src}
                        alt={items[index].alt}
                        draggable={false}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.25 }}
                        className="max-h-full max-w-full object-contain"
                        onClick={(e) => e.stopPropagation()}
                    />

                    <button
                        ref={closeRef}
                        type="button"
                        className={`${buttonClass} right-3 top-3 sm:right-5`}
                        onClick={(e) => { e.stopPropagation(); onClose(); }}
                        aria-label="Close"
                    >
                        <X size={20} aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        className={`${buttonClass} bottom-3 left-3 sm:bottom-auto sm:left-5 sm:top-1/2 sm:-translate-y-1/2`}
                        onClick={(e) => { e.stopPropagation(); step(-1); }}
                        aria-label="Previous photo"
                    >
                        <ChevronLeft size={20} aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        className={`${buttonClass} bottom-3 right-3 sm:bottom-auto sm:right-5 sm:top-1/2 sm:-translate-y-1/2`}
                        onClick={(e) => { e.stopPropagation(); step(1); }}
                        aria-label="Next photo"
                    >
                        <ChevronRight size={20} aria-hidden="true" />
                    </button>

                    <span className="absolute bottom-6 left-1/2 -translate-x-1/2 font-mono text-xs text-paper/60">
                        {index + 1} / {items.length}
                    </span>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default PhotoLightbox;

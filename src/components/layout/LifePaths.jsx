import { useEffect, useRef, useState } from 'react';
import { PATH_COUNT, startPaths } from '../../lib/lifePaths';

/** One path that splits into hundreds, all of which end in the same place. */
const LifePaths = () => {
    const canvasRef = useRef(null);
    const [picked, setPicked] = useState(null);

    useEffect(() => startPaths(canvasRef.current, setPicked), []);

    return (
        <figure>
            <canvas
                ref={canvasRef}
                className="block aspect-[3/4] w-full cursor-crosshair touch-pan-y select-none sm:aspect-auto sm:h-[min(68vh,50vw)]"
                role="img"
                aria-label="One path splits into hundreds of paths that wander and cross, and all of them end at the AF logo"
            />
            <figcaption className="flex justify-between gap-4 pt-3 font-mono text-[13px] text-ink-muted">
                <span>path {picked ?? 1} / {PATH_COUNT}</span>
                <span className="text-right">
                    <span className="[@media(pointer:coarse)]:hidden">move to choose</span>
                    <span className="hidden [@media(pointer:coarse)]:inline">tap to choose</span>
                </span>
            </figcaption>
        </figure>
    );
};

export default LifePaths;

import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/** Starts each page at the top, or at the part named in the address, such as `/#about`. */
const ScrollToTop = () => {
    const { pathname, hash, key } = useLocation();
    const shown = useRef(null);

    useEffect(() => {
        // `key` changes on every click, so the logo and `home` also work on the page they lead to.
        // The photo page changes its own address as photos open, which shouldn't move it.
        if (shown.current === pathname && pathname !== '/') return;
        shown.current = pathname;
        const target = hash && document.getElementById(hash.slice(1));
        if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
    }, [pathname, hash, key]);

    return null;
};

export default ScrollToTop;

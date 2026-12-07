import React, { useEffect, useState, useRef, useCallback } from 'react';
import '../Stylesheets/PageLoader.css';

const PageLoader = ({
    isLoading = true,
    onFinish,
    minDisplay = 800,
    maxDisplay = 8000,
}) => {
    const [isExiting, setIsExiting] = useState(false);
    const [reduceMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const mountedAt = useRef(performance.now());
    const hasFinished = useRef(false);

    const finish = useCallback(() => {
        if (hasFinished.current) return;
        hasFinished.current = true;
        onFinish?.();
    }, [onFinish]);

    useEffect(() => {
        const minimum = reduceMotion ? 0 : minDisplay;
        const deadline = isLoading ? maxDisplay : Math.min(minimum, maxDisplay);
        const delay = Math.max(0, deadline - (performance.now() - mountedAt.current));
        const timer = setTimeout(() => setIsExiting(true), delay);
        return () => clearTimeout(timer);
    }, [isLoading, maxDisplay, minDisplay, reduceMotion]);

    useEffect(() => {
        if (!isExiting) return;
        // Backstop for animation events suppressed by the browser.
        const timer = setTimeout(finish, reduceMotion ? 50 : 650);
        return () => clearTimeout(timer);
    }, [finish, isExiting, reduceMotion]);

    const handleAnimationEnd = (event) => {
        if (event.target === event.currentTarget && event.animationName === 'loader-fadeout') {
            finish();
        }
    };

    return (
        <div
            className={`page-loader ${isExiting ? 'phase-exit' : 'phase-enter'}`}
            aria-hidden="true"
            onAnimationEnd={handleAnimationEnd}
        >
            {/* Left curtain panel */}
            <div className="curtain curtain-left">
                <div className="curtain-texture" />
            </div>

            {/* Right curtain panel */}
            <div className="curtain curtain-right">
                <div className="curtain-texture" />
            </div>

            {/* Center logo (Without Kanji) */}
            <div className="loader-center">
                <img src="/animeregistrylogo.png" alt="" width={490} height={565} fetchPriority="high" className="loader-logo-icon" />
                <img src="/animeregistryname.png" alt="" width={1255} height={112} fetchPriority="high" className="loader-logo-name" />
            </div>
        </div>
    );
};

export default PageLoader;

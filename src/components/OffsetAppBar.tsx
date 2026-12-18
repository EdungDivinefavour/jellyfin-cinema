import AppBar, { type AppBarProps } from '@mui/material/AppBar';
import useScrollTrigger from '@mui/material/useScrollTrigger';
import React, { useLayoutEffect, useRef, useState, type FC, type PropsWithChildren } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import ResizeObserver from 'resize-observer-polyfill';

/** The default height of an AppBar. */
const DEFAULT_APP_BAR_HEIGHT = 72;
/** The height of a dense AppBar. */
const DENSE_APP_BAR_HEIGHT = 48;

interface OffsetAppBarProps extends AppBarProps {
    /** Use the dense variant of the AppBar, which has a smaller default height. */
    dense?: boolean;
    /** The elevation to apply when the user has scrolled. Defaults to 1. */
    elevation?: number;
}

/**
 * AppBar wrapper with a fixed position and a spacer to prevent content from rendering underneath.
 */
const OffsetAppBar: FC<PropsWithChildren<OffsetAppBarProps>> = ({
    children,
    dense = false,
    elevation = 1,
    ...props
}) => {
    const appBarRef = useRef<HTMLHtmlElement>(null);
    const [height, setHeight] = useState(dense ? DENSE_APP_BAR_HEIGHT : DEFAULT_APP_BAR_HEIGHT);
    const location = useLocation();
    const [ searchParams ] = useSearchParams();
    const isHomeHero = location.pathname === '/home' && searchParams.get('tab') !== '1';

    const scrollTrigger = useScrollTrigger({
        disableHysteresis: true,
        threshold: 24
    });

    const isSolid = !isHomeHero || scrollTrigger;

    useLayoutEffect(() => {
        const el = appBarRef.current;
        if (!el) return;

        // Set initial measured height
        const updateHeight = () => {
            setHeight(Math.ceil(el.getBoundingClientRect().height || 0));
        };

        updateHeight();

        // Use ResizeObserver for dynamic changes
        const observer = new ResizeObserver(entries => {
            // Use requestAnimationFrame to batch DOM writes
            window.requestAnimationFrame(() => {
                for (const entry of entries) {
                    setHeight(Math.ceil(entry.contentRect.height || 0));
                }
            });
        });
        observer.observe(el);
        // Update on window resize as a fallback
        window.addEventListener('resize', updateHeight);

        return () => {
            observer.disconnect();
            window.removeEventListener('resize', updateHeight);
        };
    }, []);

    return (
        <>
            <AppBar
                {...props}
                ref={appBarRef}
                position='fixed'
                color={isSolid ? 'default' : 'transparent'}
                elevation={isSolid ? elevation : 0}
                className={[props.className, isSolid ? 'is-solid' : '', isHomeHero ? 'cinema-appbar-home' : '']
                    .filter(Boolean)
                    .join(' ')}
            >
                {children}
            </AppBar>
            {!isHomeHero && (
                <div
                    aria-hidden='true'
                    style={{
                        height,
                        width: '100%',
                        flexShrink: 0
                    }}
                />
            )}
        </>
    );
};

export default OffsetAppBar;

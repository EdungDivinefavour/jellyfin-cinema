import React, { type FC, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { PUBLIC_PATHS } from 'components/router/appRouter';
import { useApi } from 'hooks/useApi';
import Dashboard from 'utils/dashboard';

const HIDDEN_PREFIXES = ['/dashboard', '/wizard'];

interface CinemaFooterProps {
    embedded?: boolean
}

const CinemaFooter: FC<CinemaFooterProps> = ({ embedded = false }) => {
    const location = useLocation();
    const { user } = useApi();
    const isAdmin = !!user?.Policy?.IsAdministrator;
    const pageHasOwnFooter = !embedded
        && (location.pathname === '/home' || location.pathname === '/details');
    const hidden = !user
        || location.pathname === '/video'
        || PUBLIC_PATHS.includes(location.pathname)
        || HIDDEN_PREFIXES.some(prefix => location.pathname.startsWith(prefix))
        || pageHasOwnFooter;

    const onSignOut = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        Dashboard.logout();
    }, []);

    if (hidden) return null;

    return (
        <footer className='cinema-footer'>
            <Link to='/home' className='cinema-footer__wordmark' aria-label='Jellyfin'>Jellyfin</Link>
            <nav aria-label='Footer'>
                <a href='https://jellyfin.org/docs/general/quick-start' target='_blank' rel='noreferrer'>Help</a>
                {isAdmin && <Link to='/dashboard'>Dashboard</Link>}
                <button type='button' className='cinema-footer__signout' onClick={onSignOut}>Sign out</button>
            </nav>
            <p>Jellyfin private cinema</p>
        </footer>
    );
};

export default CinemaFooter;

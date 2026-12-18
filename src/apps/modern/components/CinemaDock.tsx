import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import React, { useCallback, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { PUBLIC_PATHS, appRouter } from 'components/router/appRouter';
import layoutManager from 'components/layoutManager';
import { useApi } from 'hooks/useApi';
import { useUserViews } from 'hooks/api/useUserViews';
import useCurrentTab from 'hooks/useCurrentTab';

const CinemaDock = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useApi();
    const { activeTab } = useCurrentTab();
    const { data: userViews } = useUserViews({ userId: user?.Id });
    const [browseOpen, setBrowseOpen] = useState(false);

    const moviesView = userViews?.Items?.find(view => view.CollectionType === CollectionType.Movies);
    const tvView = userViews?.Items?.find(view => view.CollectionType === CollectionType.Tvshows);
    const moviesHref = moviesView ?
        appRouter.getRouteUrl(moviesView, { context: moviesView.CollectionType }).substring(1) :
        '/movies';
    const tvHref = tvView ?
        appRouter.getRouteUrl(tvView, { context: tvView.CollectionType }).substring(1) :
        '/tv';

    const isPublic = PUBLIC_PATHS.includes(location.pathname);
    const isVideo = location.pathname === '/video';
    const hide = !user || isPublic || isVideo || layoutManager.tv;

    const isHome = location.pathname === '/home' && activeTab !== 1;
    const isMyList = location.pathname === '/home' && activeTab === 1;
    const isSearch = location.pathname === '/search';
    const isBrowse = location.pathname.startsWith('/movies')
        || location.pathname.startsWith('/tv')
        || location.pathname === '/new'
        || location.pathname.startsWith('/list');

    const onBrowse = useCallback((event: React.MouseEvent<HTMLAnchorElement>) => {
        if (moviesView) {
            setBrowseOpen(false);
            return;
        }
        event.preventDefault();
        setBrowseOpen(open => !open);
    }, [moviesView]);

    const onProfile = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        const avatar = document.querySelector<HTMLElement>('[data-cinema-user-menu]');
        avatar?.click();
    }, []);

    const browseMenu = useMemo(() => (
        <div className='cinema-dock__menu'>
            {tvView && <Link to={tvHref} onClick={() => setBrowseOpen(false)}>TV Shows</Link>}
            <Link to={moviesHref} onClick={() => setBrowseOpen(false)}>Movies</Link>
            <Link to='/new' onClick={() => setBrowseOpen(false)}>New &amp; Popular</Link>
        </div>
    ), [moviesHref, tvHref, tvView]);

    if (hide) return null;

    return (
        <nav className='cinema-dock' aria-label='Mobile'>
            {browseOpen && !moviesView && browseMenu}
            <div className='cinema-dock__bar'>
                <Link to='/home' className={isHome ? 'is-active' : undefined}>
                    <span className='material-icons' aria-hidden='true'>home</span>
                    Home
                </Link>
                <Link to={moviesHref} className={isBrowse ? 'is-active' : undefined} onClick={onBrowse}>
                    <span className='material-icons' aria-hidden='true'>video_library</span>
                    Browse
                </Link>
                <Link to='/search' className={isSearch ? 'is-active' : undefined}>
                    <span className='material-icons' aria-hidden='true'>search</span>
                    Search
                </Link>
                <Link to='/home?tab=1' className={isMyList ? 'is-active' : undefined}>
                    <span className='material-icons' aria-hidden='true'>add</span>
                    My List
                </Link>
                <button type='button' className='cinema-dock__profile' onClick={onProfile}>
                    <span className='material-icons' aria-hidden='true'>person</span>
                    Profile
                </button>
            </div>
        </nav>
    );
};

export default CinemaDock;

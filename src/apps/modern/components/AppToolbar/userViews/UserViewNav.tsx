import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import React, { useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { useAncestors } from 'apps/modern/features/libraries/hooks/api/useAncestors';
import { isDetailsPath, isLibraryPath } from 'apps/modern/features/libraries/utils/path';
import { appRouter } from 'components/router/appRouter';
import { useUserViews } from 'hooks/api/useUserViews';
import { useApi } from 'hooks/useApi';
import useCurrentTab from 'hooks/useCurrentTab';
import globalize from 'lib/globalize';

const HOME_PATH = '/home';
const NEW_PATH = '/new';
const LIST_PATH = '/list';

const getCurrentLibraryId = (
    userViews: BaseItemDto[] | undefined,
    pathname: string,
    libraryId: string | null,
    collectionType: string | null,
    ancestorLibraryId: string | null
) => {
    const isUserViewPath = isDetailsPath(pathname) || isLibraryPath(pathname) || [HOME_PATH, LIST_PATH].includes(pathname);
    if (!isUserViewPath) return undefined;

    if (collectionType === CollectionType.Livetv) {
        return userViews?.find(({ CollectionType: type }) => type === CollectionType.Livetv)?.Id;
    }

    return userViews?.find(({ Id: id }) => id === libraryId || id === ancestorLibraryId)?.Id;
};

const UserViewNav = () => {
    const location = useLocation();
    const [ searchParams ] = useSearchParams();
    const itemId = searchParams.get('id') || undefined;
    const libraryId = searchParams.get('topParentId') || searchParams.get('parentId');
    const collectionType = searchParams.get('collectionType');
    const { activeTab } = useCurrentTab();

    const { user } = useApi();
    const {
        data: userViews,
        isPending
    } = useUserViews({ userId: user?.Id });

    const {
        data: ancestors
    } = useAncestors({ itemId });

    const ancestorLibraryId = useMemo(() => {
        return ancestors?.find(ancestor => ancestor.Type === BaseItemKind.CollectionFolder)?.Id || null;
    }, [ ancestors ]);

    const currentLibraryId = useMemo(() => (
        getCurrentLibraryId(userViews?.Items, location.pathname, libraryId || ancestorLibraryId, collectionType, ancestorLibraryId)
    ), [ ancestorLibraryId, collectionType, libraryId, location.pathname, userViews ]);

    const moviesView = userViews?.Items?.find(view => view.CollectionType === CollectionType.Movies);
    const tvView = userViews?.Items?.find(view => view.CollectionType === CollectionType.Tvshows);

    const isHome = location.pathname === HOME_PATH && activeTab !== 1;
    const isMyList = location.pathname === HOME_PATH && activeTab === 1;
    const isNew = location.pathname === NEW_PATH;
    const isMovies = !!moviesView?.Id && currentLibraryId === moviesView.Id;
    const isTv = !!tvView?.Id && currentLibraryId === tvView.Id;

    if (isPending) return null;

    const moviesHref = moviesView ?
        appRouter.getRouteUrl(moviesView, { context: moviesView.CollectionType }).substring(1) :
        '/movies';
    const tvHref = tvView ?
        appRouter.getRouteUrl(tvView, { context: tvView.CollectionType }).substring(1) :
        '/tv';

    return (
        <nav className='cinema-nav-links' aria-label='Primary'>
            <Link to='/home' className={isHome ? 'is-active' : undefined}>
                {globalize.translate('Home')}
            </Link>
            <Link to={tvHref} className={isTv ? 'is-active' : undefined}>
                TV Shows
            </Link>
            <Link to={moviesHref} className={isMovies ? 'is-active' : undefined}>
                Movies
            </Link>
            <Link to='/new' className={isNew ? 'is-active' : undefined}>
                New &amp; Popular
            </Link>
            <Link to='/home?tab=1' className={isMyList ? 'is-active' : undefined}>
                My List
            </Link>
        </nav>
    );
};

export default UserViewNav;

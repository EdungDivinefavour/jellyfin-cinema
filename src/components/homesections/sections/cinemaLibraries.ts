import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import type { ApiClient } from 'jellyfin-apiclient';

import cardBuilder from 'components/cardbuilder/cardBuilder';
import layoutManager from 'components/layoutManager';
import { appRouter } from 'components/router/appRouter';

import { CINEMA_ITEM_FIELDS, cinemaSectionHtml, portraitCardOptions } from '../cinemaMeta';
import type { SectionContainerElement, SectionOptions } from './section';

function findView(userViews: BaseItemDto[], collectionType: CollectionType) {
    return userViews.find(view => view.CollectionType === collectionType);
}

function getFetchFn(
    apiClient: ApiClient,
    parentId: string,
    itemType: 'Movie' | 'Series'
) {
    return function () {
        return apiClient.getItems(apiClient.getCurrentUserId(), {
            ParentId: parentId,
            Recursive: true,
            IncludeItemTypes: itemType,
            SortBy: 'CommunityRating,SortName',
            SortOrder: 'Descending',
            Limit: 16,
            Fields: CINEMA_ITEM_FIELDS,
            EnableImageTypes: 'Primary,Backdrop,Thumb,Logo',
            ImageTypeLimit: 1,
            EnableTotalRecordCount: false
        });
    };
}

function getItemsHtmlFn({ enableOverflow }: SectionOptions) {
    return function (items: BaseItemDto[]) {
        return cardBuilder.getCardsHtml({
            items,
            ...portraitCardOptions(enableOverflow),
            showYear: !layoutManager.desktop
        });
    };
}

function loadLibraryRow(
    elem: HTMLElement,
    apiClient: ApiClient,
    userViews: BaseItemDto[],
    options: SectionOptions,
    collectionType: CollectionType,
    itemType: 'Movie' | 'Series',
    title: string,
    extraClass: string
) {
    const view = findView(userViews, collectionType);
    if (!view?.Id) {
        elem.classList.add('hide');
        elem.innerHTML = '';
        return;
    }

    elem.classList.add('hide');
    elem.innerHTML = cinemaSectionHtml({
        title,
        href: appRouter.getRouteUrl(view, { context: view.CollectionType }),
        extraClass
    });

    const itemsContainer: SectionContainerElement | null = elem.querySelector('.itemsContainer');
    if (!itemsContainer) return;
    itemsContainer.fetchData = getFetchFn(apiClient, view.Id, itemType);
    itemsContainer.getItemsHtml = getItemsHtmlFn(options);
    itemsContainer.parentContainer = elem;
}

export function loadMoviesRow(
    elem: HTMLElement,
    apiClient: ApiClient,
    userViews: BaseItemDto[],
    options: SectionOptions
) {
    loadLibraryRow(elem, apiClient, userViews, options, CollectionType.Movies, 'Movie', 'Movies', 'cinema-movies');
}

export function loadTvShowsRow(
    elem: HTMLElement,
    apiClient: ApiClient,
    userViews: BaseItemDto[],
    options: SectionOptions
) {
    loadLibraryRow(elem, apiClient, userViews, options, CollectionType.Tvshows, 'Series', 'TV Shows', 'cinema-tvshows');
}

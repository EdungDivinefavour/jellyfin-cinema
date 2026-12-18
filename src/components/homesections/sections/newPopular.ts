import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { ApiClient } from 'jellyfin-apiclient';

import cardBuilder from 'components/cardbuilder/cardBuilder';
import layoutManager from 'components/layoutManager';

import { CINEMA_ITEM_FIELDS, cinemaSectionHtml, portraitCardOptions } from '../cinemaMeta';
import type { SectionContainerElement, SectionOptions } from './section';

function getFetchFn(apiClient: ApiClient) {
    return function () {
        return apiClient.getItems(apiClient.getCurrentUserId(), {
            Recursive: true,
            IncludeItemTypes: 'Movie,Series',
            SortBy: 'DateLastContentAdded,PremiereDate',
            SortOrder: 'Descending',
            Limit: 24,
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

export function loadNewPopular(
    elem: HTMLElement,
    apiClient: ApiClient,
    options: SectionOptions
) {
    elem.classList.add('hide');
    elem.innerHTML = cinemaSectionHtml({
        title: 'New &amp; Popular',
        href: '#/new',
        extraClass: 'cinema-new-popular'
    });

    const itemsContainer: SectionContainerElement | null = elem.querySelector('.itemsContainer');
    if (!itemsContainer) return;
    itemsContainer.fetchData = getFetchFn(apiClient);
    itemsContainer.getItemsHtml = getItemsHtmlFn(options);
    itemsContainer.parentContainer = elem;
}

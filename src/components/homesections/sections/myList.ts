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
            Filters: 'IsFavorite',
            SortBy: 'SortName',
            SortOrder: 'Ascending',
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

export function loadMyList(
    elem: HTMLElement,
    apiClient: ApiClient,
    options: SectionOptions
) {
    elem.classList.add('hide');
    elem.innerHTML = cinemaSectionHtml({
        title: 'My List',
        href: '#/home?tab=1',
        monitor: 'markfavorite',
        extraClass: 'cinema-mylist-row'
    });

    const itemsContainer: SectionContainerElement | null = elem.querySelector('.itemsContainer');
    if (!itemsContainer) return;
    itemsContainer.fetchData = getFetchFn(apiClient);
    itemsContainer.getItemsHtml = getItemsHtmlFn(options);
    itemsContainer.parentContainer = elem;
}

import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { BaseItemDtoQueryResult } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto-query-result';
import type { ApiClient } from 'jellyfin-apiclient';

import cardBuilder from 'components/cardbuilder/cardBuilder';
import layoutManager from 'components/layoutManager';

import { CINEMA_ITEM_FIELDS, cinemaSectionHtml, portraitCardOptions } from '../cinemaMeta';
import type { SectionContainerElement, SectionOptions } from './section';

const EMPTY: BaseItemDtoQueryResult = { Items: [] };
const MIN_RANKED = 3;

function isRankable(item: BaseItemDto): boolean {
    const rating = item.CommunityRating;
    const plays = item.UserData?.PlayCount;
    const hasRating = rating != null && rating > 0;
    const hasPlays = plays != null && plays > 0;
    return hasRating || hasPlays;
}

function getFetchFn(apiClient: ApiClient) {
    return async function () {
        const result = await apiClient.getItems(apiClient.getCurrentUserId(), {
            Recursive: true,
            IncludeItemTypes: 'Movie,Series',
            SortBy: 'CommunityRating,PlayCount',
            SortOrder: 'Descending',
            Limit: 10,
            Fields: CINEMA_ITEM_FIELDS,
            EnableImageTypes: 'Primary,Backdrop,Thumb,Logo',
            ImageTypeLimit: 1,
            EnableTotalRecordCount: false
        });
        const items = (result.Items || []).filter(isRankable);
        if (items.length < MIN_RANKED) return EMPTY;
        return { ...result, Items: items };
    };
}

function getItemsHtmlFn({ enableOverflow }: SectionOptions) {
    return function (items: BaseItemDto[]) {
        return items.map((item, index) => {
            const rank = index + 1;
            const card = cardBuilder.getCardsHtml({
                items: [item],
                ...portraitCardOptions(enableOverflow),
                showYear: !layoutManager.desktop
            });
            return `<div class="cinema-top10__item" data-rank="${rank}">
                <span class="cinema-top10__rank" aria-hidden="true">${rank}</span>
                ${card}
            </div>`;
        }).join('');
    };
}

export function loadTop10(
    elem: HTMLElement,
    apiClient: ApiClient,
    options: SectionOptions
) {
    elem.classList.add('hide');
    elem.innerHTML = cinemaSectionHtml({
        title: 'Top 10',
        extraClass: 'cinema-top10'
    });

    const itemsContainer: SectionContainerElement | null = elem.querySelector('.itemsContainer');
    if (!itemsContainer) return;
    itemsContainer.fetchData = getFetchFn(apiClient);
    itemsContainer.getItemsHtml = getItemsHtmlFn(options);
    itemsContainer.parentContainer = elem;
}

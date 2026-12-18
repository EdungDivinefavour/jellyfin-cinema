import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { BaseItemDtoQueryResult } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto-query-result';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import type { ApiClient } from 'jellyfin-apiclient';

import { getResumeItemsQuery } from 'apps/legacy/features/libraries/api/useResumeItems';
import cardBuilder from 'components/cardbuilder/cardBuilder';
import layoutManager from 'components/layoutManager';
import ServerConnections from 'lib/jellyfin-apiclient/ServerConnections';
import { queryClient } from 'utils/query/queryClient';

import { CINEMA_ITEM_FIELDS, cinemaSectionHtml, portraitCardOptions } from '../cinemaMeta';
import type { SectionContainerElement, SectionOptions } from './section';

const EMPTY: BaseItemDtoQueryResult = { Items: [] };

function hasPlayHistory(item?: BaseItemDto | null): boolean {
    if (!item) return false;
    return !!(
        item.UserData?.LastPlayedDate
        || item.UserData?.Played
        || (item.UserData?.PlaybackPositionTicks && item.UserData.PlaybackPositionTicks > 0)
    );
}

function seedFromItem(item?: BaseItemDto | null): BaseItemDto | null {
    if (!item?.Id) return null;
    if (item.Type === 'Episode') {
        if (!item.SeriesId) return null;
        return {
            ...item,
            Id: item.SeriesId,
            Name: item.SeriesName || item.Name
        };
    }
    if (item.Type === 'Movie' || item.Type === 'Series') return item;
    return null;
}

async function resolveSeed(apiClient: ApiClient): Promise<BaseItemDto | null> {
    const userId = apiClient.getCurrentUserId();
    const recent = await apiClient.getItems(userId, {
        Recursive: true,
        IncludeItemTypes: 'Movie,Series',
        SortBy: 'DatePlayed',
        SortOrder: 'Descending',
        Limit: 1,
        Fields: CINEMA_ITEM_FIELDS,
        EnableImageTypes: 'Primary,Backdrop,Thumb,Logo',
        ImageTypeLimit: 1,
        EnableTotalRecordCount: false
    });
    const fromDatePlayed = hasPlayHistory(recent.Items?.[0]) ?
        seedFromItem(recent.Items?.[0]) :
        null;
    if (fromDatePlayed) return fromDatePlayed;

    const api = ServerConnections.getApi(apiClient.serverId());
    const resume = await queryClient.query(getResumeItemsQuery(api, {
        userId,
        limit: 1,
        mediaTypes: [MediaType.Video],
        enableTotalRecordCount: false
    }));
    return seedFromItem(resume.Items?.[0]);
}

function applySeedChrome(elem: HTMLElement, seed: BaseItemDto) {
    const titleEl = elem.querySelector('.sectionTitle');
    const name = seed.Name || '';
    if (titleEl) {
        titleEl.textContent = name ? `Because You Watched ${name}` : 'Because You Watched';
    }

    const head = elem.querySelector('.cinema-row__head');
    if (!head || !seed.Id) return;

    let more = head.querySelector<HTMLAnchorElement>('.cinema-row__more');
    if (!more && !layoutManager.tv) {
        more = document.createElement('a');
        more.className = 'cinema-row__more';
        more.textContent = 'See all';
        head.appendChild(more);
    }
    if (more) {
        more.setAttribute('href', `#/details?id=${encodeURIComponent(seed.Id)}`);
        more.classList.remove('hide');
    }
}

function getFetchFn(elem: HTMLElement, apiClient: ApiClient) {
    return async function () {
        const seed = await resolveSeed(apiClient);
        if (!seed?.Id || !seed.Name) return EMPTY;

        applySeedChrome(elem, seed);

        const result = await apiClient.getSimilarItems(seed.Id, {
            userId: apiClient.getCurrentUserId(),
            limit: 24,
            fields: CINEMA_ITEM_FIELDS
        });
        const items = (result.Items || []).filter(item => item.Id && item.Id !== seed.Id);
        return { ...result, Items: items };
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

export function loadBecauseYouWatched(
    elem: HTMLElement,
    apiClient: ApiClient,
    options: SectionOptions
) {
    elem.classList.add('hide');
    elem.innerHTML = cinemaSectionHtml({
        title: 'Because You Watched',
        extraClass: 'cinema-because'
    });

    const itemsContainer: SectionContainerElement | null = elem.querySelector('.itemsContainer');
    if (!itemsContainer) return;
    itemsContainer.fetchData = getFetchFn(elem, apiClient);
    itemsContainer.getItemsHtml = getItemsHtmlFn(options);
    itemsContainer.parentContainer = elem;
}

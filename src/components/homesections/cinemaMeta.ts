import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { MediaStream } from '@jellyfin/sdk/lib/generated-client/models/media-stream';
import type { ApiClient } from 'jellyfin-apiclient';

import layoutManager from 'components/layoutManager';
import datetime from 'scripts/datetime';

export const CINEMA_TYPES = new Set(['Movie', 'Series', 'Season', 'Episode']);

export const CINEMA_ITEM_FIELDS = [
    'PrimaryImageAspectRatio',
    'Overview',
    'OfficialRating',
    'CommunityRating',
    'MediaStreams',
    'Genres',
    'ProductionYear',
    'ChildCount',
    'LocalTrailerCount'
].join(',');

export function trailerStreamUrl(apiClient: ApiClient, trailer: BaseItemDto): string | undefined {
    if (!trailer.Id) return undefined;
    const mediaSourceId = trailer.MediaSources?.[0]?.Id || trailer.Id;
    return apiClient.getUrl(`Videos/${trailer.Id}/stream`, {
        static: true,
        mediaSourceId
    });
}

export function isCinemaType(item?: { Type?: string | null } | null): boolean {
    return !!item?.Type && CINEMA_TYPES.has(item.Type);
}

export function escapeAttr(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;');
}

export function matchPercent(rating?: number | null): number | undefined {
    if (rating == null) return undefined;
    return Math.round(Math.min(10, Math.max(0, rating)) * 10);
}

export function ticksToRuntime(ticks?: number | null): string {
    if (!ticks) return '';
    return datetime.getDisplayDuration(ticks);
}

export function remainingTime(item: BaseItemDto): string {
    const runtime = item.RunTimeTicks || 0;
    const position = item.UserData?.PlaybackPositionTicks || 0;
    const left = Math.max(0, runtime - position);
    if (!left) return '';
    return `${ticksToRuntime(left)} left`;
}

export function episodeCode(item: BaseItemDto): string {
    if (item.ParentIndexNumber == null || item.IndexNumber == null) return '';
    return `S${item.ParentIndexNumber} E${item.IndexNumber}`;
}

export function continueCaption(item: BaseItemDto): string[] {
    const name = item.SeriesName || item.Name || '';
    const code = item.Type === 'Episode' ? episodeCode(item) : '';
    const left = remainingTime(item);
    const line2 = [code, left].filter(Boolean).join(' · ');
    return [name, line2].filter(Boolean);
}

function videoWidth(item: BaseItemDto): number | undefined {
    const streams: MediaStream[] = [
        ...(item.MediaSources?.[0]?.MediaStreams || []),
        ...(item.MediaStreams || [])
    ];
    const video = streams.find(stream => stream.Type === 'Video');
    return video?.Width || item.Width || undefined;
}

export function hdLabel(item: BaseItemDto): string | undefined {
    const width = videoWidth(item);
    if (width == null) return undefined;
    if (width >= 3800) return '4K';
    if (width >= 1200) return 'HD';
    return undefined;
}

export function logoUrl(apiClient: ApiClient, item: BaseItemDto, maxHeight = 160): string | undefined {
    if (item.ImageTags?.Logo && item.Id) {
        return apiClient.getScaledImageUrl(item.Id, {
            type: 'Logo',
            tag: item.ImageTags.Logo,
            maxHeight
        });
    }
    if (item.ParentLogoImageTag && item.ParentLogoItemId) {
        return apiClient.getScaledImageUrl(item.ParentLogoItemId, {
            type: 'Logo',
            tag: item.ParentLogoImageTag,
            maxHeight
        });
    }
    return undefined;
}

export function previewStillUrl(apiClient: ApiClient, item: BaseItemDto, maxWidth = 780): string | undefined {
    if (!item.Id) return undefined;
    if (item.ImageTags?.Thumb) {
        return apiClient.getScaledImageUrl(item.Id, { type: 'Thumb', tag: item.ImageTags.Thumb, maxWidth });
    }
    if (item.ParentThumbImageTag && item.ParentThumbItemId) {
        return apiClient.getScaledImageUrl(item.ParentThumbItemId, { type: 'Thumb', tag: item.ParentThumbImageTag, maxWidth });
    }
    if (item.BackdropImageTags?.length) {
        return apiClient.getScaledImageUrl(item.Id, { type: 'Backdrop', tag: item.BackdropImageTags[0], maxWidth });
    }
    if (item.ParentBackdropImageTags?.length && item.ParentBackdropItemId) {
        return apiClient.getScaledImageUrl(item.ParentBackdropItemId, { type: 'Backdrop', tag: item.ParentBackdropImageTags[0], maxWidth });
    }
    if (item.ImageTags?.Primary) {
        return apiClient.getScaledImageUrl(item.Id, { type: 'Primary', tag: item.ImageTags.Primary, maxWidth });
    }
    return undefined;
}

export function cinemaMetaHtml(item: BaseItemDto): string {
    const match = matchPercent(item.CommunityRating);
    const hd = hdLabel(item);
    const runtime = ticksToRuntime(item.RunTimeTicks);
    const seasons = item.Type === 'Series' && item.ChildCount ?
        `${item.ChildCount} season${item.ChildCount === 1 ? '' : 's'}` :
        '';
    const parts = [
        match != null ? `<span class="cinema-billboard__match">${match}% Match</span>` : '',
        item.ProductionYear ? `<span>${item.ProductionYear}</span>` : '',
        item.OfficialRating ? `<span class="cinema-billboard__pill">${escapeAttr(item.OfficialRating)}</span>` : '',
        hd ? `<span class="cinema-billboard__pill">${hd}</span>` : '',
        runtime ? `<span>${runtime}</span>` : '',
        seasons ? `<span>${seasons}</span>` : ''
    ].filter(Boolean);
    return parts.join('');
}

export function cinemaSectionHtml({
    title,
    href,
    monitor,
    extraClass = ''
}: {
    title: string
    href?: string
    monitor?: string
    extraClass?: string
}): string {
    const more = href && !layoutManager.tv ?
        `<a is="emby-linkbutton" href="${href}" class="cinema-row__more">See all</a>` :
        '';

    return `
<div class="cinema-row ${extraClass}">
  <div class="cinema-row__head sectionTitleContainer sectionTitleContainer-cards padded-left">
    <h2 class="sectionTitle sectionTitle-cards">${title}</h2>
    ${more}
  </div>
  <div class="cinema-row__scroller">
    <button type="button" class="cinema-row__arrow cinema-row__arrow--left" data-cinema-scroll="prev" aria-label="Previous"><span class="material-icons chevron_left" aria-hidden="true"></span></button>
    <div is="emby-scroller" class="padded-top-focusscale padded-bottom-focusscale" data-centerfocus="true">
      <div is="emby-itemscontainer" class="itemsContainer scrollSlider focuscontainer-x"${monitor ? ` data-monitor="${monitor}"` : ''}></div>
    </div>
    <button type="button" class="cinema-row__arrow cinema-row__arrow--right" data-cinema-scroll="next" aria-label="Next"><span class="material-icons chevron_right" aria-hidden="true"></span></button>
  </div>
</div>`;
}

export function bindCinemaRowArrows(root: HTMLElement): void {
    root.querySelectorAll('.cinema-row').forEach(row => {
        const scroller = row.querySelector('[is="emby-scroller"]') as HTMLElement & {
            getScrollPosition?: () => number
            scrollToPosition?: (pos: number, immediate?: boolean) => void
        } | null;
        if (!scroller) return;

        row.querySelectorAll<HTMLButtonElement>('[data-cinema-scroll]').forEach(btn => {
            if (btn.dataset.cinemaBound === 'true') return;
            btn.dataset.cinemaBound = 'true';
            btn.addEventListener('click', () => {
                const dir = btn.getAttribute('data-cinema-scroll') === 'next' ? 1 : -1;
                const frame = (scroller.querySelector('.scrollFrame') as HTMLElement | null)
                    || scroller;
                const width = frame.clientWidth || window.innerWidth * 0.8;
                const pos = scroller.getScrollPosition?.() || frame.scrollLeft || 0;
                scroller.scrollToPosition?.(pos + dir * width * 0.85);
            });
        });
    });
}

export function portraitCardOptions(enableOverflow: boolean) {
    return {
        shape: enableOverflow ? 'overflowPortrait' : 'portrait',
        overlayText: false,
        showTitle: !layoutManager.desktop,
        lazy: true,
        showDetailsMenu: true,
        overlayPlayButton: false,
        context: 'home',
        centerText: true,
        allowBottomPadding: !enableOverflow,
        cardLayout: false,
        lines: layoutManager.desktop ? 0 : 1
    };
}

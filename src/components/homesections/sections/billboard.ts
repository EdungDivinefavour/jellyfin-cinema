import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { ApiClient } from 'jellyfin-apiclient';

import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import { getItemBackdropImageUrl } from 'lib/jellyfin-apiclient/utils/backdropImage';
import globalize from 'lib/globalize';

import { cinemaMetaHtml, escapeAttr, logoUrl, trailerStreamUrl } from '../cinemaMeta';

function pickFeatured(items: BaseItemDto[]): BaseItemDto | undefined {
    return items.find(item => (item.BackdropImageTags?.length ?? 0) > 0) ?? items[0];
}

function bindBillboardTrailer(root: HTMLElement, apiClient: ApiClient, item: BaseItemDto): void {
    const muteBtn = root.querySelector<HTMLButtonElement>('.cinema-billboard__mute');
    if (!muteBtn) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !(item.LocalTrailerCount && item.LocalTrailerCount > 0) || !item.Id) {
        return;
    }

    const userId = apiClient.getCurrentUserId();
    void apiClient.getLocalTrailers(userId, item.Id).then((trailers: BaseItemDto[]) => {
        const trailer = trailers?.[0];
        const src = trailer ? trailerStreamUrl(apiClient, trailer) : undefined;
        if (!src) return;

        const media = root.querySelector('.cinema-billboard__media');
        if (!media) return;

        const video = document.createElement('video');
        video.src = src;
        video.muted = true;
        video.autoplay = true;
        video.loop = true;
        video.playsInline = true;
        video.setAttribute('aria-hidden', 'true');
        media.appendChild(video);

        muteBtn.disabled = false;
        muteBtn.removeAttribute('title');
        const icon = muteBtn.querySelector('.material-icons');

        const syncIcon = () => {
            if (!icon) return;
            icon.classList.toggle('volume_off', video.muted);
            icon.classList.toggle('volume_up', !video.muted);
            muteBtn.setAttribute('aria-label', video.muted ? 'Unmute' : 'Mute');
        };
        syncIcon();

        muteBtn.addEventListener('click', () => {
            video.muted = !video.muted;
            syncIcon();
        });

        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (entry.isIntersecting) {
                    void video.play().catch(() => { /* keep still */ });
                } else {
                    video.pause();
                }
            }
        }, { threshold: 0.35 });
        observer.observe(root.querySelector('.cinema-billboard') || root);
    }).catch((err: unknown) => {
        console.warn('[Cinema] billboard trailer unavailable', err);
    });
}

export function loadBillboard(elem: HTMLElement | null, apiClient: ApiClient): Promise<void> {
    if (!elem) return Promise.resolve();
    const userId = apiClient.getCurrentUserId();

    return apiClient.getItems(userId, {
        Recursive: true,
        IncludeItemTypes: 'Movie,Series',
        SortBy: 'DateLastContentAdded,CommunityRating',
        SortOrder: 'Descending',
        Limit: 12,
        Fields: 'Overview,OfficialRating,CommunityRating,RunTimeTicks,UserData,MediaStreams,MediaSources,Genres,ChildCount,LocalTrailerCount',
        EnableImageTypes: 'Backdrop,Primary,Logo',
        ImageTypeLimit: 1
    }).then((result: { Items?: BaseItemDto[] }) => {
        const item = pickFeatured(result.Items ?? []);
        if (!item?.Id) {
            elem.innerHTML = '';
            return;
        }

        const imageUrl = getItemBackdropImageUrl(apiClient, item, { maxWidth: 1920 }) ?? '';
        const logo = logoUrl(apiClient, item);
        const overview = item.Overview || '';
        const name = item.Name || '';
        const resumeTicks = item.UserData?.PlaybackPositionTicks || 0;
        const playLabel = resumeTicks > 0 ? globalize.translate('ButtonResume') : globalize.translate('Play');
        const titleHtml = logo ?
            `<img class="cinema-billboard__logo" src="${escapeAttr(logo)}" alt="${escapeAttr(name)}" />` :
            `<span>${escapeAttr(name)}</span>`;

        elem.innerHTML = `
<section class="cinema-billboard" aria-label="Featured">
  <div class="cinema-billboard__media">
    ${imageUrl ? `<img src="${escapeAttr(imageUrl)}" alt="" />` : ''}
  </div>
  <div class="cinema-billboard__scrim"></div>
  <div class="cinema-billboard__content">
    <p class="cinema-billboard__kicker"><span class="cinema-billboard__dot"></span> Featured tonight</p>
    <h1 class="cinema-billboard__title" aria-label="${escapeAttr(name)}">${titleHtml}</h1>
    <div class="cinema-billboard__meta">
      ${cinemaMetaHtml(item)}
    </div>
    ${overview ? `<p class="cinema-billboard__synopsis"></p>` : ''}
    <div class="cinema-billboard__actions">
      <button type="button" class="cinema-btn cinema-btn--play" data-cinema-play>
        <span class="material-icons play_arrow" aria-hidden="true"></span>
        ${playLabel}
      </button>
      <button type="button" class="cinema-btn cinema-btn--ghost" data-cinema-info>
        <span class="material-icons info" aria-hidden="true"></span>
        More Info
      </button>
    </div>
  </div>
  <button type="button" class="cinema-billboard__mute" aria-label="Mute" disabled title="Trailer mute is coming later">
    <span class="material-icons volume_off" aria-hidden="true"></span>
  </button>
</section>`;

        const synopsis = elem.querySelector<HTMLParagraphElement>('.cinema-billboard__synopsis');
        if (synopsis && overview) {
            synopsis.textContent = overview;
        }

        elem.querySelector('[data-cinema-play]')?.addEventListener('click', () => {
            void playbackManager.play({
                items: [ item ],
                startPositionTicks: resumeTicks
            });
        });
        elem.querySelector('[data-cinema-info]')?.addEventListener('click', () => {
            void appRouter.showItem(item);
        });

        bindBillboardTrailer(elem, apiClient, item);
    }).catch((err: unknown) => {
        console.error('[Cinema] failed to load billboard', err);
        elem.innerHTML = '';
    });
}

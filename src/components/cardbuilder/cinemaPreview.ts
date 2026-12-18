import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { ApiClient } from 'jellyfin-apiclient';

import { ItemAction } from 'constants/itemAction';
import layoutManager from 'components/layoutManager';
import { playbackManager } from 'components/playback/playbackmanager';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import itemHelper from 'components/itemHelper';
import globalize from 'lib/globalize';

import { cinemaMetaHtml, isCinemaType, previewStillUrl, trailerStreamUrl } from '../homesections/cinemaMeta';

import 'elements/emby-ratingbutton/emby-ratingbutton';

const OPEN_DELAY = 320;
const CLOSE_MS = 200;
const PREVIEW_TYPES = new Set(['Movie', 'Series', 'Season', 'Episode']);

let bound = false;
let openTimer: number | null = null;
let openCard: HTMLElement | null = null;
let hoverCard: HTMLElement | null = null;
let previewVideo: HTMLVideoElement | null = null;
let trailerRequest = 0;
const closeTimers = new WeakMap<HTMLElement, number>();

function canExpandPreview(): boolean {
    if (layoutManager.tv || !layoutManager.desktop) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (window.matchMedia('(max-width: 720px)').matches) return false;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return false;
    return true;
}

function floatedPreview(): HTMLElement | null {
    return document.querySelector('.cinema-preview.cinema-preview--float');
}

function closestCard(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null;
    const card = target.closest('.card.cinema-card');
    if (card instanceof HTMLElement) return card;
    if (target.closest('.cinema-preview--float') && openCard) return openCard;
    return null;
}

function teardownPreviewTrailer() {
    trailerRequest += 1;
    if (!previewVideo) return;
    previewVideo.pause();
    previewVideo.removeAttribute('src');
    previewVideo.load();
    previewVideo.remove();
    previewVideo = null;
}

function cancelClose(card: HTMLElement) {
    const pending = closeTimers.get(card);
    if (pending == null) return;
    window.clearTimeout(pending);
    closeTimers.delete(card);
}

function isPointerInside(card: HTMLElement, related?: EventTarget | null): boolean {
    const preview = floatedPreview();
    if (related instanceof Node && (card.contains(related) || preview?.contains(related))) return true;
    try {
        if (card.matches(':hover')) return true;
        if (preview?.matches(':hover')) return true;
    } catch {
        /* :hover on detached node */
    }
    return false;
}

function floatPreview(card: HTMLElement) {
    const preview = card.querySelector('.cinema-preview') as HTMLElement | null;
    if (!preview) return;
    const rect = card.getBoundingClientRect();
    const width = previewWidthPx(rect.width);
    const start = card.classList.contains('is-preview-start');
    const end = card.classList.contains('is-preview-end');
    let left = rect.left + rect.width / 2;
    if (start) left = Math.max(16, rect.left);
    if (end) left = Math.min(window.innerWidth - 16, rect.right);
    document.body.appendChild(preview);
    preview.classList.add('cinema-preview--float');
    preview.classList.toggle('is-preview-start', start);
    preview.classList.toggle('is-preview-end', end);
    preview.classList.remove('is-preview-closing');
    preview.style.left = `${Math.round(left)}px`;
    preview.style.top = `${Math.round(rect.top + rect.height * 0.4)}px`;
    preview.style.width = `${Math.round(width)}px`;
}

function restorePreview(card: HTMLElement) {
    const preview = floatedPreview() || card.querySelector('.cinema-preview');
    if (!(preview instanceof HTMLElement)) return;
    preview.classList.remove('cinema-preview--float', 'is-preview-start', 'is-preview-end', 'is-preview-closing');
    preview.style.left = '';
    preview.style.top = '';
    preview.style.width = '';
    const host = card.querySelector('.cardScalable') || card;
    if (preview.parentElement !== host) host.appendChild(preview);
}

function closePreview(card: HTMLElement | null) {
    if (!card) return;
    if (openCard === card) teardownPreviewTrailer();
    card.classList.remove('is-preview-open', 'is-preview-mount');
    card.classList.add('is-preview-closing');
    floatedPreview()?.classList.add('is-preview-closing');
    cancelClose(card);
    const timer = window.setTimeout(() => {
        restorePreview(card);
        card.classList.remove('is-preview-closing', 'is-preview-start', 'is-preview-end');
        const preview = card.querySelector('.cinema-preview');
        preview?.classList.remove('is-preview-closing', 'is-preview-start', 'is-preview-end', 'cinema-preview--float');
        card.style.removeProperty('--cinema-preview-from');
        card.style.removeProperty('--cinema-preview-width');
        if (openCard === card) openCard = null;
        closeTimers.delete(card);
    }, CLOSE_MS);
    closeTimers.set(card, timer);
}

function previewWidthPx(posterWidth: number): number {
    const target = Math.max(posterWidth * 3, 480);
    return Math.min(target, 540, Math.max(320, window.innerWidth - 48));
}

function openPreview(card: HTMLElement) {
    cancelClose(card);
    card.classList.remove('is-preview-closing');
    if (openCard && openCard !== card) closePreview(openCard);
    card.classList.remove('is-preview-start', 'is-preview-end');
    const rect = card.getBoundingClientRect();
    const width = previewWidthPx(rect.width);
    const from = Math.max(0.32, Math.min(0.55, rect.width / width));
    card.style.setProperty('--cinema-preview-from', String(from));
    card.style.setProperty('--cinema-preview-width', `${Math.round(width)}px`);
    const pad = 12;
    if (rect.left < width / 2 + pad) {
        card.classList.add('is-preview-start');
    } else if (window.innerWidth - rect.right < width / 2 + pad) {
        card.classList.add('is-preview-end');
    }
    void card.offsetWidth;
    floatPreview(card);
    card.classList.add('is-preview-open');
    openCard = card;
    const preview = floatedPreview();
    window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
            preview?.classList.add('is-preview-open');
        });
    });
    void mountPreviewTrailer(card);
}

async function mountPreviewTrailer(card: HTMLElement) {
    teardownPreviewTrailer();
    if (!canExpandPreview()) return;
    const count = Number(card.getAttribute('data-localtrailercount') || 0);
    if (!(count > 0)) return;
    const itemId = card.getAttribute('data-id');
    const serverId = card.getAttribute('data-serverid');
    if (!itemId || !serverId) return;

    const request = trailerRequest;
    const apiClient = ServerConnections.getApiClient(serverId);
    if (!apiClient) return;

    try {
        const trailers = await apiClient.getLocalTrailers(apiClient.getCurrentUserId(), itemId);
        if (request !== trailerRequest || openCard !== card) return;
        const trailer = trailers?.[0];
        const src = trailer ? trailerStreamUrl(apiClient, trailer) : undefined;
        if (!src) return;

        const still = (floatedPreview() || card).querySelector('.cinema-preview__still');
        if (!still) return;

        const video = document.createElement('video');
        video.src = src;
        video.muted = true;
        video.autoplay = true;
        video.loop = true;
        video.playsInline = true;
        video.setAttribute('aria-hidden', 'true');
        video.addEventListener('error', () => {
            video.remove();
            if (previewVideo === video) previewVideo = null;
        });
        still.appendChild(video);
        previewVideo = video;
        void video.play().catch(() => { /* keep still */ });
    } catch (err) {
        console.warn('[Cinema] preview trailer unavailable', err);
    }
}

function clearTimer() {
    if (openTimer != null) {
        window.clearTimeout(openTimer);
        openTimer = null;
    }
}

function onPointerEnter(e: PointerEvent) {
    const card = closestCard(e.target);
    if (!card || !canExpandPreview()) return;
    if (hoverCard === card) return;
    hoverCard = card;
    if (openCard === card) return;
    clearTimer();
    openTimer = window.setTimeout(() => {
        openPreview(card);
    }, OPEN_DELAY);
}

function onPointerLeave(e: PointerEvent) {
    const card = closestCard(e.target);
    if (!card) return;
    if (isPointerInside(card, e.relatedTarget)) return;
    window.setTimeout(() => {
        if (isPointerInside(card, null)) return;
        if (hoverCard === card) hoverCard = null;
        clearTimer();
        closePreview(card);
    }, 50);
}

function onFocusIn(e: FocusEvent) {
    const card = closestCard(e.target);
    if (!card || !canExpandPreview()) return;
    clearTimer();
    openTimer = window.setTimeout(() => {
        openPreview(card);
    }, OPEN_DELAY);
}

function onFocusOut(e: FocusEvent) {
    const card = closestCard(e.target);
    if (!card) return;
    const next = e.relatedTarget;
    if (next instanceof Node && card.contains(next)) return;
    clearTimer();
    closePreview(card);
}

function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !openCard) return;
    const card = openCard;
    closePreview(card);
    const focusable = card.querySelector<HTMLElement>('a, button');
    focusable?.focus();
}

async function onThumbsClick(e: Event) {
    const button = (e.target as Element).closest<HTMLButtonElement>('[data-cinema-like]');
    if (!button) return;
    e.preventDefault();
    e.stopPropagation();
    const card = closestCard(button);
    if (!card) return;
    const id = card.getAttribute('data-id');
    const serverId = card.getAttribute('data-serverid');
    if (!id || !serverId) return;
    const apiClient = ServerConnections.getApiClient(serverId);
    if (!apiClient) return;
    const userId = apiClient.getCurrentUserId();
    const likes = button.getAttribute('data-cinema-like') === 'true';
    const current = button.classList.contains('is-on');
    try {
        if (current) {
            await apiClient.clearUserItemRating(userId, id);
            button.classList.remove('is-on');
        } else {
            await apiClient.updateUserItemRating(userId, id, likes);
            card.querySelectorAll('[data-cinema-like]').forEach(el => el.classList.remove('is-on'));
            button.classList.add('is-on');
        }
    } catch (err) {
        console.error('[Cinema] failed to rate item', err);
    }
}

export function ensureCinemaPreview(): void {
    if (bound) return;
    bound = true;
    document.addEventListener('pointerenter', onPointerEnter, true);
    document.addEventListener('pointerleave', onPointerLeave, true);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onThumbsClick);
}

export function shouldUseCinemaPreview(item: { Type?: string | null }): boolean {
    return !!item.Type && PREVIEW_TYPES.has(item.Type) && !layoutManager.tv;
}

export function getCinemaPreviewHtml(item: BaseItemDto, apiClient: ApiClient): string {
    ensureCinemaPreview();
    const still = previewStillUrl(apiClient, item) || '';
    const userData = item.UserData;
    const likes = userData?.Likes;
    const canRate = itemHelper.canRate(item);
    const genres = (item.Genres || []).slice(0, 3).join(' · ');
    const playAction = (userData?.PlaybackPositionTicks || 0) > 0 ? ItemAction.Resume : ItemAction.Play;

    return `
<div class="cinema-preview">
  <div class="cinema-preview__still">
    ${still ? `<img src="${still}" alt="">` : ''}
  </div>
  <div class="cinema-preview__body">
    <div class="cinema-preview__actions">
      ${playbackManager.canPlay(item) ? `
      <button type="button" class="cinema-preview__btn cinema-preview__play itemAction" data-action="${playAction}" title="${globalize.translate('Play')}" aria-label="${globalize.translate('Play')}">
        <span class="material-icons play_arrow" aria-hidden="true"></span>
      </button>` : ''}
      ${canRate ? `
      <button is="emby-ratingbutton" type="button" class="cinema-preview__btn" data-cinema-mylist data-action="${ItemAction.None}" data-id="${item.Id}" data-serverid="${item.ServerId}" data-itemtype="${item.Type}" data-likes="${likes == null ? '' : likes}" data-isfavorite="${userData?.IsFavorite}" title="My List" aria-label="My List">
        <span class="material-icons add" aria-hidden="true"></span>
      </button>` : ''}
      ${canRate ? `
      <button type="button" class="cinema-preview__btn${likes === true ? ' is-on' : ''}" data-cinema-like="true" aria-label="Thumbs up">
        <span class="material-icons thumb_up" aria-hidden="true"></span>
      </button>
      <button type="button" class="cinema-preview__btn${likes === false ? ' is-on' : ''}" data-cinema-like="false" aria-label="Thumbs down">
        <span class="material-icons thumb_down" aria-hidden="true"></span>
      </button>` : ''}
      <button type="button" class="cinema-preview__btn itemAction" data-action="${ItemAction.Link}" title="${globalize.translate('HeaderMoreLikeThis') === 'More Like This' ? 'More Info' : globalize.translate('ButtonMore')}" aria-label="More Info">
        <span class="material-icons expand_more" aria-hidden="true"></span>
      </button>
    </div>
    <div class="cinema-preview__meta">${cinemaMetaHtml(item)}</div>
    ${genres ? `<p class="cinema-preview__genres">${genres}</p>` : ''}
  </div>
</div>
<div class="cinema-preview-static">
  ${playbackManager.canPlay(item) ? `
  <button type="button" class="cinema-preview__btn cinema-preview__play itemAction" data-action="${playAction}" aria-label="${globalize.translate('Play')}">
    <span class="material-icons play_arrow" aria-hidden="true"></span>
  </button>` : ''}
</div>`;
}

export function isCinemaTypeItem(item: { Type?: string | null }): boolean {
    return isCinemaType(item);
}

import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';

import cardBuilder from 'components/cardbuilder/cardBuilder';
import focusManager from 'components/focusManager';
import { CINEMA_ITEM_FIELDS, portraitCardOptions } from 'components/homesections/cinemaMeta';
import layoutManager from 'components/layoutManager';
import { ServerConnections } from 'lib/jellyfin-apiclient';

import 'elements/emby-itemscontainer/emby-itemscontainer';
import 'elements/emby-scroller/emby-scroller';

function enableScrollX() {
    return !!layoutManager.tv;
}

function fetchFavorites() {
    const apiClient = this.apiClient;
    return apiClient.getItems(apiClient.getCurrentUserId(), {
        SortBy: ItemSortBy.SortName,
        SortOrder: 'Ascending',
        Filters: 'IsFavorite',
        IncludeItemTypes: 'Movie,Series',
        Recursive: true,
        Fields: CINEMA_ITEM_FIELDS,
        CollapseBoxSetItems: false,
        ExcludeLocationTypes: 'Virtual',
        EnableTotalRecordCount: false
    });
}

function getItemsHtml(items) {
    return cardBuilder.getCardsHtml({
        items,
        ...portraitCardOptions(enableScrollX())
    });
}

function syncEmptyState(elem) {
    const empty = elem.querySelector('.cinema-mylist-empty');
    const grid = elem.querySelector('.cinema-mylist-grid');
    const title = elem.querySelector('.cinema-page-title');
    const hasItems = grid && !grid.classList.contains('hide');
    empty?.classList.toggle('hide', hasItems);
    title?.classList.toggle('hide', !hasItems);
}

function createSections(instance, elem) {
    let html = '<h1 class="cinema-page-title padded-left">My List</h1>';
    html += `<div class="cinema-mylist-empty hide">
        <div class="cinema-mylist-empty__art" aria-hidden="true">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 5v14M5 12h14"/></svg>
        </div>
        <h1>Your list is empty.</h1>
        <p>Save movies and shows from a title page. They’ll wait here — no algorithm shouting, just the ones you chose.</p>
        <a class="cinema-btn cinema-btn--play" href="#/movies">Browse titles</a>
    </div>`;

    html += '<div class="cinema-mylist-grid hide">';
    if (enableScrollX()) {
        html += '<div is="emby-scroller" class="padded-top-focusscale padded-bottom-focusscale" data-centerfocus="true">';
        html += '<div is="emby-itemscontainer" class="itemsContainer scrollSlider focuscontainer-x cinema-mylist-items" data-monitor="markfavorite"></div>';
        html += '</div>';
    } else {
        html += '<div is="emby-itemscontainer" class="itemsContainer vertical-wrap padded-left padded-right cinema-mylist-items" data-monitor="markfavorite"></div>';
    }
    html += '</div>';

    elem.innerHTML = html;
    window.CustomElements.upgradeSubtree(elem);

    const itemsContainer = elem.querySelector('.itemsContainer');
    itemsContainer.fetchData = fetchFavorites.bind(instance);
    itemsContainer.getItemsHtml = function (items) {
        const html = getItemsHtml.call(instance, items);
        syncEmptyState(elem);
        return html;
    };
    itemsContainer.parentContainer = elem.querySelector('.cinema-mylist-grid');
}

class FavoritesTab {
    constructor(view, params) {
        this.view = view;
        this.params = params;
        this.apiClient = ServerConnections.currentApiClient();
        this.sectionsContainer = view.querySelector('.sections');
        createSections(this, this.sectionsContainer);
    }

    onResume(options) {
        const view = this.view;
        const container = this.sectionsContainer;
        const elems = container.querySelectorAll('.itemsContainer');
        const promises = Array.from(elems, elem => elem.resume(options));

        Promise.all(promises).then(function () {
            syncEmptyState(container);
            if (options.autoFocus) {
                focusManager.autoFocus(view);
            }
        });
    }

    onPause() {
        if (this.sectionsContainer) {
            Array.from(this.sectionsContainer.querySelectorAll('.itemsContainer'))
                .forEach(e => { e.pause(); });
        }
    }

    destroy() {
        this.view = null;
        this.params = null;
        this.apiClient = null;
        const elems = this.sectionsContainer.querySelectorAll('.itemsContainer');

        for (const elem of elems) {
            elem.fetchData = null;
            elem.getItemsHtml = null;
            elem.parentContainer = null;
        }

        this.sectionsContainer = null;
    }
}

export default FavoritesTab;

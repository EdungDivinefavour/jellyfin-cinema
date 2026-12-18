import globalize from '../../lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import EmbyButtonPrototype from '../emby-button/emby-button';
import serverNotifications from 'scripts/serverNotifications';
import Events from 'utils/events';
import { queryClient } from 'utils/query/queryClient';

function isCinemaMyList(button) {
    return button.hasAttribute('data-cinema-mylist') || !!button.querySelector('.cinema-mylist-label');
}

function refreshCinemaMyListRows() {
    document.querySelectorAll('.cinema-mylist-row .itemsContainer').forEach(el => {
        if (el.paused) {
            el.needsRefresh = true;
            return;
        }
        if (typeof el.refreshItems === 'function') {
            void el.refreshItems();
        } else if (typeof el.notifyRefreshNeeded === 'function') {
            el.notifyRefreshNeeded(true);
        } else if (typeof el.resume === 'function') {
            void el.resume({ refresh: true });
        }
    });
}

function onClick() {
    const button = this;
    const id = button.getAttribute('data-id');
    const serverId = button.getAttribute('data-serverid');
    const apiClient = ServerConnections.getApiClient(serverId);
    const isFavorite = this.getAttribute('data-isfavorite') === 'true';
    const userId = apiClient.getCurrentUserId();

    apiClient.updateFavoriteStatus(userId, id, !isFavorite)
        .then(userData => {
            setState(button, userData.Likes, userData.IsFavorite);
            void queryClient.invalidateQueries({ queryKey: ['User', userId, 'Items'] });
            if (isCinemaMyList(button)) {
                refreshCinemaMyListRows();
            }
        });
}

function onUserDataChanged({ MessageType, Data }, apiClient, button) {
    const itemId = button.dataset.id;
    const userData = (Data?.UserDataList ?? []).find(u => u.ItemId === itemId);
    if (userData) {
        setState(button, userData.Likes, userData.IsFavorite);
    }
    Events.trigger(serverNotifications, MessageType, [apiClient, Data]);
}

function setState(button, likes, isFavorite, updateAttribute) {
    const icon = button.querySelector('.material-icons');
    const cinemaList = isCinemaMyList(button);

    if (cinemaList && icon) {
        icon.classList.remove('favorite', 'add', 'done', 'check', 'ratingbutton-icon-withrating');
        if (isFavorite) {
            icon.classList.add('done');
            button.classList.add('ratingbutton-withrating');
        } else {
            icon.classList.add('add');
            button.classList.remove('ratingbutton-withrating');
        }
    } else if (isFavorite) {
        if (icon) {
            icon.classList.add('favorite');
            icon.classList.add('ratingbutton-icon-withrating');
        }

        button.classList.add('ratingbutton-withrating');
    } else {
        if (icon) {
            icon.classList.add('favorite');
            icon.classList.remove('ratingbutton-icon-withrating');
        }
        button.classList.remove('ratingbutton-withrating');
    }

    if (updateAttribute !== false) {
        button.setAttribute('data-isfavorite', isFavorite);

        button.setAttribute('data-likes', (likes === null ? '' : likes));
    }

    setTitle(button, isFavorite);
}

function setTitle(button, isFavorite) {
    if (isCinemaMyList(button)) {
        button.title = 'My List';
        const text = button.querySelector('.button-text, .cinema-mylist-label');
        if (text) {
            text.innerText = 'My List';
        }
        return;
    }

    button.title = isFavorite ? globalize.translate('Favorite') : globalize.translate('AddToFavorites');

    const text = button.querySelector('.button-text');
    if (text) {
        text.innerText = button.title;
    }
}

function clearEvents(button) {
    button.removeEventListener('click', onClick);
    button._unsubscribeUserData?.();
    button._unsubscribeUserData = null;
}

function bindEvents(button) {
    clearEvents(button);

    button.addEventListener('click', onClick);

    const serverId = button.dataset.serverid;
    const apiClient = ServerConnections.getApiClient(serverId);
    button._unsubscribeUserData = apiClient?.subscribe(
        [OutboundWebSocketMessageType.UserDataChanged],
        (message) => onUserDataChanged(message, apiClient, button)
    );
}

const EmbyRatingButtonPrototype = Object.create(EmbyButtonPrototype);

EmbyRatingButtonPrototype.createdCallback = function () {
    // base method
    if (EmbyButtonPrototype.createdCallback) {
        EmbyButtonPrototype.createdCallback.call(this);
    }
};

EmbyRatingButtonPrototype.attachedCallback = function () {
    // base method
    if (EmbyButtonPrototype.attachedCallback) {
        EmbyButtonPrototype.attachedCallback.call(this);
    }

    const itemId = this.getAttribute('data-id');
    const serverId = this.getAttribute('data-serverid');
    if (itemId && serverId) {
        let likes = this.getAttribute('data-likes');
        const isFavorite = this.getAttribute('data-isfavorite') === 'true';
        if (likes === 'true') {
            likes = true;
        } else if (likes === 'false') {
            likes = false;
        } else {
            likes = null;
        }

        setState(this, likes, isFavorite, false);
        bindEvents(this);
    } else {
        setTitle(this);
    }
};

EmbyRatingButtonPrototype.detachedCallback = function () {
    // base method
    if (EmbyButtonPrototype.detachedCallback) {
        EmbyButtonPrototype.detachedCallback.call(this);
    }

    clearEvents(this);
};

EmbyRatingButtonPrototype.setItem = function (item) {
    if (item) {
        this.setAttribute('data-id', item.Id);
        this.setAttribute('data-serverid', item.ServerId);

        const userData = item.UserData || {};
        setState(this, userData.Likes, userData.IsFavorite);
        bindEvents(this);
    } else {
        this.removeAttribute('data-id');
        this.removeAttribute('data-serverid');
        this.removeAttribute('data-likes');
        this.removeAttribute('data-isfavorite');
        clearEvents(this);
    }
};

document.registerElement('emby-ratingbutton', {
    prototype: EmbyRatingButtonPrototype,
    extends: 'button'
});

import createDOMPurify from 'dompurify';
import { getAuthenticationApi } from '@jellyfin/sdk/lib/utils/api/authentication-api';
import { getImageApi } from '@jellyfin/sdk/lib/utils/api/image-api';
import markdownIt from 'markdown-it';

import { getBrandingOptionsQuery } from '@/apps/dashboard/features/branding/api/useBrandingOptions';
import { AppFeature } from 'constants/appFeature';
import { getPublicUsersQuery } from '@/hooks/api/usePublicUsers';
import { getQuickConnectEnabledQuery } from '@/hooks/useQuickConnect';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { appHost } from 'components/apphost';
import appSettings from 'scripts/settings/appSettings';
import loading from 'components/loading/loading';
import layoutManager from 'components/layoutManager';
import libraryMenu from 'scripts/libraryMenu';
import browser from 'scripts/browser';
import globalize from 'lib/globalize';
import 'components/cardbuilder/card.scss';
import 'elements/emby-checkbox/emby-checkbox';
import Dashboard from 'utils/dashboard';
import toast from 'components/toast/toast';
import dialogHelper from 'components/dialogHelper/dialogHelper';
import baseAlert from 'components/alert';
import { getDefaultBackgroundClass } from 'components/cardbuilder/utils/builder';
import { queryClient } from '@/utils/query/queryClient';

import './login.scss';

const domPurify = createDOMPurify();
domPurify.setConfig({
    // eslint-disable-next-line @typescript-eslint/naming-convention, sonarjs/regex-complexity -- DOMPurify config option; customizes its default regex
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|callto|cid|xmpp|matrix|tg|whatsapp|signal|ircs?):|[^a-z]|[a-z+.-]+(?:[^-a-z+.:]|$))/i
});

const enableFocusTransform = !browser.slow && !browser.edge;
const LAST_WHO_KEY = 'cinemaWhoLastUser';

function rememberWhoUser(result) {
    const user = result?.User;
    if (!user?.Name) return;
    try {
        localStorage.setItem(LAST_WHO_KEY, JSON.stringify({
            Id: user.Id,
            Name: user.Name,
            HasPassword: user.HasPassword !== false,
            ServerId: result.ServerId
        }));
    } catch {
        // ignore quota / private mode
    }
}

function lastWhoUser() {
    try {
        const raw = localStorage.getItem(LAST_WHO_KEY);
        if (!raw) return null;
        const user = JSON.parse(raw);
        return user?.Name ? user : null;
    } catch {
        return null;
    }
}

function resolveLoginServerId(paramServerId) {
    if (paramServerId) return paramServerId;
    return ServerConnections.getLastUsedServer()?.Id
        || ServerConnections.currentApiClient()?.serverId()
        || undefined;
}

function resolveLoginApi(serverId) {
    return ServerConnections.getApi(serverId) || ServerConnections.getApi();
}

function mergeWhoUsers(publicUsers) {
    const users = Array.isArray(publicUsers) ? publicUsers.slice() : [];
    const last = lastWhoUser();
    if (last && !users.some(user => user.Id === last.Id || user.Name === last.Name)) {
        users.unshift(last);
    }
    return users;
}

async function authenticateUserByName(page, serverId, url, username, password) {
    loading.show();
    try {
        const api = resolveLoginApi(serverId);
        if (!api) throw new Error('No login API');
        const { data: result } = await getAuthenticationApi(api).authenticateUserByName({
            authenticateUserByName: {
                Username: username,
                Pw: password
            }
        });
        loading.hide();

        onLoginSuccessful(result, url);
    } catch (error) {
        page.querySelector('#txtManualPassword').value = '';
        loading.hide();

        const { response } = error;
        const UnauthorizedOrForbidden = [401, 403];
        if (response && UnauthorizedOrForbidden.includes(response.status)) {
            const messageKey = response.status === 401 ? 'MessageInvalidUser' : 'MessageUnauthorizedUser';
            toast(globalize.translate(messageKey));
        } else {
            Dashboard.alert({
                message: globalize.translate('MessageUnableToConnectToServer'),
                title: globalize.translate('HeaderConnectionFailure')
            });
        }
    }
}

/**
 * @param {string|undefined} serverId The server ID to authenticate against
 * @param {string} targetUrl The URL to redirect to after authentication
 */
async function authenticateQuickConnect(serverId, targetUrl) {
    const api = resolveLoginApi(serverId);
    const authenticationApi = getAuthenticationApi(api);

    try {
        const { data } = await authenticationApi.initiateQuickConnect();

        if (!data.Secret || !data.Code) {
            console.error('Malformed quick connect response', data);
            return;
        }

        const dialogClosed = baseAlert({
            dialogOptions: {
                id: 'quickConnectAlert'
            },
            title: globalize.translate('QuickConnect'),
            text: globalize.translate('QuickConnectAuthorizeCode', data.Code)
        }).catch(() => { /* dialog closed */ });

        const interval = setInterval(async () => {
            try {
                const { data: state } = await authenticationApi.getQuickConnectState({ secret: data.Secret });
                // If not authenticated, continue polling
                if (!state.Authenticated) return;

                // Authentication successful, clear interval and close dialog
                clearInterval(interval);
                const dlg = document.getElementById('quickConnectAlert');
                if (dlg) {
                    dialogHelper.close(dlg);
                    // NOTE: We need to wait for the dialog to close to avoid a race condition when navigating away
                    await dialogClosed;
                }

                // Retrieve authentication result and trigger callback
                const { data: result } = await authenticationApi.authenticateWithQuickConnect({
                    quickConnectDto: {
                        Secret: data.Secret
                    }
                });
                onLoginSuccessful(result, targetUrl);
            } catch (e) {
                // Authentication failed, clear interval and close dialog
                clearInterval(interval);
                const dlg = document.getElementById('quickConnectAlert');
                if (dlg) {
                    dialogHelper.close(dlg);
                    // NOTE: We need to wait for the dialog to close to avoid a race condition when navigating away
                    await dialogClosed;
                }

                Dashboard.alert({
                    message: globalize.translate('QuickConnectDeactivated'),
                    title: globalize.translate('HeaderError')
                });

                console.error('Unable to login with quick connect', e);
            }
        }, 5000);
    } catch (e) {
        console.error('Quick connect error: ', e);
        Dashboard.alert({
            message: globalize.translate('QuickConnectNotActive'),
            title: globalize.translate('HeaderError')
        });
    }
}

/**
 * @param {import('@jellyfin/sdk/lib/generated-client/models/authentication-result').AuthenticationResult} result The authentication result of the logged in user.
 * @param {string} url The target URL to navigate to after login.
 */
async function onLoginSuccessful(result, url) {
    const serverId = result.ServerId;
    if (!serverId) throw new Error('serverId is required');
    rememberWhoUser(result);
    // Update the state of the legacy ApiClient
    const apiClient = ServerConnections.getOrCreateApiClient(serverId);
    await apiClient.onAuthenticated(apiClient, result);
    ServerConnections.setLocalApiClient(apiClient);

    // Navigate to the target URL or the default home page
    Dashboard.navigate(url || 'home');
}

function showManualForm(context, showCancel, focusPassword) {
    context.querySelector('.chkRememberLogin').checked = appSettings.enableAutoLogin();
    context.querySelector('.manualLoginForm').classList.remove('hide');
    context.querySelector('.visualLoginForm').classList.add('hide');
    context.querySelector('.btnManual').classList.add('hide');
    context.querySelector('.cinema-who__manage')?.classList.add('hide');
    context.querySelector('.cinema-who__extras')?.classList.remove('hide');

    if (focusPassword) {
        context.querySelector('#txtManualPassword').focus();
    } else {
        context.querySelector('#txtManualName').focus();
    }

    if (showCancel) {
        context.querySelector('.btnCancel').classList.remove('hide');
    } else {
        context.querySelector('.btnCancel').classList.add('hide');
    }
}

function userInitials(name) {
    return (name || '?')
        .split(/\s+/)
        .map(part => part.charAt(0))
        .join('')
        .slice(0, 2)
        .toUpperCase();
}

function loadUserList(context, serverId, users) {
    let html = '';
    const tones = ['tone-a', 'tone-b', 'tone-c', 'tone-d'];

    for (const [index, user] of users.entries()) {
        let cssClass = 'cinema-who__user';

        if (layoutManager.tv) {
            cssClass += ' show-focus';

            if (enableFocusTransform) {
                cssClass += ' show-animation';
            }
        }

        html += `<button type="button" class="${cssClass}" data-haspw="${user.HasPassword}" data-username="${user.Name}" data-userid="${user.Id}">`;

        const api = resolveLoginApi(serverId);
        const dpr = window?.devicePixelRatio || 1;
        const imgUrl = api ?
            getImageApi(api).getUserImageUrl(user, { width: Math.round(300 * dpr) }) :
            undefined;
        if (imgUrl) {
            html += `<div class="cinema-who__face" style="background-image:url('${imgUrl}');"></div>`;
        } else {
            html += `<div class="cinema-who__face ${tones[index % tones.length]} ${getDefaultBackgroundClass(user.Name)}">${userInitials(user.Name)}</div>`;
        }

        html += `<div class="cinema-who__name">${user.Name}</div>`;
        html += '</button>';
    }

    context.querySelector('#divUsers').innerHTML = html;
}

export default function (view, params) {
    function getServerId() {
        return resolveLoginServerId(params.serverid);
    }

    function getTargetUrl() {
        if (params.url) {
            try {
                return decodeURIComponent(params.url);
            } catch (err) {
                console.warn('[LoginPage] unable to decode url param', params.url, err);
            }
        }

        return '/home';
    }

    function showVisualForm() {
        view.querySelector('.visualLoginForm').classList.remove('hide');
        view.querySelector('.manualLoginForm').classList.add('hide');
        view.querySelector('.cinema-who__manage')?.classList.remove('hide');
        view.querySelector('.cinema-who__extras')?.classList.add('hide');
        view.querySelector('.btnManual').classList.remove('hide');

        import('components/autoFocuser').then(({ default: autoFocuser }) => {
            autoFocuser.autoFocus(view);
        });
    }

    view.querySelector('#divUsers').addEventListener('click', function (e) {
        const seat = e.target.closest('.cinema-who__user');
        if (!seat || !view.querySelector('#divUsers').contains(seat)) return;

        const context = view;
        const id = seat.getAttribute('data-userid');
        const name = seat.getAttribute('data-username');
        const haspw = seat.getAttribute('data-haspw');

        if (id === 'manual') {
            context.querySelector('#txtManualName').value = '';
            showManualForm(context, true);
        } else if (haspw == 'false') {
            authenticateUserByName(context, getServerId(), getTargetUrl(), name, '');
        } else {
            context.querySelector('#txtManualName').value = name;
            context.querySelector('#txtManualPassword').value = '';
            showManualForm(context, true, true);
        }
    });
    view.querySelector('.manualLoginForm').addEventListener('submit', function (e) {
        appSettings.enableAutoLogin(view.querySelector('.chkRememberLogin').checked);
        authenticateUserByName(view, getServerId(), getTargetUrl(), view.querySelector('#txtManualName').value, view.querySelector('#txtManualPassword').value);
        e.preventDefault();
        return false;
    });
    view.querySelector('.btnForgotPassword').addEventListener('click', function () {
        Dashboard.navigate('forgotpassword');
    });
    view.querySelector('.btnCancel').addEventListener('click', showVisualForm);
    view.querySelector('.btnQuick').addEventListener('click', function () {
        authenticateQuickConnect(getServerId(), getTargetUrl());
        return false;
    });
    view.querySelector('.btnManual').addEventListener('click', function () {
        view.querySelector('#txtManualName').value = '';
        showManualForm(view, true);
    });
    view.querySelector('.cinema-who__manage')?.addEventListener('click', function () {
        view.querySelector('.cinema-who__extras')?.classList.toggle('hide');
    });
    view.querySelector('.btnSelectServer').addEventListener('click', function () {
        Dashboard.selectServer();
    });

    view.addEventListener('viewshow', function () {
        loading.show();
        libraryMenu.setTransparentMenu(true);

        if (!appHost.supports(AppFeature.MultiServer)) {
            view.querySelector('.btnSelectServer').classList.add('hide');
        }

        const serverId = getServerId();
        const api = resolveLoginApi(serverId);

        const showWhoUsers = (publicUsers) => {
            const users = mergeWhoUsers(publicUsers);
            if (users.length) {
                showVisualForm();
                loadUserList(view, serverId, users);
            } else {
                view.querySelector('#txtManualName').value = '';
                showManualForm(view, false, false);
            }
        };

        if (!api) {
            showWhoUsers([]);
            loading.hide();
            return;
        }

        queryClient.query(getQuickConnectEnabledQuery(api))
            .then(enabled => {
                if (enabled === true) {
                    view.querySelector('.btnQuick').classList.remove('hide');
                }
            })
            .catch(() => {
                console.debug('Failed to get QuickConnect status');
            });

        queryClient.query(getPublicUsersQuery(api))
            .then(showWhoUsers)
            .catch(() => showWhoUsers([]))
            .finally(() => {
                loading.hide();
            });

        queryClient.query(getBrandingOptionsQuery(api)).then(options => {
            const loginDisclaimer = view.querySelector('.loginDisclaimer');

            // eslint-disable-next-line sonarjs/disabled-auto-escaping
            loginDisclaimer.innerHTML = domPurify.sanitize(markdownIt({ html: true }).render(options.LoginDisclaimer || ''));

            for (const elem of loginDisclaimer.querySelectorAll('a')) {
                elem.rel = 'noopener noreferrer';
                elem.target = '_blank';
                elem.classList.add('button-link');
                elem.setAttribute('is', 'emby-linkbutton');

                if (layoutManager.tv) {
                    // Disable links navigation on TV
                    elem.tabIndex = -1;
                }
            }
        }).catch(() => {
            console.debug('Failed to load branding options');
        });
    });
    view.addEventListener('viewhide', function () {
        libraryMenu.setTransparentMenu(false);
    });
}

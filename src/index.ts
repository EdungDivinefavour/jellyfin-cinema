// Load the polyfills before anything else. This file must stay free of JSX: TypeScript hoists the
// synthetic `react/jsx-runtime` import above every other import of a module that uses JSX, and
// React 18 calls `Symbol.for` as soon as it loads, which throws in browsers without a native Symbol
// (Chrome < 38) when core-js has not run yet.
import '@/lib/legacy';

import React from 'react';
import { createRoot } from 'react-dom/client';

// NOTE: We need to import this first to initialize the connection
import { ServerConnections } from '@/lib/jellyfin-apiclient';

import { appHost } from '@/components/apphost';
import autoFocuser from '@/components/autoFocuser';
import loading from '@/components/loading/loading';
import { AppFeature } from '@/constants/appFeature';
import { EventType } from '@/constants/eventType';
import globalize from '@/lib/globalize';
import { loadCoreDictionary } from '@/lib/globalize/loader';
import getServerAddress from '@/lib/jellyfin-apiclient/utils/getServerAddress';
import browser from '@/scripts/browser';
import keyboardNavigation from '@/scripts/keyboardNavigation';
import { getPlugins } from '@/scripts/settings/webSettings';
import taskButton from '@/scripts/taskbutton';
import Events from '@/utils/events';
import { updateApiClientSdk } from '@/lib/jellyfin-apiclient/utils/compat';
import { unregisterServiceWorkers } from '@/utils/serviceWorker';

// Import site styles
import '@/styles/site.scss';
import '@/styles/livetv.scss';
import '@/styles/dashboard.scss';
import '@/styles/detailtable.scss';
import '@/styles/librarybrowser.scss';

let root: ReturnType<typeof createRoot> | undefined;
let didPaint = false;
const PLUGIN_TIMEOUT_MS = 6000;
const STARTUP_STEP_TIMEOUT_MS = 8000;
const STARTUP_WATCHDOG_MS = 12000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = window.setTimeout(() => {
            reject(new Error(`${label} timed out after ${ms}ms`));
        }, ms);
        promise.then(
            value => {
                window.clearTimeout(timer);
                resolve(value);
            },
            err => {
                window.clearTimeout(timer);
                reject(err);
            }
        );
    });
}

async function init() {
    // TODO: Remove this cleanup after users have migrated away from the service worker.
    void unregisterServiceWorkers();

    // Log current version to console to help out with issue triage and debugging
    console.info(
        `[${__PACKAGE_JSON_NAME__}]
version: ${__PACKAGE_JSON_VERSION__}
commit: ${__COMMIT_SHA__}
build: ${__JF_BUILD_VERSION__}`);

    // Register globals used in plugins
    window.Events = Events;
    window.TaskButton = taskButton;

    // Initialize app host
    await appHost.init();

    try {
        globalize.updateCurrentCulture();
    } catch (err) {
        console.warn('[Cinema] failed to set culture; using fallback', err);
    }

    void withTimeout(loadFonts(), STARTUP_STEP_TIMEOUT_MS, 'fonts')
        .catch(err => console.warn('[Cinema] failed to load fonts', err));

    if (browser.iOS) {
        void import('@/styles/ios.scss').catch(err => {
            console.warn('[Cinema] failed to load iOS styles', err);
        });
    }

    await renderApp();
    void import('@/elements/emby-button/emby-button');

    const { pageClassOn, serverAddress } = await import('@/utils/dashboard');

    // Register handlers to update header classes
    pageClassOn('viewshow', 'standalonePage', function () {
        document.querySelector('.skinHeader')?.classList.add('noHeaderRight');
    });
    pageClassOn('viewhide', 'standalonePage', function () {
        document.querySelector('.skinHeader')?.classList.remove('noHeaderRight');
    });

    const lastServer = ServerConnections.getLastUsedServer();
    let serverUrl;
    if (lastServer) {
        serverUrl = getServerAddress(lastServer);
    } else {
        try {
            serverUrl = await withTimeout(Promise.resolve(serverAddress()), STARTUP_STEP_TIMEOUT_MS, 'server address');
        } catch (err) {
            console.warn('[Cinema] server discovery timed out', err);
        }
    }
    if (serverUrl) ServerConnections.initApiClient(serverUrl);

    void import('@/scripts/autocast').then(({ initialize }) => initialize());

    try {
        await withTimeout(loadCoreDictionary(), STARTUP_STEP_TIMEOUT_MS, 'core dictionary');
    } catch (err) {
        console.warn('[Cinema] failed to load core dictionary', err);
    }

    Events.on(ServerConnections, 'localusersignedin', globalize.updateCurrentCulture);
    Events.on(ServerConnections, 'localusersignedout', globalize.updateCurrentCulture);
    Events.on(document, EventType.LANGUAGE_CHANGE, () => {
        ServerConnections.getCurrentApiClientAsync()
            .then(updateApiClientSdk)
            .catch(err => {
                console.error('Failed to update ApiClient SDK on language change', err);
            });
    });

    void Promise.allSettled([
        import('@/components/playback/displayMirrorManager'),
        import('@/components/playback/playerSelectionMenu'),
        import('@/components/themeMediaPlayer'),
        import('@/scripts/mouseManager'),
        import('@/scripts/screensavermanager')
    ]);

    await loadPlugins();

    const [{ appRouter }, { initializeServerConnections }] = await Promise.all([
        import('@/components/router/appRouter'),
        import('@/scripts/serverNotifications')
    ]);

    ServerConnections.getApiClients().forEach(apiClient => {
        Events.off(apiClient, 'requestfail', appRouter.onRequestFail);
        Events.on(apiClient, 'requestfail', appRouter.onRequestFail);
    });
    Events.on(ServerConnections, 'apiclientcreated', (_e, apiClient) => {
        Events.off(apiClient, 'requestfail', appRouter.onRequestFail);
        Events.on(apiClient, 'requestfail', appRouter.onRequestFail);
    });

    initializeServerConnections();

    void loadPlatformFeatures().catch(err => {
        console.warn('[Cinema] failed to load platform features', err);
    });

    keyboardNavigation.enable();
    autoFocuser.enable();
}

async function loadFonts() {
    if (browser.tv && !browser.android) {
        console.debug('using system fonts with explicit sizes');
        await import('@/styles/fonts.sized.scss');
    } else if (__USE_SYSTEM_FONTS__) {
        console.debug('using system fonts');
        await import('@/styles/fonts.scss');
    } else {
        console.debug('using default fonts');
        await Promise.all([
            import('@/styles/fonts.scss'),
            import('@/styles/fonts.noto.scss')
        ]);
    }
}

async function loadPlugins() {
    const { pluginManager } = await import('@/components/pluginManager');
    console.groupCollapsed('loading installed plugins');
    console.dir(pluginManager);

    let list = await getPlugins();
    if (!appHost.supports(AppFeature.RemoteControl)) {
        // Disable remote player plugins if not supported
        list = list.filter(plugin => !plugin.startsWith('sessionPlayer')
            && !plugin.startsWith('chromecastPlayer'));
    } else if (!browser.chrome && !browser.edgeChromium && !browser.opera) {
        // Disable chromecast player in unsupported browsers
        list = list.filter(plugin => !plugin.startsWith('chromecastPlayer'));
    }

    // add any native plugins
    if (window.NativeShell) {
        list = list.concat(window.NativeShell.getPlugins());
    }

    await Promise.all(list.map(plugin => loadPluginSafely(pluginManager, plugin)));
    console.debug('finished loading plugins');
    console.groupEnd();
}

async function loadPluginSafely(pluginManager: { loadPlugin: (plugin: string) => unknown }, plugin: string) {
    try {
        await withTimeout(
            Promise.resolve(pluginManager.loadPlugin(plugin)),
            PLUGIN_TIMEOUT_MS,
            `plugin ${plugin}`
        );
    } catch (e) {
        console.warn('[Cinema] failed loading plugin', plugin, e);
    }
}

async function loadPlatformFeatures() {
    if (!browser.tv && !browser.xboxOne && !browser.ps4) {
        await import('@/components/nowPlayingBar/nowPlayingBar');
    }

    if (appHost.supports(AppFeature.RemoteControl)) {
        await Promise.all([
            import('@/components/playback/playerSelectionMenu'),
            import('@/components/playback/remotecontrolautoplay')
        ]);
    }

    if (!appHost.supports(AppFeature.PhysicalVolumeControl) || browser.touch) {
        await import('@/components/playback/volumeosd');
    }

    if (!browser.tv && !browser.xboxOne) {
        await import('@/components/playback/playbackorientation');

        if (window.Notification) {
            await import('@/components/notifications/notifications');
        }
    }
}

async function renderApp() {
    if (didPaint) {
        return;
    }

    const container = document.getElementById('reactRoot');
    if (!container) {
        throw new Error('reactRoot element not found');
    }

    didPaint = true;
    window.__cinemaDidPaint = true;
    container.innerHTML = '';

    loading.show();

    const { default: RootApp } = await withTimeout(import('@/RootApp'), STARTUP_STEP_TIMEOUT_MS, 'RootApp');
    root = createRoot(container);
    root.render(React.createElement(RootApp));
}

function showFatalError(error: unknown) {
    console.error('Fatal error during initialization', error);

    loading.hide();
    root?.unmount();
    root = undefined;
    didPaint = true;
    window.__cinemaDidPaint = true;

    const container = document.getElementById('reactRoot') ?? document.body;
    container.innerHTML = '';

    const errorPage = document.createElement('main');
    errorPage.className = 'page mainAnimatedPage standalonePage';
    errorPage.dataset.role = 'page';
    errorPage.setAttribute('role', 'alert');
    errorPage.style.cssText = 'min-height:100vh;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;';

    const errorContent = document.createElement('div');
    errorContent.className = 'padded-left padded-right';
    errorContent.style.cssText = 'max-width:440px;padding:40px 36px;background:rgba(12,12,12,0.78);border:1px solid rgba(255,255,255,0.08);border-radius:16px;';

    const brand = document.createElement('p');
    brand.textContent = 'JELLYFIN';
    brand.style.cssText = 'margin:0 0 16px;color:#E50914;font-weight:700;letter-spacing:0.22em;';

    const title = document.createElement('h1');
    title.textContent = 'Jellyfin failed to start';

    const description = document.createElement('p');
    description.textContent = 'The application could not finish starting. Reload the page to try again.';

    const errorDetails = document.createElement('pre');
    errorDetails.style.cssText = 'white-space:pre-wrap;color:#b3b3b3;';
    errorDetails.textContent = error instanceof Error ? `${error.name}: ${error.message || error.toString()}` : String(error);

    const reloadButton = document.createElement('button');
    reloadButton.type = 'button';
    reloadButton.className = 'emby-button raised';
    reloadButton.style.cssText = 'background:#E50914;color:#fff;border:0;border-radius:6px;padding:12px 24px;cursor:pointer;';
    reloadButton.textContent = 'Reload';
    reloadButton.addEventListener('click', () => window.location.reload());

    errorContent.appendChild(brand);
    errorContent.appendChild(title);
    errorContent.appendChild(description);
    errorContent.appendChild(errorDetails);
    errorContent.appendChild(reloadButton);
    errorPage.appendChild(errorContent);
    container.appendChild(errorPage);
}

const startupWatchdog = window.setTimeout(() => {
    if (!didPaint) {
        console.error('[Cinema] startup watchdog fired; forcing first paint');
        renderApp().catch(showFatalError);
    }
}, STARTUP_WATCHDOG_MS);

init()
    .catch(error => {
        if (!didPaint) {
            showFatalError(error);
        } else {
            console.error('[Cinema] post-paint init error', error);
        }
    })
    .finally(() => {
        window.clearTimeout(startupWatchdog);
    });

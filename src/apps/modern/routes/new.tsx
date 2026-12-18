import React, { useEffect, useRef } from 'react';

import Page from 'components/Page';
import cardBuilder from 'components/cardbuilder/cardBuilder';
import imageLoader from 'components/images/imageLoader';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import layoutManager from 'components/layoutManager';

import { CINEMA_ITEM_FIELDS } from 'components/homesections/cinemaMeta';

const NewPopular = () => {
    const gridRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const apiClient = ServerConnections.currentApiClient();
        if (!apiClient || !gridRef.current) return;

        let cancelled = false;
        apiClient.getItems(apiClient.getCurrentUserId(), {
            Recursive: true,
            IncludeItemTypes: 'Movie,Series',
            SortBy: 'DateLastContentAdded,PremiereDate',
            SortOrder: 'Descending',
            Limit: 48,
            Fields: CINEMA_ITEM_FIELDS,
            EnableImageTypes: 'Primary,Backdrop,Thumb,Logo',
            ImageTypeLimit: 1
        }).then((result: { Items?: unknown[] }) => {
            if (cancelled || !gridRef.current) return;
            const html = cardBuilder.getCardsHtml({
                items: result.Items || [],
                shape: 'overflowPortrait',
                overlayText: false,
                showTitle: true,
                showYear: true,
                lazy: true,
                overlayPlayButton: false,
                centerText: true,
                cardLayout: false,
                lines: 2
            });
            gridRef.current.innerHTML = html;
            imageLoader.lazyChildren(gridRef.current);
        }).catch((err: unknown) => {
            console.error('[Cinema] failed to load New & Popular', err);
        });

        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <Page
            id='newPopularPage'
            className='libraryPage cinema-new-page padded-left padded-right padded-bottom-page'
            isBackButtonEnabled={!layoutManager.desktop}
        >
            <h1 className='cinema-page-title'>New &amp; Popular</h1>
            <div ref={gridRef} className='cinema-poster-grid itemsContainer vertical-wrap' />
        </Page>
    );
};

export default NewPopular;

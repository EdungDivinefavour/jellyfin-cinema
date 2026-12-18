import escapeHtml from 'escape-html';

import { ServerConnections } from 'lib/jellyfin-apiclient';

const CHIP_LIMIT = 24;

type GenreQuery = {
    Genres?: string
    StartIndex?: number
};

function selectedGenre(query: GenreQuery): string | undefined {
    return (query.Genres || '').split('|').filter(Boolean)[0] || undefined;
}

async function resolveParentId(parentId?: string, collectionType?: string): Promise<string | undefined> {
    if (parentId) return parentId;
    if (!collectionType) return undefined;
    const apiClient = ServerConnections.currentApiClient();
    if (!apiClient) return undefined;
    try {
        const views = await apiClient.getUserViews({}, apiClient.getCurrentUserId());
        const match = (views.Items || []).find(view => view.CollectionType === collectionType);
        return match?.Id;
    } catch {
        return undefined;
    }
}

export async function renderCinemaGenreChips(opts: {
    row: HTMLElement
    parentId?: string
    collectionType?: string
    includeItemTypes: string
    query: GenreQuery
    onChange: () => void
}): Promise<void> {
    const { row, includeItemTypes, query, onChange } = opts;
    const apiClient = ServerConnections.currentApiClient();
    if (!apiClient) {
        row.classList.add('hide');
        return;
    }

    const parentId = await resolveParentId(opts.parentId, opts.collectionType);

    try {
        const result = await apiClient.getGenres(apiClient.getCurrentUserId(), {
            ParentId: parentId,
            IncludeItemTypes: includeItemTypes,
            Recursive: true,
            SortBy: 'SortName',
            SortOrder: 'Ascending',
            Limit: CHIP_LIMIT,
            EnableTotalRecordCount: false
        });
        const genres = (result.Items || [])
            .filter(genre => !!genre.Name)
            .slice(0, CHIP_LIMIT);

        if (!genres.length) {
            row.classList.add('hide');
            row.innerHTML = '';
            return;
        }

        const selected = selectedGenre(query);
        const activeStyle = 'background-color:#E50914;color:#fff';
        row.innerHTML = [
            `<button type="button" class="cinema-chip${!selected ? ' is-active' : ''}" data-genre="" role="tab" aria-selected="${!selected}"${ !selected ? ` style="${activeStyle}"` : ''}>All</button>`,
            ...genres.map(genre => {
                const name = genre.Name as string;
                const isActive = selected === name;
                return `<button type="button" class="cinema-chip${isActive ? ' is-active' : ''}" data-genre="${escapeHtml(name)}" role="tab" aria-selected="${isActive}"${isActive ? ` style="${activeStyle}"` : ''}>${escapeHtml(name)}</button>`;
            })
        ].join('');
        row.classList.remove('hide');

        row.onclick = (event: MouseEvent) => {
            const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-genre]');
            if (!button) return;
            const name = button.getAttribute('data-genre') || '';
            const current = selectedGenre(query);
            query.Genres = (!name || name === current) ? '' : name;
            query.StartIndex = 0;
            onChange();
            void renderCinemaGenreChips(opts);
        };
    } catch (err) {
        console.warn('[Cinema] genres unavailable', err);
        row.classList.add('hide');
    }
}

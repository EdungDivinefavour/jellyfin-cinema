import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import React, { type FC, useCallback, useMemo } from 'react';

import { useLibrary } from '../hooks/useLibrary';
import { useGenres } from '../hooks/api/useGenres';
import { isCinemaBrowse } from '../utils/cinemaBrowse';
import { LibraryTab } from 'types/libraryTab';

const CHIP_LIMIT = 24;

const GenreChipRow: FC = () => {
    const {
        id: parentId,
        collectionType,
        content,
        viewSettings,
        setViewSettings
    } = useLibrary();
    const viewType = content?.viewType;
    const enabled = isCinemaBrowse(collectionType, viewType) && !!parentId && !!setViewSettings;

    const includeItemTypes = viewType === LibraryTab.Movies ?
        [BaseItemKind.Movie] :
        [BaseItemKind.Series];

    const { data } = useGenres(enabled ? {
        parentId,
        includeItemTypes,
        limit: CHIP_LIMIT
    } : undefined);

    const genres = useMemo(
        () => (data?.pages.flatMap(page => page?.Items ?? []) ?? [])
            .filter(genre => !!genre.Name)
            .slice(0, CHIP_LIMIT),
        [data]
    );

    const selected = viewSettings?.Filters?.Genres?.[0];

    const setGenre = useCallback((name?: string) => {
        if (!setViewSettings) return;
        const next = name && name !== selected ? [name] : undefined;
        setViewSettings(prev => ({
            ...prev,
            StartIndex: 0,
            Alphabet: undefined,
            Filters: {
                ...prev.Filters,
                Genres: next
            }
        }));
    }, [selected, setViewSettings]);

    if (!enabled || !genres.length) return null;

    return (
        <div
            className='cinema-chip-row'
            role='tablist'
            aria-label='Genres'
        >
            <button
                type='button'
                role='tab'
                className={`cinema-chip${!selected ? ' is-active' : ''}`}
                aria-selected={!selected}
                style={!selected ? { backgroundColor: '#E50914', color: '#fff' } : undefined}
                onClick={() => setGenre(undefined)}
            >
                All
            </button>
            {genres.map(genre => {
                const name = genre.Name as string;
                const isActive = selected === name;
                return (
                    <button
                        key={genre.Id || name}
                        type='button'
                        role='tab'
                        className={`cinema-chip${isActive ? ' is-active' : ''}`}
                        aria-selected={isActive}
                        style={isActive ? { backgroundColor: '#E50914', color: '#fff' } : undefined}
                        onClick={() => setGenre(isActive ? undefined : name)}
                    >
                        {name}
                    </button>
                );
            })}
        </div>
    );
};

export default GenreChipRow;

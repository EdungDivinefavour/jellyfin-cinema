import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';

import { LibraryTab } from 'types/libraryTab';

export function isCinemaBrowse(
    collectionType?: CollectionType,
    viewType?: LibraryTab
): boolean {
    return (
        (collectionType === CollectionType.Movies && viewType === LibraryTab.Movies)
        || (collectionType === CollectionType.Tvshows && viewType === LibraryTab.Series)
    );
}

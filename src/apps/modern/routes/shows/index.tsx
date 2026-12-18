import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import React, { type FC, useEffect } from 'react';

import LibraryPage from 'apps/modern/features/libraries/components/LibraryPage';
import LibraryToolbar from 'apps/modern/features/libraries/components/LibraryToolbar';
import { LibraryProvider } from 'apps/modern/features/libraries/hooks/useLibrary';
import layoutManager from 'components/layoutManager';

const Shows: FC = () => {
    useEffect(() => {
        void import('scripts/libraryMenu').then(({ default: libraryMenu }) => {
            libraryMenu.setTabs(null);
        });
    }, []);

    const page = (
        <>
            {!layoutManager.modern && <LibraryToolbar />}
            <LibraryPage type={CollectionType.Tvshows} />
        </>
    );

    if (layoutManager.modern) {
        return page;
    }

    return <LibraryProvider>{page}</LibraryProvider>;
};

export default Shows;

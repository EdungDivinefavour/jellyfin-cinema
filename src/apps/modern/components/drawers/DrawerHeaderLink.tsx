import Box from '@mui/material/Box';
import ListItemText from '@mui/material/ListItemText';
import React from 'react';

import CinemaWordmark from 'components/CinemaWordmark';
import ListItemLink from 'components/ListItemLink';

const DrawerHeaderLink = () => {
    return (
        <ListItemLink to='/'>
            <Box sx={{ py: 1 }}>
                <CinemaWordmark large />
                <ListItemText
                    secondary='Private cinema'
                    slotProps={{
                        secondary: { sx: { mt: 0.5 } }
                    }}
                />
            </Box>
        </ListItemLink>
    );
};

export default DrawerHeaderLink;

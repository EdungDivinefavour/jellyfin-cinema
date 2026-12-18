import Button from '@mui/material/Button/Button';
import React, { type FC } from 'react';
import { Link } from 'react-router-dom';

import CinemaWordmark from 'components/CinemaWordmark';

const ServerButton: FC = () => {
    return (
        <Button
            variant='text'
            size='large'
            color='inherit'
            component={Link}
            to='/home'
            aria-label='Jellyfin home'
            sx={{
                '&:hover': { backgroundColor: 'transparent' },
                minWidth: 'auto',
                px: 1
            }}
        >
            <CinemaWordmark />
        </Button>
    );
};

export default ServerButton;

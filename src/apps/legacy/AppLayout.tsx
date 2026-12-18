import React from 'react';
import { Outlet } from 'react-router-dom';

import AppBody from 'components/AppBody';
import CustomCss from 'components/CustomCss';
import ThemeCss from 'components/ThemeCss';

import CinemaFooter from '../modern/components/CinemaFooter';

export default function AppLayout() {
    return (
        <>
            <AppBody>
                <Outlet />
                <CinemaFooter />
            </AppBody>
            <ThemeCss />
            <CustomCss />
        </>
    );
}

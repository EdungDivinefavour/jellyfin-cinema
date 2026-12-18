import AppSettingsAlt from '@mui/icons-material/AppSettingsAlt';
import Cast from '@mui/icons-material/Cast';
import Close from '@mui/icons-material/Close';
import DnsIcon from '@mui/icons-material/Dns';
import Download from '@mui/icons-material/Download';
import Edit from '@mui/icons-material/Edit';
import Groups from '@mui/icons-material/Groups';
import Logout from '@mui/icons-material/Logout';
import PhonelinkLock from '@mui/icons-material/PhonelinkLock';
import Settings from '@mui/icons-material/Settings';
import Storage from '@mui/icons-material/Storage';
import { SyncPlayUserAccessType } from '@jellyfin/sdk/lib/generated-client/models/sync-play-user-access-type';
import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu, { MenuProps } from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import React, { FC, useCallback } from 'react';
import { Link } from 'react-router-dom';

import { appHost } from 'components/apphost';
import { pluginManager } from 'components/pluginManager';
import { AppFeature } from 'constants/appFeature';
import { PluginType } from 'constants/pluginType';
import { useApi } from 'hooks/useApi';
import { useQuickConnectEnabled } from 'hooks/useQuickConnect';
import globalize from 'lib/globalize';
import groupSelectionMenu from 'plugins/syncPlay/ui/groupSelectionMenu';
import shell from 'scripts/shell';
import Dashboard from 'utils/dashboard';

export const ID = 'app-user-menu';

interface AppUserMenuProps extends MenuProps {
    onMenuClose: () => void
}

const AppUserMenu: FC<AppUserMenuProps> = ({
    anchorEl,
    open,
    onMenuClose
}) => {
    const { user } = useApi();
    const { data: isQuickConnectEnabled } = useQuickConnectEnabled();

    const onDownloadManagerClick = useCallback(() => {
        shell.openDownloadManager();
        onMenuClose();
    }, [ onMenuClose ]);

    const onClientSettingsClick = useCallback(() => {
        shell.openClientSettings();
        onMenuClose();
    }, [ onMenuClose ]);

    const onExitAppClick = useCallback(() => {
        appHost.exit();
        onMenuClose();
    }, [ onMenuClose ]);

    const onLogoutClick = useCallback(() => {
        Dashboard.logout();
        onMenuClose();
    }, [ onMenuClose ]);

    const onSwitchProfileClick = useCallback(() => {
        onMenuClose();
        Dashboard.logout();
    }, [ onMenuClose ]);

    const onSelectServerClick = useCallback(() => {
        Dashboard.selectServer();
        onMenuClose();
    }, [ onMenuClose ]);

    const onCastClick = useCallback((event: React.MouseEvent<HTMLElement>) => {
        const btn = event.currentTarget;
        onMenuClose();
        void import('components/playback/playerSelectionMenu').then((playerSelectionMenu) => {
            playerSelectionMenu.show(btn);
        });
    }, [ onMenuClose ]);

    const onSyncPlayClick = useCallback((event: React.MouseEvent<HTMLElement>) => {
        groupSelectionMenu.show(event.currentTarget);
        onMenuClose();
    }, [ onMenuClose ]);

    const showSyncPlay = pluginManager.ofType(PluginType.SyncPlay).length > 0
        && user?.Policy?.SyncPlayAccess !== SyncPlayUserAccessType.None;

    const showSecondary = !!(
        user?.Policy?.IsAdministrator
        || isQuickConnectEnabled
        || appHost.supports(AppFeature.MultiServer)
        || appHost.supports(AppFeature.DownloadManagement)
        || appHost.supports(AppFeature.ClientSettings)
        || appHost.supports(AppFeature.ExitMenu)
    );

    return (
        <Menu
            className='cinema-user-menu'
            anchorEl={anchorEl}
            anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'right'
            }}
            transformOrigin={{
                vertical: 'top',
                horizontal: 'right'
            }}
            id={ID}
            keepMounted
            open={open}
            onClose={onMenuClose}
            slotProps={{
                paper: {
                    className: 'cinema-user-menu__paper'
                }
            }}
        >
            <MenuItem onClick={onSwitchProfileClick}>
                <ListItemText>Switch profile</ListItemText>
            </MenuItem>
            <MenuItem
                component={Link}
                to='/mypreferencesmenu'
                onClick={onMenuClose}
            >
                <ListItemIcon>
                    <Settings />
                </ListItemIcon>
                <ListItemText>
                    {globalize.translate('Settings')}
                </ListItemText>
            </MenuItem>
            <MenuItem onClick={onCastClick}>
                <ListItemIcon>
                    <Cast />
                </ListItemIcon>
                <ListItemText>
                    {globalize.translate('ButtonCast')}
                </ListItemText>
            </MenuItem>
            {showSyncPlay && (
                <MenuItem onClick={onSyncPlayClick}>
                    <ListItemIcon>
                        <Groups />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ButtonSyncPlay')}
                    </ListItemText>
                </MenuItem>
            )}
            {user?.Policy?.IsAdministrator && (
                <MenuItem
                    component={Link}
                    to='/dashboard'
                    onClick={onMenuClose}
                >
                    <ListItemIcon>
                        <DnsIcon />
                    </ListItemIcon>
                    <ListItemText primary='Dashboard' />
                </MenuItem>
            )}
            <MenuItem onClick={onLogoutClick}>
                <ListItemIcon>
                    <Logout />
                </ListItemIcon>
                <ListItemText>
                    Sign out
                </ListItemText>
            </MenuItem>

            {showSecondary && <Divider />}

            {user?.Policy?.IsAdministrator && (
                <MenuItem
                    className='cinema-user-menu__secondary'
                    component={Link}
                    to='/metadata'
                    onClick={onMenuClose}
                >
                    <ListItemIcon>
                        <Edit />
                    </ListItemIcon>
                    <ListItemText primary={globalize.translate('ManageMetadata')} />
                </MenuItem>
            )}
            {isQuickConnectEnabled && (
                <MenuItem
                    className='cinema-user-menu__secondary'
                    component={Link}
                    to='/quickconnect'
                    onClick={onMenuClose}
                >
                    <ListItemIcon>
                        <PhonelinkLock />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('QuickConnect')}
                    </ListItemText>
                </MenuItem>
            )}
            {appHost.supports(AppFeature.MultiServer) && (
                <MenuItem
                    className='cinema-user-menu__secondary'
                    onClick={onSelectServerClick}
                >
                    <ListItemIcon>
                        <Storage />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('SelectServer')}
                    </ListItemText>
                </MenuItem>
            )}
            {appHost.supports(AppFeature.DownloadManagement) && (
                <MenuItem
                    className='cinema-user-menu__secondary'
                    onClick={onDownloadManagerClick}
                >
                    <ListItemIcon>
                        <Download />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('DownloadManager')}
                    </ListItemText>
                </MenuItem>
            )}
            {appHost.supports(AppFeature.ClientSettings) && (
                <MenuItem
                    className='cinema-user-menu__secondary'
                    onClick={onClientSettingsClick}
                >
                    <ListItemIcon>
                        <AppSettingsAlt />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ClientSettings')}
                    </ListItemText>
                </MenuItem>
            )}
            {appHost.supports(AppFeature.ExitMenu) && (
                <MenuItem
                    className='cinema-user-menu__secondary'
                    onClick={onExitAppClick}
                >
                    <ListItemIcon>
                        <Close />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ButtonExitApp')}
                    </ListItemText>
                </MenuItem>
            )}
        </Menu>
    );
};

export default AppUserMenu;

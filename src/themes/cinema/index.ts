import type { ColorSystemOptions } from '@mui/material/styles';
import merge from 'lodash-es/merge';

import { DEFAULT_COLOR_SCHEME } from '../_base/theme';

/** Cinema — cinematic black and signature red. */
const theme = merge<ColorSystemOptions, ColorSystemOptions, ColorSystemOptions>(
    {},
    DEFAULT_COLOR_SCHEME,
    {
        palette: {
            primary: {
                main: '#E50914',
                dark: '#B20710',
                light: '#F40612',
                contrastText: '#ffffff'
            },
            secondary: {
                main: '#E50914',
                contrastText: '#ffffff'
            },
            background: {
                default: '#000000',
                paper: '#141414'
            },
            AppBar: {
                defaultBg: '#141414'
            },
            SnackbarContent: {
                bg: '#141414',
                color: 'rgba(255, 255, 255, 0.87)'
            }
        }
    }
);

export default theme;

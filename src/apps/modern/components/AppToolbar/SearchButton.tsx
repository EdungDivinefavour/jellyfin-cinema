import React, {
    type ChangeEvent,
    type FC,
    type FormEvent,
    type KeyboardEvent,
    useCallback,
    useEffect,
    useRef,
    useState
} from 'react';
import {
    Link,
    URLSearchParamsInit,
    createSearchParams,
    useLocation,
    useNavigate,
    useSearchParams
} from 'react-router-dom';
import SearchIcon from '@mui/icons-material/Search';
import IconButton from '@mui/material/IconButton';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useDebounceValue } from 'usehooks-ts';

import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';

const SEARCH_PLACEHOLDER = 'Search titles, people, genres';

const getUrlParams = (searchParams: URLSearchParams, query?: string) => {
    const parentId =
        searchParams.get('parentId') || searchParams.get('topParentId');
    const collectionType = searchParams.get('collectionType');
    const params: URLSearchParamsInit = {};

    if (parentId) {
        params.parentId = parentId;
    }

    if (collectionType) {
        params.collectionType = collectionType;
    }

    if (query) {
        params.query = query;
    }

    return params;
};

const SearchButton: FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const inputRef = useRef<HTMLInputElement>(null);
    const lastSent = useRef(searchParams.get('query') || '');
    const suppressSearchNav = useRef(false);
    const isDesktop = useMediaQuery('(min-width: 960px)');
    const canExpand = isDesktop && !layoutManager.tv;

    const isSearchPath = location.pathname === '/search';
    const urlQuery = searchParams.get('query') || '';
    const [open, setOpen] = useState(isSearchPath && canExpand);
    const [value, setValue] = useState(urlQuery);
    const [debounced] = useDebounceValue(value, 250);

    const searchLink = {
        pathname: '/search',
        search: `?${createSearchParams(getUrlParams(searchParams))}`
    };

    useEffect(() => {
        if (canExpand && isSearchPath) {
            suppressSearchNav.current = false;
            setOpen(true);
        } else if (!isSearchPath) {
            suppressSearchNav.current = true;
            setOpen(false);
            setValue('');
            lastSent.current = debounced.trim();
            inputRef.current?.blur();
        }
        if (isSearchPath && urlQuery !== value && document.activeElement !== inputRef.current) {
            setValue(urlQuery);
            lastSent.current = urlQuery;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only sync from the URL, not local typing
    }, [canExpand, isSearchPath, urlQuery]);

    useEffect(() => {
        if (!canExpand) return;
        const q = debounced.trim();
        if (suppressSearchNav.current) {
            lastSent.current = q;
            return;
        }
        if (q === lastSent.current) return;
        if (!q) {
            lastSent.current = '';
            if (isSearchPath && searchParams.get('query')) {
                const next = createSearchParams(getUrlParams(searchParams));
                setSearchParams(next, { replace: true });
            }
            return;
        }
        lastSent.current = q;
        const params = createSearchParams(getUrlParams(searchParams, q));
        if (isSearchPath) {
            setSearchParams(params, { replace: true });
        } else {
            navigate({ pathname: '/search', search: `?${params}` });
        }
    }, [canExpand, debounced, isSearchPath, navigate, searchParams, setSearchParams]);

    const openField = useCallback(() => {
        suppressSearchNav.current = false;
        setOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
    }, []);

    const collapseIfEmpty = useCallback(() => {
        if (value.trim()) return;
        if (isSearchPath && urlQuery) return;
        setOpen(false);
    }, [isSearchPath, urlQuery, value]);

    const onIconClick = useCallback(() => {
        if (!open) openField();
        else inputRef.current?.focus();
    }, [open, openField]);

    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        suppressSearchNav.current = false;
        setValue(e.target.value);
        if (!open) setOpen(true);
    }, [open]);

    const onKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') {
            if (!value.trim()) {
                setOpen(false);
                inputRef.current?.blur();
            }
        }
    }, [value]);

    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        const q = value.trim();
        if (!q) return;
        lastSent.current = q;
        const params = createSearchParams(getUrlParams(searchParams, q));
        if (isSearchPath) {
            setSearchParams(params, { replace: true });
        } else {
            navigate({ pathname: '/search', search: `?${params}` });
        }
    }, [isSearchPath, navigate, searchParams, setSearchParams, value]);

    if (!canExpand) {
        return (
            <IconButton
                className='cinema-header-search'
                size='large'
                aria-label={globalize.translate('Search')}
                color='inherit'
                component={Link}
                to={searchLink}
            >
                <SearchIcon />
            </IconButton>
        );
    }

    return (
        <form
            className={`cinema-header-search${open || isSearchPath ? ' is-open' : ''}`}
            role='search'
            onSubmit={onSubmit}
        >
            <IconButton
                size='large'
                aria-label={globalize.translate('Search')}
                color='inherit'
                type='button'
                onClick={onIconClick}
            >
                <SearchIcon />
            </IconButton>
            <input
                ref={inputRef}
                className='cinema-header-search-input'
                type='search'
                placeholder={SEARCH_PLACEHOLDER}
                autoComplete='off'
                value={value}
                onChange={onChange}
                onKeyDown={onKeyDown}
                onBlur={collapseIfEmpty}
                aria-label={globalize.translate('Search')}
            />
        </form>
    );
};

export default SearchButton;

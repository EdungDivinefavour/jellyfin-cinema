import React, { type FC } from 'react';

interface CinemaWordmarkProps {
    large?: boolean
    className?: string
}

const CinemaWordmark: FC<CinemaWordmarkProps> = ({ large = false, className }) => {
    const classes = ['cinema-wordmark', large ? 'cinema-wordmark--lg' : '', className].filter(Boolean).join(' ');

    return (
        <span className={classes}>
            <svg viewBox='0 0 24 24' fill='none' aria-hidden='true'>
                <path
                    d='M12 2c.5 2.6 1.4 4.6 3.1 6.6 1.5 1.8 2.8 3.4 2.8 5.5A5.9 5.9 0 0 1 12 20a5.9 5.9 0 0 1-5.9-5.9c0-2.1 1.3-3.7 2.8-5.5C10.6 6.6 11.5 4.6 12 2Z'
                    fill='#E50914'
                />
                <path
                    d='M12 9.4c.25 1.4.8 2.4 1.75 3.5.75.85 1.35 1.55 1.35 2.5A3.1 3.1 0 0 1 12 18.5a3.1 3.1 0 0 1-3.1-3.1c0-.95.6-1.65 1.35-2.5.95-1.1 1.5-2.1 1.75-3.5Z'
                    fill='#ffffff'
                    opacity='.3'
                />
            </svg>
            Jellyfin
        </span>
    );
};

export default CinemaWordmark;

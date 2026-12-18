import Dashboard from 'utils/dashboard';

export const CINEMA_FOOTER_HTML = `
<footer class="cinema-footer">
  <a class="cinema-footer__wordmark" href="#/home" aria-label="Jellyfin">Jellyfin</a>
  <nav aria-label="Footer">
    <a href="https://jellyfin.org/docs/general/quick-start" target="_blank" rel="noreferrer">Help</a>
    <a href="#/dashboard" class="cinema-footer__dashboard hide">Dashboard</a>
    <button type="button" class="cinema-footer__signout">Sign out</button>
  </nav>
  <p>Jellyfin private cinema</p>
</footer>
`;

export function bindCinemaFooter(root: ParentNode, isAdmin?: boolean) {
    root.querySelectorAll<HTMLElement>('.cinema-footer').forEach(footer => {
        if (footer.dataset.cinemaBound === 'true') return;
        footer.dataset.cinemaBound = 'true';
        footer.querySelectorAll('.cinema-footer__dashboard').forEach(link => {
            link.classList.toggle('hide', !isAdmin);
        });
        footer.querySelector('.cinema-footer__signout')?.addEventListener('click', event => {
            event.preventDefault();
            Dashboard.logout();
        });
    });
}

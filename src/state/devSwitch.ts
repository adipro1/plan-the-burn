/**
 * The menu that starts any chapter. `?dev` at the end of the address switches it on in this
 * browser and `?dev=off` switches it off. The file for itch.io does not have it at all.
 */
const KEY = 'field-to-orbit/dev';

export function isDev(): boolean {
  const wish = new URLSearchParams(window.location.search).get('dev');
  try {
    if (wish === 'off') localStorage.removeItem(KEY);
    else if (wish !== null) localStorage.setItem(KEY, '1');
    return localStorage.getItem(KEY) !== null;
  } catch {
    return wish !== null && wish !== 'off';
  }
}

export function hideDev(): void {
  const address = new URL(window.location.href);
  address.searchParams.set('dev', 'off');
  window.location.replace(address);
}

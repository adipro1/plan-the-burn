/** What the browser remembers between visits. Raise the version when its shape changes. */
export interface Save {
  readonly version: 1;
  /** The player's name for their agency, or null before it has one. */
  readonly agency: string | null;
}

export const EMPTY_SAVE: Save = { version: 1, agency: null };
export const LONGEST_NAME = 28;

/** Tidies a name the player typed. Null when nothing readable is left. */
export function cleanName(typed: string): string | null {
  const tidy = typed.replace(/[\p{C}\s]+/gu, ' ').trim();
  // Cut between characters, never through the middle of one.
  const short = [...tidy].slice(0, LONGEST_NAME).join('').trim();
  return short === '' ? null : short;
}

/** Reads a stored save. Anything missing, broken or unknown becomes an empty save. */
export function readSave(stored: string | null): Save {
  if (!stored) return EMPTY_SAVE;
  try {
    const data: unknown = JSON.parse(stored);
    if (typeof data !== 'object' || data === null) return EMPTY_SAVE;
    if (!('version' in data) || data.version !== 1) return EMPTY_SAVE;
    const agency = 'agency' in data && typeof data.agency === 'string' ? data.agency : '';
    return { version: 1, agency: cleanName(agency) };
  } catch {
    return EMPTY_SAVE;
  }
}

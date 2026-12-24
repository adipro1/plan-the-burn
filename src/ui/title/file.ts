import { NEW_NAME } from '../../text/land.ts';

const plain = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, '-')
    .replaceAll(/^-|-$/g, '');

/** Hands a game to the player as a file. */
export function saveFile(name: string | null, text: string): void {
  const address = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = address;
  link.download = `${[plain(NEW_NAME), plain(name ?? '')].filter(Boolean).join('-')}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 10_000);
}

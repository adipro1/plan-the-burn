/**
 * Puts a text on the clipboard and says whether that worked. Inside another page, as on itch.io, the
 * browser may refuse the direct way. The old way, copying what is marked, still works there.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    field.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(field);
    field.select();
    // oxlint-disable-next-line typescript/no-deprecated -- the only way left inside another page
    const done = document.execCommand('copy');
    field.remove();
    return done;
  }
}

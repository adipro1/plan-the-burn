/**
 * Unpacks a file, unless that has happened on the way: some servers, such as the one of itch.io,
 * see that a file is zipped and let the browser unpack it before the game gets it.
 */
export async function unzip(data: ArrayBuffer): Promise<ArrayBuffer> {
  const [first, second] = new Uint8Array(data);
  // Every zipped file of this kind starts with these two numbers.
  if (first !== 0x1f || second !== 0x8b) return data;
  const open = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(open).arrayBuffer();
}

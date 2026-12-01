import { createHash } from 'node:crypto';
import { MAX_COMMAND_OUTPUT_BYTES } from './git.mjs';

export const imageMarker = '<meta name="snapshot-images" content="1">';
export const MAX_SNAPSHOT_IMAGE_BYTES = MAX_COMMAND_OUTPUT_BYTES;
export const imageFilePattern = /^[a-f0-9]{64}\.(?:png|jpg|webp|gif)$/;

const formats = [
  ['png', 'image/png', data => data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))],
  ['jpg', 'image/jpeg', data => data.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))],
  ['webp', 'image/webp', data => data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP'],
  ['gif', 'image/gif', data => /^GIF8[79]a$/.test(data.toString('ascii', 0, 6))],
];

export function snapshotImage(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('Expected raster image bytes');
  if (bytes.byteLength > MAX_SNAPSHOT_IMAGE_BYTES) {
    throw new RangeError('Snapshot images must be 32 MiB or smaller for GitHub Pages');
  }
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const format = formats.find(([, , matches]) => matches(data));
  if (!format) throw new TypeError('Expected PNG, JPEG, WebP or GIF image bytes');
  const [extension, mediaType] = format;
  const digest = createHash('sha256').update(data).digest('hex');
  return { file: `${digest}.${extension}`, mediaType };
}

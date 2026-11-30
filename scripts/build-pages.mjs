import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { command } from '../src/git.mjs';
import { branchPattern, parseSnapshot, snapshotPath } from '../src/snapshot.mjs';
import { snapshotImage } from '../src/snapshot-images.mjs';
import { renderHome, renderSnapshot } from './render-pages.mjs';

const output = resolve(process.argv[2] ?? '_site');
const git = async (...args) => (await command('git', args)).trim();
const remotePrefix = 'refs/remotes/snapshot-branches/';
await git('fetch', '--prune', '--no-tags', 'origin', `+refs/heads/snapshots/*:${remotePrefix}*`);
const refs = await git('for-each-ref', '--format=%(objectname) %(refname)', remotePrefix);

await mkdir(output);
await writeFile(join(output, 'index.html'), renderHome());
for (const line of refs.split('\n').filter(Boolean)) {
  const [commit, ref] = line.split(' ');
  const branch = `snapshots/${ref.slice(remotePrefix.length)}`;
  if (!branchPattern.test(branch)) continue;
  const data = parseSnapshot(await git('show', `${commit}:snapshot.json`), branch);
  const directory = join(output, snapshotPath(branch));
  await mkdir(directory, { recursive: true });
  const images = new Set(data.images?.map(({ file }) => file));
  if (images.size) await mkdir(join(directory, 'assets'));
  for (const file of images) {
    const data = await command('git', ['show', `${commit}:assets/${file}`], { encoding: 'buffer' });
    if (snapshotImage(data).file !== file) throw new Error(`Invalid image asset ${file} on ${branch}`);
    await writeFile(join(directory, 'assets', file), data);
  }
  await writeFile(join(directory, 'index.html'), renderSnapshot(data, commit));
  console.log(`${branch} ${commit}`);
}

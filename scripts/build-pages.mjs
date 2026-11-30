import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { command } from '../src/git.mjs';
import { branchPattern, commitMarker, parseSnapshot, snapshotPath } from '../src/snapshot.mjs';

const escapeHtml = text => text.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

function page(title, body, metadata = '') {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${metadata}
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light dark; font: 100%/1.65 system-ui, sans-serif; }
    main { max-width: 48rem; margin: 3rem auto; padding: 0 1.25rem; }
    .message { margin-block: 1rem; padding: 1rem; border: 1px solid currentColor; border-radius: .5rem; }
    .message p { margin: .3rem 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  </style>
</head>
<body><main>${body}</main></body>
</html>
`;
}

function renderSnapshot(data, commit) {
  const messages = data.messages.map(({ role, text }) => `
    <section class="message">
      <strong>${role === 'user' ? '用户' : '助手'}</strong>
      <p>${escapeHtml(text)}</p>
    </section>`).join('');
  return page(data.title, `<h1>${escapeHtml(data.title)}</h1>
    <p>快照创建于 <time datetime="${data.createdAt}">${data.createdAt}</time></p>${messages}`, commitMarker(commit));
}

const output = resolve(process.argv[2] ?? '_site');
const git = async (...args) => (await command('git', args)).trim();
const remotePrefix = 'refs/remotes/snapshot-branches/';
await git('fetch', '--prune', '--no-tags', 'origin', `+refs/heads/snapshots/*:${remotePrefix}*`);
const refs = await git('for-each-ref', '--format=%(objectname) %(refname)', remotePrefix);

await mkdir(output);
await writeFile(join(output, 'index.html'), page('对话快照', '<h1>对话快照</h1><p>使用分享链接打开一份对话快照。</p>'));
for (const line of refs.split('\n').filter(Boolean)) {
  const [commit, ref] = line.split(' ');
  const branch = `snapshots/${ref.slice(remotePrefix.length)}`;
  if (!branchPattern.test(branch)) continue;
  const data = parseSnapshot(await git('show', `${commit}:snapshot.json`), branch);
  const directory = join(output, snapshotPath(branch));
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'index.html'), renderSnapshot(data, commit));
  console.log(`${branch} ${commit}`);
}

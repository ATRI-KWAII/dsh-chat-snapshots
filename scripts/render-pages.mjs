import MarkdownIt from 'markdown-it';
import { commitMarker, fileChangesMarker, summaryMarker } from '../src/snapshot.mjs';
import { imageFilePattern, imageMarker } from '../src/snapshot-images.mjs';

const markdown = new MarkdownIt({ html: false, breaks: true });
const escapeHtml = markdown.utils.escapeHtml;
const createdAtFormat = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC',
});

const validateLink = markdown.validateLink;
markdown.validateLink = url => /^(?:https?:\/\/|mailto:)/i.test(url) && validateLink(url);
// Keep image references readable without fetching their URLs.
markdown.renderer.rules.image = (tokens, index, options, env, renderer) => {
  const token = tokens[index];
  const url = token.attrGet('src');
  const label = renderer.renderInlineAsText(token.children, options, env);
  return escapeHtml(label ? `${label} (${url})` : url);
};
markdown.renderer.rules.table_open = () => '<div class="table-scroll" role="region" aria-label="表格" tabindex="0"><table>\n';
markdown.renderer.rules.table_close = () => '</table></div>\n';
for (const rule of ['heading_open', 'heading_close']) {
  markdown.renderer.rules[rule] = (tokens, index, options, _env, renderer) => {
    const token = tokens[index];
    token.tag = `h${Math.min(Number(token.tag.slice(1)) + 1, 6)}`;
    return renderer.renderToken(tokens, index, options);
  };
}

const style = `
  :root {
    color-scheme: light dark;
    --canvas: #f8faf9; --bar: #f1f5f3; --rule: #cedbd6;
    --ink: #192923;
    font: 100%/1.75 system-ui, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
    text-size-adjust: 100%;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --canvas: #181c1b; --bar: #222826; --rule: #394640;
      --ink: #e9efeb;
    }
  }
  :root.snapshot-page {
    color-scheme: dark;
    --canvas: #191a1c; --bar: #26272a; --paper: #21242a;
    --ink: #edf0f4; --muted: #a8b0bd; --rule: #363a42;
    --accent: #9ccaff; --user: #122d47; --user-rule: #274866;
    font: 100%/1.72 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif;
    scrollbar-width: thin; scrollbar-color: #5d6672 var(--canvas);
  }
  *, *::before, *::after { box-sizing: border-box; }
  body {
    min-height: 100vh; margin: 0; color: var(--ink); background: var(--canvas);
  }
  .reader-width { width: min(46rem, calc(100% - 2.5rem)); margin-inline: auto; }
  .snapshot-bar { position: sticky; top: 0; z-index: 1; background: var(--bar); border-bottom: 1px solid var(--rule); }
  .snapshot-header {
    padding-block: .85rem; display: flex; flex-wrap: wrap; align-items: baseline;
    justify-content: space-between; gap: .15rem 1rem;
  }
  h1 { margin: 0; font-size: 1.125rem; font-weight: 650; line-height: 1.35; overflow-wrap: anywhere; }
  main { padding-block: 1.5rem 4rem; }
  .snapshot-page .snapshot-header {
    width: 100%; min-height: 65px; padding: .5rem 28px; display: grid; align-items: center;
    grid-template-columns: minmax(150px, 1fr) minmax(0, 52.5rem) minmax(150px, 1fr); gap: 24px;
  }
  .snapshot-page h1 { font-size: .9375rem; font-weight: 600; line-height: 1.45; }
  .snapshot-brand {
    display: flex; align-items: center; gap: 9px; width: max-content;
    font-weight: 700; letter-spacing: -.025em; white-space: nowrap;
  }
  .brand-mark {
    width: 24px; height: 24px; display: grid; place-items: center;
    border: 1px solid #49627f; border-radius: 7px; background: #21364d;
  }
  .brand-mark::before {
    content: ''; width: 9px; height: 9px; transform: translateY(-2px) rotate(45deg);
    border-bottom: 2px solid #a8cfff; border-right: 2px solid #a8cfff;
  }
  .snapshot-home {
    grid-column: 3; justify-self: end; display: inline-flex; align-items: center;
    gap: 8px; padding: 5px 10px; border: 1px solid #4a505c; border-radius: 7px;
    color: var(--ink); text-decoration: none; font-size: .8125rem; white-space: nowrap;
  }
  .snapshot-home:hover { background: #ffffff12; }
  .snapshot-home span { color: var(--accent); }
  .snapshot-page :focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
  .snapshot-page main { width: min(52.5rem, calc(100% - 48px)); padding-block: 36px 5rem; }
  .snapshot-footer { margin-top: 28px; padding-top: 16px; border-top: 1px solid var(--rule); }
  .snapshot-meta {
    display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 0;
    color: var(--muted); font-size: .8125rem; line-height: 1.55; font-variant-numeric: tabular-nums;
  }
  .snapshot-summary { margin-block-end: 1.65rem; }
  .snapshot-summary h2 { margin: 0 0 .5rem; font-size: 1.1rem; }
  .snapshot-summary p { margin: .4rem 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .conversation { display: grid; gap: 26px; }
  .message { min-width: 0; overflow-wrap: anywhere; }
  .message-assistant + .message-user { margin-top: 12px; }
  .message-user {
    justify-self: end; max-width: min(100%, 36rem); width: fit-content;
    padding: 13px 18px; color: #eef5ff; background: var(--user);
    border: 1px solid var(--user-rule); border-radius: 16px 16px 5px 16px;
  }
  .message-label {
    position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; white-space: nowrap;
  }
  .prompt { margin: 0; white-space: pre-wrap; }
  .images { margin-top: 1.65rem; }
  .images h2 { margin-block: 0 .6rem; font-size: 1.1rem; }
  .images ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr));
    gap: 1rem; margin: 0; padding: 0; list-style: none; }
  .images a { display: block; color: var(--accent); text-underline-offset: .15em; }
  .images img { display: block; max-width: 100%; max-height: 24rem; border: 1px solid var(--rule); border-radius: .6rem; }
  .prose > :first-child { margin-top: 0; }
  .prose > :last-child { margin-bottom: 0; }
  .prose p, .prose ul, .prose ol, .prose blockquote, .prose pre, .table-scroll { margin-block: 0 1rem; }
  .prose h2, .prose h3, .prose h4, .prose h5, .prose h6 { margin: 1.5em 0 .6em; line-height: 1.35; }
  .prose h2 { font-size: 1.4rem; }
  .prose h3 { font-size: 1.0625rem; }
  .prose h4, .prose h5, .prose h6 { font-size: 1rem; }
  .prose ul, .prose ol { padding-inline-start: 1.5rem; }
  .prose li + li { margin-top: .25rem; }
  .prose blockquote { margin-inline: 0; padding-inline-start: 1rem; color: var(--muted); border-inline-start: 3px solid var(--rule); }
  .prose hr { border: 0; border-top: 1px solid var(--rule); margin-block: 1.5rem; }
  .prose a { color: var(--accent); text-underline-offset: .15em; }
  .prose code {
    border-radius: .25rem; padding: .13em .36em; background: #ffffff12;
    font: .88em/1.65 ui-monospace, Consolas, monospace;
  }
  .prose pre { overflow: auto; padding: 13px 16px; border: 1px solid var(--rule); border-radius: 9px; background: var(--paper); }
  .prose pre code { padding: 0; background: none; }
  .table-scroll { overflow: auto; border: 1px solid var(--rule); border-radius: .6rem; }
  .prose pre, .table-scroll { scrollbar-width: thin; scrollbar-color: #66758a var(--paper); }
  .prose table { width: 100%; border-collapse: collapse; font-size: .92rem; line-height: 1.6; }
  .prose th, .prose td { min-width: 5rem; padding: 8px 12px; text-align: start; vertical-align: top; }
  .prose thead { background: var(--paper); }
  .prose tbody tr { border-top: 1px solid var(--rule); }
  .file-changes { margin-top: 2.5rem; border-top: 1px solid var(--rule); }
  .file-changes h2 { margin: 1rem 0 .75rem; font-size: 1.125rem; }
  .file-changes details { border-bottom: 1px solid var(--rule); padding: .65rem 0; }
  .file-changes summary { cursor: pointer; overflow-wrap: anywhere; }
  .file-changes p { margin: .55rem 0 .25rem; color: var(--muted); font-size: .875rem; }
  .file-changes pre { margin: 0 0 .75rem; padding: .7rem .9rem; overflow: auto;
    background: var(--paper); border-radius: .45rem; font: .875rem/1.5 ui-monospace, Consolas, monospace;
    scrollbar-width: thin; scrollbar-color: #66758a var(--paper); }
  @media (max-width: 68rem) {
    .snapshot-page .snapshot-header { grid-template-columns: max-content minmax(0, 1fr) max-content; }
    .snapshot-page h1 { justify-self: center; text-align: center; }
  }
  @media (max-width: 38rem) {
    .reader-width { width: calc(100% - 2rem); }
    .snapshot-header { padding-block: .65rem; }
  }
  @media (max-width: 36rem) {
    :root.snapshot-page { font-size: 15px; }
    .snapshot-page .snapshot-header { min-height: 52px; gap: 0 12px; padding: 10px 14px; }
    .snapshot-page h1 { grid-column: 1 / -1; grid-row: 2; justify-self: start; margin-top: 8px; text-align: start; }
    .snapshot-home { grid-row: 1; padding: 4px 7px; }
    .snapshot-page main { width: calc(100% - 32px); padding-top: 23px; }
    .conversation { gap: 20px; }
    .message-assistant + .message-user { margin-top: 9px; }
    .message-user { max-width: 94%; padding: 10px 13px; }
    .prose pre { padding: 10px 11px; }
  }
`;

function page(title, header, body, { metadata = '', snapshot = false } = {}) {
  return `<!doctype html>
<html lang="zh-CN"${snapshot ? ' class="snapshot-page"' : ''}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  ${metadata}
  <title>${escapeHtml(title)}</title>
  <style>${style}</style>
</head>
<body>
  <header class="snapshot-bar"><div class="snapshot-header reader-width">${header}</div></header>
  <main class="reader-width">${body}</main>
</body>
</html>
`;
}

export function renderHome() {
  return page('对话快照', '<h1>对话快照</h1>', '<p>使用分享链接打开一份对话快照。</p>');
}

function renderChanges(changes) {
  if (!changes.length) return '';
  const files = changes.map(({ path, patches }) => {
    const content = patches.map(({ turn, source, text, operation, coarse }) => {
      const origin = source === 'workspace' ? '逐轮差异' : '历史文件编辑';
      const action = operation === 'create' ? ' · 新建' : operation === 'delete' ? ' · 已删除' : '';
      const label = `第 ${turn} 轮 · ${origin}${action}${coarse ? ' · 整段替换' : ''}`;
      return `<p>${label}</p>${text
        ? `<pre tabindex="0"><code class="language-diff">${escapeHtml(text)}</code></pre>`
        : '<p>没有文本行差异。</p>'}`;
    }).join('\n');
    return `<details><summary><code>${escapeHtml(path)}</code></summary>${content}</details>`;
  }).join('\n');
  return `<section class="file-changes" aria-labelledby="changed-files"><h2 id="changed-files">改动文件</h2>${files}</section>`;
}

export function renderSnapshot({ title, createdAt, messages, images = [], changes = [], summary = [] }, commit) {
  const time = createdAtFormat.format(new Date(createdAt));
  const sections = summary.map(({ text }) => `<p>${escapeHtml(text)}</p>`).join('');
  const overview = sections ? `<section class="snapshot-summary"><h2>分享摘要</h2>${sections}</section>` : '';
  const metadata = [commitMarker(commit)];
  if (changes.length) metadata.push(fileChangesMarker);
  if (summary.length) metadata.push(summaryMarker);
  const conversation = messages.map(({ role, text }) => {
    const [label, content] = role === 'user'
      ? ['用户', `<p class="prompt">${escapeHtml(text)}</p>`]
      : ['助手', `<div class="prose">${markdown.render(text)}</div>`];
    return `<article class="message message-${role}">
      <header class="message-label">${label}</header>
      ${content}
    </article>`;
  }).join('\n');
  const gallery = images.filter(({ file }) => imageFilePattern.test(file)).map(({ role, file }) => {
    const label = role === 'user' ? '用户图片' : '助手图片';
    const url = `assets/${file}`;
    return `<li><a href="${url}"><img src="${url}" alt="" loading="lazy">${label}</a></li>`;
  }).join('\n');
  if (gallery) metadata.push(imageMarker);
  return page(title, `
      <div class="snapshot-brand"><span class="brand-mark" aria-hidden="true"></span>DeepSeek-Void</div>
      <h1>${escapeHtml(title)}</h1>
      <a class="snapshot-home" href="https://github.com/ATRI-KWAII" target="_blank" rel="noopener noreferrer">go to userHome <span aria-hidden="true">↗</span></a>`,
    `${overview}
    ${conversation ? `<section class="conversation" aria-label="对话正文">${conversation}</section>` : ''}
    ${gallery ? `<section class="images"><h2>图片</h2><ul>${gallery}</ul></section>` : ''}
    ${renderChanges(changes)}
    <footer class="snapshot-footer"><p class="snapshot-meta">
      <span>快照创建于 <time datetime="${escapeHtml(createdAt)}">${time} UTC</time></span>
      <span>${messages.length} 条消息</span>
    </p></footer>`, { metadata: metadata.join('\n'), snapshot: true });
}

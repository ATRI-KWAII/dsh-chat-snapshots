import MarkdownIt from 'markdown-it';
import { commitMarker } from '../src/snapshot.mjs';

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
    --canvas: #f3f5fa; --glow: #e4eaff; --surface: #fff; --rule: #dce3ef;
    --ink: #172239; --muted: #55647d; --accent: #364cae; --accent-dot: #6175d4;
    --user: #eaf0ff; --user-rule: #d5dff9; --code: #f0f3fa; --table: #edf1f8;
    font: 100%/1.75 system-ui, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
    text-size-adjust: 100%;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --canvas: #0e1421; --glow: #1b294d; --surface: #151e2e; --rule: #2b3850;
      --ink: #e8eef9; --muted: #a8b7cf; --accent: #adbdff; --accent-dot: #94aaff;
      --user: #1c2a47; --user-rule: #33466d; --code: #0e1625; --table: #1e2a3e;
    }
  }
  *, *::before, *::after { box-sizing: border-box; }
  body {
    min-height: 100vh; margin: 0; color: var(--ink);
    background: radial-gradient(ellipse 55rem 30rem at 45% -10rem, var(--glow), transparent), var(--canvas);
  }
  main { width: min(54rem, calc(100% - 3rem)); margin-inline: auto; padding-block: clamp(2rem, 8vw, 5rem); }
  .snapshot-header { border-bottom: 1px solid var(--rule); padding-bottom: 1.6rem; margin-bottom: 2rem; }
  .snapshot-header::before {
    content: ''; display: block; width: 2rem; height: .2rem; margin-bottom: 1rem;
    border-radius: .2rem; background: var(--accent-dot);
  }
  h1 { margin: 0; font-size: clamp(2rem, 5.5vw, 3rem); line-height: 1.2; letter-spacing: -.035em; overflow-wrap: anywhere; }
  .snapshot-meta {
    display: flex; flex-wrap: wrap; align-items: baseline; gap: .2rem 1.25rem;
    margin: .95rem 0 0; color: var(--muted); font-size: .875rem; font-variant-numeric: tabular-nums;
  }
  .conversation { display: grid; gap: 1.1rem; }
  .message {
    min-width: 0; padding: clamp(1rem, 3.5vw, 1.75rem); background: var(--surface);
    border: 1px solid var(--rule); border-radius: 1rem; overflow-wrap: anywhere;
  }
  .message-user {
    justify-self: end; max-width: 100%; width: fit-content; min-width: min(18rem, 100%);
    background: var(--user); border-color: var(--user-rule); border-start-end-radius: .35rem;
  }
  .message-assistant { border-start-start-radius: .35rem; }
  .message-label {
    display: flex; align-items: center; gap: .55rem; margin-bottom: .65rem;
    color: var(--muted); font-size: .8125rem; font-weight: 700;
  }
  .message-label::before {
    content: ''; width: .45rem; height: .45rem; border-radius: 50%; background: var(--accent-dot);
  }
  .message-user .message-label { color: var(--accent); }
  .prompt { margin: 0; white-space: pre-wrap; }
  .prose > :first-child { margin-top: 0; }
  .prose > :last-child { margin-bottom: 0; }
  .prose p, .prose ul, .prose ol, .prose blockquote, .prose pre, .table-scroll { margin-block: 0 1rem; }
  .prose h2, .prose h3, .prose h4, .prose h5, .prose h6 { margin: 1.5em 0 .6em; line-height: 1.35; }
  .prose h2 { font-size: 1.4rem; }
  .prose h3 { font-size: 1.2rem; }
  .prose h4, .prose h5, .prose h6 { font-size: 1rem; }
  .prose ul, .prose ol { padding-inline-start: 1.5rem; }
  .prose li + li { margin-top: .25rem; }
  .prose blockquote { margin-inline: 0; padding-inline-start: 1rem; color: var(--muted); border-inline-start: 3px solid var(--rule); }
  .prose hr { border: 0; border-top: 1px solid var(--rule); margin-block: 1.5rem; }
  .prose a { color: var(--accent); text-underline-offset: .15em; }
  .prose code {
    border-radius: .25rem; padding: .13em .3em; background: var(--code);
    font: .88em/1.65 ui-monospace, Consolas, monospace;
  }
  .prose pre { overflow: auto; padding: .85rem 1rem; border: 1px solid var(--rule); border-radius: .6rem; background: var(--code); }
  .prose pre code { padding: 0; background: none; }
  .table-scroll { overflow: auto; border: 1px solid var(--rule); border-radius: .6rem; }
  .table-scroll:focus-visible { outline: 2px solid var(--accent-dot); outline-offset: 2px; }
  .prose table { width: 100%; border-collapse: collapse; font-size: .92rem; line-height: 1.6; }
  .prose th, .prose td { min-width: 5rem; padding: .62rem .75rem; text-align: start; vertical-align: top; }
  .prose thead { background: var(--table); }
  .prose tbody tr { border-top: 1px solid var(--rule); }
  @media (max-width: 38rem) {
    main { width: calc(100% - 1.5rem); }
    .snapshot-header { margin-bottom: 1.25rem; padding-bottom: 1.15rem; }
    .message { border-radius: .8rem; }
  }
`;

function page(title, body, metadata = '') {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  ${metadata}
  <title>${escapeHtml(title)}</title>
  <style>${style}</style>
</head>
<body><main>${body}</main></body>
</html>
`;
}

export function renderHome() {
  return page('对话快照', '<header class="snapshot-header"><h1>对话快照</h1><p class="snapshot-meta">使用分享链接打开一份对话快照。</p></header>');
}

export function renderSnapshot({ title, createdAt, messages }, commit) {
  const time = createdAtFormat.format(new Date(createdAt));
  const conversation = messages.map(({ role, text }) => {
    const [label, content] = role === 'user'
      ? ['用户', `<p class="prompt">${escapeHtml(text)}</p>`]
      : ['助手', `<div class="prose">${markdown.render(text)}</div>`];
    return `<article class="message message-${role}">
      <header class="message-label">${label}</header>
      ${content}
    </article>`;
  }).join('\n');
  return page(title, `
    <header class="snapshot-header">
      <h1>${escapeHtml(title)}</h1>
      <p class="snapshot-meta"><span>快照创建于 <time datetime="${escapeHtml(createdAt)}">${time} UTC</time></span>
        <span>${messages.length} 条消息</span></p>
    </header>
    <section class="conversation" aria-label="对话正文">${conversation}</section>`, commitMarker(commit));
}

import { createHash } from 'node:crypto';

export const branchPattern = /^snapshots\/[A-Za-z0-9_-]{8}-\d{8}T\d{9}Z-[a-f0-9]{12}$/;
export const commitPattern = /^[a-f0-9]{40}$/;

/** @typedef {{ createdAt: string, title: string, messages: { role: 'user' | 'assistant', text: string }[] }} SnapshotContent */

export function sessionKey(sessionId) {
  if (typeof sessionId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{7,127}$/.test(sessionId)) {
    throw new TypeError('sessionId must be 8–128 letters, digits, underscores or hyphens, starting with a letter or digit');
  }
  return createHash('sha256').update(sessionId).digest('hex');
}

export function timestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
      || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new TypeError('Expected a UTC timestamp in Date.toISOString() format');
  }
  return value;
}

export function compactTimestamp(value) {
  return timestamp(value).replace(/[-:.]/g, '');
}

/** @param {SnapshotContent} content */
export function snapshotContent({ createdAt, title, messages }) {
  timestamp(createdAt);
  if (typeof title !== 'string' || !title.trim() || !Array.isArray(messages) || !messages.length) {
    throw new TypeError('A snapshot requires a title and at least one message');
  }
  return {
    createdAt,
    title,
    messages: Array.from(messages, message => {
      const role = message?.role;
      const text = message?.text;
      if (!['user', 'assistant'].includes(role) || typeof text !== 'string') {
        throw new TypeError('Each message requires a user or assistant role and text');
      }
      return { role, text };
    }),
  };
}

export function parseSnapshot(raw, expectedBranch, key) {
  const data = JSON.parse(raw);
  const branch = data.branch;
  if (data.format !== 1 || typeof branch !== 'string' || !branchPattern.test(branch)
      || (expectedBranch && branch !== expectedBranch)
      || !/^[a-f0-9]{64}$/.test(data.sessionKey) || (key && data.sessionKey !== key)
      || !branch.endsWith(`-${compactTimestamp(data.firstSharedAt)}-${data.sessionKey.slice(0, 12)}`)) {
    throw new Error(`Invalid snapshot identity on ${branch}`);
  }
  return {
    format: data.format,
    sessionKey: data.sessionKey,
    branch,
    firstSharedAt: data.firstSharedAt,
    ...snapshotContent(data),
  };
}

export function snapshotPath(branch) {
  return `sessions/${branch.slice('snapshots/'.length)}/`;
}

export function commitMarker(commit) {
  return `<meta name="snapshot-commit" content="${commit}">`;
}

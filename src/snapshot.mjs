import { createHash } from 'node:crypto';
import { imageFilePattern } from './snapshot-images.mjs';

export const branchPattern = /^snapshots\/[A-Za-z0-9_-]{8}-\d{8}T\d{9}Z-[a-f0-9]{12}$/;
export const commitPattern = /^[a-f0-9]{40}$/;
export const fileChangesMarker = '<meta name="snapshot-file-changes" content="1">';
export const summaryMarker = '<meta name="snapshot-summary" content="1">';

/** @typedef {'user' | 'assistant'} SnapshotRole */
/** @typedef {{ createdAt: string, title: string, messages: { role: SnapshotRole, text: string }[] }} SnapshotText */
/** @typedef {{ turn: number, source: 'workspace' | 'history', text: string, operation?: 'create' | 'delete', coarse?: true }} FilePatch */
/** @typedef {{ path: string, patches: FilePatch[] }} FileChange */
/** @typedef {{ text: string, sources: string[] }} SummarySection */
/** @typedef {SnapshotText & { images?: { role: SnapshotRole, file: string }[], changes?: FileChange[], summary?: SummarySection[] }} SnapshotContent */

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

/** @param {FileChange[] | undefined} changes */
function fileChanges(changes) {
  if (changes === undefined) return [];
  if (!Array.isArray(changes)) throw new TypeError('Expected an array of changed files');
  return Array.from(changes, file => {
    const { path, patches } = file ?? {};
    if (typeof path !== 'string' || !path.trim() || path.includes('\0') || !Array.isArray(patches) || !patches.length) {
      throw new TypeError('Each changed file requires a display path and at least one patch');
    }
    return {
      path,
      patches: Array.from(patches, patch => {
        const { turn, source, text, operation, coarse } = patch ?? {};
        if (!Number.isSafeInteger(turn) || turn < 1 || !['workspace', 'history'].includes(source)
            || typeof text !== 'string' || (operation !== undefined && !['create', 'delete'].includes(operation))
            || (coarse !== undefined && coarse !== true)) {
          throw new TypeError('Each file patch requires a turn, a display source and diff text');
        }
        return { turn, source, text, ...operation ? { operation } : {}, ...coarse ? { coarse } : {} };
      }),
    };
  });
}

export function isSummaryText(text) {
  return typeof text === 'string' && Boolean(text.trim()) && text.length <= 4_000;
}

/** @param {SummarySection[] | undefined} summary */
function summarySections(summary) {
  if (summary === undefined) return [];
  if (!Array.isArray(summary)) throw new TypeError('Expected an array of summary sections');
  return Array.from(summary, section => {
    const { text, sources } = section ?? {};
    if (!isSummaryText(text) || !Array.isArray(sources)
        || !sources.length || Array.from(sources).some(source => typeof source !== 'string' || !/^[a-f0-9]{64}$/.test(source))) {
      throw new TypeError('Each summary section requires text and source fingerprints');
    }
    return { text, sources: [...new Set(sources)] };
  });
}

/** @param {SnapshotContent} content */
export function snapshotContent({ createdAt, title, messages, images = [], changes, summary }) {
  timestamp(createdAt);
  if (typeof title !== 'string' || !title.trim() || !Array.isArray(messages) || !Array.isArray(images)
      || (!messages.length && !images.length)) {
    throw new TypeError('A snapshot requires a title and at least one message or image');
  }
  const files = fileChanges(changes);
  const sections = summarySections(summary);
  const content = {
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
    ...files.length ? { changes: files } : {},
    ...sections.length ? { summary: sections } : {},
  };
  if (images.length) {
    content.images = Array.from(images, image => {
      const { role, file } = image ?? {};
      if (!['user', 'assistant'].includes(role) || typeof file !== 'string' || !imageFilePattern.test(file)) {
        throw new TypeError('Each image requires a user or assistant role and a content-addressed asset name');
      }
      return { role, file };
    });
  }
  return content;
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

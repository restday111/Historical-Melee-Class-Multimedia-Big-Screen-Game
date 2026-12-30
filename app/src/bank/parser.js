/**
 * 题目规范化与多格式文本/JSON 解析器
 */

import { clamp } from '../core/constants.js';

export function makeQuestionId(lessonId, qText) {
  // 轻量确定性 FNV-1a 哈希，无需依赖 crypto，浏览器与 Node 结果一致
  let h = 0x811c9dc5;
  const s = `${lessonId || 'custom'}|${String(qText || '')}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${lessonId || 'custom'}:${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function normalizeQuestion(raw, lessonId = '') {
  if (!raw || typeof raw !== 'object') return null;
  const q = String(
    raw.q != null ? raw.q : (raw.question != null ? raw.question : (raw.title || '')),
  ).trim();
  let opts = raw.opts || raw.options || raw.choices || raw.answers || [];
  if (typeof opts === 'string') opts = opts.split(/\s*[|｜]\s*/);
  if (!Array.isArray(opts)) return null;
  opts = opts.map((o) => String(o == null ? '' : o).trim()).filter((o) => o.length > 0);
  if (!q || opts.length < 2) return null;
  while (opts.length < 4) opts.push('（略）');
  opts = opts.slice(0, 4);

  let a = raw.a != null ? raw.a : (raw.answer != null ? raw.answer : (raw.correct != null ? raw.correct : 0));
  if (typeof a === 'string') {
    const t = a.trim().toUpperCase();
    if ('ABCD'.includes(t) && t.length === 1) a = 'ABCD'.indexOf(t);
    else if (/^[1-4]$/.test(t)) a = Number(t) - 1;
    else {
      const idx = opts.findIndex((o) => o === a.trim());
      a = idx >= 0 ? idx : 0;
    }
  }
  a = clamp(Number(a) || 0, 0, 3);
  const tag = String(raw.tag != null ? raw.tag : (raw.topic || raw.category || '')).trim();
  const exp = String(raw.exp != null ? raw.exp : (raw.explain || raw.analysis || raw.note || '')).trim();
  const qid = raw.qid ? String(raw.qid) : makeQuestionId(lessonId, q);
  return { qid, tag, q, opts, a, exp };
}

export function cleanBankPayload(b, lessonId = '') {
  const items = [];
  const src = Array.isArray(b) ? b : (b && (b.items || b.questions || b.list)) || [];
  for (const r of src) {
    const n = normalizeQuestion(r, lessonId);
    if (n) items.push(n);
  }
  return {
    subject: (b && b.subject) ? String(b.subject).slice(0, 20) : '',
    title: (b && b.title) ? String(b.title).slice(0, 40) : '',
    sub: (b && b.sub) ? String(b.sub).slice(0, 60) : '',
    items,
  };
}

export function ansIndex(s) {
  const t = String(s || '').trim().toUpperCase();
  if (!t) return -1;
  const m = t.match(/[ABCD]/);
  if (m) return 'ABCD'.indexOf(m[0]);
  const n = t.match(/[1-4]/);
  if (n) return Number(n[0]) - 1;
  return -1;
}

export function parsePipe(src, lessonId = '') {
  const out = [];
  String(src || '').replace(/\r/g, '').split('\n').forEach((line) => {
    if (!/[|｜]/.test(line)) return;
    const parts = line.split(/\s*[|｜]\s*/).map((s) => s.trim());
    if (parts.length < 6) return;
    const a = ansIndex(parts[5]);
    if (a < 0) return;
    const q = normalizeQuestion({
      q: parts[0],
      opts: parts.slice(1, 5),
      a,
      exp: parts[6] || '',
      tag: parts[7] || '',
    }, lessonId);
    if (q) out.push(q);
  });
  return out;
}

export function parseBlocks(src, lessonId = '') {
  const text = String(src || '').replace(/\r/g, '').trim();
  if (!text) return [];
  const blocks = text.split(/\n\s*\n+/);
  const out = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    let q = '';
    const opts = [];
    let a = -1;
    let exp = '';
    let tag = '';
    for (const line of lines) {
      let m;
      if ((m = line.match(/^[A-DＡ-Ｄ]\s*[.、．:：)）]\s*(.+)$/))) {
        opts.push(m[1].trim());
      } else if ((m = line.match(/^(?:答案|正确答案|answer)\s*[:：]?\s*(.+)$/i))) {
        a = ansIndex(m[1]);
      } else if ((m = line.match(/^(?:解析|分析|说明|explain|note)\s*[:：]?\s*(.+)$/i))) {
        exp = m[1].trim();
      } else if ((m = line.match(/^(?:标签|分类|知识点|tag|topic)\s*[:：]?\s*(.*)$/i))) {
        tag = (m[1] || '').trim();
      } else if (!q) {
        q = line.replace(/^\s*(?:\d+|[（(]\d+[）)])\s*[.、．)）]?\s*/, '').trim();
      } else {
        exp = exp ? `${exp} ${line}` : line;
      }
    }
    if (q && opts.length >= 2 && a >= 0) {
      const n = normalizeQuestion({ q, opts, a, exp, tag }, lessonId);
      if (n) out.push(n);
    }
  }
  return out;
}

export function parseText(src, lessonId = '') {
  const p = parsePipe(src, lessonId);
  return p.length ? p : parseBlocks(src, lessonId);
}

// Shared validation for local saves, v2–4 files and user-initiated transfers.
const LIMIT = 8 * 1024 * 1024;
const object = (x) => x && typeof x === 'object' && !Array.isArray(x);
const count = (x) => Number.isSafeInteger(x) && x >= 0;
const validId = (x) =>
  typeof x === 'string' && /^[\w.-]{1,160}$/.test(x) && !Object.hasOwn(Object.prototype, x);
const phrasesOK = (a) =>
  Array.isArray(a) &&
  a.length &&
  a.length <= 20 &&
  a.every((p) => typeof p === 'string' && /^[\u3400-\u4dbf\u4e00-\u9fff]+$/.test(p));
function requireData(ok, message = 'Unrecognised or incomplete data') {
  if (!ok) throw new Error(message);
}
function readJSON(source) {
  requireData(source && source.length <= LIMIT);
  return JSON.parse(source, (k, v) => {
    requireData(!['__proto__', 'constructor', 'prototype'].includes(k));
    return v;
  });
}
function verifyProgress(p, phrases) {
  requireData(object(p));
  // Early v2 saves held one revision list. Retain its original fields.
  if (Array.isArray(p.revisionPhrases) && !p.revisionAttempts) {
    p.revisionAttempts = p.revisionPhrases.length ? [{ phrases: p.revisionPhrases.slice() }] : [];
    if (p.completedSections?.includes('revision') && p.revisionAttempts.length) {
      for (const part of ['guided', 'free']) p.completedSections.push('revision-0-' + part);
    }
  }
  const scores = p.sectionScores,
    done = p.completedSections,
    rev = p.revisionAttempts || [];
  requireData(
    object(scores) && Object.entries(SECTION_SCORES).every(([k, max]) => [0, max].includes(scores[k])),
  );
  requireData(Array.isArray(done) && Array.isArray(rev) && new Set(done).size === done.length);
  const ids = ['guided', 'free', 'tingxie'];
  if (Array.isArray(p.revisionPhrases)) ids.push('revision');
  rev.forEach((r, i) => {
    requireData(
      Array.isArray(r?.phrases) && r.phrases.length && r.phrases.every((n) => count(n) && n < phrases.length),
    );
    ids.push('revision-' + i + '-guided', 'revision-' + i + '-free');
    if (done.includes(ids.at(-1))) requireData(done.includes(ids.at(-2)));
  });
  requireData(
    done.every((x) => ids.includes(x)) &&
      (!done.includes('free') || done.includes('guided')) &&
      (!done.includes('tingxie') || done.includes('free')) &&
      (!rev.length || done.includes('tingxie')),
  );
  for (const k of ids.slice(0, 3)) if (scores[k]) requireData(done.includes(k));
  requireData(!scores.bonus || scores.tingxie === 40);
  requireData(object(p.tingxieResults ?? {}));
  for (const [key, results] of Object.entries(p.tingxieResults || {})) {
    requireData(
      /^\d+$/.test(key) &&
        Array.isArray(results) &&
        results.length === phrases[key]?.length &&
        results.every((x) => typeof x === 'boolean'),
    );
  }
}
function validateData(data, local = false) {
  requireData(object(data) && Array.isArray(data.lessons));
  requireData(data.version === undefined || [1, 2, 3, 4].includes(data.version), 'Unsupported version');
  if (!local) requireData(!('pin' in data), 'A shared backup must exclude the PIN.');
  if (local) requireData(typeof data.pin === 'string' && /^\d{4}$/.test(data.pin));
  const seen = new Set();
  for (const l of data.lessons) {
    requireData(object(l) && validId(l.id) && !seen.has(l.id) && typeof l.name === 'string' && l.name.trim());
    seen.add(l.id);
    if (!l.phrases && Array.isArray(l.characters)) l.phrases = l.characters.slice();
    requireData(phrasesOK(l.phrases) && Array.isArray(l.completions));
    for (const k of ['createdAt', 'updatedAt']) if (k in l) requireData(count(l[k]));
    const comps = new Set();
    for (const c of l.completions) {
      requireData(
        validId(c?.id) &&
          !comps.has(c.id) &&
          count(c.date) &&
          count(c.score) &&
          c.score <= 100 &&
          typeof (c.note ?? '') === 'string',
      );
      comps.add(c.id);
    }
    if (l.archivedProgress != null) requireData(Array.isArray(l.archivedProgress));
    if (l.progress != null) verifyProgress(l.progress, l.phrases);
    if (l.attempts != null)
      requireData(
        Array.isArray(l.attempts) &&
          l.attempts.every(
            (a) =>
              count(a?.timestamp) &&
              typeof a.sectionName === 'string' &&
              ['totalChars', 'totalMistakes', 'skipped'].every((k) => count(a[k] ?? 0)),
          ),
      );
    for (const a of l.attempts || [])
      if (a.results != null)
        requireData(
          object(a.results) &&
            Object.values(a.results).every(
              (xs) => Array.isArray(xs) && xs.every((x) => typeof x === 'boolean'),
            ),
        );
    if (typeof l.skipRequest === 'string')
      l.skipRequest = { id: 'legacy', status: l.skipRequest, createdAt: 0 };
    const r = l.skipRequest;
    if (r != null)
      requireData(
        validId(r.id) &&
          ['pending', 'approved'].includes(r.status) &&
          count(r.createdAt) &&
          count(r.approvedAt ?? 0),
      );
    if (l.closedRequests != null)
      requireData(Array.isArray(l.closedRequests) && l.closedRequests.every(validId));
  }
  const s = data.stickers;
  const sticker = (n) => count(n) && n > 0 && n <= STICKER_POOL_SIZE;
  if (s !== undefined || data.version === 4) {
    requireData(object(s) && Array.isArray(s.owned) && s.owned.every(sticker) && Array.isArray(s.history));
    requireData(
      s.history.every((h) => sticker(h?.id) && validId(h.lessonId) && validId(h.compId) && count(h.date)),
    );
    requireData(object(s.claims ?? {}));
    for (const [id, c] of Object.entries(s.claims || {}))
      requireData(sticker(+id) && count(c?.claimedAt) && typeof (c.comment ?? '') === 'string');
  }
  return data;
}
function storageStop(reason) {
  const panel = document.createElement('dialog');
  panel.innerHTML = '<h2>Saving paused</h2><p></p><button>Reload saved data</button>';
  panel.querySelector('p').textContent =
    reason +
    ' Your last stored data was left in place. Check storage space or close other tabs, then reload.';
  panel.querySelector('button').onclick = () => location.reload();
  const recovery = document.createElement('button');
  recovery.textContent = 'Save a private recovery copy';
  recovery.onclick = () => {
    try {
      const bytes = localStorage.getItem('ctutor_data');
      if (bytes === null) return alert('No local copy is accessible.');
      if (confirm('This raw recovery copy can contain the parent PIN. Keep it private and do not share it.'))
        downloadBlob(new Blob([bytes], { type: 'text/plain' }), 'ctutor-private-recovery.txt');
    } catch {
      alert('This browser is blocking access to the local copy.');
    }
  };
  panel.append(recovery);
  panel.oncancel = (e) => e.preventDefault();
  document.body.append(panel);
  panel.showModal();
  throw Error('Storage unavailable');
}
function validateSkip(x, type) {
  requireData(
    object(x) &&
      x.t === type &&
      validId(x.rid) &&
      validId(x.lid) &&
      typeof x.ln === 'string' &&
      x.ln.trim() &&
      phrasesOK(x.ph) &&
      count(x.at),
  );
  return x;
}

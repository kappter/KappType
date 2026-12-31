/* Same-tab, same-origin study handoff. Never contains photos or a student roster. */
(function (root) {
  'use strict';
  const keys = { workspace: 'kappstudy.workspace.v1', typing: 'kappstudy.typing.v1', amalgamate: 'kappstudy.amalgamate.v1' };
  const clean = value => String(value ?? '').trim();
  function collection(label, rows, publicId = '') {
    const title = clean(label);
    if (!title || title.length > 180 || !Array.isArray(rows) || rows.length > 2000) throw new Error('Choose a named collection with at most 2,000 entries.');
    const unique = new Map();
    for (const row of rows) {
      const term = clean(row.term ?? row.Term);
      const definition = clean(row.definition ?? row.Definition);
      const hint = clean(row.hint ?? row.Hint);
      if (!term) continue;
      if (term.length > 180 || definition.length > 2000 || hint.length > 2000) throw new Error('An entry exceeds the study transfer length limit.');
      const key = term.toLowerCase().replace(/\s+/g, ' ');
      if (!unique.has(key)) unique.set(key, {term, definition, hint});
    }
    if (!unique.size) throw new Error('The collection has no terms.');
    return {version: 1, label: title, publicId: clean(publicId), rows: [...unique.values()], createdAt: Date.now()};
  }
  function store(destination, data) {
    if (!keys[destination]) throw new Error('Unknown study destination.');
    const safe = collection(data.label, data.rows, data.publicId);
    const raw = JSON.stringify(safe);
    if (new Blob([raw]).size > 2 * 1024 * 1024) throw new Error('This collection exceeds the 2 MB transfer limit. Split it into smaller sets.');
    sessionStorage.setItem(keys[destination], raw);
    return safe;
  }
  function read(destination) {
    const raw = sessionStorage.getItem(keys[destination]);
    sessionStorage.removeItem(keys[destination]);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data.version !== 1 || !Number.isFinite(data.createdAt) || Date.now() - data.createdAt > 300000 || data.createdAt > Date.now() + 30000) throw new Error('The study handoff expired. Reopen it from the source app.');
    return collection(data.label, data.rows, data.publicId);
  }
  root.KappStudyBridge = { collection, store, read };
})(globalThis);

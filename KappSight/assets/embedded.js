/* Single-file photo CSV: local-only validation and AI prompt construction. */
(function(root, factory) {
  'use strict';
  var api = factory(root.KappSightCore || (typeof require === 'function' ? require('./core.js') : null),
    root.KappSightFocus || (typeof require === 'function' ? require('./focus.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.KappSightEmbedded = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(C, F) {
  'use strict';
  var MAX_BYTES = F.MAX_REPORT, MAX_ROWS = 2000;
  function cell(value) { return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"'; }
  function parse(text) {
    if (typeof text !== 'string' || text.length > MAX_BYTES) throw new Error('Choose a photo CSV smaller than 50 MB.');
    var parsed = C.parseCsv(text);
    if (parsed.error) throw new Error(parsed.error);
    var rows = parsed.rows.filter(function(r) { return r.cells.some(function(v) { return v.trim(); }); });
    var headers = rows.length && rows[0].cells.map(function(v) { return v.trim().toLowerCase(); });
    if (!headers || headers.join(',') !== 'term,photo,aliases,definition,hint' && headers.join(',') !== 'term,photo,aliases,definition')
      throw new Error('Use the headers term,photo,aliases,definition,hint (hint is optional).');
    if (rows.length < 2 || rows.length - 1 > MAX_ROWS) throw new Error('A photo set must have 1–2,000 image rows.');
    var entries = [], manifest = ['term,photo,aliases,definition,hint'], used = new Set();
    rows.slice(1).forEach(function(row, i) {
      if (row.cells.length !== headers.length) throw new Error('Row ' + row.line + ': incorrect number of columns. Quote the image data URL and any fields containing commas.');
      var raw = row.cells[1].trim();
      if (!/^data:image\/(jpeg|png|webp);base64,/i.test(raw)) throw new Error('Row ' + row.line + ': photo must contain embedded JPEG, PNG or WebP bytes; remote links and image tags are not allowed.');
      var photo;
      try { photo = F.embeddedPhoto(raw); }
      catch(error) { throw new Error('Row ' + row.line + ': ' + error.message); }
      var key = photo.mime + ',' + raw.split(',')[1].replace(/\s/g, '');
      if (used.has(key)) throw new Error('Row ' + row.line + ': duplicate embedded image. Use a distinct photo for each row.');
      used.add(key);
      var path = 'photos/image_' + (i + 1) + '.' + photo.extension;
      entries.push({ path: path, name: path.split('/')[1], blob: new Blob([photo.bytes], {type:photo.mime}) });
      manifest.push([row.cells[0], path, row.cells[2], row.cells[3], row.cells[4] || ''].map(cell).join(','));
    });
    return C.validateCsvImport(entries, manifest.join('\r\n'));
  }
  function prompt(topic, count) {
    topic = String(topic || '').trim().slice(0, 200) || 'a topic of my choice';
    count = Math.max(4, Math.min(40, Math.round(Number(count)) || 16));
    return 'Create a KappSight visual identification study set about: ' + topic + '.\n' +
      'Create ' + count + ' distinct, accurate, visually identifiable items, each with a realistic unlabeled photograph or an original realistic generated image. Prefer licensed or original images; do not use private people or student records. No visible answer text or logos. Use a unique, concise term, pipe-separated useful aliases, a brief factual definition, and one helpful non-answer hint per item. Verify that each image depicts its named item and aliases do not conflict.\n\n' +
      'Deliver a DOWNLOADABLE UTF-8 .csv FILE using actual image bytes, not example strings, image links, HTML, or base64 typed from imagination. Use code to read the real JPEG/PNG/WebP file for each image, resize/compress it as appropriate (around 400–600 px, under 5 MB each), encode its bytes with base64, and write the CSV with a standard CSV writer. Use these exact headers:\nterm,photo,aliases,definition,hint\n' +
      'The photo column must contain a quoted complete data URL such as data:image/jpeg;base64,<actual base64 bytes>. Quote/escape CSV fields correctly. Keep the entire file under 50 MB. Verify all images decode and the CSV has ' + count + ' data rows. If you cannot generate or access actual images, tell me what is missing instead of fabricating bytes. Return the actual CSV as a download, not a giant text dump. I will import it with KappSight → Photo CSV.\n' +
      'For public sharing, include only assets I have the right to distribute and never include private class lists or student photos.';
  }
  return {parse:parse, prompt:prompt, MAX_BYTES:MAX_BYTES};
});

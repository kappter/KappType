/* Focus report import and dependency-free local ZIP export. No DOM or network access. */
(function (root, factory) {
  'use strict';
  var api = factory(root.KappSightCore || (typeof require === 'function' ? require('./core.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.KappSightFocus = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';
  var MAX_REPORT = 50 * 1024 * 1024;
  var MAX_PHOTO = 5 * 1024 * 1024;
  var MAX_STUDENTS = 2000;
  var MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  function headerKey(value) { return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function nameFromReport(value) {
    var raw = C.normalizeDisplay(value);
    var comma = raw.indexOf(',');
    if (comma < 1 || /…|\.\.\./.test(raw)) return '';
    var surname = raw.slice(0, comma).trim();
    var first = C.firstToken(raw.slice(comma + 1));
    var name = C.normalizeDisplay(first + ' ' + surname);
    return first && surname && name.length <= 160 ? name : '';
  }

  function embeddedPhoto(value) {
    var raw = String(value || '').trim();
    // The Focus CSV includes HTML wrappers. Parse only an image's quoted src as text.
    // Never create a DOM from untrusted markup, and never fetch a URL.
    if (!/^data:/i.test(raw)) {
      // Focus uses single-quoted src inside an img tag. Allow the double-quoted form too.
      var tags = raw.match(/<img\b[^>]*>/gi) || [];
      if (tags.length !== 1) throw new Error('No single embedded profile photo was found.');
      var sources = Array.from(tags[0].matchAll(/\s+src\s*=\s*(["'])([^"'<>]*)\1/gi));
      if (sources.length !== 1) throw new Error('No single embedded image source was found.');
      raw = sources[0][2];
    }
    var m = raw.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!m) throw new Error('No supported embedded JPEG, PNG, or WebP photo. Remote image links are never loaded.');
    var mime = m[1].toLowerCase(), b64 = m[2].replace(/\s/g, '');
    if (b64.length > Math.ceil(MAX_PHOTO / 3) * 4 || b64.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new Error('Photo is malformed or exceeds 5 MB.');
    var decoded = atob(b64), bytes = Uint8Array.from(decoded, function (c) { return c.charCodeAt(0); });
    if (bytes.length > MAX_PHOTO) throw new Error('Photo exceeds 5 MB.');
    var valid = mime === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 :
      mime === 'image/png' ? bytes.length >= 8 && [137,80,78,71,13,10,26,10].every(function (b, i) { return bytes[i] === b; }) :
      bytes.length >= 12 && String.fromCharCode.apply(null, bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode.apply(null, bytes.slice(8, 12)) === 'WEBP';
    if (!valid) throw new Error('Photo bytes do not match the declared image format.');
    return { bytes: bytes, mime: mime, extension: MIME_EXT[mime] };
  }

  function parseReport(text) {
    if (typeof text !== 'string' || text.length > MAX_REPORT) throw new Error('Select a Focus CSV smaller than 50 MB.');
    var parsed = C.parseCsv(text);
    if (parsed.error) throw new Error(parsed.error);
    var rows = parsed.rows.filter(function (r) { return r.cells.some(function (v) { return v.trim(); }); });
    if (!rows.length) throw new Error('The report is empty.');
    if (rows.length - 1 > MAX_STUDENTS) throw new Error('Limit a report to 2,000 students. Export one or fewer classes at a time.');
    var keys = rows[0].cells.map(headerKey);
    var nameCol = keys.findIndex(function (k) { return ['lastfirstmiddle', 'lastfirstm', 'lastfirst'].indexOf(k) !== -1; });
    var photoCol = keys.indexOf('profilephoto');
    var classCol = keys.indexOf('class');
    if (nameCol < 0 || photoCol < 0) throw new Error('Focus CSV must include Last, First M (or Last, First Middle) and Profile Photo. Export through Print Class Lists.');
    var groups = new Map(), warnings = [], seenRows = 0;
    rows.slice(1).forEach(function (row) {
      var className = C.normalizeDisplay(classCol < 0 ? '' : row.cells[classCol]) || 'Class list';
      className = className.slice(0, 200);
      if (!groups.has(className)) groups.set(className, { name: className, students: [], warnings: [] });
      var group = groups.get(className);
      var term = nameFromReport(row.cells[nameCol]);
      if (!term) { group.warnings.push({ message: 'Line ' + row.line + ': name incomplete or malformed; skipped.' }); return; }
      try {
        var photo = embeddedPhoto(row.cells[photoCol]);
        group.students.push({ id: 'f' + (++seenRows), term: term, hint: '', photo: photo });
      } catch (error) { group.warnings.push({ message: 'Line ' + row.line + ': ' + error.message }); }
    });
    if (classCol < 0) warnings.push({ message: 'No Class column — all rows are grouped into one set.' });
    var groupList = Array.from(groups.values());
    if (!groupList.some(function (g) { return g.students.length; })) {
      var issues = groupList.reduce(function (n,g) { return n + g.warnings.length; },0);
      throw new Error('No usable name-and-photo rows found (' + issues + ' skipped). Check the report fields and embedded images.');
    }
    return { groups: groupList, warnings: warnings };
  }

  function csvCell(text) {
    var value = String(text == null ? '' : text);
    return '"' + value.replace(/"/g, '""') + '"';
  }
  function safeFolder(label) {
    return ('KappSight_' + String(label || 'Class').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80)).replace(/_+$/, '') || 'KappSight_Class';
  }
  // ZIP STORE (no compression): image formats are already compressed. The ZIP is constructed
  // using only Uint8Arrays and TextEncoder; no third-party runtime or upload required.
  var table = Uint32Array.from({length: 256}, function (_, n) {
    var c = n;
    for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    return c >>> 0;
  });
  function crc32(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function header(length, signature) {
    var bytes = new Uint8Array(length), view = new DataView(bytes.buffer);
    view.setUint32(0, signature, true);
    return { bytes: bytes, view: view };
  }
  function zipStore(entries) {
    var encoder = new TextEncoder(), local = [], central = [], offset = 0, centralSize = 0;
    entries.forEach(function (entry) {
      var name = encoder.encode(entry.path), data = entry.bytes, crc = crc32(data);
      var h = header(30, 0x04034b50), v = h.view;
      v.setUint16(4, 20, true); v.setUint16(6, 0x800, true); v.setUint16(12, 33, true);
      v.setUint32(14, crc, true); v.setUint32(18, data.length, true); v.setUint32(22, data.length, true); v.setUint16(26, name.length, true);
      local.push(h.bytes, name, data);
      var c = header(46, 0x02014b50), cv = c.view;
      cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x800, true); cv.setUint16(14, 33, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true);
      central.push(c.bytes, name); centralSize += c.bytes.length + name.length;
      offset += h.bytes.length + name.length + data.length;
    });
    var e = header(22, 0x06054b50);
    e.view.setUint16(8, entries.length, true); e.view.setUint16(10, entries.length, true);
    e.view.setUint32(12, centralSize, true); e.view.setUint32(16, offset, true);
    return local.concat(central, [e.bytes]);
  }
  function exportClass(label, students) {
    var folder = safeFolder(label), entries = [], seen = new Set(), csv = ['term,photo,aliases,definition,hint'];
    if (!students.length) throw new Error('There are no students to export.');
    students.forEach(function (student, i) {
      var term = C.normalizeDisplay(student.term), key = C.answerKey(term, false);
      if (!term || term.length > 160) throw new Error('Every student needs a valid practice name.');
      if (seen.has(key)) throw new Error('Two students have the same full practice name. Edit one label before exporting: CSV map groups identical terms.');
      seen.add(key);
      var path = 'photos/student_' + String(i + 1).padStart(3,'0') + '.' + student.photo.extension;
      csv.push([term, path, '', '', student.hint || ''].map(csvCell).join(','));
      entries.push({ path: folder + '/' + path, bytes: student.photo.bytes });
    });
    entries.push({ path: folder + '/photo-map.csv', bytes: new TextEncoder().encode(csv.join('\r\n') + '\r\n') });
    entries.push({ path: folder + '/README.txt', bytes: new TextEncoder().encode('Private local practice set. Extract and choose the folder in KappSight CSV map mode. Share only with appropriate school/district authorization.\n') });
    return { filename: folder + '.zip', parts: zipStore(entries) };
  }
  return { parseReport: parseReport, embeddedPhoto: embeddedPhoto, nameFromReport: nameFromReport, exportClass: exportClass, MAX_REPORT: MAX_REPORT };
});

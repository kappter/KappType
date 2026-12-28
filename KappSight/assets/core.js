/*
 * KappSight core — pure data, validation, answer-matching, and scoring helpers.
 *
 * This file has no DOM or network dependencies. It runs as a classic browser
 * script (window.KappSightCore) and can also be required by Node tests.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.KappSightCore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
  var IMAGE_LIKE_EXTENSIONS = IMAGE_EXTENSIONS.concat([
    '.gif', '.bmp', '.tif', '.tiff', '.heic', '.heif', '.avif', '.svg', '.ico', '.jfif'
  ]);
  var CSV_HEADER = ['term', 'photo', 'aliases', 'definition'];
  var CSV_HEADER_WITH_HINT = CSV_HEADER.concat(['hint']);
  var SYSTEM_FILES = ['thumbs.db', 'desktop.ini'];
  var MAX_CSV_ROWS = 10000;
  var MAX_ANSWER_LENGTH = 160;

  function collapseWhitespace(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  /**
   * Display normalization: NFC Unicode, typographic quotes folded, whitespace
   * collapsed. Case is preserved for display.
   */
  function normalizeDisplay(value) {
    return collapseWhitespace(
      String(value == null ? '' : value)
        .normalize('NFC')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
    );
  }

  /** Comparison key used for answer matching. Case-insensitive by default. */
  function answerKey(value, caseSensitive) {
    var normalized = normalizeDisplay(value);
    return caseSensitive ? normalized : normalized.toLowerCase();
  }

  function isSupportedImage(path) {
    return IMAGE_EXTENSIONS.indexOf(extensionOf(path)) !== -1;
  }

  function isImageLike(path) {
    return IMAGE_LIKE_EXTENSIONS.indexOf(extensionOf(path)) !== -1;
  }

  function basename(path) {
    var parts = String(path == null ? '' : path).split('/');
    return parts[parts.length - 1] || '';
  }

  function extensionOf(path) {
    var base = basename(path);
    var dot = base.lastIndexOf('.');
    if (dot <= 0 || dot === base.length - 1) return '';
    return base.slice(dot).toLowerCase();
  }

  function labelFromFilename(filename) {
    var base = basename(filename);
    var dot = base.lastIndexOf('.');
    var stem = dot > 0 ? base.slice(0, dot) : base;
    return normalizeDisplay(stem.replace(/_/g, ' '));
  }

  function labelFromFolder(name) {
    return normalizeDisplay(String(name == null ? '' : name).replace(/_/g, ' '));
  }

  function firstToken(text) {
    var parts = normalizeDisplay(text).split(' ');
    return parts[0] || '';
  }

  function lastToken(text) {
    var parts = normalizeDisplay(text).split(' ');
    return parts[parts.length - 1] || '';
  }

  function canonicalForMode(term, answerMode) {
    var normalized = normalizeDisplay(term);
    if (answerMode === 'first') return firstToken(normalized);
    if (answerMode === 'last') return lastToken(normalized);
    return normalized;
  }

  function isHiddenOrSystem(path) {
    var parts = String(path || '').split('/');
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].charAt(0) === '.') return true;
    }
    var base = basename(path).toLowerCase();
    return SYSTEM_FILES.indexOf(base) !== -1;
  }

  /**
   * Validate and normalize a manifest-relative photo path.
   * Returns { path } on success or { error, detail } on failure.
   */
  function normalizeRelativePath(raw) {
    var value = String(raw == null ? '' : raw).trim();
    if (!value) return { error: 'empty' };
    if (value.indexOf('\0') !== -1) return { error: 'invalid' };
    if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.indexOf('//') === 0) {
      return { error: 'remote' };
    }
    value = value.replace(/\\/g, '/');
    if (value.charAt(0) === '/') return { error: 'absolute' };
    var parts = value.split('/');
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part || part === '.') continue;
      if (part === '..') return { error: 'traversal' };
      out.push(part);
    }
    if (!out.length) return { error: 'empty' };
    return { path: out.join('/') };
  }

  /**
   * RFC-4180-style CSV parser with quote, escaped-quote, comma, CRLF/LF, and
   * multiline field support. Returns rows with their starting line number.
   */
  function parseCsv(text) {
    var source = String(text == null ? '' : text)
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n');
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;
    var quotedField = false;
    var line = 1;
    var rowLine = 1;

    function pushRow() {
      row.push(field);
      rows.push({ cells: row, line: rowLine });
      row = [];
      field = '';
      quotedField = false;
    }

    for (var i = 0; i < source.length; i++) {
      var ch = source.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (source.charAt(i + 1) === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
          if (ch === '\n') line++;
        }
      } else if (ch === '"' && field === '') {
        inQuotes = true;
        quotedField = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
        quotedField = false;
      } else if (ch === '\n') {
        pushRow();
        line++;
        rowLine = line;
      } else {
        field += ch;
      }
    }

    if (inQuotes) {
      return {
        rows: rows,
        error: 'Unterminated quoted field starting on line ' + rowLine + '. Check that every opening quote has a closing quote.'
      };
    }
    if (field !== '' || row.length > 0 || quotedField) {
      pushRow();
    }
    return { rows: rows, error: null };
  }

  function csvError(code, message, extra) {
    var item = { code: code, message: message };
    if (extra) {
      Object.keys(extra).forEach(function (key) { item[key] = extra[key]; });
    }
    return item;
  }

  /**
   * Build accepted display strings for one answer in the selected answer mode.
   * Canonical is always preferred/listed first; aliases follow when enabled.
   */
  function acceptedForAnswer(answer, options) {
    var opts = options || {};
    var answerMode = opts.answerMode || 'full';
    var acceptAliases = opts.acceptAliases !== false;
    var caseSensitive = !!opts.caseSensitive;
    var sources = [answer.term].concat(acceptAliases ? (answer.aliases || []) : []);
    var seen = Object.create(null);
    var accepted = [];
    for (var i = 0; i < sources.length; i++) {
      var value = canonicalForMode(sources[i], answerMode);
      if (!value) continue;
      var key = answerKey(value, caseSensitive);
      if (!key || seen[key]) continue;
      seen[key] = true;
      accepted.push({ display: value, key: key, isCanonical: i === 0 });
    }
    return accepted;
  }

  /**
   * Find accepted-answer collisions across answers. Answers must have unique ids.
   */
  function findAcceptedConflicts(answers, options) {
    var seen = Object.create(null);
    var pairSeen = Object.create(null);
    var conflicts = [];
    for (var i = 0; i < answers.length; i++) {
      var answer = answers[i];
      var id = answer.id != null ? answer.id : 'a' + (i + 1);
      var accepted = acceptedForAnswer(answer, options);
      for (var j = 0; j < accepted.length; j++) {
        var item = accepted[j];
        var prev = seen[item.key];
        if (!prev) {
          seen[item.key] = { id: id, term: answer.term };
        } else if (prev.id !== id) {
          var pairKey = [item.key, prev.id, id].sort().join('|');
          if (!pairSeen[pairKey]) {
            pairSeen[pairKey] = true;
            conflicts.push({
              key: item.key,
              display: item.display,
              firstId: prev.id,
              secondId: id,
              firstTerm: prev.term,
              secondTerm: answer.term
            });
          }
        }
      }
    }
    return conflicts;
  }

  function mapEntries(entries) {
    var exact = Object.create(null);
    var lower = Object.create(null);
    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (!entry || typeof entry.path !== 'string') continue;
      if (!exact[entry.path]) exact[entry.path] = entry;
      var key = entry.path.toLowerCase();
      if (!lower[key]) lower[key] = [];
      lower[key].push(entry);
    }
    return { exact: exact, lower: lower };
  }

  function assignIds(answers) {
    return answers.map(function (answer, index) {
      return {
        id: 'a' + (index + 1),
        term: answer.term,
        aliases: answer.aliases || [],
        definition: answer.definition || '',
        hint: answer.hint || '',
        photos: answer.photos || []
      };
    });
  }

  /**
   * Validate a CSV-mapped import.
   * entries: [{ path, ... }] relative to the selected root (paths only are used).
   */
  function validateCsvImport(entries, csvText) {
    var errors = [];
    var warnings = [];
    var parsed = parseCsv(csvText);
    if (parsed.error) {
      return {
        answers: [],
        errors: [csvError('csv-parse', parsed.error)],
        warnings: warnings,
        meta: { sourceMode: 'csv', manifest: 'photo-map.csv', uniqueAnswers: 0, totalPhotos: 0 }
      };
    }
    var rows = parsed.rows;
    var headerIndex = -1;
    for (var r = 0; r < rows.length; r++) {
      if (rows[r].cells.some(function (cell) { return cell.trim() !== ''; })) {
        headerIndex = r;
        break;
      }
    }
    if (headerIndex === -1) {
      return {
        answers: [],
        errors: [csvError('empty-manifest', 'photo-map.csv is empty. The first row must be the header: term,photo,aliases,definition')],
        warnings: warnings,
        meta: { sourceMode: 'csv', manifest: 'photo-map.csv', uniqueAnswers: 0, totalPhotos: 0 }
      };
    }
    var headerRow = rows[headerIndex];
    var headerCells = headerRow.cells.map(function (cell) { return cell.trim().toLowerCase(); });
    var hasHint = headerCells.length === CSV_HEADER_WITH_HINT.length &&
      ['hint', 'hint_text', 'hint text'].indexOf(headerCells[4]) !== -1;
    var expectedColumns = hasHint ? 5 : 4;
    var headerOk = headerCells.length === expectedColumns && CSV_HEADER.every(function (cell, index) {
      return cell === headerCells[index];
    });
    if (!headerOk) {
      var found = headerCells.join(',');
      errors.push(csvError(
        'bad-header',
        'photo-map.csv header must be "term,photo,aliases,definition" with an optional fifth "hint" column. Found: "' + found + '". Check spelling, order, and extra columns.',
        { line: headerRow.line }
      ));
      return {
        answers: [],
        errors: errors,
        warnings: warnings,
        meta: { sourceMode: 'csv', manifest: 'photo-map.csv', uniqueAnswers: 0, totalPhotos: 0 }
      };
    }
    if (rows.length - headerIndex - 1 > MAX_CSV_ROWS) {
      errors.push(csvError('too-many-rows', 'photo-map.csv has more than ' + MAX_CSV_ROWS + ' rows. Split the set into smaller folders.'));
    }

    var files = mapEntries(entries || []);
    var groups = Object.create(null);
    var groupOrder = [];
    var usedPhotos = Object.create(null);
    var referencedUnsupported = Object.create(null);

    for (var i = headerIndex + 1; i < rows.length; i++) {
      var row = rows[i];
      var rawCells = row.cells;
      if (!rawCells.some(function (cell) { return cell.trim() !== ''; })) continue;
      if (rawCells.length > expectedColumns) {
        var extras = rawCells.slice(expectedColumns);
        var extraHasContent = extras.some(function (cell) { return cell.trim() !== ''; });
        if (extraHasContent) {
          errors.push(csvError(
            'too-many-columns',
            'Row ' + row.line + ': expected ' + expectedColumns + ' columns but found ' + rawCells.length + '. Put quotes around any field that contains a comma.',
            { line: row.line }
          ));
          continue;
        }
        rawCells = rawCells.slice(0, expectedColumns);
      }
      var cells = rawCells.concat(['', '', '', '', '']).slice(0, expectedColumns);
      var term = normalizeDisplay(cells[0]);
      var rawPhoto = cells[1].trim();
      var aliasesRaw = cells[2];
      var definition = collapseWhitespace(cells[3]);
      var hint = hasHint ? collapseWhitespace(cells[4] || '') : '';

      if (!term) {
        errors.push(csvError('empty-term', 'Row ' + row.line + ': the term column is empty. Give every photo an answer label.', { line: row.line }));
      } else if (term.length > MAX_ANSWER_LENGTH) {
        errors.push(csvError('term-too-long', 'Row ' + row.line + ': the term is longer than ' + MAX_ANSWER_LENGTH + ' characters.', { line: row.line }));
      }
      if (!rawPhoto) {
        errors.push(csvError('empty-photo', 'Row ' + row.line + ': the photo column is empty. Add a relative path such as sample-photos/CPU.jpg.', { line: row.line }));
        continue;
      }

      var normalizedPath = normalizeRelativePath(rawPhoto);
      if (normalizedPath.error) {
        var pathMessage;
        if (normalizedPath.error === 'remote') {
          pathMessage = 'Row ' + row.line + ': photo path must be local and relative; URLs are not allowed ("' + rawPhoto + '").';
        } else if (normalizedPath.error === 'absolute') {
          pathMessage = 'Row ' + row.line + ': photo path must be relative to the selected folder, not absolute ("' + rawPhoto + '").';
        } else if (normalizedPath.error === 'traversal') {
          pathMessage = 'Row ' + row.line + ': photo path cannot leave the selected folder with ".." ("' + rawPhoto + '").';
        } else {
          pathMessage = 'Row ' + row.line + ': photo path is not a valid relative path ("' + rawPhoto + '").';
        }
        errors.push(csvError('invalid-photo-path', pathMessage, { line: row.line, path: rawPhoto }));
        continue;
      }
      var photoPath = normalizedPath.path;
      var ext = extensionOf(photoPath);
      if (IMAGE_EXTENSIONS.indexOf(ext) === -1) {
        referencedUnsupported[photoPath.toLowerCase()] = true;
        errors.push(csvError(
          'unsupported-type',
          'Row ' + row.line + ': unsupported image type "' + (ext || 'none') + '" for ' + photoPath + '. Use JPEG (.jpg/.jpeg), PNG (.png), or WebP (.webp).',
          { line: row.line, path: photoPath }
        ));
        continue;
      }

      var entry = files.exact[photoPath];
      if (!entry) {
        var lowerMatches = files.lower[photoPath.toLowerCase()] || [];
        if (lowerMatches.length === 1) {
          entry = lowerMatches[0];
        } else if (lowerMatches.length > 1) {
          errors.push(csvError(
            'ambiguous-file',
            'Row ' + row.line + ': "' + photoPath + '" matches more than one file when case is ignored. Use the exact path and filename.',
            { line: row.line, path: photoPath }
          ));
          continue;
        }
      }
      if (!entry) {
        errors.push(csvError(
          'missing-file',
          'Row ' + row.line + ': missing photo "' + photoPath + '" (for "' + (term || 'untitled') + '"). Check the relative path and that the folder containing photo-map.csv was selected.',
          { line: row.line, path: photoPath }
        ));
        continue;
      }

      if (!term) continue;
      var termKey = answerKey(term, false);
      var actualKey = entry.path.toLowerCase();
      var usage = usedPhotos[actualKey];
      if (usage) {
        if (usage.termKey !== termKey) {
          errors.push(csvError(
            'ambiguous-photo',
            'Photo "' + entry.path + '" is assigned to two different answers: "' + usage.term + '" (row ' + usage.line + ') and "' + term + '" (row ' + row.line + '). Each photo can belong to only one answer.',
            { line: row.line, path: entry.path }
          ));
        } else {
          errors.push(csvError(
            'duplicate-entry',
            'Row ' + row.line + ': "' + term + '" repeats the photo "' + entry.path + '" already used on row ' + usage.line + '. Remove the duplicate row.',
            { line: row.line, path: entry.path }
          ));
        }
        continue;
      }
      usedPhotos[actualKey] = { termKey: termKey, term: term, line: row.line };

      var group = groups[termKey];
      if (!group) {
        group = { term: term, aliases: [], aliasKeys: Object.create(null), definition: '', hint: '', photos: [] };
        group.aliasKeys[termKey] = true;
        groups[termKey] = group;
        groupOrder.push(termKey);
      }
      var rawAliases = String(aliasesRaw || '').split('|');
      for (var a = 0; a < rawAliases.length; a++) {
        var alias = normalizeDisplay(rawAliases[a]);
        if (!alias) continue;
        var aliasKey = answerKey(alias, false);
        if (!group.aliasKeys[aliasKey]) {
          group.aliasKeys[aliasKey] = true;
          group.aliases.push(alias);
        }
      }
      if (!group.definition && definition) group.definition = definition;
      if (!group.hint && hint) group.hint = hint;
      group.photos.push({ path: entry.path, entry: entry, hint: hint });
    }

    var answers = groupOrder.map(function (key) {
      var group = groups[key];
      return {
        id: '',
        term: group.term,
        aliases: group.aliases,
        definition: group.definition,
        hint: group.hint,
        photos: group.photos
      };
    });

    var conflicts = findAcceptedConflicts(answers.map(function (answer, index) {
      return { id: 'a' + (index + 1), term: answer.term, aliases: answer.aliases };
    }), { answerMode: 'full', acceptAliases: true, caseSensitive: false });
    for (var c = 0; c < conflicts.length; c++) {
      var conflict = conflicts[c];
      errors.push(csvError(
        'answer-conflict',
        'Answer conflict: "' + conflict.display + '" is accepted for both "' + conflict.firstTerm + '" and "' + conflict.secondTerm + '". Change one term or alias so every accepted answer is unique.'
      ));
    }

    // Report unreferenced photos and unsupported image-like files, without
    // treating unrelated documents as errors.
    var seenWarnPaths = Object.create(null);
    for (var e = 0; e < (entries || []).length; e++) {
      var item = entries[e];
      if (!item || typeof item.path !== 'string') continue;
      if (isHiddenOrSystem(item.path)) continue;
      var lowerPath = item.path.toLowerCase();
      if (lowerPath === 'photo-map.csv') continue;
      if (usedPhotos[lowerPath]) continue;
      if (referencedUnsupported[lowerPath]) continue;
      if (seenWarnPaths[lowerPath]) continue;
      seenWarnPaths[lowerPath] = true;
      var fileExt = extensionOf(item.path);
      if (IMAGE_EXTENSIONS.indexOf(fileExt) !== -1) {
        warnings.push(csvError(
          'unreferenced-photo',
          'Photo is not referenced by photo-map.csv (ignored): ' + item.path,
          { path: item.path }
        ));
      } else if (IMAGE_LIKE_EXTENSIONS.indexOf(fileExt) !== -1) {
        warnings.push(csvError(
          'unsupported-file',
          'Unsupported image ignored: ' + item.path + ' ("' + (fileExt || 'unknown') + '"). Use JPEG, PNG, or WebP.',
          { path: item.path }
        ));
      }
    }

    answers = assignIds(answers);
    if (!answers.length && !errors.length) {
      errors.push(csvError('empty-dataset', 'photo-map.csv has a valid header but no usable photo rows. Add at least one term and photo path.'));
    }

    return {
      answers: answers,
      errors: errors,
      warnings: warnings,
      meta: {
        sourceMode: 'csv',
        manifest: 'photo-map.csv',
        uniqueAnswers: answers.length,
        totalPhotos: answers.reduce(function (sum, answer) { return sum + answer.photos.length; }, 0)
      }
    };
  }

  function emptyDatasetError(sourceMode, message) {
    return {
      answers: [],
      errors: [csvError('empty-dataset', message)],
      warnings: [],
      meta: { sourceMode: sourceMode, uniqueAnswers: 0, totalPhotos: 0 }
    };
  }

  /**
   * Folder mode: the first subfolder below the selected root is the answer.
   * All supported photos nested under that folder belong to the same answer.
   */
  function validateFolderImport(entries) {
    var errors = [];
    var warnings = [];
    var groups = Object.create(null);
    var order = [];
    var duplicateFolders = Object.create(null);

    for (var i = 0; i < (entries || []).length; i++) {
      var entry = entries[i];
      if (!entry || typeof entry.path !== 'string') continue;
      if (isHiddenOrSystem(entry.path)) continue;
      var parts = entry.path.split('/');
      var ext = extensionOf(entry.path);
      var supported = IMAGE_EXTENSIONS.indexOf(ext) !== -1;
      var imageLike = IMAGE_LIKE_EXTENSIONS.indexOf(ext) !== -1;

      if (parts.length < 2) {
        if (supported || imageLike) {
          warnings.push(csvError(
            'root-photo',
            'Photo in the selected folder root has no answer folder (ignored): ' + entry.path + '. Move it into a subfolder named for its answer.',
            { path: entry.path }
          ));
        }
        continue;
      }

      var folder = parts[0];
      if (!supported && !imageLike) continue;
      if (!supported) {
        errors.push(csvError(
          'unsupported-type',
          'Unsupported image type "' + (ext || 'none') + '": ' + entry.path + '. Convert it to JPEG (.jpg/.jpeg), PNG (.png), or WebP (.webp).',
          { path: entry.path }
        ));
        continue;
      }

      var label = labelFromFolder(folder);
      if (!label) {
        errors.push(csvError(
          'invalid-label',
          'Folder "' + folder + '" does not produce a usable answer label. Rename it using letters or numbers.'
        ));
        continue;
      }
      var key = answerKey(label, false);
      var group = groups[key];
      if (group && group.folder !== folder) {
        if (!duplicateFolders[key]) {
          duplicateFolders[key] = true;
          errors.push(csvError(
            'duplicate-label',
            'Duplicate label "' + group.term + '": folders "' + group.folder + '" and "' + folder + '" normalize to the same answer. Rename or merge them.',
            { path: entry.path }
          ));
        }
        continue;
      }
      if (!group) {
        group = { folder: folder, term: label, photos: [] };
        groups[key] = group;
        order.push(key);
      }
      group.photos.push({ path: entry.path, entry: entry });
    }

    var answers = order.map(function (key) {
      var group = groups[key];
      group.photos.sort(function (a, b) { return a.path.localeCompare(b.path); });
      return {
        id: '',
        term: group.term,
        aliases: [],
        definition: '',
        photos: group.photos
      };
    }).sort(function (a, b) {
      return a.term.localeCompare(b.term, undefined, { sensitivity: 'base' });
    });
    answers = assignIds(answers);

    if (!answers.length && !errors.length) {
      return emptyDatasetError('folders', 'No answer folders with JPEG, PNG, or WebP photos were found. Select a folder whose subfolders are named for the answers.');
    }
    return {
      answers: answers,
      errors: errors,
      warnings: warnings,
      meta: {
        sourceMode: 'folders',
        uniqueAnswers: answers.length,
        totalPhotos: answers.reduce(function (sum, answer) { return sum + answer.photos.length; }, 0)
      }
    };
  }

  /**
   * Filename mode: each supported image file is its own answer; the stem is
   * normalized by replacing underscores with spaces and collapsing whitespace.
   */
  function validateFilenameImport(entries) {
    var errors = [];
    var warnings = [];
    var answers = [];
    var seen = Object.create(null);

    for (var i = 0; i < (entries || []).length; i++) {
      var entry = entries[i];
      if (!entry || typeof entry.path !== 'string') continue;
      if (isHiddenOrSystem(entry.path)) continue;
      var ext = extensionOf(entry.path);
      var supported = IMAGE_EXTENSIONS.indexOf(ext) !== -1;
      var imageLike = IMAGE_LIKE_EXTENSIONS.indexOf(ext) !== -1;
      if (!supported && !imageLike) continue;
      if (!supported) {
        errors.push(csvError(
          'unsupported-type',
          'Unsupported image type "' + (ext || 'none') + '": ' + entry.path + '. Convert it to JPEG (.jpg/.jpeg), PNG (.png), or WebP (.webp).',
          { path: entry.path }
        ));
        continue;
      }
      var label = labelFromFilename(entry.path);
      if (!label) {
        errors.push(csvError('invalid-label', 'File "' + entry.path + '" does not produce a usable answer label. Rename it using letters or numbers.', { path: entry.path }));
        continue;
      }
      var key = answerKey(label, false);
      if (seen[key]) {
        errors.push(csvError(
          'duplicate-label',
          'Duplicate label "' + label + '": "' + seen[key].path + '" and "' + entry.path + '" normalize to the same answer. Rename one, or use folder mode to group multiple photos.',
          { path: entry.path }
        ));
        continue;
      }
      var answer = { id: '', term: label, aliases: [], definition: '', photos: [{ path: entry.path, entry: entry }] };
      seen[key] = { path: entry.path, answer: answer };
      answers.push(answer);
    }

    answers.sort(function (a, b) {
      return a.term.localeCompare(b.term, undefined, { sensitivity: 'base' });
    });
    answers = assignIds(answers);
    if (!answers.length && !errors.length) {
      return emptyDatasetError('filenames', 'No JPEG, PNG, or WebP photos were found in the selected folder. Choose a folder containing images.');
    }
    return {
      answers: answers,
      errors: errors,
      warnings: warnings,
      meta: {
        sourceMode: 'filenames',
        uniqueAnswers: answers.length,
        totalPhotos: answers.reduce(function (sum, answer) { return sum + answer.photos.length; }, 0)
      }
    };
  }

  function validateImport(mode, entries, csvText) {
    if (mode === 'folders') return validateFolderImport(entries);
    if (mode === 'filenames') return validateFilenameImport(entries);
    return validateCsvImport(entries, csvText);
  }

  /**
   * Masked hint pattern: first letter/digit of each word stays visible, the
   * rest become underscores. Punctuation is preserved. Never uses filenames.
   */
  function maskHint(text) {
    var normalized = normalizeDisplay(text);
    if (!normalized) return { pattern: '', letters: 0, words: 0 };
    var words = normalized.split(' ');
    var letters = 0;
    var maskedWords = words.map(function (word) {
      var out = '';
      var firstAlnumSeen = false;
      for (var i = 0; i < word.length; i++) {
        var ch = word.charAt(i);
        if (/[\p{L}\p{N}]/u.test(ch)) {
          letters++;
          if (!firstAlnumSeen) {
            out += ch;
            firstAlnumSeen = true;
          } else {
            out += '_';
          }
        } else {
          out += ch;
        }
      }
      return out;
    });
    return { pattern: maskedWords.join(' '), letters: letters, words: words.length };
  }

  function shuffle(items, rng) {
    var random = typeof rng === 'function' ? rng : Math.random;
    var copy = items.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function samplePool(answers, count, randomize, rng) {
    var pool = randomize ? shuffle(answers, rng) : answers.slice();
    if (typeof count === 'number' && isFinite(count)) {
      pool = pool.slice(0, Math.max(0, Math.min(pool.length, count)));
    }
    return pool;
  }

  function computeMetrics(input) {
    var correctChars = Math.max(0, Number(input.correctChars) || 0);
    var typedChars = Math.max(0, Number(input.typedChars) || 0);
    var elapsedMs = Math.max(0, Number(input.elapsedMs) || 0);
    var accuracy = typedChars > 0 ? Math.round((correctChars / typedChars) * 100) : 0;
    var wpm = elapsedMs > 0 ? Math.round(((correctChars / 5) / (elapsedMs / 60000))) : 0;
    return { accuracy: accuracy, wpm: wpm };
  }

  function scoreForAnswer(text) {
    var normalized = normalizeDisplay(text);
    return Math.max(5, normalized.length * 2);
  }

  function percent(part, total) {
    if (!total) return 0;
    return Math.round((part / total) * 100);
  }

  /**
   * formatTime(ms, 'floor'|'ceil') -> m:ss (or h:mm:ss past an hour).
   */
  function formatTime(ms, rounding) {
    var seconds = Math.max(0, Number(ms) || 0) / 1000;
    seconds = rounding === 'ceil' ? Math.ceil(seconds) : Math.floor(seconds);
    var hours = Math.floor(seconds / 3600);
    var minutes = Math.floor((seconds % 3600) / 60);
    var secs = seconds % 60;
    if (hours > 0) {
      return hours + ':' + String(minutes).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
    }
    return minutes + ':' + String(secs).padStart(2, '0');
  }

  /**
   * Aggregate per-answer session stats into report counters.
   * Each stat: { exposed, mastered, corrects, misses, hintUsed, cleared }.
   */
  function summarizeStats(stats) {
    var summary = {
      total: stats.length,
      coverageCount: 0,
      masteredCount: 0,
      correctResponses: 0,
      misses: 0,
      hintsUsed: 0,
      clearedCount: 0,
      exposedMissedCount: 0,
      hintedOnlyCount: 0
    };
    for (var i = 0; i < stats.length; i++) {
      var stat = stats[i];
      if (stat.exposed) summary.coverageCount++;
      if (stat.mastered) summary.masteredCount++;
      if (stat.cleared) summary.clearedCount++;
      summary.correctResponses += Number(stat.corrects) || 0;
      summary.misses += Number(stat.misses) || 0;
      if (stat.hintUsed) summary.hintsUsed++;
      if (stat.exposed && !stat.mastered && stat.misses > 0) summary.exposedMissedCount++;
      if (stat.exposed && !stat.mastered && stat.misses === 0 && stat.hintUsed) summary.hintedOnlyCount++;
    }
    return summary;
  }

  return {
    IMAGE_EXTENSIONS: IMAGE_EXTENSIONS,
    IMAGE_LIKE_EXTENSIONS: IMAGE_LIKE_EXTENSIONS,
    CSV_HEADER: CSV_HEADER,
    MAX_ANSWER_LENGTH: MAX_ANSWER_LENGTH,
    collapseWhitespace: collapseWhitespace,
    normalizeDisplay: normalizeDisplay,
    answerKey: answerKey,
    basename: basename,
    extensionOf: extensionOf,
    isSupportedImage: isSupportedImage,
    isImageLike: isImageLike,
    isHiddenOrSystem: isHiddenOrSystem,
    labelFromFilename: labelFromFilename,
    labelFromFolder: labelFromFolder,
    firstToken: firstToken,
    lastToken: lastToken,
    canonicalForMode: canonicalForMode,
    normalizeRelativePath: normalizeRelativePath,
    parseCsv: parseCsv,
    acceptedForAnswer: acceptedForAnswer,
    findAcceptedConflicts: findAcceptedConflicts,
    validateCsvImport: validateCsvImport,
    validateFolderImport: validateFolderImport,
    validateFilenameImport: validateFilenameImport,
    validateImport: validateImport,
    maskHint: maskHint,
    shuffle: shuffle,
    samplePool: samplePool,
    computeMetrics: computeMetrics,
    scoreForAnswer: scoreForAnswer,
    percent: percent,
    formatTime: formatTime,
    summarizeStats: summarizeStats
  };
});

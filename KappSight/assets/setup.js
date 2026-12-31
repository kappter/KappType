/* KappSight setup screen: local folder import, validation display, session options. */
(function () {
  'use strict';

  var C = window.KappSightCore;
  var KS = window.KS;
  var state = KS.state;
  var esc = KS.esc;
  var icon = KS.icon;

  var SOURCE_HINTS = {
    csv: '<strong>CSV map</strong> — select the folder that directly contains photo-map.csv. Required header: term, photo, aliases, definition. Optional fifth column: hint.',
    folders: '<strong>Subfolders</strong> — each subfolder is one answer. Put one or more photos inside; multiple photos rotate for the same answer.',
    filenames: '<strong>Filenames</strong> — each image filename is its own answer. Underscores become spaces.',
    embedded: '<strong>Photo CSV</strong> — a single file with image bytes, names, definitions, aliases and hints. Works completely locally.',
    focus: '<strong>Focus CSV</strong> — choose or drop the report from Print Class Lists. Embedded portraits and names are read directly in this tab.'
  };

  var SOURCE_LABELS = { csv: 'CSV map', folders: 'Subfolders', filenames: 'Filenames', focus: 'Focus CSV', embedded: 'Photo CSV' };

  function sourceTabsHtml() {
    return '<div class="source-tabs" role="tablist" aria-label="Import method">' +
      '<button type="button" role="tab" class="source-tab' + (state.sourceMode === 'csv' ? ' is-active' : '') + '" aria-selected="' + (state.sourceMode === 'csv') + '" data-source-mode="csv">CSV map</button>' +
      '<button type="button" role="tab" class="source-tab' + (state.sourceMode === 'folders' ? ' is-active' : '') + '" aria-selected="' + (state.sourceMode === 'folders') + '" data-source-mode="folders">Subfolders</button>' +
      '<button type="button" role="tab" class="source-tab' + (state.sourceMode === 'filenames' ? ' is-active' : '') + '" aria-selected="' + (state.sourceMode === 'filenames') + '" data-source-mode="filenames">Filenames</button>' +
      '<button type="button" role="tab" class="source-tab' + (state.sourceMode === 'embedded' ? ' is-active' : '') + '" aria-selected="' + (state.sourceMode === 'embedded') + '" data-source-mode="embedded">Photo CSV</button>' +
      '<button type="button" role="tab" class="source-tab' + (state.sourceMode === 'focus' ? ' is-active' : '') + '" aria-selected="' + (state.sourceMode === 'focus') + '" data-source-mode="focus">Focus CSV</button>' +
      '</div>';
  }

  function pickerHtml() {
    if (state.sourceMode === 'embedded') {
      return '<button type="button" class="folder-drop embedded-drop" data-action="choose-embedded">' +
        '<span class="folder-drop-icon">' + icon('image','icon--lg') + '</span><span class="folder-drop-copy"><strong>Choose or drop a photo CSV</strong><span>Single file · embedded images · stays on this device</span></span></button>';
    }
    if (state.sourceMode === 'focus') {
      return '<button type="button" class="folder-drop focus-drop" data-action="choose-focus">' +
        '<span class="folder-drop-icon">' + icon('image', 'icon--lg') + '</span>' +
        '<span class="folder-drop-copy"><strong>Choose or drop Focus CSV</strong><span>class_list.csv · names + embedded photos · stays on this device</span></span></button>';
    }
    return '<div class="picker-row">' +
      '<button type="button" class="folder-drop" data-action="choose-folder">' +
        '<span class="folder-drop-icon">' + icon('folder', 'icon--lg') + '</span>' +
        '<span class="folder-drop-copy"><strong>Choose a local folder</strong><span>Your browser reads it here. Nothing is uploaded.</span></span>' +
      '</button>' +
      '<button type="button" class="demo-btn" data-action="load-demo" title="Load the eight synthetic hardware photos built into this app">' +
        '<span>Try the synthetic demo</span><small>8 hardware photos</small>' +
      '</button>' +
    '</div>';
  }

  function formatHelpHtml() {
    var body;
    if (state.sourceMode === 'csv') {
      body = '<p>photo-map.csv lives in the selected folder root. Every photo path is relative to that folder. Quote fields that contain commas or quotes; Unicode is supported.</p>' +
        '<code>term,photo,aliases,definition,hint\nCentral Processing Unit,sample-photos/CPU.jpg,CPU|processor|microprocessor,Executes instructions.,Think of the computer brain.\nMaya Chen,students/Maya_Chen_1.jpg,Maya|M.C.,,Remember the name association.</code>' +
        '<p>Use <code>|</code> between aliases. Definition is optional. Repeat a term on another row with a different photo to attach multiple photos to one answer.</p>';
    } else if (state.sourceMode === 'folders') {
      body = '<p>Select a folder whose immediate subfolders are the answers. Underscores in folder names become spaces.</p>' +
        '<code>Class_8A/\n  Maya_Chen/\n    close.jpg\n    smiling.png\n  Liam_Patel/\n    portrait.webp</code>' +
        '<p>All supported photos under one subfolder belong to that answer. Each time the answer appears, the next photo rotates in; the answer still counts once for coverage and mastery.</p>';
    } else if (state.sourceMode === 'embedded') {
      body = '<p>Use the exact headers: <code>term,photo,aliases,definition,hint</code>. The photo field contains the complete quoted JPEG, PNG or WebP base64 data URL. Repeat a term with a different photo to rotate images.</p><p>50 MB max; no remote URLs or uploads.</p>';
    } else if (state.sourceMode === 'focus') {
      body = '<p>In Focus, open Print Class Lists. Choose CSV, the desired period and rotation day, and include Last, First M and Profile Photo. Include future active students only when appropriate.</p>' +
        '<p>Import the downloaded CSV without signing into Focus again. Review practice names; by default middle names are omitted. No remote photo links are fetched. Only export or share a class ZIP with school/district authorization.</p>';
    } else {
      body = '<p>Select a folder of photos. Each filename stem becomes an answer; underscores become spaces.</p>' +
        '<code>CPU.jpg            → CPU\nGraphics_Card.png  → Graphics Card\nEthernet_Cable.webp → Ethernet Cable</code>' +
        '<p>Filename mode creates one answer per image. Use subfolder or CSV mode when one answer needs several photos.</p>';
    }
    return '<details class="format-help"><summary>Format notes for ' + SOURCE_LABELS[state.sourceMode] + '</summary><div class="format-help-body">' + body + '</div></details>';
  }

  function noticeHtml(type, title, items, maxItems) {
    if (!items || !items.length) return '';
    var shown = items.slice(0, maxItems || 6);
    var more = items.length - shown.length;
    return '<div class="notice notice--' + type + '">' +
      '<div class="notice-head">' + icon(type === 'error' ? 'alert' : 'info', 'icon--sm') + '<span>' + esc(title) + '</span></div>' +
      '<ul>' + shown.map(function (item) { return '<li>' + esc(item.message || item) + '</li>'; }).join('') + '</ul>' +
      (more > 0 ? '<div class="notice-more">and ' + more + ' more…</div>' : '') +
      '</div>';
  }

  function datasetCardHtml(dataset) {
    var ready = dataset.errors.length === 0 && dataset.answers.length > 0;
    var meta = dataset.meta || {};
    var unique = meta.uniqueAnswers != null ? meta.uniqueAnswers : dataset.answers.length;
    var totalPhotos = meta.totalPhotos != null ? meta.totalPhotos : dataset.answers.reduce(function (sum, answer) { return sum + answer.photos.length; }, 0);
    var statusChip = ready
      ? '<span class="status-chip status-chip--ok">' + icon('check', 'icon--sm') + 'Ready</span>'
      : '<span class="status-chip status-chip--error">' + icon('alert', 'icon--sm') + 'Needs fixes</span>';

    var body = '';
    if (dataset.errors.length) {
      body += noticeHtml('error', 'Fix these before starting', dataset.errors, 7);
    }
    if (dataset.warnings.length) {
      body += noticeHtml('warning', dataset.warnings.length + ' note' + (dataset.warnings.length === 1 ? '' : 's'), dataset.warnings, 4);
    }
    if (ready) {
      var shownAnswers = dataset.answers.slice(0, 24);
      body += '<div class="answer-list">' + shownAnswers.map(function (answer) {
        var photo = answer.photos[0];
        var thumb = photo && photo.url
          ? '<img class="answer-thumb" src="' + esc(photo.url) + '" alt="">'
          : '<span class="answer-thumb answer-thumb--placeholder">' + icon('image', 'icon--sm') + '</span>';
        var bits = [];
        bits.push(answer.photos.length + ' photo' + (answer.photos.length === 1 ? '' : 's'));
        bits.push(answer.aliases.length ? answer.aliases.length + ' alias' + (answer.aliases.length === 1 ? '' : 'es') : 'no aliases');
        return '<div class="answer-row" title="' + esc(answer.term) + '">' + thumb +
          '<div class="answer-copy"><div class="answer-term">' + esc(answer.term) + '</div><div class="answer-meta">' + esc(bits.join(' · ')) + '</div></div>' +
          '</div>';
      }).join('') + '</div>';
      if (dataset.answers.length > shownAnswers.length) {
        body += '<div class="empty-preview">Showing ' + shownAnswers.length + ' of ' + dataset.answers.length + ' answers. All will be available in the session.</div>';
      }
    }

    return '<div class="dataset-card" data-dataset-status="' + (ready ? 'ready' : 'error') + '">' +
      '<div class="dataset-top">' +
        '<div class="dataset-title"><strong>' + unique + ' answer' + (unique === 1 ? '' : 's') + ' · ' + totalPhotos + ' photo' + (totalPhotos === 1 ? '' : 's') + '</strong><span>' + esc(dataset.sourceName) + ' · ' + esc(SOURCE_LABELS[dataset.mode] || 'Local folder') + '</span></div>' +
        statusChip +
      '</div>' +
      '<div class="dataset-actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="' + (dataset.mode === 'embedded' ? 'choose-embedded' : dataset.mode === 'focus' ? 'choose-focus' : 'choose-folder') + '">' + icon('folder', 'icon--sm') + (dataset.mode === 'embedded' || dataset.mode === 'focus' ? 'Choose another CSV' : 'Choose another folder') + '</button>' +
        (dataset.publicId && ready ? '<a class="btn btn-ghost btn-sm" href="../learn/?set=' + encodeURIComponent(dataset.publicId) + '">Study this collection</a>' : '') +
        (dataset.publicId ? '<button type="button" class="btn btn-ghost btn-sm" data-action="download-set" data-set-id="' + esc(dataset.publicId) + '">Download CSV</button>' : '') +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="load-demo">' + icon('rotate', 'icon--sm') + 'Use synthetic demo</button>' +
        '<span class="spacer"></span>' +
        '<button type="button" class="btn btn-ghost btn-sm btn-danger" data-action="clear-dataset">' + icon('trash', 'icon--sm') + 'Clear set</button>' +
      '</div>' +
      '<div class="dataset-body">' + body + '</div>' +
    '</div>';
  }


  function focusDatasetCardHtml(dataset) {
    var report = state.focusReport;
    if (!report) return datasetCardHtml(dataset);
    var ready = dataset.errors.length === 0 && dataset.answers.length > 0;
    var classOptions = report.groups.map(function (group, i) {
      return '<option value="' + i + '"' + (i === state.focusClassIndex ? ' selected' : '') + '>' + esc(group.name) + ' (' + group.students.length + ')</option>';
    }).join('');
    var classSelector = '<div class="focus-class-select"><label class="field-label" for="focusClass">Class / period</label><select class="text-input" id="focusClass">' + classOptions + '</select></div>';
    var body = noticeHtml('error', 'Fix these before starting', dataset.errors, 7) +
      noticeHtml('warning', dataset.warnings.length + ' skipped-row / import note' + (dataset.warnings.length === 1 ? '' : 's'), dataset.warnings, 7);
    if (ready) {
      body += '<p class="setting-help">Review the names before practicing. Edit a name or add an optional hint; changes stay in this tab.</p>' +
        '<div class="focus-answer-list">' + dataset.answers.map(function (answer) {
          return '<div class="focus-answer-row"><img class="answer-thumb" src="' + esc(answer.photos[0].url) + '" alt="">' +
            '<div class="focus-answer-fields"><label class="field-label" for="name-' + esc(answer.id) + '">Practice name</label>' +
            '<input class="text-input" id="name-' + esc(answer.id) + '" maxlength="160" data-student-id="' + esc(answer.id) + '" data-edit-field="term" value="' + esc(answer.term) + '">' +
            '<label class="field-label" for="hint-' + esc(answer.id) + '">Hint (optional)</label><input class="text-input" id="hint-' + esc(answer.id) + '" maxlength="1000" data-student-id="' + esc(answer.id) + '" data-edit-field="hint" value="' + esc(answer.hint || '') + '" placeholder="Blank"></div></div>';
        }).join('') + '</div>';
    }
    return '<div class="dataset-card" data-dataset-status="' + (ready ? 'ready' : 'error') + '">' +
      '<div class="dataset-top"><div class="dataset-title"><strong>' + dataset.answers.length + ' students · ' + dataset.answers.length + ' portraits</strong><span>Focus CSV · local only</span></div>' +
      '<span class="status-chip status-chip--' + (ready ? 'ok' : 'error') + '">' + esc(ready ? 'Ready' : 'Needs fixes') + '</span></div>' +
      '<div class="dataset-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="choose-focus">Choose another CSV</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="export-focus"' + (ready ? '' : ' disabled') + '>' + icon('download', 'icon--sm') + 'Save class ZIP</button>' +
      '<span class="spacer"></span><button type="button" class="btn btn-ghost btn-sm btn-danger" data-action="clear-dataset">Clear set</button></div>' +
      '<div class="dataset-body">' + classSelector + body + '</div></div>';
  }

  function sourceBodyHtml() {
    if (state.importing) {
      return '<div class="loading-row"><span class="spinner" aria-hidden="true"></span><span>Reading photos and checking labels locally…</span></div>';
    }
    if (state.dataset) return state.dataset.mode === 'focus' && state.focusReport ? focusDatasetCardHtml(state.dataset) : datasetCardHtml(state.dataset);
    return pickerHtml();
  }

  function publicLibraryHtml() {
    var sets = typeof KS.publicSets === 'function' ? KS.publicSets() : [];
    return '<div class="public-library"><h3>Public photo sets</h3><p class="setting-help">Share these curated sets by link. Imported class rosters and private files are never published.</p>' +
      '<p class="setting-help"><strong><a href="fretboard/">Root + Mode Lab</a></strong> · Practice fresh randomized modes using guitar frets 0–5 or a piano roll.</p>' +
      '<p class="setting-help"><strong><a href="chords/">Chord Lab</a></strong> · Generate guitar and piano chords, identify roots, qualities and inversions.</p>' +
      '<div class="public-set-list">' + sets.map(function(set) {
        return '<div class="public-set"><div><a href="?set=' + encodeURIComponent(set.id) + '" target="_blank" rel="noopener">' + esc(set.label) + '</a><small>' + esc(set.count + ' images · ' + set.description) + '</small></div><button class="btn btn-ghost btn-sm" type="button" data-action="load-public" data-set-id="' + esc(set.id) + '">Study</button><button class="btn btn-ghost btn-sm" type="button" data-action="download-set" data-set-id="' + esc(set.id) + '">CSV</button></div>';
      }).join('') + '</div>' +
      '<details class="format-help" id="aiSetCreator"><summary>Create a set with AI</summary><div class="format-help-body ai-set-builder">' +
      '<label class="field-label" for="aiTopic">Topic</label><input class="text-input" id="aiTopic" maxlength="200" placeholder="e.g. Audio recording equipment">' +
      '<label class="field-label" for="aiCount">Number of images</label><input class="text-input" id="aiCount" type="number" min="4" max="40" value="16">' +
      '<button type="button" class="btn btn-secondary" data-action="generate-ai-prompt">Generate prompt</button>' +
      '<textarea class="text-input" id="aiPrompt" readonly rows="6" hidden aria-label="Generated AI prompt"></textarea>' +
      '<button type="button" id="copyAiPrompt" class="btn btn-ghost" data-action="copy-ai-prompt" hidden>Copy prompt</button>' +
      '<p class="setting-help">Paste the prompt into an AI tool that can create real image files and downloadable CSVs. Import the result through Photo CSV. Nothing is sent from KappSight.</p></div></details></div>';
  }

  function sourceCardHtml() {
    return '<section class="card" aria-labelledby="sourceCardTitle">' +
      '<div class="card-head">' +
        '<span class="step-badge">01</span>' +
        '<div><h2 id="sourceCardTitle">Choose a photo set</h2><p>Choose a public study set or import your own photos. Nothing is uploaded or saved automatically.</p></div>' +
      '</div>' +
      sourceTabsHtml() +
      '<p class="source-hint" id="sourceHint">' + SOURCE_HINTS[state.sourceMode] + '</p>' +
      '<div id="sourceBody">' + sourceBodyHtml() + '</div>' +
      formatHelpHtml() + publicLibraryHtml() +
    '</section>';
  }

  function modeGridHtml() {
    var reviewCount = state.reviewIds.length;
    var settings = state.settings;
    var masteryDisabled = reviewCount === 0;
    return '<div class="mode-grid" role="group" aria-label="Study mode">' +
      '<button type="button" class="mode-option' + (settings.mode === 'falling' ? ' is-active' : '') + '" data-session-mode="falling" aria-pressed="' + (settings.mode === 'falling') + '">' +
        '<span class="mode-icon">' + icon('cards', 'icon--sm') + '</span><span class="mode-name">Falling cards</span><span class="mode-desc">Photos descend. Type before the miss line.</span>' +
      '</button>' +
      '<button type="button" class="mode-option' + (settings.mode === 'static' ? ' is-active' : '') + '" data-session-mode="static" aria-pressed="' + (settings.mode === 'static') + '">' +
        '<span class="mode-icon">' + icon('image', 'icon--sm') + '</span><span class="mode-name">Static quiz</span><span class="mode-desc">One photo at a time. Untimed.</span>' +
      '</button>' +
      '<button type="button" class="mode-option' + (settings.mode === 'initial' ? ' is-active' : '') + '" data-session-mode="initial" aria-pressed="' + (settings.mode === 'initial') + '">' +
        '<span class="mode-icon mode-initial-icon" aria-hidden="true">A</span><span class="mode-name">First letter → reveal</span><span class="mode-desc">Type the first letter to uncover the name. Copy it to learn.</span>' +
      '</button>' +
      '<button type="button" class="mode-option' + (settings.mode === 'choice' ? ' is-active' : '') + '" data-session-mode="choice" aria-pressed="' + (settings.mode === 'choice') + '">' +
        '<span class="mode-icon">' + icon('check', 'icon--sm') + '</span><span class="mode-name">Photo choices</span><span class="mode-desc">One photo, multiple possible names. Misses return for review.</span>' +
      '</button>' +
      '<button type="button" class="mode-option' + (settings.mode === 'mastery' ? ' is-active' : '') + '" data-session-mode="mastery" aria-pressed="' + (settings.mode === 'mastery') + '"' + (masteryDisabled ? ' disabled title="Finish a session with missed or hinted answers to unlock this drill."' : '') + '>' +
        '<span class="mode-icon">' + icon('rotate', 'icon--sm') + '</span><span class="mode-name">Mastery drill</span><span class="mode-desc">' + (masteryDisabled ? 'Unlocks after misses or hints.' : 'Repeat ' + reviewCount + ' review answer' + (reviewCount === 1 ? '' : 's') + ' until clear.') + '</span>' +
      '</button>' +
    '</div>';
  }

  function answerFormatHtml() {
    var mode = state.settings.answerMode;
    var help = mode === 'first'
      ? 'Use the first word of each label — handy for student names. Aliases add their first words when enabled.'
      : mode === 'last'
        ? 'Use the last word of each label — handy for student names. Aliases add their last words when enabled.'
        : 'Type the full label. Listed aliases are accepted when enabled. Matching is case-insensitive by default.';
    return '<div class="setting-group">' +
      '<div class="setting-label">Answer format</div>' +
      '<div class="segmented" role="group" aria-label="Answer format">' +
        '<button type="button" class="seg-btn' + (mode === 'full' ? ' is-active' : '') + '" data-answer-mode="full" aria-pressed="' + (mode === 'full') + '">Full answer</button>' +
        '<button type="button" class="seg-btn' + (mode === 'first' ? ' is-active' : '') + '" data-answer-mode="first" aria-pressed="' + (mode === 'first') + '">First name</button>' +
        '<button type="button" class="seg-btn' + (mode === 'last' ? ' is-active' : '') + '" data-answer-mode="last" aria-pressed="' + (mode === 'last') + '">Last name</button>' +
      '</div>' +
      '<p class="setting-help" id="answerModeHelp">' + esc(help) + '</p>' +
    '</div>';
  }

  function togglesHtml() {
    var s = state.settings;
    return '<div class="toggle-list">' +
      '<div class="toggle-row"><div class="toggle-copy"><strong>Accept aliases</strong><span>Use pipe-separated CSV aliases, plus their first/last-name forms in name modes.</span></div>' +
        '<button type="button" class="switch" role="switch" aria-checked="' + (!!s.acceptAliases) + '" aria-label="Accept aliases" data-toggle="acceptAliases"></button></div>' +
      (s.mode === 'initial'
        ? '<div class="toggle-row"><div class="toggle-copy"><strong>Automatic initial</strong><span>Typing the first letter reveals the complete name immediately. Copy it to practice; no recall penalty.</span></div><span class="status-chip status-chip--hint">On</span></div>'
        : '<div class="toggle-row"><div class="toggle-copy"><strong>Offer hints</strong><span>Reveal text from the optional hint column, or a letter pattern if blank. Hinted cards are counted separately and do not earn mastery on that attempt.</span></div>' +
          '<button type="button" class="switch" role="switch" aria-checked="' + (!!s.hints) + '" aria-label="Offer hints" data-toggle="hints"></button></div>') +
    '</div>';
  }

  function fallingSettingsHtml() {
    var s = state.settings;
    var level = Math.max(1, Math.min(10, parseInt(s.level, 10) || 1));
    var lives = Math.max(1, Math.min(5, parseInt(s.lives, 10) || 3));
    return '<div class="falling-settings" id="fallingSettings">' +
      '<div><span class="field-label">Starting level · 1–10</span><div class="stepper">' +
        '<button type="button" data-step="level" data-delta="-1" aria-label="Decrease starting level"' + (level <= 1 ? ' disabled' : '') + '>−</button>' +
        '<span class="stepper-value" id="levelValue">' + level + '</span>' +
        '<button type="button" data-step="level" data-delta="1" aria-label="Increase starting level"' + (level >= 10 ? ' disabled' : '') + '>+</button>' +
      '</div></div>' +
      '<div><span class="field-label">Lives · 1–5</span><div class="stepper">' +
        '<button type="button" data-step="lives" data-delta="-1" aria-label="Decrease lives"' + (lives <= 1 ? ' disabled' : '') + '>−</button>' +
        '<span class="stepper-value" id="livesValue">' + lives + '</span>' +
        '<button type="button" data-step="lives" data-delta="1" aria-label="Increase lives"' + (lives >= 5 ? ' disabled' : '') + '>+</button>' +
      '</div></div>' +
      '<div class="field--time"><label class="field-label" for="timeLimitInput">Time limit · seconds</label><div class="input-suffix">' +
        '<input class="text-input" id="timeLimitInput" type="number" min="5" max="3600" step="5" inputmode="numeric" placeholder="No limit" value="' + esc(s.timeLimit) + '">' +
        '<span>SEC</span></div></div>' +
    '</div>';
  }

  function practiceSettingsHtml() {
    var s = state.settings;
    var dataset = state.dataset;
    var total = dataset ? dataset.answers.length : 0;
    var randomToggle = '<button type="button" class="inline-toggle" data-toggle="randomize" aria-label="Randomize order">Randomize order<span class="switch" role="presentation" aria-checked="' + (!!s.randomize) + '"></span></button>';
    var body = '';
    if (s.mode === 'mastery') {
      var reviewCount = state.reviewIds.length;
      body += '<div class="mastery-note">' + icon('rotate', 'icon--sm') + '<span><strong>Targets ' + reviewCount + ' review answer' + (reviewCount === 1 ? '' : 's') + '.</strong> Answers missed or hinted in your last session. A card returns until it is answered correctly without a hint.</span></div>' +
        '<div class="practice-row" style="grid-template-columns:1fr;margin-top:10px">' + randomToggle + '</div>';
    } else {
      body += '<div class="practice-row">' +
        '<div><label class="field-label" for="countInput">Answers to practice</label><div class="input-suffix">' +
          '<input class="text-input" id="countInput" type="number" min="1" max="' + Math.max(1, total) + '" step="1" inputmode="numeric" placeholder="All" value="' + esc(s.count) + '">' +
          '<span>OF ' + total + '</span></div></div>' +
        randomToggle +
      '</div>';
    }
    body += '<div class="case-row"><span>Case-sensitive answers<small>Off by default: CPU and cpu both match.</small></span>' +
      '<button type="button" class="switch" role="switch" aria-checked="' + (!!s.caseSensitive) + '" aria-label="Case-sensitive answers" data-toggle="caseSensitive"></button></div>';
    return body;
  }

  function sessionCardHtml() {
    return '<section class="card" aria-labelledby="sessionCardTitle">' +
      '<div class="card-head">' +
        '<span class="step-badge">02</span>' +
        '<div><h2 id="sessionCardTitle">Set up the session</h2><p>Same study rules as KappStudy, with a photo at the prompt.</p></div>' +
      '</div>' +
      modeGridHtml() +
      '<div class="settings-stack">' +
        answerFormatHtml() +
        togglesHtml() +
        '<div id="modeSettings">' + (state.settings.mode === 'falling' ? fallingSettingsHtml() : '') + practiceSettingsHtml() + '</div>' +
      '</div>' +
      '<div id="sessionNotice" class="session-notice" hidden></div>' +
      '<div class="start-area">' +
        '<button type="button" class="btn btn-primary btn-lg" id="startBtn" data-action="start" disabled>Start falling session' + icon('arrowRight', 'icon--sm') + '</button>' +
        '<p class="start-summary" id="startSummary">Choose a valid photo set to begin.</p>' +
      '</div>' +
    '</section>';
  }

  function renderSetup() {
    if (state.settings.mode === 'mastery' && state.reviewIds.length === 0) {
      state.settings.mode = 'falling';
    }
    var screen = KS.$('#screen');
    if (!screen) return;
    screen.innerHTML =
      '<div class="setup-wrap">' +
        '<section class="setup-intro">' +
          '<div>' +
            '<span class="eyebrow eyebrow--accent">KappStudy · Photo mode</span>' +
            '<h1>Learn what you <em>see.</em></h1>' +
            '<p class="setup-lede">Photo-first practice for student names, hardware, parts, or anything you can photograph. Choose a public set, local folder, or embedded CSV, set the rules, and study. No uploads, accounts, or tracking.</p>' +
          '</div>' +
          KS.introStageHtml() +
        '</section>' +
        '<div class="setup-grid">' +
          sourceCardHtml() +
          sessionCardHtml() +
        '</div>' +
      '</div>' +
      KS.footerHtml();
    bindSetup();
    refreshSetupState();
    if (document.body) KS.updateTopbar();
  }

  function sourceModeLabel(mode) { return SOURCE_LABELS[mode] || 'Local folder'; }

  function setNotice(element, messages) {
    if (!element) return;
    if (!messages.length) {
      element.hidden = true;
      element.innerHTML = '';
      return;
    }
    element.hidden = false;
    element.innerHTML = '<div class="notice notice--error" style="margin:0"><div class="notice-head">' + icon('alert', 'icon--sm') + '<span>Before you start</span></div><ul>' +
      messages.map(function (message) { return '<li>' + esc(message) + '</li>'; }).join('') + '</ul></div>';
  }

  function refreshSetupState() {
    var screen = KS.$('#screen');
    if (!screen || state.screen !== 'setup') return;
    var ready = KS.datasetReady();
    var dataset = state.dataset;
    var settings = state.settings;
    var total = dataset ? dataset.answers.length : 0;
    var parsed = KS.parseSettingsInputs(settings, total);
    var snapshot = KS.settingsSnapshot(settings, total);
    var messages = [];

    if (state.importing) {
      messages.push('Reading the selected folder…');
    } else if (dataset && dataset.errors.length) {
      messages.push('Fix the photo-set errors in step 01 before starting.');
    } else if (ready) {
      if (settings.mode === 'mastery' && state.reviewIds.length === 0) {
        messages.push('Mastery drill needs at least one missed or hinted answer from a previous session.');
      }
      // Shared accepted names are supported: falling sessions serialize cards when needed.
      if (settings.mode === 'falling' && parsed.errors.length) {
        parsed.errors.forEach(function (error) { messages.push(error); });
      } else if (settings.mode !== 'falling' && settings.mode !== 'mastery') {
        parsed.errors.filter(function (error) { return /Answers to practice/.test(error); }).forEach(function (error) { messages.push(error); });
      }
    }

    var notice = KS.$('#sessionNotice');
    setNotice(notice, messages);

    var startBtn = KS.$('#startBtn');
    var summary = KS.$('#startSummary');
    var blocked = !ready || state.importing || messages.length > 0;
    if (startBtn) {
      startBtn.disabled = blocked;
      var label = settings.mode === 'falling' ? 'Start falling session' : settings.mode === 'static' ? 'Start static quiz' : settings.mode === 'initial' ? 'Start first-letter practice' : settings.mode === 'choice' ? 'Start photo quiz' : 'Start mastery drill';
      startBtn.innerHTML = label + icon('arrowRight', 'icon--sm');
    }
    if (summary) {
      if (!ready) {
        summary.textContent = state.importing ? 'Checking your photo set locally…' : 'Choose a valid photo set to begin.';
      } else {
        var poolCount = settings.mode === 'mastery' ? state.reviewIds.length : (parsed.count || total);
        var bits = [];
        bits.push(poolCount + ' answer' + (poolCount === 1 ? '' : 's'));
        if (settings.mode === 'falling') {
          bits.push(parsed.timeLimit ? parsed.timeLimit + ' sec' : 'untimed');
          bits.push(parsed.lives + ' lives');
          bits.push('level ' + parsed.level);
        } else {
          bits.push('untimed');
        }
        bits.push(KS.answerModeLabel(settings.answerMode));
        bits.push(settings.acceptAliases ? 'aliases on' : 'aliases off');
        if (settings.mode === 'falling' && KS.poolConflictsFor(dataset.answers, snapshot).length) bits.push('shared names · one photo at a time');
        if (settings.mode === 'initial') bits.push('initial shown');
        else if (settings.hints) bits.push('hints on');
        summary.textContent = bits.join(' · ');
      }
    }
    var answerHelp = KS.$('#answerModeHelp');
    if (answerHelp) {
      var mode = settings.answerMode;
      answerHelp.textContent = mode === 'first'
        ? 'Use the first word of each label — handy for student names. Aliases add their first words when enabled.'
        : mode === 'last'
          ? 'Use the last word of each label — handy for student names. Aliases add their last words when enabled.'
          : 'Type the full label. Listed aliases are accepted when enabled. Matching is case-insensitive by default.';
    }
  }

  function updateStepper(key) {
    var min = key === 'level' ? 1 : 1;
    var max = key === 'level' ? 10 : 5;
    var value = Math.max(min, Math.min(max, parseInt(state.settings[key], 10) || min));
    state.settings[key] = value;
    var valueNode = KS.$('#' + key + 'Value');
    if (valueNode) valueNode.textContent = String(value);
    KS.$$('[data-step="' + key + '"]').forEach(function (button) {
      var delta = parseInt(button.dataset.delta, 10);
      button.disabled = (delta < 0 && value <= min) || (delta > 0 && value >= max);
    });
    refreshSetupState();
  }

  function bindSetup() {
    var screen = KS.$('#screen');
    if (!screen) return;

    screen.onclick = function (event) {
      var target = event.target.closest('button, [data-action]');
      if (!target || !screen.contains(target)) return;

      if (target.dataset.sourceMode) {
        var mode = target.dataset.sourceMode;
        if (mode === state.sourceMode) return;
        if (typeof KS.abortSession === 'function') KS.abortSession();
        KS.clearDataset();
        state.lastReport = null;
        state.sourceMode = mode;
        state.importing = false;
        renderSetup();
        return;
      }

      if (target.dataset.sessionMode) {
        if (target.disabled) return;
        state.settings.mode = target.dataset.sessionMode;
        renderSetup();
        return;
      }

      if (target.dataset.answerMode) {
        state.settings.answerMode = target.dataset.answerMode;
        renderSetup();
        return;
      }

      if (target.dataset.toggle) {
        var key = target.dataset.toggle;
        state.settings[key] = !state.settings[key];
        var switches = KS.$$('[data-toggle="' + key + '"]', screen);
        switches.forEach(function (button) {
          if (button.classList.contains('switch')) button.setAttribute('aria-checked', state.settings[key] ? 'true' : 'false');
          else {
            var inner = button.querySelector('.switch');
            if (inner) inner.setAttribute('aria-checked', state.settings[key] ? 'true' : 'false');
          }
        });
        refreshSetupState();
        return;
      }

      if (target.dataset.step) {
        var stepKey = target.dataset.step;
        var delta = parseInt(target.dataset.delta, 10) || 0;
        var current = parseInt(state.settings[stepKey], 10) || 1;
        state.settings[stepKey] = current + delta;
        updateStepper(stepKey);
        return;
      }

      var action = target.dataset.action;
      if (action === 'choose-embedded') {
        var embeddedInput = KS.$('#embeddedInput');
        if (embeddedInput) embeddedInput.click();
      } else if (action === 'load-public') {
        var setId = target.dataset.setId;
        if (state.dataset) KS.openModal({title:'Replace this photo set?',body:'The current set and its review results will be cleared from memory.',confirmLabel:'Load public set',cancelLabel:'Keep current set',onConfirm:function(){KS.loadPublicSet(setId);}});
        else KS.loadPublicSet(setId);
      } else if (action === 'download-set') {
        KS.downloadPublicSet(target.dataset.setId);
      } else if (action === 'generate-ai-prompt') {
        var topic = KS.$('#aiTopic'), count = KS.$('#aiCount'), output = KS.$('#aiPrompt');
        if (!topic.value.trim()) { KS.toast('Enter a topic first.', 'warn'); topic.focus(); return; }
        output.value = window.KappSightEmbedded.prompt(topic.value,count.value);
        output.hidden = false;
        KS.$('#copyAiPrompt').hidden = false;
        output.focus(); output.select();
      } else if (action === 'copy-ai-prompt') {
        var text = KS.$('#aiPrompt');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text.value).then(function(){KS.toast('Prompt copied.', 'info');}).catch(function(){text.focus();text.select();KS.toast('Press Copy to copy the selected prompt.', 'info');});
        else { text.focus(); text.select(); KS.toast('Press Copy to copy the selected prompt.', 'info'); }
      } else if (action === 'choose-focus') {
        var focusInput = KS.$('#focusInput');
        if (focusInput) focusInput.click();
      } else if (action === 'export-focus') {
        KS.exportFocusClass();
      } else if (action === 'choose-folder') {
        var input = KS.$('#folderInput');
        if (input) input.click();
      } else if (action === 'load-demo') {
        if (state.sourceMode !== 'csv') state.sourceMode = 'csv';
        KS.importDemo();
      } else if (action === 'clear-dataset') {
        if (!state.dataset) return;
        KS.openModal({
          title: 'Remove this photo set?',
          body: 'The loaded photos, labels, and any session report will be removed from memory. You can choose the folder again at any time.',
          confirmLabel: 'Remove set',
          cancelLabel: 'Keep set',
          danger: true,
          onConfirm: function () {
            KS.clearDataset();
            state.lastReport = null;
            renderSetup();
            KS.toast('Photo set removed from memory.', 'info');
          }
        });
      } else if (action === 'start') {
        handleStart();
      }
    };

    screen.onchange = function (event) {
      var target = event.target;
      if (target.id === 'focusClass') {
        KS.selectFocusClass(Number(target.value));
      } else if (target.dataset && target.dataset.editField) {
        var field = target.dataset.editField;
        var id = target.dataset.studentId;
        if (!KS.editFocusStudent(id, field, target.value)) {
          var answer = KS.getAnswerById(id);
          target.value = answer ? answer[field] : '';
          KS.toast('Enter a valid practice name or hint.', 'warn');
        } else {
          target.value = KS.getAnswerById(id)[field];
          refreshSetupState();
        }
      }
    };
    screen.ondragover = function (event) {
      if ((state.sourceMode === 'focus' && event.target.closest('.focus-drop')) || (state.sourceMode === 'embedded' && event.target.closest('.embedded-drop'))) event.preventDefault();
    };
    screen.ondrop = function (event) {
      var isFocus = state.sourceMode === 'focus' && event.target.closest('.focus-drop');
      var isEmbedded = state.sourceMode === 'embedded' && event.target.closest('.embedded-drop');
      if (!isFocus && !isEmbedded) return;
      event.preventDefault();
      var files = event.dataTransfer && event.dataTransfer.files;
      if (files && files.length === 1) isFocus ? KS.importFocusCsv(files[0]) : KS.importEmbeddedCsv(files[0]);
      else KS.toast('Choose one CSV file.', 'warn');
    };

    screen.oninput = function (event) {
      var target = event.target;
      if (target.id === 'timeLimitInput') {
        state.settings.timeLimit = target.value;
        refreshSetupState();
      } else if (target.id === 'countInput') {
        state.settings.count = target.value;
        refreshSetupState();
      }
    };
  }

  function handleStart() {
    if (!KS.datasetReady()) {
      refreshSetupState();
      return;
    }
    var dataset = state.dataset;
    var settings = state.settings;
    var total = dataset.answers.length;
    var parsed = KS.parseSettingsInputs(settings, total);
    var snapshot = KS.settingsSnapshot(settings, total);

    var pool;
    if (settings.mode === 'mastery') {
      pool = dataset.answers.filter(function (answer) { return state.reviewIds.indexOf(answer.id) !== -1; });
      if (snapshot.randomize) pool = C.shuffle(pool);
    } else {
      pool = C.samplePool(dataset.answers, snapshot.count, snapshot.randomize);
    }

    var blocking = [];
    if (settings.mode === 'falling' && parsed.errors.length) blocking = blocking.concat(parsed.errors);
    if (settings.mode !== 'falling' && settings.mode !== 'mastery') {
      blocking = blocking.concat(parsed.errors.filter(function (error) { return /Answers to practice/.test(error); }));
    }
    if (settings.mode === 'mastery' && !pool.length) blocking.push('No review answers are available for a mastery drill.');
    // The session engine isolates falling cards with colliding answers.

    if (blocking.length) {
      refreshSetupState();
      KS.toast(blocking[0], 'warn');
      return;
    }
    KS.startSession({ pool: pool, settings: snapshot });
  }

  KS.renderSetup = renderSetup;
  KS.refreshSetupState = refreshSetupState;
})();

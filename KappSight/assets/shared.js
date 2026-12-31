/* KappSight shared state, local import pipeline, top bar, display prefs, modals. */
(function () {
  'use strict';

  var C = window.KappSightCore;
  var KS = (window.KS = window.KS || {});
  var APP_VERSION = '1.3.0';

  KS.version = APP_VERSION;
  KS.DEFAULT_SETTINGS = {
    mode: 'falling',
    answerMode: 'full',
    acceptAliases: true,
    hints: false,
    level: 1,
    lives: 3,
    timeLimit: '',
    count: '',
    randomize: true,
    caseSensitive: false
  };
  KS.DEFAULT_PREFS = { theme: 'light', style: 'instrument', accent: '#315bea' };

  KS.state = {
    screen: 'setup',
    sourceMode: 'csv',
    importing: false,
    dataset: null,
    focusReport: null,
    focusClassIndex: 0,
    importEpoch: 0,
    settings: Object.assign({}, KS.DEFAULT_SETTINGS),
    reviewIds: [],
    session: null,
    lastReport: null,
    prefs: Object.assign({}, KS.DEFAULT_PREFS),
    modalOpen: false,
    displayOpen: false
  };

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var ICONS = {
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    cards: '<rect x="6" y="3" width="12" height="9" rx="2"/><path d="M12 14v7m0 0l-3-3m3 3l3-3"/>',
    image: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="M4 16l4.5-4 4 3.5 2.5-2 5 4"/>',
    rotate: '<path d="M20 11a8 8 0 0 0-14.5-4M4 5v4h4M4 13a8 8 0 0 0 14.5 4M20 19v-4h-4"/>',
    check: '<path d="M5 12.5l4.2 4L19 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    play: '<path d="M8 5.5l11 6.5-11 6.5z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    download: '<path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14"/>',
    printer: '<path d="M7 8V4h10v4M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6H7z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v6M14 11v6"/>',
    bulb: '<path d="M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0c-.8.6-1 1.2-1 2h-5c0-.8-.2-1.4-1-2z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4M4 5v4h4M4 13a8 8 0 0 0 14.5 4M20 19v-4h-4"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6"/>',
    heart: '<path d="M12 20s-7-4.4-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.6 12 20 12 20z"/>'
  };

  function icon(name, cls) {
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  function iconFilled(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  function deepCopy(object) { return JSON.parse(JSON.stringify(object)); }

  function cloneSettings() { return Object.assign({}, KS.DEFAULT_SETTINGS); }

  function modeLabel(mode) {
    return mode === 'choice' ? 'Photo choices' : mode === 'initial' ? 'First letter → reveal' : mode === 'static' ? 'Static quiz' : mode === 'mastery' ? 'Mastery drill' : 'Falling cards';
  }

  function answerModeLabel(mode) {
    return mode === 'first' ? 'First name' : mode === 'last' ? 'Last name' : 'Full answer';
  }

  function datasetReady() {
    var dataset = KS.state.dataset;
    return !!(dataset && !KS.state.importing && dataset.errors.length === 0 && dataset.answers.length > 0);
  }

  function getAnswerById(id) {
    var dataset = KS.state.dataset;
    if (!dataset) return null;
    for (var i = 0; i < dataset.answers.length; i++) {
      if (dataset.answers[i].id === id) return dataset.answers[i];
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Toast                                                              */
  /* ------------------------------------------------------------------ */

  function toast(message, tone) {
    var root = $('#toastRoot');
    if (!root) return;
    while (root.children.length >= 2) root.removeChild(root.firstChild);
    var node = document.createElement('div');
    node.className = 'toast';
    var iconName = tone === 'warn' ? 'alert' : tone === 'info' ? 'info' : 'check';
    node.innerHTML = icon(iconName, 'icon--sm') + '<span>' + esc(message) + '</span>';
    root.appendChild(node);
    window.requestAnimationFrame(function () { node.classList.add('is-visible'); });
    window.setTimeout(function () {
      node.classList.remove('is-visible');
      window.setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 220);
    }, 2800);
  }

  /* ------------------------------------------------------------------ */
  /* Modal                                                              */
  /* ------------------------------------------------------------------ */

  var modalCallback = null;
  var modalLastFocus = null;

  function openModal(options) {
    var opts = options || {};
    if (KS.state.modalOpen) closeModal({ skipResume: true, silent: true });
    modalLastFocus = document.activeElement;
    modalCallback = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
    KS.state.modalOpen = true;
    if (typeof KS.suspendForModal === 'function') KS.suspendForModal();
    var root = $('#modalRoot');
    root.innerHTML =
      '<div class="modal-backdrop" data-modal-backdrop>' +
        '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle" aria-describedby="modalBody">' +
          '<div class="modal-icon' + (opts.danger ? ' modal-icon--danger' : '') + '">' + icon(opts.danger ? 'alert' : 'info', 'icon--lg') + '</div>' +
          '<h2 id="modalTitle">' + esc(opts.title || 'Are you sure?') + '</h2>' +
          '<p id="modalBody">' + (opts.bodyHtml || esc(opts.body || '')) + '</p>' +
          '<div class="modal-actions">' +
            '<button type="button" class="btn btn-secondary" data-modal-cancel>' + esc(opts.cancelLabel || 'Cancel') + '</button>' +
            '<button type="button" class="btn ' + (opts.danger ? 'btn-primary' : 'btn-primary') + '" data-modal-confirm>' + esc(opts.confirmLabel || 'Confirm') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    var backdrop = $('[data-modal-backdrop]', root);
    var cancelBtn = $('[data-modal-cancel]', root);
    var confirmBtn = $('[data-modal-confirm]', root);
    backdrop.addEventListener('mousedown', function (event) {
      if (event.target === backdrop) closeModal();
    });
    cancelBtn.addEventListener('click', function () { closeModal(); });
    confirmBtn.addEventListener('click', function () {
      var cb = modalCallback;
      modalCallback = null;
      KS.state.modalOpen = false;
      root.innerHTML = '';
      if (cb) cb();
      if (typeof KS.resumeAfterModal === 'function') KS.resumeAfterModal();
      if (modalLastFocus && document.contains(modalLastFocus)) {
        try { modalLastFocus.focus(); } catch (error) { /* ignore */ }
      }
    });
    window.setTimeout(function () { cancelBtn.focus(); }, 0);
  }

  function closeModal(options) {
    var opts = options || {};
    if (!KS.state.modalOpen) return;
    KS.state.modalOpen = false;
    modalCallback = null;
    var root = $('#modalRoot');
    if (root) root.innerHTML = '';
    if (!opts.skipResume && typeof KS.resumeAfterModal === 'function') KS.resumeAfterModal();
    if (!opts.silent && modalLastFocus && document.contains(modalLastFocus)) {
      try { modalLastFocus.focus(); } catch (error) { /* ignore */ }
    }
  }

  function openClearConfirm() {
    var hasSomething = !!(KS.state.dataset || KS.state.lastReport || KS.state.session || KS.state.importing);
    if (!hasSomething) return;
    openModal({
      title: 'Clear this local session?',
      body: 'This clears the loaded report, photos, labels, and results from memory. Any files you explicitly downloaded remain on your device.',
      confirmLabel: 'Clear session',
      cancelLabel: 'Keep session',
      danger: true,
      onConfirm: function () { KS.resetAll(); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Display preferences                                                */
  /* ------------------------------------------------------------------ */

  function normalizeHex(value) {
    var hex = String(value || '').trim();
    if (/^#[0-9a-f]{3}$/i.test(hex)) {
      hex = '#' + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2) + hex.charAt(3) + hex.charAt(3);
    }
    return /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : null;
  }

  function hexToRgb(hex) {
    var clean = normalizeHex(hex) || '#315bea';
    return {
      r: parseInt(clean.slice(1, 3), 16),
      g: parseInt(clean.slice(3, 5), 16),
      b: parseInt(clean.slice(5, 7), 16)
    };
  }

  function rgbToHex(rgb) {
    function part(value) { return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0'); }
    return '#' + part(rgb.r) + part(rgb.g) + part(rgb.b);
  }

  function mixRgb(rgb, target, amount) {
    return {
      r: rgb.r + (target.r - rgb.r) * amount,
      g: rgb.g + (target.g - rgb.g) * amount,
      b: rgb.b + (target.b - rgb.b) * amount
    };
  }

  function applyPrefs() {
    var prefs = KS.state.prefs;
    var accent = normalizeHex(prefs.accent) || KS.DEFAULT_PREFS.accent;
    var rgb = hexToRgb(accent);
    var luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
    var ink = luminance > 0.62 ? '#0b1119' : '#ffffff';
    var hoverTarget = luminance > 0.55 ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
    var hover = rgbToHex(mixRgb(rgb, hoverTarget, 0.16));
    var root = document.documentElement;
    root.dataset.theme = prefs.theme === 'dark' ? 'dark' : 'light';
    root.dataset.style = ['soft', 'arcade'].indexOf(prefs.style) !== -1 ? prefs.style : 'instrument';
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-rgb', rgb.r + ', ' + rgb.g + ', ' + rgb.b);
    root.style.setProperty('--accent-ink', ink);
    root.style.setProperty('--accent-hover', hover);

    $$('[data-pref-theme]').forEach(function (button) {
      var active = button.dataset.prefTheme === root.dataset.theme;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    $$('[data-pref-style]').forEach(function (button) {
      var active = button.dataset.prefStyle === root.dataset.style;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    $$('[data-accent]').forEach(function (button) {
      var active = normalizeHex(button.dataset.accent) === accent;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    var picker = $('#accentPicker');
    if (picker) picker.value = accent;
  }

  function setDisplayOpen(open) {
    KS.state.displayOpen = !!open;
    var popover = $('#displayPopover');
    var button = $('#displayBtn');
    if (popover) popover.hidden = !open;
    if (button) button.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function initDisplay() {
    var button = $('#displayBtn');
    var popover = $('#displayPopover');
    if (!button || !popover) return;
    button.addEventListener('click', function (event) {
      event.stopPropagation();
      setDisplayOpen(!KS.state.displayOpen);
    });
    popover.addEventListener('click', function (event) { event.stopPropagation(); });
    document.addEventListener('click', function () { if (KS.state.displayOpen) setDisplayOpen(false); });
    $$('[data-pref-theme]', popover).forEach(function (el) {
      el.addEventListener('click', function () {
        KS.state.prefs.theme = el.dataset.prefTheme;
        applyPrefs();
      });
    });
    $$('[data-pref-style]', popover).forEach(function (el) {
      el.addEventListener('click', function () {
        KS.state.prefs.style = el.dataset.prefStyle;
        applyPrefs();
      });
    });
    $$('[data-accent]', popover).forEach(function (el) {
      el.addEventListener('click', function () {
        KS.state.prefs.accent = el.dataset.accent;
        applyPrefs();
      });
    });
    var picker = $('#accentPicker');
    if (picker) {
      picker.addEventListener('input', function () {
        var hex = normalizeHex(picker.value);
        if (hex) { KS.state.prefs.accent = hex; applyPrefs(); }
      });
    }
    var reset = $('#resetDisplayBtn');
    if (reset) {
      reset.addEventListener('click', function () {
        KS.state.prefs = Object.assign({}, KS.DEFAULT_PREFS);
        applyPrefs();
        toast('Display reset to the slate-and-cream instrument.', 'info');
      });
    }
    applyPrefs();
  }

  /* ------------------------------------------------------------------ */
  /* Top bar and routing                                                */
  /* ------------------------------------------------------------------ */

  function updateTopbar() {
    var state = KS.state;
    var body = document.body;
    body.classList.toggle('screen-play', state.screen === 'play');
    var context = $('#topContext');
    if (context) {
      if (state.screen === 'play' && state.session) {
        context.textContent = modeLabel(state.session.mode) + (state.session.paused ? ' · paused' : '');
      } else if (state.screen === 'results') {
        context.textContent = 'Session report';
      } else {
        context.textContent = 'Study setup';
      }
    }
    var studyLink = $('#study-workspace-link');
    if (studyLink) {
      var publicId = state.dataset && !state.dataset.errors.length && state.dataset.publicId;
      studyLink.href = publicId ? '../learn/?set=' + encodeURIComponent(publicId) : '../learn/';
      studyLink.onclick = function(event) {
        if (state.dataset && !state.dataset.publicId && !window.confirm('This private photo session stays in KappSight. Leave it and open the workspace without transferring any names or photos?')) event.preventDefault();
      };
    }
    var typingLink = $('#study-typing-link');
    if (typingLink) typingLink.onclick = function(event) {
      if (state.dataset && !window.confirm('Leave the current photo session? Open it via Workspace first to carry a public collection into typing practice.')) event.preventDefault();
    };
    var clearBtn = $('#clearBtn');
    if (clearBtn) clearBtn.disabled = !(state.dataset || state.lastReport || state.session || state.importing);
    var titles = { setup: 'KappSight — Offline photo study', play: 'KappSight — ' + (state.session ? modeLabel(state.session.mode) : 'Session'), results: 'KappSight — Session report' };
    document.title = titles[state.screen] || titles.setup;
  }

  function setScreen(screen, options) {
    var opts = options || {};
    KS.state.screen = screen;
    updateTopbar();
    if (screen === 'setup') KS.renderSetup();
    else if (screen === 'play') KS.renderPlay();
    else if (screen === 'results') KS.renderResults();
    if (opts.scroll !== false) window.scrollTo(0, 0);
  }

  /* ------------------------------------------------------------------ */
  /* Dataset import                                                     */
  /* ------------------------------------------------------------------ */

  var introUrls = null;

  function dataUriToBlob(uri) {
    var parts = String(uri || '').split(',');
    if (parts.length < 2) throw new Error('Invalid embedded image data.');
    var head = parts[0];
    var mimeMatch = head.match(/data:([^;]+)/);
    var mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    var binary = window.atob(parts[1]);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function getIntroUrls() {
    if (introUrls) return introUrls;
    introUrls = {};
    var demo = window.KAPPSIGHT_DEMO;
    if (!demo || !demo.files) return introUrls;
    ['sample-photos/CPU.jpg', 'sample-photos/RAM.jpg', 'sample-photos/Motherboard.jpg'].forEach(function (path, index) {
      if (!demo.files[path]) return;
      try {
        introUrls['card' + (index + 1)] = URL.createObjectURL(dataUriToBlob(demo.files[path]));
      } catch (error) { /* decorative only */ }
    });
    return introUrls;
  }

  function introStageHtml() {
    var urls = getIntroUrls();
    return '<div class="intro-stage" aria-hidden="true">' +
      (urls.card1 ? '<div class="intro-card intro-card--1"><img src="' + esc(urls.card1) + '" alt=""></div>' : '') +
      (urls.card2 ? '<div class="intro-card intro-card--2"><img src="' + esc(urls.card2) + '" alt=""></div>' : '') +
      (urls.card3 ? '<div class="intro-card intro-card--3"><img src="' + esc(urls.card3) + '" alt=""></div>' : '') +
      '<span class="intro-stage-label">Photo cards · local playfield</span>' +
      '</div>';
  }

  function footerHtml() {
    return '<footer class="site-footer">' +
      '<span>KappSight · Offline photo study for KappStudy by Ken Kapptie</span>' +
      '<span>No uploads · No accounts · No tracking · v' + APP_VERSION + '</span>' +
      '</footer>';
  }

  function revokeDatasetUrls() {
    var dataset = KS.state.dataset;
    if (!dataset) return;
    dataset.answers.forEach(function (answer) {
      answer.photos.forEach(function (photo) {
        if (photo.url) {
          try { URL.revokeObjectURL(photo.url); } catch (error) { /* ignore */ }
          photo.url = null;
        }
      });
    });
  }

  function clearDataset() {
    revokeDatasetUrls();
    KS.state.dataset = null;
    KS.state.focusReport = null;
    KS.state.importEpoch++;
    KS.state.importing = false;
    KS.state.reviewIds = [];
  }

  function verifyImageUrl(url) {
    return new Promise(function (resolve, reject) {
      var image = new Image();
      image.onload = function () {
        if (image.naturalWidth > 0 && image.naturalHeight > 0) resolve();
        else reject(new Error('Image has no dimensions.'));
      };
      image.onerror = function () { reject(new Error('Image could not be decoded.')); };
      image.src = url;
    });
  }

  function errorDataset(mode, sourceName, message) {
    return {
      answers: [],
      errors: [{ code: 'import', message: message }],
      warnings: [],
      meta: { sourceMode: mode, uniqueAnswers: 0, totalPhotos: 0 },
      sourceName: sourceName || 'Selected folder',
      mode: mode
    };
  }

  async function finishImport(result, info) {
    var epoch = KS.state.importEpoch;
    var errors = result.errors.slice();
    var warnings = result.warnings.slice();
    var answers = result.answers;
    if (!errors.length && answers.length) {
      var created = [];
      var failures = [];
      for (var i = 0; i < answers.length; i++) {
        var answer = answers[i];
        for (var j = 0; j < answer.photos.length; j++) {
          var photo = answer.photos[j];
          photo.blob = photo.entry && photo.entry.blob;
          if (!photo.blob) {
            failures.push({ code: 'invalid-image', message: 'Could not read the file for "' + answer.term + '": ' + photo.path });
            continue;
          }
          var url = URL.createObjectURL(photo.blob);
          try {
            await verifyImageUrl(url);
            photo.url = url;
            created.push(url);
          } catch (error) {
            URL.revokeObjectURL(url);
            failures.push({
              code: 'invalid-image',
              message: 'Could not read image "' + photo.path + '" for "' + answer.term + '". The file may be damaged or may not be a real JPEG, PNG, or WebP image.'
            });
          }
        }
      }
      if (failures.length) {
        created.forEach(function (url) { try { URL.revokeObjectURL(url); } catch (error) { /* ignore */ } });
        answers.forEach(function (answer) {
          answer.photos.forEach(function (photo) { photo.url = null; });
        });
        errors = errors.concat(failures);
      }
    }
    if (epoch !== KS.state.importEpoch) {
      answers.forEach(function (answer) { answer.photos.forEach(function (photo) { if (photo.url) URL.revokeObjectURL(photo.url); }); });
      return;
    }
    KS.state.dataset = {
      answers: answers,
      errors: errors,
      warnings: warnings,
      meta: result.meta || { sourceMode: info.mode, uniqueAnswers: answers.length, totalPhotos: 0 },
      sourceName: info.sourceName || 'Selected folder',
      mode: info.mode, publicId: info.publicId || null
    };
    KS.state.reviewIds = [];
    KS.state.lastReport = null;
    KS.state.importing = false;
    KS.renderSetup();
  }

  function entriesFromFileList(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    var rootName = 'Selected folder';
    var entries = [];
    files.forEach(function (file) {
      var relative = file.webkitRelativePath || file.name || '';
      var parts = relative.split('/').filter(Boolean);
      if (parts.length > 1) {
        if (rootName === 'Selected folder') rootName = parts[0];
        parts.shift();
      }
      entries.push({
        path: parts.join('/'),
        name: file.name,
        blob: file
      });
    });
    return { entries: entries, rootName: rootName };
  }

  async function importFolderFiles(fileList) {
    if (KS.state.importing) return;
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    if (typeof KS.abortSession === 'function') KS.abortSession();
    clearDataset();
    KS.state.importing = true;
    var epoch = KS.state.importEpoch;
    KS.state.lastReport = null;
    KS.renderSetup();

    var parsed = entriesFromFileList(files);
    var entries = parsed.entries;
    var mode = KS.state.sourceMode;
    var sourceName = parsed.rootName;

    try {
      var result;
      if (mode === 'csv') {
        var manifests = entries.filter(function (entry) { return entry.path.toLowerCase() === 'photo-map.csv'; });
        if (!manifests.length) {
          KS.state.dataset = errorDataset(mode, sourceName,
            'No photo-map.csv found at the root of "' + sourceName + '". Select the folder that directly contains photo-map.csv and its photo files or subfolders.');
          KS.state.importing = false;
          KS.renderSetup();
          return;
        }
        if (manifests.length > 1) {
          KS.state.dataset = errorDataset(mode, sourceName,
            'More than one photo-map.csv was found at the root of "' + sourceName + '". Keep a single manifest and select again.');
          KS.state.importing = false;
          KS.renderSetup();
          return;
        }
        var csvText = await manifests[0].blob.text();
        if (epoch !== KS.state.importEpoch) return;
        result = C.validateCsvImport(entries, csvText);
      } else {
        result = C.validateImport(mode, entries, null);
      }
      await finishImport(result, { sourceName: sourceName, mode: mode });
    } catch (error) {
      if (epoch !== KS.state.importEpoch) return;
      KS.state.dataset = errorDataset(mode, sourceName, 'KappSight could not read that folder locally: ' + (error && error.message ? error.message : 'unknown error'));
      KS.state.importing = false;
      KS.renderSetup();
    }
  }

  async function importDemo(publicId) {
    if (KS.state.importing) return;
    if (typeof KS.abortSession === 'function') KS.abortSession();
    clearDataset();
    KS.state.importing = true;
    var epoch = KS.state.importEpoch;
    KS.state.lastReport = null;
    KS.renderSetup();
    try {
      var demo = window.KAPPSIGHT_DEMO;
      if (!demo || !demo.files || !demo.csvText) {
        KS.state.dataset = errorDataset('csv', 'Synthetic demo', 'The built-in synthetic demo data is missing. Select the sample-data folder from the offline package instead.');
        KS.state.importing = false;
        KS.renderSetup();
        return;
      }
      var entries = Object.keys(demo.files).map(function (path) {
        return { path: path, name: C.basename(path), blob: dataUriToBlob(demo.files[path]) };
      });
      var result = C.validateCsvImport(entries, demo.csvText);
      await finishImport(result, { sourceName: 'Synthetic hardware demo · 8 photos', mode: 'csv', publicId: publicId || null });
    } catch (error) {
      if (epoch !== KS.state.importEpoch) return;
      KS.state.dataset = errorDataset('csv', 'Synthetic demo', 'KappSight could not load the built-in demo: ' + (error && error.message ? error.message : 'unknown error'));
      KS.state.importing = false;
      KS.renderSetup();
    }
  }


  /* Embedded photo CSVs: same byte-validation path as Focus; only local file reads. */
  async function importEmbeddedCsv(file, label, publicId) {
    if (!file || KS.state.importing) return;
    if (typeof KS.abortSession === 'function') KS.abortSession();
    clearDataset();
    KS.state.sourceMode = 'embedded';
    KS.state.importing = true;
    KS.state.settings.answerMode = 'full';
    KS.state.settings.mode = 'choice';
    KS.state.settings.count = '';
    KS.state.lastReport = null;
    var epoch = KS.state.importEpoch;
    var name = label || file.name || 'Photo CSV';
    KS.renderSetup();
    try {
      var E = window.KappSightEmbedded;
      if (typeof file !== 'string' && file.size > E.MAX_BYTES) throw new Error('Choose a photo CSV smaller than 50 MB.');
      var csvText = typeof file === 'string' ? file : await file.text();
      if (epoch !== KS.state.importEpoch) return;
      var result = E.parse(csvText);
      await finishImport(result, {sourceName:name, mode:'embedded', publicId:publicId || null});
    } catch(error) {
      if (epoch !== KS.state.importEpoch) return;
      KS.state.dataset = errorDataset('embedded', name, error.message || 'Invalid photo CSV.');
      KS.state.importing = false;
      KS.renderSetup();
    }
  }

  function publicSets() { return window.KAPPSIGHT_PUBLIC_SETS || []; }
  function getPublicSet(id) { return publicSets().find(function(s) { return s.id === id; }); }
  function loadPublicSet(id) {
    var set = getPublicSet(id);
    if (!set) return false;
    if (set.demo) {
      KS.state.sourceMode = 'csv';
      KS.state.settings.answerMode = 'full';
      KS.state.settings.mode = 'choice';
      KS.state.settings.count = '';
      return importDemo(set.id);
    }
    return importEmbeddedCsv(set.csvText, set.label, set.id);
  }
  function downloadPublicSet(id) {
    var set = getPublicSet(id);
    if (!set) return;
    var csv = set.csvText;
    if (set.demo) {
      var demo = window.KAPPSIGHT_DEMO;
      var rows = C.parseCsv(demo.csvText).rows;
      csv = rows.map(function(r,i) {
        return r.cells.map(function(v,j) {
          if (i && j === 1) v = demo.files[v];
          return '"' + String(v || '').replace(/"/g,'""') + '"';
        }).join(',');
      }).join('\r\n');
    }
    var url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
    var a = document.createElement('a');
    a.href=url; a.download=id+'.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); },1000);
  }

  /* Focus report import: images are decoded and validated using local blob URLs.
     Report metadata other than class and practice names is never retained. */
  async function importFocusCsv(file) {
    if (!file || KS.state.importing) return;
    if (typeof KS.abortSession === 'function') KS.abortSession();
    clearDataset();
    KS.state.sourceMode = 'focus';
    KS.state.importing = true;
    KS.state.lastReport = null;
    var epoch = KS.state.importEpoch;
    KS.renderSetup();
    try {
      var F = window.KappSightFocus;
      if (file.size > F.MAX_REPORT) throw new Error('Select a Focus CSV smaller than 50 MB.');
      var text = await file.text();
      if (epoch !== KS.state.importEpoch) return;
      var report = F.parseReport(text);
      KS.state.focusReport = report;
      KS.state.settings.answerMode = 'first';
      KS.state.settings.mode = 'initial';
      KS.state.settings.count = '';
      var first = report.groups.findIndex(function (group) { return group.students.length > 0; });
      await selectFocusClass(first);
    } catch (error) {
      if (epoch !== KS.state.importEpoch) return;
      KS.state.dataset = errorDataset('focus', 'Focus CSV', error.message || 'Unable to read the report.');
      KS.state.importing = false;
      KS.renderSetup();
    }
  }

  async function selectFocusClass(index) {
    var report = KS.state.focusReport;
    if (!report || !report.groups[index]) return;
    revokeDatasetUrls();
    KS.state.dataset = null;
    KS.state.reviewIds = [];
    KS.state.lastReport = null;
    KS.state.settings.count = '';
    if (KS.state.settings.mode === 'mastery') KS.state.settings.mode = 'initial';
    KS.state.focusClassIndex = index;
    var epoch = ++KS.state.importEpoch;
    KS.state.importing = true;
    KS.renderSetup();
    var group = report.groups[index], answers = [], warnings = report.warnings.concat(group.warnings);
    for (var i = 0; i < group.students.length; i++) {
      var student = group.students[i], photo = student.photo;
      var blob = new Blob([photo.bytes], { type: photo.mime });
      var url = URL.createObjectURL(blob);
      try {
        await verifyImageUrl(url);
        answers.push({ id: student.id, term: student.term, aliases: [], definition: '', hint: student.hint,
          photos: [{ path: 'photos/' + student.id + '.' + photo.extension, blob: blob, url: url }] });
      } catch (error) {
        URL.revokeObjectURL(url);
        warnings.push({ message: 'A portrait for practice name "' + student.term + '" could not be decoded; skipped.' });
      }
      if (epoch !== KS.state.importEpoch) {
        answers.forEach(function (a) { URL.revokeObjectURL(a.photos[0].url); });
        return;
      }
    }
    var errors = answers.length ? [] : [{ message: 'No usable portraits in this class. Choose another class or export again.' }];
    KS.state.dataset = { mode: 'focus', sourceName: group.name, answers: answers, errors: errors, warnings: warnings,
      meta: { sourceMode: 'focus', uniqueAnswers: answers.length, totalPhotos: answers.length } };
    KS.state.importing = false;
    KS.renderSetup();
  }

  function editFocusStudent(id, field, value) {
    var dataset = KS.state.dataset, report = KS.state.focusReport;
    if (!dataset || dataset.mode !== 'focus' || !report) return false;
    var answer = getAnswerById(id), group = report.groups[KS.state.focusClassIndex];
    var student = group.students.find(function (s) { return s.id === id; });
    if (!answer || !student || (field !== 'term' && field !== 'hint')) return false;
    var clean = C.normalizeDisplay(value);
    if (field === 'term' && (!clean || clean.length > 160)) return false;
    if (field === 'hint' && clean.length > 1000) return false;
    answer[field] = student[field] = clean;
    KS.state.reviewIds = [];
    KS.state.lastReport = null;
    return true;
  }

  function exportFocusClass() {
    var dataset = KS.state.dataset, report = KS.state.focusReport;
    if (!datasetReady() || dataset.mode !== 'focus' || !report) return;
    try {
      var group = report.groups[KS.state.focusClassIndex];
      var valid = new Set(dataset.answers.map(function (a) { return a.id; }));
      var exported = window.KappSightFocus.exportClass(group.name, group.students.filter(function (s) { return valid.has(s.id); }));
      var url = URL.createObjectURL(new Blob(exported.parts, {type:'application/zip'}));
      var link = document.createElement('a');
      link.href = url; link.download = exported.filename;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast('Private class ZIP saved locally.', 'info');
    } catch (error) { toast(error.message || 'Unable to save class ZIP.', 'warn'); }
  }

  /* ------------------------------------------------------------------ */
  /* Settings helpers                                                   */
  /* ------------------------------------------------------------------ */

  function parseSettingsInputs(settings, answerCount) {
    var errors = [];
    var warnings = [];
    var timeLimit = null;
    var count = null;
    var rawTime = String(settings.timeLimit == null ? '' : settings.timeLimit).trim();
    if (rawTime !== '') {
      if (!/^\d+$/.test(rawTime)) {
        errors.push('Time limit must be a whole number of seconds, or left blank for untimed.');
      } else {
        timeLimit = parseInt(rawTime, 10);
        if (timeLimit < 5 || timeLimit > 3600) {
          errors.push('Time limit must be between 5 and 3600 seconds, or left blank for untimed.');
          timeLimit = null;
        }
      }
    }
    var rawCount = String(settings.count == null ? '' : settings.count).trim();
    if (rawCount !== '') {
      if (!/^\d+$/.test(rawCount)) {
        errors.push('Answers to practice must be a whole number, or left blank to use every answer.');
      } else {
        count = parseInt(rawCount, 10);
        if (count < 1 || (typeof answerCount === 'number' && count > answerCount)) {
          errors.push('Answers to practice must be between 1 and ' + answerCount + ', or left blank to use every answer.');
          count = null;
        }
      }
    }
    return {
      timeLimit: timeLimit,
      count: count,
      level: Math.max(1, Math.min(10, parseInt(settings.level, 10) || 1)),
      lives: Math.max(1, Math.min(5, parseInt(settings.lives, 10) || 3)),
      errors: errors,
      warnings: warnings
    };
  }

  function settingsSnapshot(settings, answerCount) {
    var parsed = parseSettingsInputs(settings, answerCount);
    return {
      mode: settings.mode,
      answerMode: settings.answerMode,
      acceptAliases: !!settings.acceptAliases,
      hints: !!settings.hints,
      level: parsed.level,
      lives: parsed.lives,
      timeLimit: parsed.timeLimit,
      count: parsed.count,
      randomize: !!settings.randomize,
      caseSensitive: !!settings.caseSensitive
    };
  }

  function poolConflictsFor(answers, options) {
    return C.findAcceptedConflicts(answers, {
      answerMode: options.answerMode,
      acceptAliases: options.acceptAliases,
      caseSensitive: options.caseSensitive
    });
  }

  function conflictMessage(conflicts, settings) {
    if (!conflicts.length) return '';
    var first = conflicts[0];
    var modeWord = settings.answerMode === 'first' ? 'First-name' : settings.answerMode === 'last' ? 'Last-name' : 'Full-answer';
    var message = modeWord + ' mode is ambiguous: "' + first.display + '" is accepted for both "' + first.firstTerm + '" and "' + first.secondTerm + '".';
    if (conflicts.length > 1) message += ' (' + conflicts.length + ' conflicts total.)';
    message += ' Choose a different answer format, turn off aliases, or make labels unique.';
    return message;
  }

  /* ------------------------------------------------------------------ */
  /* Reset                                                              */
  /* ------------------------------------------------------------------ */

  function resetAll(options) {
    var opts = options || {};
    if (typeof KS.abortSession === 'function') KS.abortSession();
    closeModal({ skipResume: true, silent: true });
    clearDataset();
    KS.state.lastReport = null;
    KS.state.session = null;
    KS.state.importing = false;
    KS.state.settings = cloneSettings();
    setDisplayOpen(false);
    var input = $('#folderInput');
    if (input) input.value = '';
    var focusInput = $('#focusInput');
    if (focusInput) focusInput.value = '';
    setScreen('setup');
    if (opts.toast !== false) toast('Local session cleared. Photos and labels were removed from memory.', 'info');
  }

  /* ------------------------------------------------------------------ */
  /* Escape / visibility                                                */
  /* ------------------------------------------------------------------ */

  function handleEscape() {
    if (KS.state.modalOpen) { closeModal(); return; }
    if (KS.state.displayOpen) { setDisplayOpen(false); return; }
    if (KS.state.screen === 'play' && KS.state.session && typeof KS.togglePause === 'function') {
      KS.togglePause();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Exports                                                            */
  /* ------------------------------------------------------------------ */

  KS.$ = $;
  KS.$$ = $$;
  KS.esc = esc;
  KS.icon = icon;
  KS.iconFilled = iconFilled;
  KS.deepCopy = deepCopy;
  KS.cloneSettings = cloneSettings;
  KS.modeLabel = modeLabel;
  KS.answerModeLabel = answerModeLabel;
  KS.datasetReady = datasetReady;
  KS.getAnswerById = getAnswerById;
  KS.toast = toast;
  KS.openModal = openModal;
  KS.closeModal = closeModal;
  KS.openClearConfirm = openClearConfirm;
  KS.normalizeHex = normalizeHex;
  KS.applyPrefs = applyPrefs;
  KS.setDisplayOpen = setDisplayOpen;
  KS.initDisplay = initDisplay;
  KS.updateTopbar = updateTopbar;
  KS.setScreen = setScreen;
  KS.introStageHtml = introStageHtml;
  KS.footerHtml = footerHtml;
  KS.clearDataset = clearDataset;
  KS.revokeDatasetUrls = revokeDatasetUrls;
  KS.importFolderFiles = importFolderFiles;
  KS.importDemo = importDemo;
  KS.importFocusCsv = importFocusCsv;
  KS.importEmbeddedCsv = importEmbeddedCsv;
  KS.publicSets = publicSets;
  KS.loadPublicSet = loadPublicSet;
  KS.downloadPublicSet = downloadPublicSet;
  KS.selectFocusClass = selectFocusClass;
  KS.editFocusStudent = editFocusStudent;
  KS.exportFocusClass = exportFocusClass;
  KS.dataUriToBlob = dataUriToBlob;
  KS.parseSettingsInputs = parseSettingsInputs;
  KS.settingsSnapshot = settingsSnapshot;
  KS.poolConflictsFor = poolConflictsFor;
  KS.conflictMessage = conflictMessage;
  KS.resetAll = resetAll;
  KS.handleEscape = handleEscape;
  KS.applyTopbar = updateTopbar;
})();

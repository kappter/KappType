/* KappSight play engine: falling photo cards, static quiz, mastery drill. */
(function () {
  'use strict';

  var C = window.KappSightCore;
  var KS = window.KS;
  var state = KS.state;
  var esc = KS.esc;
  var icon = KS.icon;

  var WAVE_FACTORS = [0.85, 0.95, 1.05, 1.17, 1.3, 1.45, 1.62, 1.8, 2.0, 2.2];

  var rafId = null;
  var tickerId = null;
  var tickLast = 0;
  var feedbackTimer = null;
  var endTimer = null;

  function session() { return state.session; }

  function levelFactor(s) {
    return 1 + ((s.level || 1) - 1) * 0.075;
  }

  function waveFactor(s) {
    var index = Math.max(0, Math.min(WAVE_FACTORS.length - 1, (s.wave || 1) - 1));
    return WAVE_FACTORS[index];
  }

  function fallDurationSec(s) {
    return 24 / (levelFactor(s) * waveFactor(s));
  }

  function spawnIntervalMs(s) {
    return Math.max(1800, Math.min(5500, 4600 / (levelFactor(s) * waveFactor(s))));
  }

  function maxActiveCards() { return state.session && state.session.singlePhoto ? 1 : 3; }

  function createStat(answer, settings) {
    return {
      id: answer.id,
      term: answer.term,
      accepted: C.acceptedForAnswer(answer, {
        answerMode: settings.answerMode,
        acceptAliases: settings.acceptAliases,
        caseSensitive: settings.caseSensitive
      }),
      exposed: false,
      exposures: 0,
      attempts: 0,
      corrects: 0,
      misses: 0,
      hintUsed: false,
      attemptHinted: false,
      firstAttemptResolved: false,
      mastered: false,
      cleared: false,
      photoCycle: C.shuffle(answer.photos || []),
      photoCursor: 0,
      lastPhoto: null
    };
  }

  function pickPhoto(stat) {
    if (!stat.photoCycle.length) return null;
    var photo = stat.photoCycle[stat.photoCursor % stat.photoCycle.length];
    stat.photoCursor++;
    stat.lastPhoto = photo;
    return photo;
  }

  function markExposed(stat) {
    stat.exposed = true;
    stat.exposures++;
    return pickPhoto(stat);
  }

  function resolveCorrect(stat, mode) {
    stat.corrects++;
    stat.attempts++;
    if (!stat.attemptHinted && (mode === 'mastery' || !stat.firstAttemptResolved)) {
      stat.mastered = true;
    }
    stat.cleared = mode === 'mastery' ? stat.mastered : true;
    stat.firstAttemptResolved = true;
    stat.attemptHinted = false;
  }

  function resolveMiss(stat) {
    stat.misses++;
    stat.attempts++;
    stat.firstAttemptResolved = true;
    stat.cleared = false;
    stat.attemptHinted = false;
  }

  function allCleared(s) {
    return s.order.every(function (id) { return s.stats[id].cleared; });
  }

  function orderedStats(s) {
    return s.order.map(function (id) { return s.stats[id]; });
  }

  function stopRAF() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function stopTicker() {
    if (tickerId !== null) {
      window.clearInterval(tickerId);
      tickerId = null;
    }
  }

  function clearTimers() {
    if (feedbackTimer !== null) { window.clearTimeout(feedbackTimer); feedbackTimer = null; }
    if (endTimer !== null) { window.clearTimeout(endTimer); endTimer = null; }
  }

  function abortSession() {
    stopRAF();
    stopTicker();
    clearTimers();
    window.removeEventListener('resize', handleResize);
    if (state.session) state.session = null;
  }

  function ensureTicker() {
    if (tickerId !== null) return;
    tickLast = performance.now();
    tickerId = window.setInterval(tick, 100);
  }

  function tick() {
    var now = performance.now();
    var dt = Math.max(0, now - tickLast);
    tickLast = now;
    var s = state.session;
    if (!s || s.status !== 'running') return;
    if (s.paused || s.modalPaused || state.modalOpen) return;
    s.elapsedMs += dt;
    if (s.mode === 'falling' && s.limitMs && s.elapsedMs >= s.limitMs) {
      s.elapsedMs = s.limitMs;
      updateTimerUI();
      finishSession('time', 0);
      return;
    }
    updateTimerUI();
  }

  function finishSession(reason, delay) {
    var s = state.session;
    if (!s || s.status !== 'running') return;
    s.status = 'finishing';
    s.finishReason = reason;
    stopRAF();
    stopTicker();
    if (feedbackTimer !== null) { window.clearTimeout(feedbackTimer); feedbackTimer = null; }
    if (endTimer !== null) { window.clearTimeout(endTimer); endTimer = null; }
    var input = KS.$('#answerInput');
    if (input) input.disabled = true;
    var submit = KS.$('#answerSubmit');
    if (submit) submit.disabled = true;
    if (delay > 0) {
      endTimer = window.setTimeout(function () {
        endTimer = null;
        if (state.session === s) endSession(reason);
      }, delay);
    } else {
      endSession(reason);
    }
  }

  function endReasonLabel(reason, mode) {
    if (reason === 'complete') return mode === 'falling' ? 'Set cleared' : mode === 'mastery' ? 'Drill complete' : 'Quiz complete';
    if (reason === 'lives') return 'Out of lives';
    if (reason === 'time') return 'Time’s up';
    return 'Session ended';
  }

  function settingsSummary(s) {
    var bits = [];
    bits.push(KS.modeLabel(s.mode));
    bits.push(KS.answerModeLabel(s.settings.answerMode));
    bits.push(s.settings.acceptAliases ? 'aliases on' : 'aliases off');
    bits.push(s.mode === 'initial' ? 'initial shown' : s.settings.hints ? 'hints on' : 'hints off');
    bits.push(s.settings.caseSensitive ? 'case-sensitive' : 'case-insensitive');
    if (s.mode === 'falling') {
      bits.push('level ' + s.level);
      bits.push(s.maxLives + ' lives');
      bits.push(s.limitMs ? Math.round(s.limitMs / 1000) + ' sec limit' : 'untimed');
    } else {
      bits.push('untimed');
    }
    bits.push(s.settings.randomize ? 'randomized' : 'source order');
    return bits.join(' · ');
  }

  function metricsFor(s) {
    if (s.mode === 'choice') {
      var summary = C.summarizeStats(orderedStats(s));
      return { accuracy: C.percent(summary.correctResponses, summary.correctResponses + summary.misses), wpm: 0 };
    }
    return C.computeMetrics({ correctChars: s.correctChars, typedChars: s.typedChars, elapsedMs: s.elapsedMs });
  }

  function buildReport(s, reason) {
    var stats = orderedStats(s);
    var summary = C.summarizeStats(stats);
    var metrics = metricsFor(s);
    var reviewIds;
    if (s.mode === 'mastery') {
      reviewIds = stats.filter(function (stat) { return !stat.mastered; }).map(function (stat) { return stat.id; });
    } else {
      reviewIds = stats.filter(function (stat) { return stat.exposed && !stat.mastered; }).map(function (stat) { return stat.id; });
    }
    var answers = stats.map(function (stat) {
      var answer = KS.getAnswerById(stat.id);
      var status;
      if (stat.mastered) status = 'mastered';
      else if (stat.misses > 0) status = 'missed';
      else if (stat.hintUsed && stat.corrects > 0) status = 'hinted';
      else if (!stat.exposed) status = 'not-shown';
      else status = 'open';
      return {
        id: stat.id,
        term: stat.term,
        accepted: stat.accepted.map(function (item) { return item.display; }),
        definition: answer ? answer.definition || '' : '',
        photoCount: answer ? answer.photos.length : 0,
        exposed: stat.exposed,
        exposures: stat.exposures,
        attempts: stat.attempts,
        corrects: stat.corrects,
        misses: stat.misses,
        hintUsed: stat.hintUsed,
        mastered: stat.mastered,
        cleared: stat.cleared,
        status: status
      };
    });
    return {
      app: 'KappSight',
      version: KS.version,
      generatedAt: new Date().toISOString(),
      localOnly: true,
      session: {
        mode: s.mode,
        modeLabel: KS.modeLabel(s.mode),
        answerMode: s.settings.answerMode,
        answerModeLabel: KS.answerModeLabel(s.settings.answerMode),
        acceptAliases: s.settings.acceptAliases,
        hintsEnabled: s.mode === 'initial' || s.mode === 'static' || s.mode === 'mastery' || s.settings.hints,
        caseSensitive: s.settings.caseSensitive,
        randomize: s.settings.randomize,
        level: s.level,
        livesMax: s.maxLives,
        timeLimitSec: s.limitMs ? Math.round(s.limitMs / 1000) : null,
        endReason: reason,
        endReasonLabel: endReasonLabel(reason, s.mode),
        elapsedMs: Math.round(s.elapsedMs),
        elapsedLabel: C.formatTime(s.elapsedMs),
        score: s.score,
        accuracy: metrics.accuracy,
        wpm: metrics.wpm,
        correctChars: s.correctChars,
        typedChars: s.typedChars,
        coverage: { count: summary.coverageCount, total: summary.total, percent: C.percent(summary.coverageCount, summary.total) },
        mastery: { count: summary.masteredCount, total: summary.total, percent: C.percent(summary.masteredCount, summary.total) },
        correctResponses: summary.correctResponses,
        misses: summary.misses,
        hintsUsed: summary.hintsUsed,
        startedAt: s.startedAt
      },
      settings: Object.assign({}, s.settings),
      settingsSummary: settingsSummary(s),
      poolIds: s.order.slice(),
      reviewIds: reviewIds,
      answers: answers
    };
  }

  function endSession(reason) {
    var s = state.session;
    if (!s) return;
    stopRAF();
    stopTicker();
    clearTimers();
    window.removeEventListener('resize', handleResize);
    s.status = 'ended';
    var report = buildReport(s, reason);
    state.lastReport = report;
    state.reviewIds = report.reviewIds.slice();
    state.session = null;
    KS.setScreen('results');
  }

  function startSession(options) {
    if (!options || !options.pool || !options.pool.length) return;
    abortSession();
    var settings = Object.assign({}, options.settings);
    var pool = options.pool.slice();
    var stats = {};
    pool.forEach(function (answer) { stats[answer.id] = createStat(answer, settings); });
    var s = {
      mode: settings.mode,
      settings: settings,
      singlePhoto: settings.mode === 'falling' && C.findAcceptedConflicts(pool, settings).length > 0,
      pool: pool,
      order: pool.map(function (answer) { return answer.id; }),
      stats: stats,
      queue: pool.map(function (answer) { return answer.id; }),
      active: [],
      currentId: null,
      score: 0,
      typedChars: 0,
      correctChars: 0,
      elapsedMs: 0,
      limitMs: settings.mode === 'falling' && settings.timeLimit ? settings.timeLimit * 1000 : null,
      level: Math.max(1, Math.min(10, parseInt(settings.level, 10) || 1)),
      lives: Math.max(1, parseInt(settings.lives, 10) || 3),
      maxLives: Math.max(1, parseInt(settings.lives, 10) || 3),
      wave: 1,
      correctCount: 0,
      status: 'running',
      paused: false,
      modalPaused: false,
      inputKey: '',
      inputValue: '',
      feedback: null,
      hintShown: false,
      letterReveal: 0,
      initialRevealed: false,
      choiceOptions: [],
      choiceSelected: null,
      awaitingNext: false,
      lastOutcome: null,
      targetId: null,
      runtimeStarted: false,
      zone: null,
      nextSpawnAt: 0,
      lastFrame: 0,
      startedAt: new Date().toISOString()
    };
    state.session = s;
    window.addEventListener('resize', handleResize);
    KS.setScreen('play');
  }

  /* ------------------------------------------------------------------ */
  /* Feedback and hint markup                                           */
  /* ------------------------------------------------------------------ */

  function feedbackMarkup(fb) {
    if (!fb) return '';
    var iconName = fb.type === 'correct' ? 'check' : fb.type === 'miss' ? 'x' : 'info';
    var html = '<div class="feedback feedback--' + fb.type + '">' +
      '<span class="feedback-icon">' + icon(iconName) + '</span>' +
      '<div class="feedback-copy">' +
        '<div class="feedback-title">' + esc(fb.title) + '</div>';
    if (fb.answer) html += '<span class="feedback-answer">' + esc(fb.answer) + '</span>';
    if (fb.body) html += '<div class="feedback-body">' + esc(fb.body) + '</div>';
    if (fb.aliases) html += '<span class="feedback-sub">' + esc(fb.aliases) + '</span>';
    if (fb.definition) html += '<span class="feedback-def">' + esc(fb.definition) + '</span>';
    html += '</div></div>';
    return html;
  }

  function makeCorrectFeedback(stat, answer, typedDisplay, hinted) {
    var canonical = C.canonicalForMode(stat.term, state.session.settings.answerMode);
    var usedKey = C.answerKey(typedDisplay, state.session.settings.caseSensitive);
    var canonicalKey = C.answerKey(canonical, state.session.settings.caseSensitive);
    var parts = [];
    if (usedKey !== canonicalKey) parts.push('Accepted alias: ' + C.normalizeDisplay(typedDisplay) + '.');
    if (hinted) parts.push('Hint used — this attempt counts for coverage, not mastery.');
    return {
      type: 'correct',
      title: hinted ? 'Correct — hint used' : 'Correct',
      answer: canonical,
      body: parts.join(' '),
      definition: answer ? answer.definition || '' : ''
    };
  }

  function makeMissFeedback(stat, answer, typedDisplay, reason) {
    var canonical = C.canonicalForMode(stat.term, state.session.settings.answerMode);
    var aliases = stat.accepted.slice(1).map(function (item) { return item.display; });
    var body = '';
    if (typedDisplay) body = 'You typed “' + C.normalizeDisplay(typedDisplay) + '”.';
    else if (reason === 'expired') body = 'The card crossed the miss line before it was answered.';
    return {
      type: 'miss',
      title: reason === 'expired' ? 'Missed — card reached the line' : 'Not quite',
      answer: canonical,
      body: body,
      aliases: aliases.length ? 'Also accepted: ' + aliases.join(', ') : '',
      definition: answer ? answer.definition || '' : ''
    };
  }

  function authoredHint(stat) {
    if (!stat) return '';
    var answer = KS.getAnswerById(stat.id);
    // A photo-specific value wins; never expose another photo's hint for a blank row.
    if (stat.lastPhoto && typeof stat.lastPhoto.hint === 'string') return stat.lastPhoto.hint;
    return answer && answer.hint || '';
  }

  function hintBoxHtml(stat, answerMode) {
    if (!stat) return '';
    var canonical = C.canonicalForMode(stat.term, answerMode);
    var masked = C.maskHint(canonical);
    var supplied = authoredHint(stat);
    return '<div class="hint-box" id="hintBox">' +
      '<div class="hint-box-top"><span class="eyebrow" style="color:var(--amber)">Hint</span><span class="status-chip status-chip--hint">Used</span></div>' +
      (supplied
        ? '<div class="hint-text">' + esc(supplied) + '</div><div class="hint-meta">Text hint · assisted practice</div>'
        : '<div class="hint-pattern">' + esc(masked.pattern) + '</div><div class="hint-meta">' + masked.words + ' word' + (masked.words === 1 ? '' : 's') + ' · ' + masked.letters + ' letter' + (masked.letters === 1 ? '' : 's') + ' · this attempt will not earn mastery</div>') +
      '</div>';
  }

  function letterHelpHtml(s, stat, disabled) {
    if (!stat || (s.mode !== 'static' && s.mode !== 'mastery')) return '';
    var letters = Array.from(C.canonicalForMode(stat.term,s.settings.answerMode));
    var count = s.letterReveal || 0;
    var pattern = letters.map(function(ch,i) { return i < count || /\s/.test(ch) ? ch : '•'; }).join('');
    return '<div class="next-letter-help"><button type="button" class="hint-btn" data-action="next-letter"' + (disabled || count >= letters.length ? ' disabled' : '') + '>Next letter</button>' +
      (count ? '<span class="letter-progress" aria-live="polite">' + esc(pattern) + '</span><small>Assisted · review again</small>' : '<small>Need a little help?</small>') + '</div>';
  }
  function handleNextLetter() {
    var s = state.session, stat = staticCurrentStat();
    if (!s || !stat || s.status !== 'running' || s.paused || s.modalPaused || state.modalOpen || s.awaitingNext || (s.mode !== 'static' && s.mode !== 'mastery')) return;
    var chars = Array.from(C.canonicalForMode(stat.term,s.settings.answerMode));
    var typed = Array.from(C.answerKey(s.inputValue,s.settings.caseSensitive));
    var key = C.answerKey(chars.join(''),s.settings.caseSensitive);
    var prefix = key.indexOf(typed.join('')) === 0 ? typed.length : 0;
    var n = Math.max(s.letterReveal || 0, prefix);
    while(n < chars.length && /\s/.test(chars[n])) n++;
    if (n >= chars.length) return;
    s.letterReveal = n + 1;
    stat.attemptHinted = true; stat.hintUsed = true;
    renderPlay();
  }

  function hintAreaHtml(stat, hinted, disabled) {
    if (!state.session || (state.session.mode === 'initial' ? !authoredHint(stat) : !state.session.settings.hints)) return '';
    var button = '<button type="button" class="hint-btn" id="hintBtn" data-action="hint"' + (hinted || disabled ? ' disabled' : '') + '>' +
      icon('bulb', 'icon--sm') + (hinted ? 'Hint shown' : 'Reveal hint') + '</button>';
    var html = '<div class="hint-row"><span>Optional hint · counted separately</span>' + button + '</div>';
    if (hinted && stat) html += hintBoxHtml(stat, state.session.settings.answerMode);
    return html;
  }

  /* ------------------------------------------------------------------ */
  /* Shared play UI updates                                             */
  /* ------------------------------------------------------------------ */

  function updateMetricsUI() {
    var s = state.session;
    if (!s) return;
    var summary = C.summarizeStats(orderedStats(s));
    var metrics = metricsFor(s);
    var setText = function (selector, value) {
      var node = KS.$(selector);
      if (node) node.textContent = value;
    };
    setText('#metricScore', String(s.score));
    setText('#metricAccuracy', metrics.accuracy + '%');
    setText('#metricWpm', s.mode === 'choice' ? '—' : String(metrics.wpm));
    setText('#metricCoverage', summary.coverageCount + ' / ' + summary.total);
    setText('#metricMastery', summary.masteredCount + ' / ' + summary.total);
    var coverageBar = KS.$('#metricCoverageBar');
    if (coverageBar) coverageBar.style.width = C.percent(summary.coverageCount, summary.total) + '%';
    var masteryBar = KS.$('#metricMasteryBar');
    if (masteryBar) masteryBar.style.width = C.percent(summary.masteredCount, summary.total) + '%';
    var playScreen = KS.$('.play-screen');
    if (playScreen) {
      playScreen.dataset.coverageCount = String(summary.coverageCount);
      playScreen.dataset.masteryCount = String(summary.masteredCount);
      playScreen.dataset.total = String(summary.total);
      playScreen.dataset.correctChars = String(s.correctChars);
      playScreen.dataset.typedChars = String(s.typedChars);
      playScreen.dataset.elapsedMs = String(Math.round(s.elapsedMs));
    }
  }

  function updateStageHeader() {
    var s = state.session;
    if (!s) return;
    var sub = KS.$('#stageSub');
    if (sub) {
      if (s.mode === 'falling') sub.textContent = 'Level ' + s.level + ' · Wave ' + s.wave;
      else if ((s.mode === 'static' || s.mode === 'initial' || s.mode === 'choice')) sub.textContent = 'Untimed · one pass';
      else sub.textContent = 'Untimed · repeat until clear';
    }
  }

  function updateStageProgress() {
    var s = state.session;
    if (!s) return;
    var summary = C.summarizeStats(orderedStats(s));
    var left = KS.$('#progressLeft');
    var value = KS.$('#progressValue');
    var fill = KS.$('#stageProgressFill');
    var shown = 0;
    var label = 'Coverage';
    if (s.mode === 'falling') {
      shown = summary.coverageCount;
      label = 'Coverage';
    } else if ((s.mode === 'static' || s.mode === 'initial' || s.mode === 'choice')) {
      shown = Math.max(0, Math.min(summary.total, summary.total - s.queue.length + 1));
      label = 'Photo';
    } else {
      shown = summary.masteredCount;
      label = 'Mastery';
    }
    if (left) left.textContent = label;
    if (value) value.textContent = shown + ' / ' + summary.total;
    if (fill) fill.style.width = C.percent(shown, summary.total) + '%';
    updateStageHeader();
  }

  function updateTimerUI() {
    var s = state.session;
    if (!s) return;
    var node = KS.$('#timerValue');
    var cap = KS.$('#timerCaption');
    if (!node) return;
    var text;
    if (s.mode === 'falling' && s.limitMs) {
      var remaining = Math.max(0, s.limitMs - s.elapsedMs);
      text = C.formatTime(remaining, 'ceil');
      node.classList.toggle('is-urgent', remaining <= 10000);
      if (cap) cap.textContent = 'remaining';
    } else {
      text = C.formatTime(s.elapsedMs, 'floor');
      node.classList.remove('is-urgent');
      if (cap) cap.textContent = 'elapsed';
    }
    node.textContent = text;
    var playScreen = KS.$('.play-screen');
    if (playScreen) playScreen.dataset.elapsedMs = String(Math.round(s.elapsedMs));
  }

  function updateLivesUI() {
    var s = state.session;
    var host = KS.$('#livesPips');
    if (!s || !host || s.mode !== 'falling') return;
    var html = '';
    for (var i = 0; i < s.maxLives; i++) {
      html += KS.iconFilled('heart', 'life-pip' + (i < s.lives ? '' : ' is-lost'));
    }
    host.innerHTML = html;
  }

  function setInputClasses(input, mode) {
    if (!input) return;
    input.classList.remove('is-valid-prefix', 'is-invalid-prefix');
    if (mode === 'valid') input.classList.add('is-valid-prefix');
    else if (mode === 'invalid') input.classList.add('is-invalid-prefix');
  }

  function focusForScreen() {
    var s = state.session;
    if (!s) return;
    window.setTimeout(function () {
      if (state.session !== s) return;
      if (s.paused) {
        var resume = KS.$('#resumeBtn');
        if (resume) resume.focus();
        return;
      }
      if (s.mode !== 'falling' && s.awaitingNext) {
        var submit = KS.$('#answerSubmit');
        if (submit) submit.focus();
        return;
      }
      if (s.mode === 'choice') {
        var firstOption = KS.$('#choice0');
        if (firstOption && !firstOption.disabled) firstOption.focus();
        return;
      }
      var input = KS.$('#answerInput');
      if (input && !input.disabled) {
        input.focus();
        try { input.setSelectionRange(input.value.length, input.value.length); } catch (error) { /* ignore */ }
      }
    }, 0);
  }

  /* ------------------------------------------------------------------ */
  /* Falling cards                                                      */
  /* ------------------------------------------------------------------ */

  function measureZone() {
    var s = state.session;
    var zone = KS.$('#fallZone');
    if (!s || !zone) return;
    s.zone = { w: zone.clientWidth, h: zone.clientHeight };
  }

  function layoutFallingCard(card) {
    var s = state.session;
    if (!s || !card || !card.el || !s.zone) return;
    var w = s.zone.w;
    var h = s.zone.h;
    var laneCount = w < 540 ? 2 : 3;
    var lane = Math.max(0, Math.min(laneCount - 1, card.lane));
    var cardW = card.width || 184;
    var cardH = card.height || 192;
    var side = 12;
    var usable = Math.max(0, w - cardW - side * 2);
    var x = laneCount === 1 ? side + usable / 2 : side + lane * (usable / (laneCount - 1));
    var travel = Math.max(40, h - cardH - 6);
    var y = Math.max(0, card.progress) * travel;
    card.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
  }

  function measureCard(card) {
    if (!card || !card.el) return;
    card.width = card.el.offsetWidth || card.width || 184;
    card.height = card.el.offsetHeight || card.height || 192;
  }

  function handleResize() {
    var s = state.session;
    if (!s || s.mode !== 'falling') return;
    measureZone();
    s.active.forEach(function (card) {
      measureCard(card);
      layoutFallingCard(card);
    });
  }

  function spawnFallingCard(now) {
    var s = state.session;
    if (!s || s.status !== 'running') return null;
    var zone = KS.$('#fallZone');
    if (!zone) return null;
    if (!s.zone) measureZone();
    var id = null;
    while (s.queue.length) {
      var candidate = s.queue.shift();
      var inUse = s.active.some(function (card) { return card.id === candidate; });
      if (!inUse) { id = candidate; break; }
    }
    if (!id) return null;
    var stat = s.stats[id];
    var answer = KS.getAnswerById(id);
    var photo = markExposed(stat);
    var laneCount = s.zone && s.zone.w < 540 ? 2 : 3;
    var free = [];
    for (var i = 0; i < laneCount; i++) {
      if (!s.active.some(function (card) { return card.lane === i; })) free.push(i);
    }
    var lane = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * laneCount);
    var card = {
      id: id,
      lane: lane,
      progress: 0,
      durationSec: fallDurationSec(s),
      attemptHinted: false,
      el: null,
      width: 184,
      height: 192,
      removing: false
    };
    var el = document.createElement('div');
    el.className = 'photo-card';
    el.dataset.cardId = id;
    el.dataset.lane = String(lane);
    if (photo && photo.url) {
      el.innerHTML = '<img alt="Photo prompt" draggable="false" src="' + esc(photo.url) + '">';
    } else {
      el.innerHTML = '<img alt="Photo prompt" draggable="false">';
    }
    zone.appendChild(el);
    card.el = el;
    measureCard(card);
    card.el.dataset.progress = '0.000';
    s.active.push(card);
    layoutFallingCard(card);
    syncTarget(true);
    updateMetricsUI();
    updateStageProgress();
    return card;
  }

  function removeCardDom(card, outcomeClass) {
    if (!card || !card.el) return;
    var el = card.el;
    card.el = null;
    el.classList.remove('is-target');
    el.classList.add(outcomeClass);
    window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 190);
  }

  function activePrefix(prefix) {
    var s = state.session;
    if (!s || !prefix) return false;
    return s.active.some(function (card) {
      var stat = s.stats[card.id];
      return stat && stat.accepted.some(function (item) { return item.key.indexOf(prefix) === 0; });
    });
  }

  function exactActiveCard(key) {
    var s = state.session;
    if (!s || !key) return null;
    var matches = s.active.filter(function (card) {
      var stat = s.stats[card.id];
      return stat && stat.accepted.some(function (item) { return item.key === key; });
    });
    if (!matches.length) return null;
    matches.sort(function (a, b) { return b.progress - a.progress; });
    return matches[0];
  }

  function computeTargetCard() {
    var s = state.session;
    if (!s || !s.active.length) return null;
    var input = KS.$('#answerInput');
    var key = input ? C.answerKey(input.value, s.settings.caseSensitive) : s.inputKey;
    if (key) {
      var exact = exactActiveCard(key);
      if (exact) return exact;
      var matches = s.active.filter(function (card) {
        var stat = s.stats[card.id];
        return stat && stat.accepted.some(function (item) { return item.key.indexOf(key) === 0; });
      });
      if (matches.length) {
        matches.sort(function (a, b) { return b.progress - a.progress; });
        return matches[0];
      }
    }
    return s.active.slice().sort(function (a, b) { return b.progress - a.progress; })[0];
  }

  function syncTarget(updateHint) {
    var s = state.session;
    if (!s) return null;
    var target = computeTargetCard();
    var newId = target ? target.id : null;
    s.active.forEach(function (card) {
      if (card.el) card.el.classList.toggle('is-target', card.id === newId);
    });
    if (newId !== s.targetId) {
      s.targetId = newId;
      if (updateHint) updateFallingHintArea();
    }
    return target;
  }

  function updateFallingHintArea() {
    var host = KS.$('#hintArea');
    var s = state.session;
    if (!host || !s) return;
    if (!s.settings.hints) { host.innerHTML = ''; return; }
    var target = computeTargetCard();
    if (!target) {
      host.innerHTML = '<div class="hint-row"><span>Hints reveal a letter pattern. No card is on the field right now.</span></div>';
      return;
    }
    var stat = s.stats[target.id];
    host.innerHTML = hintAreaHtml(stat, !!target.attemptHinted, false);
  }

  function updateFallingFeedbackUI() {
    var s = state.session;
    var area = KS.$('#feedbackArea');
    if (!s || !area) return;
    area.innerHTML = feedbackMarkup(s.feedback);
  }

  function setFallingFeedback(fb, autoClearMs) {
    var s = state.session;
    if (!s) return;
    if (feedbackTimer !== null) { window.clearTimeout(feedbackTimer); feedbackTimer = null; }
    s.feedback = fb;
    updateFallingFeedbackUI();
    if (fb && autoClearMs) {
      feedbackTimer = window.setTimeout(function () {
        feedbackTimer = null;
        if (state.session === s && s.status === 'running') {
          s.feedback = null;
          updateFallingFeedbackUI();
        }
      }, autoClearMs);
    }
  }

  function clearFallingFeedback() {
    var s = state.session;
    if (!s || !s.feedback) return;
    if (feedbackTimer !== null) { window.clearTimeout(feedbackTimer); feedbackTimer = null; }
    s.feedback = null;
    updateFallingFeedbackUI();
  }

  function resetFallingInput() {
    var input = KS.$('#answerInput');
    var s = state.session;
    if (input) {
      input.value = '';
      setInputClasses(input, '');
    }
    if (s) { s.inputKey = ''; s.inputValue = ''; }
  }

  function scheduleNextAfterRemoval() {
    var s = state.session;
    if (!s || s.status !== 'running') return;
    if (!s.queue.length) return;
    var now = performance.now();
    var base = s.nextSpawnAt || (now + 900);
    if (s.active.length === 0) s.nextSpawnAt = Math.max(now + 650, Math.min(base, now + 1100));
    else s.nextSpawnAt = Math.max(now + 450, Math.min(base, now + 1150));
  }

  function updateWave() {
    var s = state.session;
    if (!s) return;
    var newWave = Math.min(10, 1 + Math.floor(s.correctCount / 10));
    if (newWave !== s.wave) {
      s.wave = newWave;
      updateStageHeader();
    }
  }

  function acceptFallingCard(card, typedDisplay) {
    var s = state.session;
    if (!s || !card || card.removing) return;
    card.removing = true;
    var stat = s.stats[card.id];
    var answer = KS.getAnswerById(card.id);
    var wasHinted = !!card.attemptHinted;
    resolveCorrect(stat, s.mode);
    s.score += C.scoreForAnswer(typedDisplay);
    s.correctCount++;
    updateWave();
    s.active = s.active.filter(function (item) { return item !== card; });
    removeCardDom(card, 'is-correct');
    resetFallingInput();
    setFallingFeedback(makeCorrectFeedback(stat, answer, typedDisplay, wasHinted), 2100);
    updateMetricsUI();
    updateStageProgress();
    syncTarget(true);
    if (allCleared(s)) {
      finishSession('complete', 380);
      return;
    }
    scheduleNextAfterRemoval();
  }

  function missFallingCard(card, reason, typedDisplay) {
    var s = state.session;
    if (!s || !card || card.removing) return;
    card.removing = true;
    var stat = s.stats[card.id];
    var answer = KS.getAnswerById(card.id);
    resolveMiss(stat);
    s.lives = Math.max(0, s.lives - 1);
    s.active = s.active.filter(function (item) { return item !== card; });
    removeCardDom(card, 'is-missed');
    resetFallingInput();
    s.queue.push(card.id);
    setFallingFeedback(makeMissFeedback(stat, answer, typedDisplay, reason), 2600);
    updateMetricsUI();
    updateStageProgress();
    updateLivesUI();
    syncTarget(true);
    if (s.lives <= 0) {
      finishSession('lives', 800);
      return;
    }
    scheduleNextAfterRemoval();
  }

  function handleFallingInput() {
    var s = state.session;
    if (!s || s.mode !== 'falling' || s.status !== 'running' || s.paused || s.modalPaused || state.modalOpen) return;
    var input = KS.$('#answerInput');
    if (!input) return;
    var newKey = C.answerKey(input.value, s.settings.caseSensitive);
    var oldKey = s.inputKey || '';
    if (newKey.length > oldKey.length) {
      for (var i = oldKey.length; i < newKey.length; i++) {
        var prefix = newKey.slice(0, i + 1);
        s.typedChars++;
        if (activePrefix(prefix)) s.correctChars++;
      }
    }
    s.inputKey = newKey;
    s.inputValue = input.value;
    clearFallingFeedback();
    if (!newKey) setInputClasses(input, '');
    else if (activePrefix(newKey)) setInputClasses(input, 'valid');
    else setInputClasses(input, 'invalid');
    syncTarget(true);
    updateMetricsUI();
    if (newKey) {
      var exact = exactActiveCard(newKey);
      if (exact) acceptFallingCard(exact, input.value);
    }
  }

  function submitFalling() {
    var s = state.session;
    if (!s || s.mode !== 'falling' || s.status !== 'running' || s.paused || s.modalPaused || state.modalOpen) return;
    var input = KS.$('#answerInput');
    if (!input) return;
    var raw = input.value.trim();
    if (!raw) {
      setFallingFeedback({
        type: 'notice',
        title: 'Type an answer first',
        body: 'Blank checks do not count as an attempt or cost a life.'
      });
      input.focus();
      return;
    }
    var key = C.answerKey(raw, s.settings.caseSensitive);
    var exact = exactActiveCard(key);
    if (exact) { acceptFallingCard(exact, raw); return; }
    var target = computeTargetCard();
    if (!target) { input.focus(); return; }
    missFallingCard(target, 'wrong', raw);
  }

  function startRAF() {
    var s = state.session;
    if (!s || s.mode !== 'falling' || s.status !== 'running' || s.paused || s.modalPaused || state.modalOpen) return;
    if (rafId !== null) return;
    s.lastFrame = performance.now();
    rafId = window.requestAnimationFrame(frameLoop);
  }

  function frameLoop(now) {
    rafId = null;
    var s = state.session;
    if (!s || s.mode !== 'falling' || s.status !== 'running' || s.paused || s.modalPaused || state.modalOpen) return;
    var dt = Math.min(0.06, Math.max(0, (now - s.lastFrame) / 1000));
    s.lastFrame = now;
    var zone = KS.$('#fallZone');
    if (zone) s.zone = { w: zone.clientWidth, h: zone.clientHeight };

    if (s.queue.length && s.active.length < maxActiveCards() && now >= s.nextSpawnAt) {
      var spawned = spawnFallingCard(now);
      if (spawned) s.nextSpawnAt = now + spawnIntervalMs(s);
    }

    var expired = [];
    for (var i = 0; i < s.active.length; i++) {
      var card = s.active[i];
      card.progress += dt / card.durationSec;
      if (card.progress >= 1) {
        card.progress = 1;
        expired.push(card);
      } else {
        layoutFallingCard(card);
        if (card.el) card.el.dataset.progress = card.progress.toFixed(3);
      }
    }
    for (var j = 0; j < expired.length; j++) {
      if (state.session !== s || s.status !== 'running') break;
      missFallingCard(expired[j], 'expired');
    }
    if (state.session === s && s.status === 'running' && !s.paused && !s.modalPaused && !state.modalOpen) {
      syncTarget(false);
      rafId = window.requestAnimationFrame(frameLoop);
    }
  }

  function beginFallingRuntime() {
    var s = state.session;
    if (!s || s.mode !== 'falling') return;
    if (s.runtimeStarted) return;
    s.runtimeStarted = true;
    measureZone();
    var now = performance.now();
    if (!s.active.length && s.queue.length) spawnFallingCard(now);
    s.nextSpawnAt = now + 1800;
    ensureTicker();
    updateTimerUI();
    updateLivesUI();
    updateMetricsUI();
    updateStageProgress();
    startRAF();
    focusForScreen();
  }

  /* ------------------------------------------------------------------ */
  /* Static quiz and mastery drill                                      */
  /* ------------------------------------------------------------------ */

  function photoChoiceOptions(s, stat) {
    var correct = C.canonicalForMode(stat.term, s.settings.answerMode);
    var correctKey = C.answerKey(correct, s.settings.caseSensitive);
    var seen = Object.create(null);
    seen[correctKey] = true;
    var alternatives = [];
    var candidates = state.dataset ? state.dataset.answers : s.pool;
    C.shuffle(candidates).forEach(function (answer) {
      var option = C.canonicalForMode(answer.term, s.settings.answerMode);
      var key = C.answerKey(option, s.settings.caseSensitive);
      if (key && !seen[key] && alternatives.length < 3) {
        seen[key] = true;
        alternatives.push(option);
      }
    });
    return C.shuffle([correct].concat(alternatives));
  }

  function handleChoice(index) {
    var s = state.session;
    if (!s || s.mode !== 'choice' || s.awaitingNext || s.paused || s.modalPaused || state.modalOpen || s.status !== 'running') return;
    var selected = s.choiceOptions[index];
    if (typeof selected !== 'string') return;
    var stat = staticCurrentStat();
    var answer = KS.getAnswerById(s.currentId);
    var correct = C.canonicalForMode(stat.term, s.settings.answerMode);
    var exact = C.answerKey(selected, s.settings.caseSensitive) === C.answerKey(correct, s.settings.caseSensitive);
    var wasHinted = !!stat.attemptHinted;
    s.choiceSelected = selected;
    if (exact) {
      resolveCorrect(stat, s.mode);
      s.score++;
      s.lastOutcome = 'correct';
      s.feedback = makeCorrectFeedback(stat, answer, selected, wasHinted);
    } else {
      resolveMiss(stat);
      s.lastOutcome = 'miss';
      s.feedback = makeMissFeedback(stat, answer, selected, 'wrong');
    }
    s.feedback.answer = stat.term;
    s.awaitingNext = true;
    renderPlay();
  }

  function prepareStaticCurrent() {
    var s = state.session;
    if (!s || !s.queue.length) return false;
    s.currentId = s.queue[0];
    var stat = s.stats[s.currentId];
    markExposed(stat);
    stat.attemptHinted = s.mode === 'initial';
    if (stat.attemptHinted) stat.hintUsed = true;
    s.awaitingNext = false;
    s.feedback = null;
    s.hintShown = false;
    s.letterReveal = 0;
    s.initialRevealed = false;
    s.choiceSelected = null;
    s.choiceOptions = s.mode === 'choice' ? photoChoiceOptions(s, stat) : [];
    s.inputValue = '';
    s.inputKey = '';
    s.lastOutcome = null;
    return true;
  }

  function staticCurrentStat() {
    var s = state.session;
    return s && s.currentId ? s.stats[s.currentId] : null;
  }

  // First-letter learning: the first correct keystroke unlocks the study label.
  function initialLetterFor(stat, settings) {
    return Array.from(C.canonicalForMode(stat.term, settings.answerMode))[0] || '';
  }

  function initialCopyInstruction(settings) {
    return 'Copy the ' + (settings.answerMode === 'first' ? 'first name' : settings.answerMode === 'last' ? 'last name' : 'full answer') + ', then press Enter.';
  }

  function revealInitial(s, stat, focusInput) {
    if (!s || !stat || s.mode !== 'initial' || s.initialRevealed || s.awaitingNext) return;
    s.initialRevealed = true;
    var prompt = KS.$('#initialPrompt');
    var label = KS.$('#initialPromptLabel');
    var letter = KS.$('#initialLetter');
    var button = KS.$('#answerSubmit');
    var note = KS.$('#inputNote');
    // Update only the clue so the current input, focus, and caret stay intact.
    if (prompt) {
      prompt.classList.add('is-revealed');
      prompt.setAttribute('aria-label', 'Name revealed: ' + stat.term);
    }
    if (label) label.textContent = 'Name revealed';
    if (letter) letter.textContent = stat.term;
    if (button) button.textContent = 'Check';
    if (note) note.textContent = initialCopyInstruction(s.settings);
    if (focusInput) {
      var input = KS.$('#answerInput');
      if (input && !input.disabled) input.focus();
    }
  }

  function submitStatic() {
    var s = state.session;
    if (!s || s.mode === 'falling' || s.status !== 'running' || s.paused || s.modalPaused || state.modalOpen) return;
    if (s.awaitingNext) { nextStatic(); return; }
    if (s.mode === 'choice') return;
    var input = KS.$('#answerInput');
    var raw = input ? input.value.trim() : '';
    var stat = staticCurrentStat();
    if (s.mode === 'initial' && !s.initialRevealed) {
      // The Reveal button / Enter is also an accessible alternative to typing the initial.
      revealInitial(s, stat, true);
      return;
    }
    if (!raw && s.mode !== 'initial') {
      s.inputValue = '';
      s.inputKey = '';
      s.feedback = {
        type: 'notice',
        title: 'Type an answer first',
        body: 'Blank answers do not count as an attempt. Type your answer, then press Enter.'
      };
      renderPlay();
      return;
    }
    var answer = KS.getAnswerById(s.currentId);
    var key = C.answerKey(raw, s.settings.caseSensitive);
    var exact = !!key && stat.accepted.some(function (item) { return item.key === key; });
    // Learning, not guessing: leave the revealed answer visible and allow correction.
    if (s.mode === 'initial' && !exact) {
      s.inputValue = raw;
      s.inputKey = key;
      s.feedback = {
        type: 'notice',
        title: 'Keep copying the name',
        body: initialCopyInstruction(s.settings) + ' No miss is counted.'
      };
      renderPlay();
      return;
    }
    var wasHinted = !!stat.attemptHinted;
    s.inputValue = raw;
    s.inputKey = key;
    if (exact) {
      resolveCorrect(stat, s.mode);
      s.score += C.scoreForAnswer(raw);
      s.lastOutcome = 'correct';
      s.feedback = makeCorrectFeedback(stat, answer, raw, wasHinted);
    } else {
      resolveMiss(stat);
      s.lastOutcome = 'miss';
      s.feedback = makeMissFeedback(stat, answer, raw, 'wrong');
    }
    if (s.mode === 'initial') {
      // Reveal the complete canonical label even when practicing first names.
      s.feedback.answer = stat.term;
      s.feedback.title = 'Practiced — name copied';
      s.feedback.body = 'Name shown as a learning aid. Try a regular quiz later for recall.';
    }
    s.awaitingNext = true;
    if (s.mode === 'mastery') {
      var id = s.queue.shift();
      if (!stat.mastered) s.queue.push(id);
    }
    renderPlay();
  }

  function nextStatic() {
    var s = state.session;
    if (!s || s.mode === 'falling' || !s.awaitingNext || s.status !== 'running') return;
    if ((s.mode === 'static' || s.mode === 'initial' || s.mode === 'choice')) s.queue.shift();
    if (!s.queue.length || !prepareStaticCurrent()) {
      finishSession('complete', 0);
      return;
    }
    renderPlay();
  }

  function handleStaticInput() {
    var s = state.session;
    if (!s || s.mode === 'falling' || s.mode === 'choice') return;
    var input = KS.$('#answerInput');
    if (!input) return;
    var stat = staticCurrentStat();
    s.inputValue = input.value;
    var key = C.answerKey(input.value, s.settings.caseSensitive);
    if (s.mode === 'initial' && !s.initialRevealed && stat && key) {
      var typedInitial = Array.from(key)[0];
      var shownInitial = C.answerKey(initialLetterFor(stat, s.settings), s.settings.caseSensitive);
      if (typedInitial === shownInitial) revealInitial(s, stat, false);
    }
    var oldKey = s.inputKey || '';
    if (key.length > oldKey.length && stat) {
      for (var i = oldKey.length; i < key.length; i++) {
        var prefix = key.slice(0, i + 1);
        s.typedChars++;
        if (stat.accepted.some(function (item) { return item.key.indexOf(prefix) === 0; })) s.correctChars++;
      }
    }
    s.inputKey = key;
    updateMetricsUI();
    if (s.mode === 'initial') { setInputClasses(input, ''); return; }
    if (!key) { setInputClasses(input, ''); return; }
    if (!stat) return;
    setInputClasses(input, stat.accepted.some(function (item) { return item.key.indexOf(key) === 0; }) ? 'valid' : 'invalid');
  }

  function handleHintClick() {
    var s = state.session;
    if (!s || s.status !== 'running' || s.paused || s.modalPaused || state.modalOpen) return;
    if (s.mode === 'initial' ? !authoredHint(staticCurrentStat()) : !s.settings.hints) return;
    if (s.mode === 'falling') {
      var target = computeTargetCard();
      if (!target || target.attemptHinted) return;
      target.attemptHinted = true;
      var stat = s.stats[target.id];
      stat.attemptHinted = true;
      stat.hintUsed = true;
      updateFallingHintArea();
      var input = KS.$('#answerInput');
      if (input) input.focus();
    } else {
      if (s.awaitingNext || s.hintShown) return;
      var stat2 = staticCurrentStat();
      if (!stat2) return;
      stat2.attemptHinted = true;
      stat2.hintUsed = true;
      s.hintShown = true;
      renderPlay();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Pause, modal, end                                                  */
  /* ------------------------------------------------------------------ */

  function togglePause() {
    var s = state.session;
    if (!s || s.status !== 'running' || state.modalOpen) return;
    if (!s.paused) {
      s.paused = true;
      stopRAF();
      KS.updateTopbar();
      if (s.mode === 'falling') {
        var overlay = KS.$('#pauseOverlay');
        if (overlay) overlay.hidden = false;
        var input = KS.$('#answerInput');
        if (input) input.disabled = true;
        var submit = KS.$('#answerSubmit');
        if (submit) submit.disabled = true;
        var hintBtn = KS.$('#hintBtn');
        if (hintBtn) hintBtn.disabled = true;
        var pauseBtn = KS.$('#pauseBtn');
        if (pauseBtn) pauseBtn.disabled = true;
        var resume = KS.$('#resumeBtn');
        if (resume) resume.focus();
      } else {
        renderPlay();
      }
    } else {
      s.paused = false;
      KS.updateTopbar();
      if (s.mode === 'falling') {
        var overlay2 = KS.$('#pauseOverlay');
        if (overlay2) overlay2.hidden = true;
        var input2 = KS.$('#answerInput');
        if (input2) { input2.disabled = false; }
        var submit2 = KS.$('#answerSubmit');
        if (submit2) submit2.disabled = false;
        var pauseBtn2 = KS.$('#pauseBtn');
        if (pauseBtn2) pauseBtn2.disabled = false;
        updateFallingHintArea();
        startRAF();
        focusForScreen();
      } else {
        renderPlay();
      }
    }
  }

  function suspendForModal() {
    var s = state.session;
    if (!s || s.status !== 'running') return;
    s.modalPaused = true;
    stopRAF();
  }

  function resumeAfterModal() {
    var s = state.session;
    if (!s || !s.modalPaused) return;
    s.modalPaused = false;
    if (state.modalOpen || s.paused || s.status !== 'running') return;
    if (s.mode === 'falling') {
      startRAF();
      focusForScreen();
    } else {
      focusForScreen();
    }
  }

  function openEndConfirm() {
    var s = state.session;
    if (!s) return;
    KS.openModal({
      title: 'End this session?',
      body: 'KappSight will show results for the answers completed so far. Cards that have not been answered are not counted as missed.',
      confirmLabel: 'End & see results',
      cancelLabel: 'Keep playing',
      onConfirm: function () { endSession('ended'); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Play screen rendering                                              */
  /* ------------------------------------------------------------------ */

  function stageTopHtml(s) {
    var summary = C.summarizeStats(orderedStats(s));
    var progressLabel = 'Coverage';
    var progressValue = summary.coverageCount + ' / ' + summary.total;
    var progressPercent = C.percent(summary.coverageCount, summary.total);
    if ((s.mode === 'static' || s.mode === 'initial' || s.mode === 'choice')) {
      progressLabel = 'Photo';
      progressValue = Math.min(summary.total, summary.total - s.queue.length + 1) + ' / ' + summary.total;
      progressPercent = C.percent(Math.min(summary.total, summary.total - s.queue.length + 1), summary.total);
    } else if (s.mode === 'mastery') {
      progressLabel = 'Mastery';
      progressValue = summary.masteredCount + ' / ' + summary.total;
      progressPercent = C.percent(summary.masteredCount, summary.total);
    }
    var sub = s.mode === 'falling' ? 'Level ' + s.level + ' · Wave ' + s.wave : (s.mode === 'static' || s.mode === 'initial' || s.mode === 'choice') ? 'Untimed · one pass' : 'Untimed · repeat until clear';
    var timerText;
    var timerCaption;
    var urgent = false;
    if (s.mode === 'falling' && s.limitMs) {
      var remaining = Math.max(0, s.limitMs - s.elapsedMs);
      timerText = C.formatTime(remaining, 'ceil');
      timerCaption = 'remaining';
      urgent = remaining <= 10000;
    } else {
      timerText = C.formatTime(s.elapsedMs, 'floor');
      timerCaption = 'elapsed';
    }
    var statusHtml;
    if (s.mode === 'falling') {
      var pips = '';
      for (var i = 0; i < s.maxLives; i++) pips += KS.iconFilled('heart', 'life-pip' + (i < s.lives ? '' : ' is-lost'));
      statusHtml = '<div class="timer-box"><span class="timer-value' + (urgent ? ' is-urgent' : '') + '" id="timerValue">' + esc(timerText) + '</span><span class="timer-caption" id="timerCaption">' + timerCaption + '</span></div>' +
        '<div class="lives-box"><div class="lives-pips" id="livesPips" aria-label="' + s.lives + ' of ' + s.maxLives + ' lives remaining">' + pips + '</div><span class="timer-caption">lives</span></div>';
    } else {
      statusHtml = '<div class="timer-box"><span class="timer-value" id="timerValue">' + esc(timerText) + '</span><span class="timer-caption" id="timerCaption">' + timerCaption + '</span></div>' +
        '<span class="stage-chip">Untimed</span>';
    }
    return '<div class="stage-top">' +
      '<div class="stage-id"><span class="eyebrow">' + esc(KS.modeLabel(s.mode)) + '</span><span class="stage-sub" id="stageSub">' + esc(sub) + '</span></div>' +
      '<div class="stage-progress"><div class="progress-track"><span class="progress-fill" id="stageProgressFill" style="width:' + progressPercent + '%"></span></div>' +
        '<div class="progress-label"><span id="progressLeft">' + esc(progressLabel) + '</span><strong id="progressValue">' + esc(progressValue) + '</strong></div></div>' +
      '<div class="stage-status">' + statusHtml + '</div>' +
    '</div>';
  }

  function staticPhotoHtml(s, answerHtml) {
    var stat = staticCurrentStat();
    var photo = stat ? stat.lastPhoto : null;
    var classes = 'photo-focus';
    var mark = '';
    if (s.awaitingNext && s.lastOutcome === 'correct') {
      classes += ' is-correct';
      mark = '<span class="photo-focus-mark photo-focus-mark--correct">' + icon('check') + '</span>';
    } else if (s.awaitingNext && s.lastOutcome === 'miss') {
      classes += ' is-missed';
      mark = '<span class="photo-focus-mark photo-focus-mark--missed">' + icon('x') + '</span>';
    }
    var img = photo && photo.url
      ? '<img alt="Photo prompt" draggable="false" src="' + esc(photo.url) + '">'
      : '<img alt="Photo prompt" draggable="false">';
    return '<div class="static-zone" id="staticZone"><div class="study-focus-card"><div class="' + classes + '" id="photoFocus">' + mark + img + '</div>' + answerHtml + '</div></div>';
  }

  function pauseOverlayHtml(s) {
    return '<div class="pause-overlay" id="pauseOverlay"' + (s.paused ? '' : ' hidden') + '>' +
      '<div class="pause-card" role="dialog" aria-modal="true" aria-labelledby="pauseTitle">' +
        '<div class="pause-icon">' + icon('pause', 'icon--lg') + '</div>' +
        '<h2 id="pauseTitle">Session paused</h2>' +
        '<p>' + (s.mode === 'falling' ? 'Timer and card descent are frozen. Take your time.' : 'Timer and input are frozen. Take your time.') + '</p>' +
        '<div class="pause-actions"><button type="button" class="btn btn-primary" id="resumeBtn" data-action="resume">' + icon('play', 'icon--sm') + 'Resume</button>' +
        '<button type="button" class="btn btn-ghost" data-action="end">End session</button></div>' +
      '</div>' +
    '</div>';
  }

  function photoChoiceMarkup(s, stat, disabled) {
    var canonical = C.canonicalForMode(stat.term, s.settings.answerMode);
    var key = C.answerKey(canonical, s.settings.caseSensitive);
    var html = '<div class="choice-list" role="group" aria-label="Possible names">';
    s.choiceOptions.forEach(function (option, index) {
      var isCorrect = C.answerKey(option, s.settings.caseSensitive) === key;
      var classes = 'choice-option';
      if (s.awaitingNext && isCorrect) classes += ' is-correct';
      if (s.awaitingNext && option === s.choiceSelected && !isCorrect) classes += ' is-missed';
      html += '<button type="button" class="' + classes + '" id="choice' + index + '" data-action="choice" data-choice-index="' + index + '"' + (disabled ? ' disabled' : '') + '>' + esc(option) + '</button>';
    });
    html += '</div>';
    if (s.awaitingNext) {
      html += '<form id="answerForm" class="choice-continue"><button type="submit" class="btn btn-primary" id="answerSubmit"' + (s.paused ? ' disabled' : '') + '>' + (s.queue.length <= 1 ? 'See results' : 'Next photo') + '</button></form>';
    }
    return html;
  }

  function answerPanelHtml(s) {
    var titles = {
      falling: 'What is in the photo?',
      static: 'Name what you see.',
      initial: 'Learn the name.',
      choice: 'Choose the name.',
      mastery: 'Clear your review set.'
    };
    var helps = {
      falling: 'Type the answer and press Enter. A correct match clears its card; wrong or expired cards cost a life.',
      static: 'Type the answer, then press Enter. Filenames stay hidden.',
      initial: 'Type the displayed first letter to reveal the whole name. Then copy it while looking at the photo.',
      choice: 'Select the name that matches this photo.',
      mastery: 'Cards return until each is answered correctly without a hint.'
    };
    var stat = s.mode === 'falling' ? null : staticCurrentStat();
    var disabled = s.paused || s.status !== 'running' || (s.mode !== 'falling' && s.awaitingNext);
    var submitLabel = s.mode === 'initial' && !s.initialRevealed ? 'Reveal' : 'Check';
    if (s.mode !== 'falling' && s.awaitingNext) {
      if ((s.mode === 'static' || s.mode === 'initial' || s.mode === 'choice')) submitLabel = s.queue.length <= 1 ? 'See results' : 'Next photo';
      else submitLabel = s.queue.length === 0 ? 'Finish drill' : 'Next card';
    }
    var note;
    if (s.paused) note = 'Paused — timer and cards are frozen.';
    else if (s.mode === 'falling') note = 'Exact answers clear immediately. Blank checks do not count.';
    else if (s.awaitingNext) note = 'Press Enter or choose the button to continue.';
    else if (s.mode === 'initial') note = s.initialRevealed ? initialCopyInstruction(s.settings) : 'Type the letter shown. The name appears immediately — no Enter needed.';
    else if (s.mode === 'mastery') note = 'A hint or a miss returns the card later.';
    else note = 'Blank answers do not count as an attempt.';
    var initialHtml = '';
    if (s.mode === 'initial' && !s.awaitingNext && stat) {
      var initial = initialLetterFor(stat, s.settings);
      var revealed = s.initialRevealed;
      initialHtml = '<div class="initial-prompt' + (revealed ? ' is-revealed' : '') + '" id="initialPrompt" aria-live="polite" aria-label="' + esc(revealed ? 'Name revealed: ' + stat.term : 'First letter: ' + initial) + '"><span id="initialPromptLabel">' + (revealed ? 'Name revealed' : 'First letter') + '</span><strong id="initialLetter">' + esc(revealed ? stat.term : initial) + '</strong></div>';
    }
    var hintHtml = s.mode === 'falling' ? '' : letterHelpHtml(s, stat, disabled) + hintAreaHtml(stat, s.hintShown, disabled);
    var feedbackHtml = s.mode === 'falling' ? '' : feedbackMarkup(s.feedback);
    return '<section class="answer-content" aria-label="Answer and feedback">' +
      '<div class="panel-head"><div><span class="eyebrow">' + esc(KS.modeLabel(s.mode)) + ' · ' + esc(KS.answerModeLabel(s.settings.answerMode)) + '</span>' +
        '<h1 class="panel-title" id="panelTitle">' + esc(titles[s.mode]) + '</h1></div></div>' +
      '<p class="panel-help" id="panelHelp">' + esc(helps[s.mode]) + '</p>' +
      initialHtml +
      (s.mode === 'choice' ? photoChoiceMarkup(s, stat, disabled) :
      '<form class="answer-form" id="answerForm" autocomplete="off" novalidate>' +
        '<label for="answerInput" class="sr-only">Your answer</label>' +
        '<div class="answer-row">' +
          '<input class="answer-input" id="answerInput" name="answer" type="text" maxlength="80" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Type the answer…" value="' + esc(s.mode === 'falling' ? '' : s.inputValue || '') + '"' + (disabled ? ' disabled' : '') + '>' +
          '<button type="submit" class="btn btn-primary answer-submit" id="answerSubmit"' + (s.paused || s.status !== 'running' ? ' disabled' : '') + '>' + esc(submitLabel) + '</button>' +
        '</div>' +
        '<p class="input-note" id="inputNote">' + esc(note) + '</p>' +
      '</form>') +
      '<div class="hint-area" id="hintArea">' + hintHtml + '</div>' +
      '<div class="feedback-area" id="feedbackArea" aria-live="polite">' + feedbackHtml + '</div>' +
      '</section>';
  }

  function panelHtml(s, answerHtml) {
    var summary = C.summarizeStats(orderedStats(s));
    var metrics = metricsFor(s);
    return '<aside class="control-panel" id="controlPanel" aria-label="Session controls and statistics">' +
      (s.mode === 'falling' ? answerHtml + '<div class="panel-spacer"></div>' : '<h2 class="focus-session-heading">Session</h2>') +
      '<div class="metrics" aria-label="Session metrics">' +
        '<div class="metrics-top">' +
          '<div><span class="metric-value" id="metricScore">' + s.score + '</span><span class="metric-label">Score</span></div>' +
          '<div><span class="metric-value" id="metricAccuracy">' + metrics.accuracy + '%</span><span class="metric-label">Accuracy</span></div>' +
          '<div><span class="metric-value" id="metricWpm">' + (s.mode === 'choice' ? '—' : metrics.wpm) + '</span><span class="metric-label">WPM</span></div>' +
        '</div>' +
        '<div class="metrics-bars">' +
          '<div><div class="metric-bar-head"><span class="metric-bar-label">Coverage</span><span class="metric-bar-value" id="metricCoverage">' + summary.coverageCount + ' / ' + summary.total + '</span></div>' +
            '<div class="metric-bar-track"><span class="metric-bar-fill" id="metricCoverageBar" style="width:' + C.percent(summary.coverageCount, summary.total) + '%"></span></div></div>' +
          '<div><div class="metric-bar-head"><span class="metric-bar-label">Mastery</span><span class="metric-bar-value" id="metricMastery">' + summary.masteredCount + ' / ' + summary.total + '</span></div>' +
            '<div class="metric-bar-track"><span class="metric-bar-fill metric-bar-fill--mastery" id="metricMasteryBar" style="width:' + C.percent(summary.masteredCount, summary.total) + '%"></span></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="panel-actions">' +
        '<button type="button" class="btn btn-secondary" id="pauseBtn" data-action="pause"' + (s.paused || s.status !== 'running' ? ' disabled' : '') + '>' + icon('pause', 'icon--sm') + 'Pause' + '<span style="margin-left:auto;font-family:var(--font-mono);font-size:9px;color:var(--faint)">ESC</span></button>' +
        '<button type="button" class="btn btn-ghost btn-danger" id="endBtn" data-action="end">End session</button>' +
      '</div>' +
    '</aside>';
  }

  function renderPlay() {
    var s = state.session;
    var screen = KS.$('#screen');
    if (!s || !screen) return;
    if (s.mode !== 'falling' && !s.currentId) {
      if (!prepareStaticCurrent()) return;
    }
    var answerHtml = answerPanelHtml(s);
    var stageBody;
    var bottomHtml;
    if (s.mode === 'falling') {
      stageBody = '<div class="fall-zone" id="fallZone"></div>';
      bottomHtml = '<div class="stage-bottom"><span>Miss line</span><span>Cards crossing this line cost a life</span></div>';
    } else {
      stageBody = staticPhotoHtml(s, answerHtml);
      bottomHtml = '<div class="stage-bottom stage-bottom--static"><span>Photo prompt · filenames hidden</span><span>' + (s.mode === 'mastery' ? 'Repeat until clear' : 'One pass · untimed') + '</span></div>';
    }
    screen.innerHTML = '<section class="play-screen" data-mode="' + esc(s.mode) + '" aria-label="' + esc(KS.modeLabel(s.mode)) + ' session">' +
      '<div class="play-layout">' +
        '<div class="stage" id="stage">' +
          stageTopHtml(s) +
          stageBody +
          bottomHtml +
          pauseOverlayHtml(s) +
        '</div>' +
        panelHtml(s, answerHtml) +
      '</div>' +
    '</section>';
    bindPlay();
    if (s.mode === 'falling') {
      beginFallingRuntime();
    } else {
      ensureTicker();
      updateTimerUI();
      updateMetricsUI();
      updateStageProgress();
      focusForScreen();
    }
  }

  function bindPlay() {
    var screen = KS.$('#screen');
    if (!screen) return;

    screen.onclick = function (event) {
      var target = event.target.closest('button, [data-action]');
      if (!target || !screen.contains(target)) return;
      var action = target.dataset.action;
      if (!action && target.id === 'hintBtn') action = 'hint';
      if (action === 'pause') { togglePause(); return; }
      if (action === 'resume') { togglePause(); return; }
      if (action === 'end') { openEndConfirm(); return; }
      if (action === 'hint') { handleHintClick(); return; }
      if (action === 'next-letter') { handleNextLetter(); return; }
      if (action === 'choice') { handleChoice(Number(target.dataset.choiceIndex)); return; }
    };

    screen.onsubmit = function (event) {
      if (event.target && event.target.id === 'answerForm') {
        event.preventDefault();
        var s = state.session;
        if (!s) return;
        if (s.mode === 'falling') submitFalling();
        else submitStatic();
      }
    };

    screen.oninput = function (event) {
      var s = state.session;
      if (!s) return;
      if (event.target && event.target.id === 'answerInput') {
        if (s.mode === 'falling') handleFallingInput();
        else handleStaticInput();
      }
    };
  }

  function pauseIfHidden() {
    if (document.hidden) {
      var s = state.session;
      if (s && s.status === 'running' && !s.paused && !state.modalOpen) togglePause();
    }
  }

  KS.startSession = startSession;
  KS.renderPlay = renderPlay;
  KS.abortSession = abortSession;
  KS.endSession = endSession;
  KS.togglePause = togglePause;
  KS.suspendForModal = suspendForModal;
  KS.resumeAfterModal = resumeAfterModal;
  KS.pauseIfHidden = pauseIfHidden;
})();

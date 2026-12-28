/* KappSight local-only session report. */
(function () {
  'use strict';

  var C = window.KappSightCore;
  var KS = window.KS;
  var state = KS.state;
  var esc = KS.esc;
  var icon = KS.icon;

  function statusInfo(item) {
    if (item.status === 'mastered') return { label: 'Mastered', cls: 'status-chip--ok', iconName: 'check' };
    if (item.status === 'missed') return { label: 'Needs review', cls: 'status-chip--error', iconName: 'x' };
    if (item.status === 'hinted') return { label: 'Hinted', cls: 'status-chip--hint', iconName: 'bulb' };
    if (item.status === 'not-shown') return { label: 'Not shown', cls: 'status-chip--neutral', iconName: 'info' };
    return { label: 'Exposed', cls: 'status-chip--neutral', iconName: 'info' };
  }

  function headline(report) {
    var s = report.session;
    if (s.endReason === 'ended') return 'Session ended.';
    if (s.endReason === 'lives') return 'Out of lives.';
    if (s.endReason === 'time') return 'Time’s up.';
    if (s.mode === 'falling') return 'Set cleared.';
    if (s.mode === 'mastery') return 'Drill complete.';
    return 'Quiz complete.';
  }

  function ledeText(report) {
    var s = report.session;
    var reviewCount = report.reviewIds.length;
    if (s.mode === 'mastery') {
      if (reviewCount === 0) return 'Every card in the mastery drill was cleared correctly without a hint.';
      return 'You cleared ' + s.mastery.count + ' of ' + s.mastery.total + ' cards without a hint. ' + reviewCount + ' card' + (reviewCount === 1 ? ' is' : 's are') + ' still open for review.';
    }
    if (s.coverage.count === 0) return 'The session ended before any photo was shown. Nothing was added to review.';
    var text = 'You exposed ' + s.coverage.count + ' of ' + s.coverage.total + ' unique answers and mastered ' + s.mastery.count + ' of ' + s.coverage.total + '.';
    if (reviewCount === 0) text += ' Every exposed answer was mastered on the first unhinted attempt.';
    else text += ' ' + reviewCount + ' answer' + (reviewCount === 1 ? ' is' : 's are') + ' queued for mastery review.';
    return text;
  }

  function reviewRowHtml(item) {
    var answer = KS.getAnswerById(item.id);
    var photo = answer && answer.photos && answer.photos.length ? answer.photos[0] : null;
    var thumb = photo && photo.url
      ? '<img class="review-thumb" alt="" draggable="false" src="' + esc(photo.url) + '">'
      : '<div class="review-thumb" aria-hidden="true"></div>';
    var info = statusInfo(item);
    var accepted = item.accepted && item.accepted.length ? item.accepted.join(' · ') : item.term;
    var counts;
    if (!item.exposed) counts = 'not shown';
    else {
      counts = item.corrects + ' correct · ' + item.misses + ' miss' + (item.misses === 1 ? '' : 'es');
      if (item.hintUsed) counts += ' · hint';
      counts += ' · ' + item.exposures + '× shown';
    }
    return '<div class="review-row" data-answer-id="' + esc(item.id) + '" data-status="' + esc(item.status) + '">' +
      thumb +
      '<div class="review-main">' +
        '<div class="review-term"><span>' + esc(item.term) + '</span>' +
          (item.photoCount > 1 ? '<small>' + item.photoCount + ' photos · rotates as one answer</small>' : '') +
        '</div>' +
        '<div class="review-accepted">Accepted: ' + esc(accepted) + '</div>' +
        (item.definition ? '<div class="review-definition">' + esc(item.definition) + '</div>' : '') +
      '</div>' +
      '<div class="review-side">' +
        '<span class="status-chip ' + info.cls + '">' + icon(info.iconName, 'icon--xs') + esc(info.label) + '</span>' +
        '<span class="review-counts">' + esc(counts) + '</span>' +
      '</div>' +
    '</div>';
  }

  function settingsListHtml(report) {
    var s = report.session;
    var rows = [];
    rows.push(['Mode', s.modeLabel]);
    rows.push(['Answer format', s.answerModeLabel]);
    rows.push(['Aliases', s.acceptAliases ? 'Accepted' : 'Off']);
    rows.push(['Case', s.caseSensitive ? 'Case-sensitive' : 'Case-insensitive']);
    rows.push(['Hints', s.mode === 'initial' ? 'Automatic first letter' : s.hintsEnabled ? 'Available' : 'Off']);
    if (s.mode === 'falling') {
      rows.push(['Difficulty', 'Level ' + s.level]);
      rows.push(['Lives', String(s.livesMax)]);
      rows.push(['Time limit', s.timeLimitSec ? s.timeLimitSec + ' sec' : 'Untimed']);
    } else {
      rows.push(['Time limit', 'Untimed']);
    }
    rows.push(['Order', s.randomize ? 'Randomized' : 'Source order']);
    rows.push(['Unique answers', String(s.coverage.total)]);
    rows.push(['Elapsed', s.elapsedLabel]);
    rows.push(['Ended', s.endReasonLabel]);
    return rows.map(function (row) {
      return '<dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd>';
    }).join('');
  }

  function resultsHtml(report) {
    var s = report.session;
    var reviewCount = report.reviewIds.length;
    var rows = report.answers.map(reviewRowHtml).join('');
    var metrics =
      '<div class="results-metrics">' +
        '<div class="metric-card"><span class="result-metric-label">Score</span><span class="result-metric-value" data-result-score="' + s.score + '">' + s.score + '</span><span class="result-metric-sub">' + (s.mode === 'choice' ? '1 point per correct choice' : '2 points per accepted character') + '</span></div>' +
        '<div class="metric-card"><span class="result-metric-label">Accuracy</span><span class="result-metric-value" data-result-accuracy="' + s.accuracy + '">' + s.accuracy + '<small>%</small></span><span class="result-metric-sub">' + (s.mode === 'choice' ? s.correctResponses + ' correct of ' + (s.correctResponses + s.misses) + ' choices' : s.correctChars + ' correct of ' + s.typedChars + ' keys') + '</span></div>' +
        '<div class="metric-card"><span class="result-metric-label">WPM</span><span class="result-metric-value" data-result-wpm="' + s.wpm + '">' + (s.mode === 'choice' ? '—' : s.wpm) + '</span><span class="result-metric-sub">' + (s.mode === 'choice' ? 'Not a typing mode' : 'correct characters ÷ 5 per minute') + '</span></div>' +
        '<div class="metric-card metric-card--coverage"><span class="result-metric-label">Coverage</span><span class="result-metric-value" data-result-coverage="' + s.coverage.count + '">' + s.coverage.count + '<small>/ ' + s.coverage.total + '</small></span><span class="result-metric-sub">unique answers exposed</span></div>' +
        '<div class="metric-card metric-card--mastery"><span class="result-metric-label">Mastery</span><span class="result-metric-value" data-result-mastery="' + s.mastery.count + '">' + s.mastery.count + '<small>/ ' + s.mastery.total + '</small></span><span class="result-metric-sub">' + (s.mode === 'mastery' ? 'cleared without a hint' : 'first try, unhinted') + '</span></div>' +
        '<div class="metric-card metric-card--review"><span class="result-metric-label">Review queue</span><span class="result-metric-value" data-result-review="' + reviewCount + '">' + reviewCount + '</span><span class="result-metric-sub">' + esc(s.elapsedLabel) + ' · ' + esc(s.endReasonLabel) + '</span></div>' +
      '</div>';

    var strip = '<div class="results-strip">' +
      '<span>' + icon('cards', 'icon--xs') + '<strong>' + esc(s.modeLabel) + '</strong></span>' +
      '<span class="strip-dot"></span>' +
      '<span>' + s.correctResponses + ' correct response' + (s.correctResponses === 1 ? '' : 's') + '</span>' +
      '<span class="strip-dot"></span>' +
      '<span>' + s.misses + ' miss' + (s.misses === 1 ? '' : 'es') + '</span>' +
      '<span class="strip-dot"></span>' +
      '<span>' + s.hintsUsed + ' hint' + (s.hintsUsed === 1 ? '' : 's') + '</span>' +
      '<span class="strip-dot"></span>' +
      '<span>' + reviewCount + ' to review</span>' +
      '<span class="strip-note">Local-only report · nothing left this tab</span>' +
    '</div>';

    var nextHtml;
    if (reviewCount > 0) {
      nextHtml = '<div class="side-card next-card">' +
        '<span class="eyebrow">Next step</span>' +
        '<h2 style="margin-top:6px">Review ' + reviewCount + ' answer' + (reviewCount === 1 ? '' : 's') + ' in Mastery drill</h2>' +
        '<p>Mastery drill brings back missed, hinted, or unmastered answers until each one is cleared correctly without a hint. It stays untimed.</p>' +
        '<button type="button" class="btn btn-primary" data-action="practice-review">' + icon('refresh', 'icon--sm') + 'Practice review</button>' +
      '</div>';
    } else {
      nextHtml = '<div class="side-card next-card">' +
        '<span class="eyebrow">Next step</span>' +
        '<h2 style="margin-top:6px">Nothing queued for review</h2>' +
        '<p>' + (s.mode === 'mastery' ? 'Every card in this drill was cleared without a hint. Replay the drill or start a new setup when you are ready.' : 'Every exposed answer was mastered on the first unhinted attempt. Replay this set or start a new setup when you are ready.') + '</p>' +
        '<button type="button" class="btn btn-primary" data-action="replay">' + icon('rotate', 'icon--sm') + 'Replay this session</button>' +
      '</div>';
    }

    return '<div class="results-wrap">' +
      '<div class="results-head">' +
        '<div>' +
          '<span class="eyebrow">Session report · ' + esc(s.modeLabel) + '</span>' +
          '<h1>' + esc(headline(report)) + '</h1>' +
          '<p class="results-lede">' + esc(ledeText(report)) + '</p>' +
        '</div>' +
        '<div class="results-actions">' +
          (reviewCount > 0 ? '<button type="button" class="btn btn-primary" data-action="practice-review">' + icon('refresh', 'icon--sm') + 'Practice review</button>' : '') +
          '<button type="button" class="btn btn-secondary" data-action="replay">' + icon('rotate', 'icon--sm') + 'Replay</button>' +
          '<button type="button" class="btn btn-secondary" data-action="new-setup">' + icon('sliders', 'icon--sm') + 'New setup</button>' +
          '<span class="results-actions-divider" aria-hidden="true"></span>' +
          '<button type="button" class="btn btn-ghost" data-action="export-json">' + icon('download', 'icon--sm') + 'Export JSON</button>' +
          '<button type="button" class="btn btn-ghost" data-action="print-report">' + icon('printer', 'icon--sm') + 'Print</button>' +
        '</div>' +
      '</div>' +
      metrics +
      strip +
      '<div class="results-grid">' +
        '<section class="review-card" aria-label="Answer review">' +
          '<div class="review-head"><h2>Answer review</h2><p>' + report.answers.length + ' unique answers · ' + reviewCount + ' to review</p></div>' +
          '<div class="review-list">' + rows + '</div>' +
        '</section>' +
        '<aside class="side-column">' +
          nextHtml +
          '<div class="side-card">' +
            '<h2>Session settings</h2>' +
            '<dl class="settings-list">' + settingsListHtml(report) + '</dl>' +
          '</div>' +
          '<div class="side-card">' +
            '<h2>Local-only report</h2>' +
            '<p>This report exists only in this browser tab. Export a JSON copy or print it if you need a record.</p>' +
            '<div class="local-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-action="export-json">' + icon('download', 'icon--sm') + 'Export JSON</button>' +
              '<button type="button" class="btn btn-secondary btn-sm" data-action="print-report">' + icon('printer', 'icon--sm') + 'Print report</button>' +
            '</div>' +
            '<p class="local-note">Exports include answer labels, counts, and scores. They never include photo files, blob URLs, or local folder paths.</p>' +
          '</div>' +
        '</aside>' +
      '</div>' +
    '</div>';
  }

  function exportPayload(report) {
    var s = report.session;
    var reviewTerms = report.reviewIds.map(function (id) {
      var item = report.answers.filter(function (answer) { return answer.id === id; })[0];
      return item ? item.term : id;
    });
    return {
      app: 'KappSight',
      version: report.version,
      exportedAt: new Date().toISOString(),
      localOnly: true,
      session: s,
      settingsSummary: report.settingsSummary,
      review: { count: reviewTerms.length, terms: reviewTerms },
      answers: report.answers.map(function (item) {
        return {
          term: item.term,
          accepted: item.accepted,
          definition: item.definition,
          photoCount: item.photoCount,
          exposed: item.exposed,
          exposures: item.exposures,
          attempts: item.attempts,
          corrects: item.corrects,
          misses: item.misses,
          hintUsed: item.hintUsed,
          mastered: item.mastered,
          cleared: item.cleared,
          status: item.status
        };
      })
    };
  }

  function timestampForFile() {
    var now = new Date();
    function pad(value) { return String(value).padStart(2, '0'); }
    return now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
  }

  function exportReportJson(report) {
    var payload = exportPayload(report);
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'kappsight-report-' + timestampForFile() + '.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    KS.toast('Report exported as a local JSON file.', 'info');
  }

  function practiceReview(report) {
    var pool = state.reviewIds.map(function (id) { return KS.getAnswerById(id); }).filter(Boolean);
    if (!pool.length) { KS.toast('There are no answers waiting for review.', 'info'); return; }
    var settings = Object.assign({}, report.settings, { mode: 'mastery', timeLimit: null, count: null });
    if (settings.randomize) pool = C.shuffle(pool);
    KS.startSession({ pool: pool, settings: settings });
  }

  function replay(report) {
    var pool = report.poolIds.map(function (id) { return KS.getAnswerById(id); }).filter(Boolean);
    if (!pool.length) { KS.toast('The original photo set is no longer loaded. Choose a local folder to start again.', 'warn'); return; }
    var settings = Object.assign({}, report.settings);
    KS.startSession({ pool: pool, settings: settings });
  }

  function bindResults() {
    var screen = KS.$('#screen');
    if (!screen) return;
    screen.onclick = function (event) {
      var target = event.target.closest('[data-action]');
      if (!target || !screen.contains(target)) return;
      var action = target.dataset.action;
      var report = state.lastReport;
      if (!report) return;
      if (action === 'practice-review') practiceReview(report);
      else if (action === 'replay') replay(report);
      else if (action === 'new-setup') { KS.setScreen('setup'); }
      else if (action === 'export-json') exportReportJson(report);
      else if (action === 'print-report') window.print();
    };
  }

  function renderResults() {
    var screen = KS.$('#screen');
    if (!screen) return;
    var report = state.lastReport;
    if (!report) { KS.setScreen('setup'); return; }
    screen.onclick = null;
    screen.onsubmit = null;
    screen.oninput = null;
    screen.innerHTML = resultsHtml(report);
    bindResults();
  }

  KS.renderResults = renderResults;
  KS.exportReportPayload = exportPayload;
})();

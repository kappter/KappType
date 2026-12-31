(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const C = window.KappSightCore, B = window.KappStudyBridge;
  const sets = window.KAPPSIGHT_PUBLIC_SETS || [];
  let active = null, mode = '', cards = [], index = 0, answered = false;
  const setSelect = $('set-select'), practice = $('practice');
  const alert = message => { $('notice').textContent = message; $('notice').hidden = !message; };
  function parse(text) {
    const parsed = C.parseCsv(text);
    if (parsed.error || !parsed.rows.length) throw new Error(parsed.error || 'The CSV is empty.');
    const headers = parsed.rows[0].cells.map(c => c.replace(/^\uFEFF/, '').trim().toLowerCase());
    const term = headers.indexOf('term'), def = headers.indexOf('definition'), hint = headers.indexOf('hint');
    if (term < 0) throw new Error('CSV must contain a term column. Optional columns: definition, hint.');
    return parsed.rows.slice(1).map(r => ({term:r.cells[term],definition:r.cells[def],hint:r.cells[hint]}));
  }
  function activate(data) {
    active = data; practice.hidden = true; mode = ''; alert('');
    $('collection-summary').textContent = data.label + ' · ' + data.rows.length + ' distinct terms';
    $('visual').disabled = !data.publicId;
    $('visual-note').textContent = data.publicId ? 'Original public images retained' : 'Choose a public image set for visual learning.';
    $('type').disabled = false;
    $('game').disabled = !data.rows.every(r => r.definition);
    $('quiz').disabled = data.rows.filter(r => r.definition || r.hint).length < 1 || data.rows.length < 2;
    $('quiz-note').textContent = $('quiz').disabled ? 'Needs at least two terms and one clue.' : 'Questions use definitions or hints.';
    $('amalgamate').disabled = data.rows.length < 2;
    setSelect.value = data.publicId || '';
  }
  function loadPublic(id) {
    const set = sets.find(s => s.id === id);
    if (!set) throw new Error('That public set is unavailable.');
    activate(B.collection(set.label, parse(set.demo ? window.KAPPSIGHT_DEMO.csvText : set.csvText), id));
  }
  sets.forEach(set => { const o = document.createElement('option'); o.value = set.id; o.textContent = set.label; setSelect.append(o); });
  ['visual','type','game','quiz','amalgamate'].forEach(id => $(id).disabled = true);
  setSelect.addEventListener('change', () => {
    if (!setSelect.value) {setSelect.value = active?.publicId || ''; return;}
    try {loadPublic(setSelect.value);} catch(e) {alert(e.message);setSelect.value = active?.publicId || '';}
  });
  $('csv').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      if (f.size > 2*1024*1024) throw new Error('Use a text CSV under 2 MB. Private photo sets should stay in KappSight.');
      activate(B.collection(f.name.replace(/\.csv$/i,''),parse(await f.text())));
    } catch(err) {alert(err.message);} finally {e.target.value = '';}
  });
  $('visual').onclick = () => { if(active?.publicId) location.href = '../KappSight/?set=' + encodeURIComponent(active.publicId); };
  function handoff(destination, url) {
    if (!active) return;
    if (!active.publicId && !confirm('Only transfer non-sensitive study terms and definitions. Do not transfer student names or rosters. Continue?')) return;
    try {B.store(destination, active);location.href = url;} catch(e) {alert(e.message);}
  }
  $('game').onclick = () => handoff('typing','../?study=1');
  $('amalgamate').onclick = () => {
    if (confirm('Load these terms as a persistent concept bank in your personal local Amalgamator universe? Nothing will be uploaded to a shared universe.')) handoff('amalgamate','../../amalgamate/?study=1');
  };
  const answerKey = s => s.trim().replace(/\s+/g,' ').toLowerCase();
  const button = (text, fn) => {const b=document.createElement('button');b.className='study-button outlined';b.type='button';b.textContent=text;b.onclick=fn;return b;};
  function result(ok, text) {
    if (answered) return;
    answered=true;$('feedback').textContent=(ok?'Correct. ':'Not quite. ')+text;
    $('responses').querySelectorAll('button,input').forEach(el=>el.disabled=true);
  }
  function show() {
    const row=cards[index];answered=false;$('feedback').textContent='';$('responses').replaceChildren();
    $('progress').textContent=(index+1)+' / '+cards.length;
    $('previous').disabled=index===0;$('next').textContent=index===cards.length-1?'Finish':'Next';
    if(mode==='type') {
      $('question').textContent=(row.definition||row.hint||row.term)+'\n\nType the term.';
      const form=document.createElement('form'),input=document.createElement('input'),submit=button('Check',()=>{});
      input.placeholder='Type here';input.setAttribute('aria-label','Type the term');input.autocomplete='off';submit.type='submit';
      form.append(input,submit);form.onsubmit=e=>{e.preventDefault();result(answerKey(input.value)===answerKey(row.term),row.term);};$('responses').append(form);
    } else {
      $('question').textContent=row.definition||row.hint;
      const distractors=C.shuffle(active.rows.filter(r=>r.term!==row.term)).slice(0,3);
      C.shuffle([row,...distractors]).forEach(r=>$('responses').append(button(r.term,()=>result(r.term===row.term,row.term))));
    }
  }
  function start(which) {
    mode=which;cards=which==='quiz'?C.shuffle(active.rows.filter(r=>r.definition||r.hint)):active.rows.slice();index=0;
    $('practice-heading').textContent=which==='quiz'?'Quiz cards':'Type & read';practice.hidden=false;show();practice.scrollIntoView({block:'start',behavior:'smooth'});
  }
  $('type').onclick=()=>start('type');$('quiz').onclick=()=>start('quiz');
  $('previous').onclick=()=>{if(index>0){index--;show();}};
  $('next').onclick=()=>{if(index<cards.length-1){index++;show();}else{practice.hidden=true;alert('Practice complete. Choose a mode to continue.');}};
  $('reveal').onclick=()=>{if(!answered){answered=true;$('feedback').textContent=cards[index].term+'\n'+cards[index].definition;$('responses').querySelectorAll('button,input').forEach(el=>el.disabled=true);}};
  $('close-practice').onclick=()=>{practice.hidden=true;};
  const query=new URLSearchParams(location.search);
  try {
    if(query.get('study')==='1') {const data=B.read('workspace');if(!data)throw new Error('No collection arrived. Return to KappType to reopen your set.');activate(data);}
    else if(query.has('set')) loadPublic(query.get('set'));
    else if(sets.length) loadPublic(sets[0].id);
  } catch(e) {alert(e.message);}
})();

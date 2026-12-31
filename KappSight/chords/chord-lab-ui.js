/* The two instruments show the same pitch-class collection and inversion in their own registers. */
(function(){
  'use strict';
  const lab=window.KappSightChordLab,$=id=>document.getElementById(id);
  const board=$('board'),level=$('level'),tuning=$('tuning'),names=$('show-names'),check=$('check'),next=$('next');
  const guitar=$('view-guitar'),piano=$('view-piano'),groups={root:$('root-options'),quality:$('quality-options'),inversion:$('inversion-options')};
  let session,view='guitar',chosen={};
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function drawGuitar(q,show){
    board.className='chord-fretboard';board.setAttribute('role','table');board.setAttribute('aria-label','Guitar chord voicing, high string first, frets zero through seven');
    const head=el('div','chord-fret-row fret-head');head.setAttribute('role','row');
    ['Str','0','1','2','3','4','5','6','7'].forEach(t=>{const h=el('span','',t);h.setAttribute('role','columnheader');head.append(h);});board.append(head);
    q.guitar.forEach(row=>{
      const line=el('div','chord-fret-row');line.setAttribute('role','row');
      const label=el('span','string-label',row.label+(row.muted?' ×':''));label.setAttribute('role','rowheader');label.setAttribute('aria-label','String '+row.string+', '+row.label+(row.muted?', muted':''));line.append(label);
      row.frets.forEach(pos=>{
        const cell=el('span','fret-cell'+(pos.fret===0?' open':'')+(row.muted?' muted-string':''));cell.setAttribute('role','cell');
        cell.setAttribute('aria-label','String '+row.string+', fret '+pos.fret+(pos.active?': '+(pos.root?'root':'chord tone')+(pos.bass?', bass':'')+(show?', '+pos.name:''):': not played'));
        if(pos.active){const dot=el('span','dot '+(pos.root?'tonic':'scale')+(pos.bass?' bass':'')+(show?' named':''),show?pos.name:undefined);dot.setAttribute('aria-hidden','true');cell.append(dot);}
        line.append(cell);
      });board.append(line);
    });
  }
  function drawPiano(q,show){
    board.className='chord-piano';board.setAttribute('role','group');board.setAttribute('aria-label','Piano chord on two octaves, lowest note at the left');
    q.piano.forEach(key=>{
      const css='piano-key '+(key.black?'black-key black-':'white-key white-')+key.position+(key.active?' active':'')+(key.root?' root-key':'')+(key.bass?' bass-key':'');
      const n=el('div',css);n.setAttribute('role','img');
      n.setAttribute('aria-label',lab.ROOTS[key.pc]+(Math.floor(key.midi/12)-1)+' key'+(key.active?', '+(key.root?'chord root':'chord tone')+(key.bass?', bass':''):', not played'));
      if(key.active){const m=el('span','key-marker '+(key.root?'root-marker':'tone-marker')+(key.bass?' bass-marker':'')+(show?' named-marker':''),show?key.name:undefined);m.setAttribute('aria-hidden','true');n.append(m);}
      board.append(n);
    });
  }
  function draw(){
    const q=session.question,show=names.checked||session.answered;board.replaceChildren();
    if(view==='guitar')drawGuitar(q,show);else drawPiano(q,show);
    guitar.setAttribute('aria-pressed',String(view==='guitar'));piano.setAttribute('aria-pressed',String(view==='piano'));
    $('instrument-help').textContent=view==='guitar'?'One note per played string · × = muted':'Simultaneous chord tones · low to high';
  }
  function ready(){return chosen.root!==undefined&&chosen.quality!==undefined&&(!session.question.inversionOptions.length||chosen.inversion!==undefined);}
  function label(type,value){return type==='root'?lab.ROOTS[value]:type==='quality'?lab.quality(value).name:lab.INVERSION_NAMES[value];}
  function options(type,values,correct){
    const container=groups[type];container.replaceChildren();
    values.forEach(value=>{
      const b=el('button','',label(type,value));b.type='button';b.setAttribute('aria-pressed',String(chosen[type]===value));
      if(session.answered){b.disabled=true;if(value===correct){b.classList.add('correct');b.setAttribute('aria-label',b.textContent+', correct choice');}else if(chosen[type]===value){b.classList.add('missed');b.setAttribute('aria-label',b.textContent+', incorrect choice');}}
      else b.addEventListener('click',()=>{chosen[type]=value;Array.from(container.children).forEach(n=>n.setAttribute('aria-pressed',String(n===b)));check.disabled=!ready();});
      container.append(b);
    });
  }
  function render(){
    const q=session.question,advanced=q.inversionOptions.length>0;
    $('question-number').textContent=String(session.attempts+(session.answered?0:1));
    $('score').textContent=session.correct+' / '+session.attempts+' correct';
    $('partial-score').textContent='Roots: '+session.roots+' / '+session.attempts+' · Qualities: '+session.qualities+' / '+session.attempts+(advanced?' · Inversions: '+session.inversions+' / '+session.attempts:'');
    draw();options('root',q.rootOptions,q.root);options('quality',q.qualityOptions,q.quality);
    $('inversion-group').hidden=!advanced;options('inversion',q.inversionOptions,q.inversion);
    check.hidden=session.answered;check.disabled=session.answered||!ready();next.hidden=!session.answered;
    const f=$('feedback');f.className='feedback';
    if(session.answered){
      f.classList.add(session.feedback.correct?'correct':'incorrect');
      f.textContent=(session.feedback.correct?'Correct! ':'Not quite. ')+lab.ROOTS[q.root]+lab.quality(q.quality).symbol+' — '+lab.quality(q.quality).name+', '+lab.INVERSION_NAMES[q.inversion].toLowerCase()+'. Chord tones: '+lab.spell(q).join(' · ')+'. Bass: '+lab.toneName(q,q.bass)+'.';
    }else f.textContent='Choose the root and chord quality'+(advanced?', then the inversion':'')+', then check.';
  }
  function fresh(){session=lab.createSession({level:level.value,tuning:tuning.value});chosen={};render();}
  check.addEventListener('click',()=>{if(lab.submit(session,chosen.root,chosen.quality,chosen.inversion)){render();next.focus();}});
  next.addEventListener('click',()=>{if(lab.next(session)){chosen={};render();groups.root.firstElementChild?.focus();}});
  $('reset').addEventListener('click',fresh);level.addEventListener('change',fresh);tuning.addEventListener('change',fresh);
  guitar.addEventListener('click',()=>{view='guitar';draw();});piano.addEventListener('click',()=>{view='piano';draw();});names.addEventListener('change',draw);
  fresh();
})();

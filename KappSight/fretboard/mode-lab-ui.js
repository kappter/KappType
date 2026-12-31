/* Offline DOM controller. The answer is not printed in the fretboard. */
(function(){
  'use strict';
  const lab=window.KappSightModeLab;
  const $=id=>document.getElementById(id);
  const board=$('board'), roots=$('root-options'), modes=$('mode-options');
  const tuning=$('tuning'), family=$('family'), check=$('check'), next=$('next'), reset=$('reset'), feedback=$('feedback');
  const guitar=$('view-guitar'), piano=$('view-piano');
  let session, chosenRoot=null, chosenMode=null, view='guitar';
  function el(tag,cls,text){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
  }
  function drawFretboard(q){
    board.replaceChildren();board.className='fretboard';board.setAttribute('aria-label','Guitar fretboard, highest string first');
    const head=el('div','fret-row fret-head');head.setAttribute('role','row');
    const s=el('span','', 'Str');s.setAttribute('role','columnheader');head.append(s);
    for(let i=0;i<=5;i++){const label=el('span','',String(i));label.setAttribute('role','columnheader');head.append(label);}
    board.append(head);
    q.board.forEach(row=>{
      const line=el('div','fret-row');line.setAttribute('role','row');
      const label=el('span','string-label',row.label);
      label.setAttribute('role','rowheader');label.setAttribute('aria-label','String '+row.string+', '+row.label);
      line.append(label);
      row.frets.forEach(position=>{
        const cell=el('span','fret-cell'+(position.fret===0?' open':''));
        cell.setAttribute('role','cell');
        cell.setAttribute('aria-label','String '+row.string+', fret '+position.fret+': '+(position.tonic?'tonic':position.active?'scale tone':'not in scale'));
        if(position.active){const dot=el('i','dot '+(position.tonic?'tonic':'scale'));dot.setAttribute('aria-hidden','true');cell.append(dot);}
        line.append(cell);
      });
      board.append(line);
    });
  }
  function drawPianoRoll(q){
    board.replaceChildren();board.className='piano-roll';board.setAttribute('aria-label','Piano roll, highest pitch at top, eight ascending scale steps');
    const head=el('div','roll-row roll-head');head.setAttribute('role','row');
    const h=el('span','','Pitch');h.setAttribute('role','columnheader');head.append(h);
    for(let i=1;i<=8;i++){const label=el('span','',String(i));label.setAttribute('role','columnheader');head.append(label);}
    board.append(head);
    q.roll.forEach(row=>{
      const line=el('div','roll-row');line.setAttribute('role','row');
      const key=el('span','roll-key'+(row.black?' black':''));
      key.setAttribute('role','rowheader');key.setAttribute('aria-label','Chromatic lane '+(row.lane+1)+', '+(row.black?'black key':'white key'));line.append(key);
      row.cells.forEach(position=>{
        const cell=el('span','roll-cell'+(row.black?' black':''));
        cell.setAttribute('role','cell');
        cell.setAttribute('aria-label','Step '+position.step+': '+(position.tonic?'tonic':position.active?'scale tone':'empty'));
        if(position.active){const hit=el('i','roll-hit'+(position.tonic?' tonic':''));hit.setAttribute('aria-hidden','true');cell.append(hit);}
        line.append(cell);
      });
      board.append(line);
    });
  }
  function drawBoard(q){
    if(view==='piano')drawPianoRoll(q);else drawFretboard(q);
    guitar.setAttribute('aria-pressed',String(view==='guitar'));
    piano.setAttribute('aria-pressed',String(view==='piano'));
    $('view-legend').textContent=view==='piano'?'Left to right = ascending scale steps':'Open string = fret 0';
  }
  function renderOptions(container,options,type,chosen,answer){
    container.replaceChildren();
    options.forEach(option=>{
      const button=el('button','',type==='root'?lab.PITCHES[option]:option);button.type='button';
      button.setAttribute('aria-pressed',String(chosen===option));
      if(session.answered){
        button.disabled=true;
        if(option===answer){button.classList.add('correct');button.setAttribute('aria-label',button.textContent+', correct choice');}
        else if(option===chosen){button.classList.add('missed');button.setAttribute('aria-label',button.textContent+', incorrect choice');}
      } else button.addEventListener('click',()=>{
        if(type==='root')chosenRoot=option;else chosenMode=option;
        // Update existing controls to preserve keyboard focus while selecting.
        Array.from(container.children).forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
        check.disabled=chosenRoot===null||chosenMode===null;
      });
      container.append(button);
    });
  }
  function render(){
    const q=session.question;
    $('question-number').textContent=String(session.attempts+(session.answered?0:1));
    $('score').textContent=session.correct+' / '+session.attempts+' correct';
    $('partial-score').textContent='Roots: '+session.roots+' / '+session.attempts+' · Modes: '+session.modes+' / '+session.attempts;
    drawBoard(q);
    renderOptions(roots,q.rootOptions,'root',chosenRoot,q.root);
    renderOptions(modes,q.modeOptions,'mode',chosenMode,q.mode);
    check.hidden=session.answered;next.hidden=!session.answered;
    check.disabled=chosenRoot===null||chosenMode===null||session.answered;
    feedback.className='feedback';
    if(session.answered){
      const f=session.feedback;
      feedback.classList.add(f.correct?'correct':'incorrect');
      const result=f.correct?'Correct!':!f.rootCorrect&&!f.modeCorrect?'Both choices missed.':!f.rootCorrect?'Mode correct; root missed.':'Root correct; mode missed.';
      feedback.textContent=result+' The answer is '+lab.PITCHES[q.root]+' '+q.mode+'. Ascending steps: '+lab.pattern(q.mode).map(x=>x===2?'W':'H').join(' ')+' (W = whole, H = half).';
    }else feedback.textContent='Choose one root and one mode, then check.';
  }
  function fresh(){
    session=lab.createSession({family:family.value,tuning:tuning.value});
    chosenRoot=chosenMode=null;render();
  }
  check.addEventListener('click',()=>{
    if(lab.submit(session,chosenRoot,chosenMode)){render();next.focus();}
  });
  next.addEventListener('click',()=>{
    if(lab.next(session)){chosenRoot=chosenMode=null;render();roots.firstElementChild?.focus();}
  });
  guitar.addEventListener('click',()=>{view='guitar';drawBoard(session.question);});
  piano.addEventListener('click',()=>{view='piano';drawBoard(session.question);});
  reset.addEventListener('click',fresh);family.addEventListener('change',fresh);tuning.addEventListener('change',fresh);
  fresh();
})();

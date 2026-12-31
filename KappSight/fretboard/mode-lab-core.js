/* Fretboard Mode Lab: original educational exercises, no audio or network. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.KappSightModeLab = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const PITCHES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const MODES = ['Ionian','Dorian','Phrygian','Lydian','Mixolydian','Aeolian','Locrian'];
  const MAJOR = [0,2,4,5,7,9,11];
  const STEPS = [2,2,1,2,2,2,1];
  // Arrays are low string to high string. Pitch classes are enough for the exercise.
  const TUNINGS = Object.freeze({
    dropD: Object.freeze([2,9,2,7,11,4]),
    standard: Object.freeze([4,9,2,7,11,4])
  });
  const G_ROOTS = MAJOR.map(offset => (7 + offset) % 12);
  const mod12 = n => (n + 12) % 12;
  function validate(root, mode, tuning) {
    if (!Number.isInteger(root) || root < 0 || root > 11 || !MODES.includes(mode) || !TUNINGS[tuning])
      throw new Error('Invalid mode or tuning.');
  }
  function pattern(mode) {
    const i = MODES.indexOf(mode);
    if (i < 0) throw new Error('Unknown mode.');
    return STEPS.slice(i).concat(STEPS.slice(0,i));
  }
  function scale(root, mode) {
    validate(root, mode, 'dropD');
    let n=root;
    return [root].concat(pattern(mode).slice(0,6).map(step => {n=mod12(n+step);return n;}));
  }
  function buildFretboard(root, mode, tuning) {
    validate(root, mode, tuning);
    const notes=new Set(scale(root,mode));
    return TUNINGS[tuning].map((open,stringIndex) => ({
      string:6-stringIndex, label:PITCHES[open],
      frets:Array.from({length:6},(_,fret) => {
        const pitch=mod12(open+fret);
        return {fret,pitch,active:notes.has(pitch),tonic:pitch===root};
      })
    })).reverse(); // high E at top, low E or D at bottom
  }
  function buildPianoRoll(root,mode) {
    validate(root,mode,'dropD');
    let pitch=root;
    const sequence=[pitch].concat(pattern(mode).map(step=>{pitch+=step;return pitch;}));
    const black=new Set([1,3,6,8,10]);
    // Fixed two-octave keyboard from C to C, high pitch at top.
    return Array.from({length:25},(_,i)=>{
      const lane=24-i;
      return {lane,black:black.has(lane%12),cells:sequence.map((n,step)=>({
        step:step+1,active:n===lane,tonic:n===lane&&(step===0||step===7)
      }))};
    });
  }
  function sample(items,n,rng) {
    const a=items.slice();
    for(let i=a.length-1;i>0;i--) {
      const j=Math.floor(rng()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a.slice(0,n);
  }
  function pairs(family) {
    if (family==='g') return MODES.map((mode,i)=>({root:G_ROOTS[i],mode}));
    if (family==='all') return PITCHES.flatMap((_,root)=>MODES.map(mode=>({root,mode})));
    throw new Error('Unknown practice family.');
  }
  function question(config={}, rng=Math.random, previous=null) {
    const {family='g',tuning='dropD'}=config;
    if(!TUNINGS[tuning]) throw new Error('Unknown tuning.');
    const candidates=pairs(family).filter(c=>!previous||c.root!==previous.root||c.mode!==previous.mode);
    const picked=candidates[Math.floor(rng()*candidates.length)];
    const tones=scale(picked.root,picked.mode);
    return {...picked, family, tuning,
      board:buildFretboard(picked.root,picked.mode,tuning),
      roll:buildPianoRoll(picked.root,picked.mode),
      rootOptions:sample([picked.root,...sample(tones.filter(p=>p!==picked.root),3,rng)],4,rng),
      modeOptions:sample([picked.mode,...sample(MODES.filter(m=>m!==picked.mode),3,rng)],4,rng)
    };
  }
  function createSession(config={},rng=Math.random) {
    return {question:question(config,rng),answered:false,attempts:0,correct:0,roots:0,modes:0,feedback:null};
  }
  function submit(session, root, mode) {
    const q=session.question;
    if(session.answered || !q.rootOptions.includes(root) || !q.modeOptions.includes(mode)) return false;
    const rootCorrect=root===q.root, modeCorrect=mode===q.mode, correct=rootCorrect&&modeCorrect;
    session.attempts++;
    if(correct) session.correct++;
    if(rootCorrect) session.roots++;
    if(modeCorrect) session.modes++;
    session.answered=true;
    session.feedback={rootCorrect,modeCorrect,correct};
    return true;
  }
  function next(session,rng=Math.random) {
    if(!session.answered) return false;
    const q=session.question;
    session.question=question({family:q.family,tuning:q.tuning},rng,q);
    session.answered=false;
    session.feedback=null;
    return true;
  }
  return {PITCHES,MODES,TUNINGS,pattern,scale,buildFretboard,buildPianoRoll,pairs,question,createSession,submit,next};
});

const assert=require('node:assert/strict');
const lab=require('../KappSight/chords/chord-lab-core');
const mod=n=>((n%12)+12)%12;
const pitches=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const intervals={major:[0,4,7],minor:[0,3,7],diminished:[0,3,6],augmented:[0,4,8],major7:[0,4,7,11],dominant7:[0,4,7,10],minor7:[0,3,7,10]};
const rng=(seed=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;})(20261231);
const eqSet=(a,b)=>assert.deepEqual([...a].sort((x,y)=>x-y),[...b].sort((x,y)=>x-y));
assert.deepEqual(lab.ROOTS,pitches);
assert.deepEqual(lab.candidates('triads').length,48);
assert.deepEqual(lab.candidates('mixed').length,84);
assert.deepEqual(lab.candidates('inversions').length,288);
let total=0;
for(const c of lab.candidates('inversions')){
  eqSet(c.tones,intervals[c.quality].map(n=>mod(c.root+n)));
  assert.equal(c.bass,mod(c.root+intervals[c.quality][c.inversion]));
  const names=lab.spell(c),letters='CDEFGAB',nat=[0,2,4,5,7,9,11];
  names.forEach((name,i)=>{
    const n=nat[letters.indexOf(name[0])]+(name.match(/♯/g)||[]).length-(name.match(/♭/g)||[]).length;
    assert.equal(mod(n),c.tones[i]);assert.equal(letters.indexOf(name[0]),(letters.indexOf(pitches[c.root][0])+i*2)%7);
  });
  for(const tuning of Object.keys(lab.TUNINGS)){
    const vs=lab.guitarVoicings(c,tuning);
    assert(vs.length>0);
    total+=vs.length;
    for(const v of vs){
      assert.equal(v.length,c.tones.length);
      eqSet(v.map(n=>n.pc),c.tones);
      assert.equal(v[0].pc,c.bass);
      assert.equal(new Set(v.map(n=>n.string)).size,v.length);
      for(let i=0;i<v.length;i++){
        const n=v[i];assert(n.fret>=0&&n.fret<=7);
        assert.equal(n.midi,lab.TUNINGS[tuning][6-n.string]+n.fret);
        assert.equal(n.pc,mod(n.midi));
        if(i)assert(v[i-1].midi<n.midi&&v[i-1].string>n.string);
      }
      const frets=v.map(n=>n.fret).filter(Boolean);if(frets.length)assert(Math.max(...frets)-Math.min(...frets)<=4);
    }
    const board=lab.guitarBoard(c,tuning,rng),active=board.flatMap(r=>r.frets.filter(f=>f.active));
    assert.equal(board.length,6);assert.equal(active.length,c.tones.length);eqSet(active.map(n=>n.pc),c.tones);
    assert.equal(active.filter(n=>n.root).length,1);assert.equal(active.find(n=>n.bass).pc,c.bass);
  }
  for(const v of lab.pianoVoicings(c)){
    eqSet(v.map(mod),c.tones);assert.equal(mod(v[0]),c.bass);assert(v.every(n=>n>=48&&n<72));
  }
  const keyboard=lab.pianoBoard(c,rng);
  assert.equal(keyboard.filter(k=>!k.black).length,14);assert.equal(keyboard.filter(k=>k.black).length,10);
  const keys=keyboard.filter(k=>k.active);eqSet(keys.map(k=>k.pc),c.tones);
  assert.equal(keys.filter(k=>k.root).length,1);assert.equal(keys.find(k=>k.bass).pc,c.bass);
}
assert.deepEqual(lab.spell(lab.chord(0,'minor7')),['C','E♭','G','B♭']);
assert.deepEqual(lab.spell(lab.chord(1,'augmented')),['C♯','E♯','G♯♯']);
for(const level of Object.keys(lab.LEVELS)){
  const s=lab.createSession({level},rng);
  for(let i=0;i<200;i++){
    const q=s.question;assert.equal(new Set(q.rootOptions).size,4);assert.equal(new Set(q.qualityOptions).size,4);
    assert(q.rootOptions.includes(q.root)&&q.qualityOptions.includes(q.quality));
    assert(!lab.next(s,rng));assert(lab.submit(s,q.root,q.quality,level==='inversions'?q.inversion:null));
    assert(!lab.submit(s,q.root,q.quality,q.inversion));assert(lab.next(s,rng));
    assert.notEqual([s.question.root,s.question.quality,s.question.inversion].join(),[q.root,q.quality,q.inversion].join());
  }
  assert.equal(s.correct,200);
  if(level==='inversions')assert.equal(s.inversions,200);
  const q=s.question;assert(lab.submit(s,q.rootOptions.find(n=>n!==q.root),q.quality,q.inversion));assert.equal(s.correct,200);assert.equal(s.qualities,201);
}
console.log('PASS: 288 root/quality/inversion combinations, '+total+' valid guitar voicings across both tunings, all piano voicings, correct spelling, choices and scoring.');

const assert=require('node:assert/strict');
const lab=require('../KappSight/fretboard/mode-lab-core.js');
const patterns={
 Ionian:[2,2,1,2,2,2,1],
 Dorian:[2,1,2,2,2,1,2],
 Phrygian:[1,2,2,2,1,2,2],
 Lydian:[2,2,2,1,2,2,1],
 Mixolydian:[2,2,1,2,2,1,2],
 Aeolian:[2,1,2,2,1,2,2],
 Locrian:[1,2,2,1,2,2,2]
};
assert.deepEqual(lab.pairs('g').map(p=>[lab.PITCHES[p.root],p.mode]),
 [['G','Ionian'],['A','Dorian'],['B','Phrygian'],['C','Lydian'],['D','Mixolydian'],['E','Aeolian'],['F#','Locrian']]);
assert.equal(lab.pairs('all').length,84);
for(const [name,steps] of Object.entries(patterns))assert.deepEqual(lab.pattern(name),steps);
for(const {root,mode} of lab.pairs('all')) {
 const scale=lab.scale(root,mode);
 assert.equal(new Set(scale).size,7);
 for(const tuning of ['dropD','standard']) {
   const b=lab.buildFretboard(root,mode,tuning);
   assert.equal(b.length,6);
   assert.deepEqual(b.map(r=>r.label),tuning==='dropD'?['E','B','G','D','A','D']:['E','B','G','D','A','E']);
   const shown=new Set();
   b.forEach(r=>{
     assert.deepEqual(r.frets.map(x=>x.fret),[0,1,2,3,4,5]);
     r.frets.forEach(p=>{
       assert.equal(p.pitch,(lab.PITCHES.indexOf(r.label)+p.fret)%12);
       assert.equal(p.active,scale.includes(p.pitch));
       assert.equal(p.tonic,p.pitch===root);
       if(p.active)shown.add(p.pitch);
     });
   });
   assert.deepEqual([...shown].sort((a,b)=>a-b),scale.slice().sort((a,b)=>a-b));
 }
 const roll=lab.buildPianoRoll(root,mode);
 assert.equal(roll.length,25);
 const hits=[];
 for(const row of roll) {
   assert.equal(row.cells.length,8);
   assert.equal(row.black,[1,3,6,8,10].includes(row.lane%12));
   for(const cell of row.cells)if(cell.active)hits.push({pitch:row.lane,step:cell.step,tonic:cell.tonic});
 }
 hits.sort((a,b)=>a.step-b.step);
 assert.equal(hits.length,8);
 assert.deepEqual(hits.map(h=>h.tonic),[true,false,false,false,false,false,false,true]);
 assert.deepEqual(hits.map(h=>h.pitch%12),[...scale,root]);
 assert.deepEqual(hits.slice(1).map((h,i)=>h.pitch-hits[i].pitch),patterns[mode]);
}
let seed=42; const rng=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
for(const family of ['g','all']) {
 const session=lab.createSession({family,tuning:'dropD'},rng);
 assert.equal(lab.next(session,rng),false);
 for(let i=0;i<40;i++) {
   const q=session.question;
   assert.equal(new Set(q.rootOptions).size,4);
   assert.equal(new Set(q.modeOptions).size,4);
   assert(q.rootOptions.includes(q.root));assert(q.modeOptions.includes(q.mode));
   assert(q.rootOptions.every(r=>lab.scale(q.root,q.mode).includes(r)));
   const root=i%2===0?q.root:q.rootOptions.find(x=>x!==q.root);
   const mode=i%2===0?q.mode:q.modeOptions.find(x=>x!==q.mode);
   assert(lab.submit(session,root,mode));assert.equal(session.feedback.correct,i%2===0);
   assert.equal(lab.submit(session,root,mode),false);
   assert(lab.next(session,rng));
   assert.notDeepEqual([session.question.root,session.question.mode],[q.root,q.mode]);
 }
 assert.equal(session.attempts,40);assert.equal(session.correct,20);
 assert.equal(session.roots,20);assert.equal(session.modes,20);
}
console.log('PASS: all 84 root/mode pairs, both tunings, frets 0–5, complete pitch classes, piano roll steps, unique options, correct/wrong scores and non-repeating next questions.');

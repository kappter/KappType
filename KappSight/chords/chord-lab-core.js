/* Original procedural chord identification; pitch diagrams only, no audio or network. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.KappSightChordLab=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const ROOTS=Object.freeze(['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B']);
  const QUALITIES=Object.freeze([
    {id:'major',name:'Major triad',symbol:'',intervals:[0,4,7]},
    {id:'minor',name:'Minor triad',symbol:'m',intervals:[0,3,7]},
    {id:'diminished',name:'Diminished triad',symbol:'dim',intervals:[0,3,6]},
    {id:'augmented',name:'Augmented triad',symbol:'aug',intervals:[0,4,8]},
    {id:'major7',name:'Major seventh',symbol:'maj7',intervals:[0,4,7,11]},
    {id:'dominant7',name:'Dominant seventh',symbol:'7',intervals:[0,4,7,10]},
    {id:'minor7',name:'Minor seventh',symbol:'m7',intervals:[0,3,7,10]}
  ].map(q=>Object.freeze({...q,intervals:Object.freeze(q.intervals)})));
  const TUNINGS=Object.freeze({dropD:Object.freeze([38,45,50,55,59,64]),standard:Object.freeze([40,45,50,55,59,64])});
  const INVERSION_NAMES=['Root position','First inversion','Second inversion','Third inversion'];
  const LEVELS=Object.freeze({triads:{seventh:false,inversions:false},mixed:{seventh:true,inversions:false},inversions:{seventh:true,inversions:true}});
  const mod=n=>((n%12)+12)%12;
  const LETTERS=['C','D','E','F','G','A','B'],NATURAL=[0,2,4,5,7,9,11];
  const BLACK=new Set([1,3,6,8,10]), CACHE=new Map();
  function quality(id){const q=QUALITIES.find(q=>q.id===id);if(!q)throw Error('Unknown chord quality');return q;}
  function chord(root,id,inversion=0){
    const q=quality(id);
    if(!Number.isInteger(root)||root<0||root>11||!Number.isInteger(inversion)||inversion<0||inversion>=q.intervals.length)throw Error('Invalid root or inversion');
    const tones=q.intervals.map(n=>mod(root+n));
    return {root,quality:id,inversion,tones,bass:tones[inversion]};
  }
  function spell(c){
    // A tertian chord uses successive alternate letters even when an accidental is needed.
    const start=LETTERS.indexOf(ROOTS[c.root][0]);
    return c.tones.map((pc,i)=>{
      const letter=(start+i*2)%7;
      const delta=mod(pc-NATURAL[letter]+6)-6;
      return LETTERS[letter]+(delta>0?'♯'.repeat(delta):'♭'.repeat(-delta));
    });
  }
  function toneName(c,pc){return spell(c)[c.tones.indexOf(pc)];}
  function shuffled(items,rng){
    const a=items.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
  }
  function pick(items,rng){return items[Math.floor(rng()*items.length)];}
  function guitarVoicings(c,tuning){
    if(!TUNINGS[tuning])throw Error('Invalid tuning');
    const key=[c.root,c.quality,c.inversion,tuning].join(':');
    if(CACHE.has(key))return CACHE.get(key);
    const tuningNotes=TUNINGS[tuning],results=[];
    // Select one physical position per sounded string. All chord tones occur exactly once.
    // MIDI pitches increase from low to high; the required inversion determines the bass.
    // Open strings do not count towards the four-fret fretted-note span.
    function search(s,notes){
      if(notes.length===c.tones.length){
        const frets=notes.map(n=>n.fret).filter(Boolean);
        if(frets.length&&Math.max(...frets)-Math.min(...frets)>4)return;
        results.push(Object.freeze(notes.slice()));return;
      }
      if(6-s<c.tones.length-notes.length)return;
      for(let i=s;i<6;i++){
        for(let fret=0;fret<=7;fret++){
          const midi=tuningNotes[i]+fret,pc=mod(midi);
          if(!c.tones.includes(pc)||notes.some(n=>n.pc===pc)||(!notes.length&&pc!==c.bass)||(notes.length&&midi<=notes[notes.length-1].midi))continue;
          search(i+1,notes.concat(Object.freeze({string:6-i,fret,midi,pc})));
        }
      }
    }
    search(0,[]);
    if(!results.length)throw Error('No guitar voicing found');
    Object.freeze(results);CACHE.set(key,results);return results;
  }
  function guitarBoard(c,tuning,rng){
    const notes=pick(guitarVoicings(c,tuning),rng);
    return TUNINGS[tuning].map((midi,i)=>{
      const string=6-i,note=notes.find(n=>n.string===string);
      return {string,label:ROOTS[mod(midi)],frets:Array.from({length:8},(_,fret)=>{
        const active=!!note&&note.fret===fret,pc=mod(midi+fret);
        return {fret,pc,active,root:active&&pc===c.root,bass:active&&note===notes[0],name:active?toneName(c,pc):null};
      }),muted:!note};
    }).reverse();
  }
  function pianoVoicings(c){
    // Fixed C3–B4 keyboard. Upper tones may be octave-displaced, but never below the bass.
    const bass=48+c.bass,pitches=c.tones.filter(pc=>pc!==c.bass);
    const choices=pitches.map(pc=>Array.from({length:24},(_,i)=>48+i).filter(n=>n>bass&&mod(n)===pc));
    let results=[[bass]];
    for(const options of choices)results=results.flatMap(row=>options.map(n=>row.concat(n)));
    return results.map(row=>row.sort((a,b)=>a-b));
  }
  function pianoBoard(c,rng){
    const notes=pick(pianoVoicings(c),rng);
    let white=0;
    return Array.from({length:24},(_,i)=>{
      const midi=48+i,pc=mod(midi),black=BLACK.has(pc),active=notes.includes(midi);
      const position=black?white-1:white++;
      return {midi,pc,black,position,active,root:active&&pc===c.root,bass:active&&midi===notes[0],name:active?toneName(c,pc):null};
    });
  }
  function candidates(level){
    if(!LEVELS[level])throw Error('Invalid difficulty');
    return ROOTS.flatMap((_,root)=>QUALITIES.filter(q=>LEVELS[level].seventh||q.intervals.length===3).flatMap(q=>
      Array.from({length:LEVELS[level].inversions?q.intervals.length:1},(_,i)=>chord(root,q.id,i))));
  }
  function question(config={},rng=Math.random,previous=null){
    const {level='mixed',tuning='dropD'}=config;
    const options=candidates(level).filter(c=>!previous||c.root!==previous.root||c.quality!==previous.quality||c.inversion!==previous.inversion);
    const c=pick(options,rng),otherRoots=shuffled(c.tones.filter(n=>n!==c.root),rng);
    const rootChoices=[c.root,...otherRoots,...shuffled(ROOTS.map((_,i)=>i).filter(i=>!c.tones.includes(i)),rng)].slice(0,4);
    const otherQualities=QUALITIES.filter(q=>q.id!==c.quality&&(LEVELS[level].seventh||q.intervals.length===3)).map(q=>q.id);
    return {...c,level,tuning,guitar:guitarBoard(c,tuning,rng),piano:pianoBoard(c,rng),
      rootOptions:shuffled(rootChoices,rng),qualityOptions:shuffled([c.quality,...shuffled(otherQualities,rng).slice(0,3)],rng),
      inversionOptions:LEVELS[level].inversions?[0,1,2,3]:[]};
  }
  function createSession(config={},rng=Math.random){
    return {question:question(config,rng),attempts:0,correct:0,roots:0,qualities:0,inversions:0,answered:false,feedback:null};
  }
  function submit(s,root,id,inversion=null){
    const q=s.question,ask=q.inversionOptions.length>0;
    if(s.answered||!q.rootOptions.includes(root)||!q.qualityOptions.includes(id)||(ask&&!q.inversionOptions.includes(inversion)))return false;
    const r=root===q.root,c=id===q.quality,v=!ask||inversion===q.inversion;
    s.attempts++;s.roots+=Number(r);s.qualities+=Number(c);s.inversions+=Number(ask&&v);s.correct+=Number(r&&c&&v);s.answered=true;
    s.feedback={root:r,quality:c,inversion:v,correct:r&&c&&v};return true;
  }
  function next(s,rng=Math.random){
    if(!s.answered)return false;
    s.question=question({level:s.question.level,tuning:s.question.tuning},rng,s.question);s.answered=false;s.feedback=null;return true;
  }
  return {ROOTS,QUALITIES,TUNINGS,LEVELS,INVERSION_NAMES,quality,chord,spell,toneName,guitarVoicings,guitarBoard,pianoVoicings,pianoBoard,candidates,question,createSession,submit,next};
});

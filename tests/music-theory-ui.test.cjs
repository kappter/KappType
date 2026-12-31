/* Simulated-DOM regression for the actual public-set loader and quiz.
 * PNGs are independently decoded by the data generator; this mock tests UI logic.
 */
const fs = require('node:fs'), path = require('node:path');
const vm = require('node:vm'), assert = require('node:assert/strict');
const root=path.join(__dirname,'..','KappSight');
const read=f=>fs.readFileSync(path.join(root,'assets',f),'utf8');

async function run(load, makeContext) {
  const urls=new Map(), downloads=[], revoked=[];
  const URL={createObjectURL(b){const u='blob:test-'+(urls.size+revoked.length+1);urls.set(u,b);return u;},revokeObjectURL(u){revoked.push(u);urls.delete(u);}};
  class Image {set src(u){this.naturalWidth=640;this.naturalHeight=400;Promise.resolve().then(()=>urls.has(u)?this.onload():this.onerror());}}
  let html='';
  function node(props={}) {
    const classes=new Set();
    return {attrs:{},style:{},dataset:{},textContent:'',disabled:false,
      classList:{add(...v){v.forEach(x=>classes.add(x));},remove(...v){v.forEach(x=>classes.delete(x));},contains(v){return classes.has(v);},toggle(v,b){b?classes.add(v):classes.delete(v);}},
      setAttribute(k,v){this.attrs[k]=v;},focus(){},setSelectionRange(){},...props};
  }
  const input=node({id:'answerInput',value:''}),button=node(),startBtn=node(),summary=node(),notice=node();
  const screen={contains(){return true;},get innerHTML(){return html;},set innerHTML(v){html=v;input.disabled=false;}};
  const map={'#screen':screen,'#answerInput':input,'#answerSubmit':button,'#startBtn':startBtn,'#startSummary':summary,'#sessionNotice':notice};
  const document={body:{appendChild(){},classList:{toggle(){}}},querySelector(q){return map[q]||null;},querySelectorAll(){return [];},createElement(){return {click(){downloads.push({name:this.download,blob:urls.get(this.href)});},remove(){}};}};
  const env={console,document,URL,Image,Blob,Uint8Array,TextEncoder,DataView,atob,performance:{now:()=>1000},setTimeout(fn){fn();return 1;},clearTimeout(){},setInterval(){return 1;},clearInterval(){},addEventListener(){},removeEventListener(){},cancelAnimationFrame(){},scrollTo(){}};
  const ctx=makeContext(env);
  for(const f of ['core.js','focus.js','embedded.js','public-music-theory.js','shared.js','setup.js','session.js','results.js'])load(ctx,f);
  const KS=ctx.KS,state=KS.state;
  KS.setScreen=name=>{state.screen=name;if(name==='play')KS.renderPlay();if(name==='setup')KS.renderSetup();};
  KS.toast=()=>{};
  // Same public-set entry as main.js's ?set=music-theory route.
  await KS.loadPublicSet('music-theory');
  assert.equal(state.dataset.publicId,'music-theory');
  assert.equal(state.dataset.answers.length,30);
  assert.equal(state.settings.answerMode,'full');
  assert.equal(state.settings.mode,'choice');
  assert(html.includes('?set=music-theory'));
  assert(html.includes('?set=music-theory-fundamentals'));
  assert(html.includes('Root + Mode'));
  assert.equal(startBtn.disabled,false);
  assert.deepEqual(Array.from(state.dataset.answers.slice(0,7),a=>a.term),
    ['G Ionian','A Dorian','B Phrygian','C Lydian','D Mixolydian','E Aeolian','F# Locrian']);
  const selected=state.dataset.answers[5];
  KS.startSession({pool:[selected],settings:{...KS.DEFAULT_SETTINGS,mode:'choice',answerMode:'full',randomize:false}});
  assert(html.includes('data-action="choice"'));
  assert.equal(state.session.choiceOptions.length,4);
  const index=state.session.choiceOptions.indexOf('E Aeolian');
  assert(index>=0);
  screen.onclick({target:{closest:()=>({dataset:{action:'choice',choiceIndex:String(index)}})}});
  assert.equal(state.session.lastOutcome,'correct');
  assert.equal(state.session.stats[selected.id].mastered,true);
  screen.onsubmit({target:{id:'answerForm'},preventDefault(){}});
  assert.equal(state.lastReport.session.correctResponses,1);
  KS.setScreen('setup');
  KS.downloadPublicSet('music-theory');
  assert.equal(downloads[0].name,'music-theory.csv');
  const csv=await downloads[0].blob.text();
  KS.clearDataset();
  await KS.importEmbeddedCsv({size:csv.length,name:'music-theory.csv',text:async()=>csv});
  assert.equal(state.dataset.answers.length,30);
  assert.equal(state.dataset.publicId,null);
  await KS.loadPublicSet('music-theory-fundamentals');
  assert.equal(state.dataset.answers.length,30);
  assert.equal(state.dataset.publicId,'music-theory-fundamentals');
  console.log('PASS: root + mode public entry, full-answer choices, correct quiz selection, CSV export/reimport, and fundamentals entry.');
}
if(require.main===module) {
  run((ctx,f)=>vm.runInContext(read(f),ctx,{filename:f}),
      env=>{const ctx=vm.createContext(env);ctx.window=ctx;return ctx;})
    .catch(error=>{console.error(error);process.exitCode=1;});
}
module.exports=run;

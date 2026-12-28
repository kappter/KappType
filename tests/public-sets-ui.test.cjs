/* Simulated DOM; no real student records. Run: node tests/focus-import-ui.test.cjs */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..','KappSight');
const read=f=>fs.readFileSync(path.join(root,'assets',f),'utf8');
const jpg=fs.readFileSync(path.join(root,'sample-data/sample-photos/CPU.jpg')).toString('base64');
const pic="<img src='data:image/jpeg;base64,"+jpg+"'/>";
const csv=rows=>rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');
const fixture=csv([['Class','Last, First Middle','Profile Photo'],['Fiction A','Example, Rowan Middle',pic],['Fiction A','Sample, Rowan Middle',pic],['Fiction B','Example, Avery',pic],['Fiction B','Missing, Person','<img src="https://example.invalid/a.jpg">']]);
function node(props={}){const classes=new Set();return{attrs:{},style:{},dataset:{},textContent:'',disabled:false,classList:{add(...v){v.forEach(x=>classes.add(x))},remove(...v){v.forEach(x=>classes.delete(x))},contains(v){return classes.has(v)},toggle(v,b){if(b)classes.add(v);else classes.delete(v)}},setAttribute(k,v){this.attrs[k]=v},focus(){},setSelectionRange(){},...props};}
async function main(){
 const urls=new Map(),revoked=[],downloads=[];
 const URL={createObjectURL(b){const key='blob:test-'+(urls.size+revoked.length+1);urls.set(key,b);return key},revokeObjectURL(u){revoked.push(u);urls.delete(u)}};
 class Image {set src(u){this.naturalWidth=10;this.naturalHeight=10;Promise.resolve().then(()=>urls.has(u)?this.onload():this.onerror());}}
 let html='';
 const input=node({id:'answerInput',value:''}),button=node(),letter=node(),promptLabel=node(),prompt=node(),note=node(),startBtn=node(),summary=node(),notice=node();
 const screen={contains(){return true},get innerHTML(){return html},set innerHTML(v){html=v;letter.textContent=v.match(/id="initialLetter">([^<]*)<\/strong>/)?.[1]||'';promptLabel.textContent=v.match(/id="initialPromptLabel">([^<]*)<\/span>/)?.[1]||'';button.textContent=v.match(/id="answerSubmit"[^>]*>([^<]*)<\/button>/)?.[1]||'';input.value=v.match(/id="answerInput"[^>]*value="([^"]*)"/)?.[1]||'';input.disabled=false;}};
 const map={'#screen':screen,'#answerInput':input,'#answerSubmit':button,'#initialLetter':letter,'#initialPromptLabel':promptLabel,'#initialPrompt':prompt,'#inputNote':note,'#startBtn':startBtn,'#startSummary':summary,'#sessionNotice':notice};
 const document={body:{appendChild() {},classList:{toggle(){}}},querySelector(q){return map[q]||null},querySelectorAll(){return []},createElement(){return {click(){downloads.push({name:this.download,blob:urls.get(this.href)})},remove(){}}}};
 const ctx=vm.createContext({console,document,URL,Image,Blob,Uint8Array,TextEncoder,DataView,atob,performance:{now:()=>1000},setTimeout(fn){fn();return 1},clearTimeout(){},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){},cancelAnimationFrame(){},scrollTo(){}});
 ctx.window=ctx;
 for(const f of ['core.js','focus.js','embedded.js','public-sets.js','public-computer-hardware.js','demo-data.js','shared.js','setup.js','session.js','results.js'])vm.runInContext(read(f),ctx,{filename:f});
 const KS=ctx.KS,state=KS.state;
 KS.setScreen=name=>{state.screen=name;if(name==='play')KS.renderPlay();if(name==='setup')KS.renderSetup()};
 KS.toast=()=>{};
 await KS.importFocusCsv({size:fixture.length,text:async()=>fixture});
 assert.equal(state.dataset.answers.length,2);assert.equal(state.focusReport.groups.length,2);
 assert(html.includes('Save class ZIP'));assert(html.includes('Practice name'));assert(html.includes('Fiction B'));
 assert.equal(state.settings.answerMode,'first');assert.equal(state.settings.mode,'initial');assert.equal(startBtn.disabled,false);
 const student=state.dataset.answers[0];
 assert(KS.editFocusStudent(student.id,'hint','local mnemonic'));
 assert(KS.editFocusStudent(student.id,'term','Rowan Example Edited'));
 assert.equal(state.focusReport.groups[0].students[0].hint,'local mnemonic');
 // A separate test validates the ZIP writer byte-for-byte; UI checks download is explicit.
 KS.exportFocusClass();assert.equal(downloads.length,1);assert.equal(downloads[0].blob.type,'application/zip');
 const settings={...KS.DEFAULT_SETTINGS,answerMode:'first',randomize:false,acceptAliases:false};
 const pool=state.dataset.answers.slice(),a=pool[0].id,b=pool[1].id;
 function type(v){input.value=v;screen.oninput({target:input});}
 function enter(){screen.onsubmit({target:{id:'answerForm'},preventDefault(){}})}
 KS.startSession({pool,settings:{...settings,mode:'static'}});
 type('wrong');enter();enter();type('Rowan');enter();enter();
 assert.equal(state.lastReport.reviewIds.length,1);assert.equal(state.lastReport.reviewIds[0],a);
 assert.equal(state.lastReport.session.correctResponses,1);
 KS.startSession({pool:[pool[0]],settings:{...settings,mode:'mastery'}});
 type('Rowan');enter();enter();assert.equal(state.lastReport.session.mastery.count,1);
 // Avoid running the timed renderer in the simulated DOM, but exercise actual session initialization.
 const old=KS.setScreen;KS.setScreen=name=>{state.screen=name};
 KS.startSession({pool,settings:{...settings,mode:'falling'}});assert.equal(state.session.singlePhoto,true);
 assert.notEqual(a,b);
 KS.abortSession();KS.setScreen=old;KS.setScreen('setup');
 await KS.selectFocusClass(1);assert.equal(state.dataset.answers.length,1);assert.equal(state.dataset.warnings.length,1);
 assert(revoked.length>=2);
 assert(html.includes('Fiction A'));assert(html.includes('No supported embedded'));
 KS.clearDataset();assert.equal(state.focusReport,null);assert.equal(state.dataset,null);
 // Clearing while a report is still being read must not re-adopt that report afterward.
 let release;const task=KS.importFocusCsv({size:fixture.length,text:()=>new Promise(r=>{release=r})});
 KS.clearDataset();release(fixture);await task;assert.equal(state.dataset,null);assert.equal(state.focusReport,null);
 await KS.loadPublicSet('studio-equipment');
 assert.equal(state.dataset.answers.length,30);
 assert.equal(state.dataset.publicId,'studio-equipment');
 assert.equal(state.settings.mode,'choice'); assert.equal(state.settings.answerMode,'full');
 assert(html.includes('Public photo sets'));assert(html.includes('?set=studio-equipment'));assert(html.includes('Create a set with AI'));
 const studio=state.dataset.answers[0];
 const clickNext=()=>screen.onclick({target:{closest:()=>({dataset:{action:'next-letter'}})}});
 KS.startSession({pool:[studio],settings:{...KS.DEFAULT_SETTINGS,mode:'mastery',randomize:false}});
 clickNext(); assert.equal(state.session.letterReveal,1);assert(html.includes('V•••• ••••••'));
 type('Vid');clickNext();assert.equal(state.session.letterReveal,4);
 type('Video camera');enter();assert.equal(state.session.stats[studio.id].mastered,false);enter();
 assert.equal(state.session.letterReveal,0);
 type('Video camera');enter();assert.equal(state.session.stats[studio.id].mastered,true);enter();
 assert.equal(state.lastReport.session.mastery.count,1);
 KS.setScreen('setup'); await KS.loadPublicSet('computer-hardware');
 assert.equal(state.dataset.answers.length,30);assert.equal(state.dataset.publicId,'computer-hardware');
 KS.downloadPublicSet('computer-hardware');assert.equal(downloads.length,2);
 const hardwareCsv=await downloads[1].blob.text();
 KS.clearDataset();await KS.importEmbeddedCsv({size:hardwareCsv.length,name:'Public hardware.csv',text:async()=>hardwareCsv});
 assert.equal(state.dataset.answers.length,30);assert.equal(state.dataset.publicId,null);
 assert.equal(state.focusReport,null);
 assert.equal(KS.loadPublicSet('https://example.invalid/private.csv'),false);
 console.log('PASS: actual app simulated-DOM public sets, CSV download and local reimport, progressive hint advances, assisted mastery repeat and reset, and preserved Focus behavior.');
}
main().catch(e=>{console.error(e);process.exit(1)});

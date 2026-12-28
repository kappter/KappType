/* Logic / markup simulation. Run: node tests/suite-hints-and-focus.test.cjs */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
function node(props={}) {const classes=new Set();return{textContent:'',disabled:false,style:{},dataset:{},attrs:{},classList:{add(...v){v.forEach(x=>classes.add(x))},remove(...v){v.forEach(x=>classes.delete(x))},contains(v){return classes.has(v)}},setAttribute(k,v){this.attrs[k]=v},focus(){this.focused=(this.focused||0)+1},setSelectionRange(){},...props};}
async function main(){
 // KappType: both historic and new headers; hint travels with a spawned term.
 const loader=await import('data:text/javascript;base64,'+Buffer.from(read('dataLoader.js')).toString('base64'));
 const game=await import('data:text/javascript;base64,'+Buffer.from(read('gameLogic.js')).toString('base64'));
 const rows=loader.normalizeVocabRows([{Term:'X',Definition:'old'},{term:'Y',definition:'new',hint:'clue'},{TERM:'Z',DEFINITION:'info','Hint Text':'memory'}]);
 assert.deepEqual(rows,[{Term:'X',Definition:'old',Hint:''},{Term:'Y',Definition:'new',Hint:'clue'},{Term:'Z',Definition:'info',Hint:'memory'}]);
 const ctx2={canvas:{width:800},measureText:s=>({width:s.length*20})};
 const spawn=(a,b=[])=>game.spawnWord(ctx2,a,b,'definition',false,false,[],[],0,0,1,1,'practice',[.15],null);
 assert.equal(spawn(rows.slice(1,2)).hint,'clue');assert.equal(spawn(rows.slice(0,1)).hint,'');assert.equal(spawn(rows.slice(1,2),rows.slice(2)).hint,'First: clue · Second: memory');
 // KappStudy: evaluate the exact helper from the patched bundle and simulate its toggle.
 const bundle=read('kappstudy/assets/index-BWxSwRzz-hints.js');
 const helper=bundle.slice(bundle.indexOf('function KHNormalizeRows('),bundle.indexOf('function E3(){'));
 let hintOpen=false;const react={useState:()=>[hintOpen,v=>{hintOpen=v}],createElement:(tag,props,...children)=>({tag,props,children})};
 const study=vm.createContext({E:react});vm.runInContext(helper,study);
 assert.equal(study.KHNormalizeRows([{Term:'A',Definition:'B',Hint:'C'}])[0].hint,'C');
 assert.equal(study.KHNormalizeRows([{term:'A',definition:'B'}])[0].hint,'');
 assert.equal(study.KHTextHint({text:''}),null);
 let widget=study.KHTextHint({text:'A clue'});
 assert.equal(widget.children[1],null);widget.children[0].props.onClick();
 widget=study.KHTextHint({text:'A clue'});assert.equal(widget.children[1].children[0],'A clue');
 assert(bundle.includes('text:ue.term.hint'));assert(bundle.includes('text:fe.term.hint'));

 // KappSight: import legacy, authored hints, per-photo blank hints, and CSV quoting.
 const Core=require(path.join(root,'KappSight/assets/core.js'));
 const entries=[{path:'photos/a.jpg'},{path:'photos/b.jpg'},{path:'photos/c.jpg'}];
 let imported=Core.validateCsvImport(entries,'term,photo,aliases,definition\nAvery Green,photos/a.jpg,,\n');
 assert.equal(imported.errors.length,0);assert.equal(imported.answers[0].hint,'');
 imported=Core.validateCsvImport(entries,'term,photo,aliases,definition,hint\nAvery Green,photos/a.jpg,,,"clue, with comma"\nAvery Green,photos/b.jpg,,,\nBruno Lake,photos/c.jpg,,,other\n');
 assert.equal(imported.errors.length,0);assert.equal(imported.answers[0].photos[0].hint,'clue, with comma');assert.equal(imported.answers[0].photos[1].hint,'');
 assert(Core.validateCsvImport(entries,'term,photo,aliases,definition,bogus\nAvery Green,photos/a.jpg,,,bad').errors.length);
 // Synthetic DOM exercising the actual play handlers and state machine; no browser or real student data.
 const input=node({id:'answerInput',value:''}),button=node(),letter=node(),label=node(),prompt=node(),note=node();
 let html='',renders=0;
 const screen={id:'screen',contains(){return true},onsubmit:null,oninput:null,onclick:null,get innerHTML(){return html},set innerHTML(v){renders++;html=v;letter.textContent=v.match(/id="initialLetter">([^<]*)<\/strong>/)?.[1]||'';label.textContent=v.match(/id="initialPromptLabel">([^<]*)<\/span>/)?.[1]||'';button.textContent=v.match(/id="answerSubmit"[^>]*>([^<]*)<\/button>/)?.[1]||'';note.textContent=v.match(/id="inputNote">([^<]*)<\/p>/)?.[1]||'';input.value=v.match(/id="answerInput"[^>]*value="([^"]*)"/)?.[1]||'';input.disabled=false;}};
 const map={'#screen':screen,'#answerInput':input,'#answerSubmit':button,'#initialLetter':letter,'#initialPromptLabel':label,'#initialPrompt':prompt,'#inputNote':note};
 const context=vm.createContext({console,performance:{now:()=>1000},document:{querySelector(q){return map[q]||null},querySelectorAll(){return []}},setInterval:()=>1,clearInterval(){},setTimeout(fn){fn();return 1},clearTimeout(){},addEventListener(){},removeEventListener(){},cancelAnimationFrame(){}});
 context.window=context;
 for(const f of ['core.js','shared.js','setup.js','session.js','results.js'])vm.runInContext(read('KappSight/assets/'+f),context,{filename:f});
 const KS=context.KS,state=KS.state;
 const pool=[{id:'a',term:'Avery Green',aliases:[],definition:'',photos:[{url:'blob:a',hint:'Blue notebook'}]},{id:'b',term:'Bruno Lake',aliases:[],definition:'',photos:[{url:'blob:b',hint:''}]},{id:'c',term:'Élodie Marsh',aliases:[],definition:'',photos:[{url:'blob:c',hint:'Read the first clue'}]},{id:'d',term:'Dana Reed',aliases:[],definition:'',photos:[{url:'blob:d',hint:''}]}];
 state.dataset={answers:pool,errors:[]};KS.setScreen=name=>{state.screen=name;if(name==='play')KS.renderPlay()};
 const settings={...KS.DEFAULT_SETTINGS,answerMode:'first',randomize:false,acceptAliases:false};
 function start(mode,p=pool,hints=false){KS.startSession({pool:p,settings:{...settings,mode,hints}})}
 function type(v){input.value=v;screen.oninput({target:input})}
 function enter(){screen.onsubmit({target:{id:'answerForm'},preventDefault(){}})}
 function click(action,index){const target={dataset:{action,choiceIndex:index},closest(){return this}};screen.onclick({target})}
 start('initial',pool.slice(0,1));
 assert(html.indexOf('id="photoFocus"')<html.indexOf('id="answerInput"'));
 assert(html.indexOf('id="answerInput"')<html.indexOf('id="feedbackArea"'));
 assert(html.indexOf('id="feedbackArea"')<html.indexOf('id="controlPanel"'));
 assert.equal((html.match(/id="answerInput"/g)||[]).length,1);
 assert(!html.includes('Blue notebook'));assert.equal(letter.textContent,'A');
 click('hint');assert(html.includes('Blue notebook'));let before=renders;
 type('a');assert.equal(letter.textContent,'Avery Green');assert.equal(renders,before);assert.equal(input.value,'a');
 enter();assert(html.includes('No miss is counted'));assert.equal(state.session.stats.a.misses,0);
 type('Avery');enter();enter();assert.equal(state.lastReport.session.correctResponses,1);assert.equal(state.lastReport.session.mastery.count,0);
 start('choice',pool,true);assert.equal(state.session.choiceOptions.length,4);assert.equal(new Set(state.session.choiceOptions).size,4);assert(!html.includes('id="answerInput"'));assert(html.indexOf('id="photoFocus"')<html.indexOf('id="choice0"'));
 let wrong=state.session.choiceOptions.findIndex(v=>v!=='Avery');click('choice',wrong);assert.equal(state.session.stats.a.misses,1);assert(html.includes('Avery Green'));enter();
 let correct=state.session.choiceOptions.indexOf('Bruno');click('choice',correct);enter();
 click('hint');assert(html.includes('Read the first clue'));correct=state.session.choiceOptions.indexOf('Élodie');click('choice',correct);enter();
 correct=state.session.choiceOptions.indexOf('Dana');click('choice',correct);enter();
 const report=state.lastReport;assert.equal(report.session.correctResponses,3);assert.equal(report.session.misses,1);assert.equal(report.session.score,3);assert.equal(report.session.accuracy,75);assert.equal(report.session.mastery.count,2);assert.equal(report.reviewIds.length,2);assert(report.reviewIds.includes('a')&&report.reviewIds.includes('c'));
 // Existing unhinted static quiz and its missed-name refinement remain intact.
 start('static',[pool[0],pool[1]],true);type('wrong');enter();assert.equal(state.session.stats.a.misses,1);enter();type('Bruno');enter();enter();assert.equal(state.lastReport.reviewIds.length,1);
 start('mastery',[pool[0]]);type('wrong');enter();enter();assert.equal(state.session.queue.length,1);type('Avery');enter();enter();assert.equal(state.lastReport.session.mastery.count,1);
 console.log('PASS: all three hint parsers, per-photo hints, focused markup, first-letter learning, choice quiz scores and missed/hinted review, static and mastery regression.');
}
main().catch(e=>{console.error(e);process.exit(1)});

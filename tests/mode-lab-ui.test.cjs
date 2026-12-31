/* Simulated DOM integration: exercise the actual controller without a browser.
 * The independent mode-lab.test.cjs checks every pitch and mode mathematically.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..','KappSight','fretboard');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
function exercise(core,ui,html) {
 const ids=[...html.matchAll(/id="([^"]+)"/g)].map(x=>x[1]);const map={};
 function node(){
   const events={},attrs={},classes=new Set();
   return {children:[],attrs,hidden:false,disabled:false,textContent:'',className:'',
     classList:{add(name){classes.add(name);},contains(name){return classes.has(name);}},
     setAttribute(k,v){attrs[k]=v;},append(...v){this.children.push(...v);},replaceChildren(...v){this.children=v;},
     addEventListener(k,fn){events[k]=fn;},focus(){},trigger(k){events[k]?.();},
     get firstElementChild(){return this.children[0]||null;}};
 }
 for(const id of ids)map[id]=node();
 map.tuning.value='dropD';map.family.value='g';
 const document={getElementById:id=>map[id],createElement:()=>node()};
 let seed=42;
 const math=Object.create(Math);math.random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
 const ctx=vm.createContext({document,Math:math});ctx.window=ctx;
 vm.runInContext(core,ctx);
 // Track exactly the current question while using the real controller.
 let session;
 const create=ctx.KappSightModeLab.createSession;
 ctx.KappSightModeLab.createSession=(...a)=>{session=create(...a);return session;};
 vm.runInContext(ui,ctx);
 const q=session.question;
 assert.equal(map.board.className,'fretboard');
 assert.equal(map.board.children.length,7);
 assert(map.check.disabled);
 const roots=map['root-options'].children, modes=map['mode-options'].children;
 roots.find(b=>b.textContent===ctx.KappSightModeLab.PITCHES[q.root]).trigger('click');
 modes.find(b=>b.textContent===q.mode).trigger('click');
 assert(!map.check.disabled);
 // Switching visualizations preserves current question, selected choices and score.
 map['view-piano'].trigger('click');
 assert.equal(session.question,q);assert.equal(map.board.className,'piano-roll');
 assert.equal(map.board.children.length,26);
 assert.equal(map['root-options'].children,roots);
 assert.equal(map['mode-options'].children,modes);
 assert.equal(map.score.textContent,'0 / 0 correct');
 map.check.trigger('click');assert.equal(session.correct,1);assert.equal(session.attempts,1);
 assert(map.feedback.textContent.startsWith('Correct!'));
 assert(map.next.hidden===false);assert(map.check.hidden===true);
 map['view-guitar'].trigger('click');
 assert.equal(session.question,q);assert.equal(map.score.textContent,'1 / 1 correct');
 assert.equal(map.board.className,'fretboard');
 map.next.trigger('click');assert.notEqual(session.question,q);
 const wrong=session.question;
 map['root-options'].children.find(b=>b.textContent!==ctx.KappSightModeLab.PITCHES[wrong.root]).trigger('click');
 map['mode-options'].children.find(b=>b.textContent!==wrong.mode).trigger('click');
 map.check.trigger('click');
 assert.equal(session.correct,1);assert.equal(session.attempts,2);
 assert(map.feedback.textContent.startsWith('Both choices missed.'));
 map['view-piano'].trigger('click');assert.equal(session.attempts,2);
 map.next.trigger('click');assert.equal(map.board.className,'piano-roll');
 map.tuning.value='standard';map.tuning.trigger('change');
 assert.equal(session.question.tuning,'standard');assert.equal(session.attempts,0);
 map.family.value='all';map.family.trigger('change');assert.equal(session.question.family,'all');
 assert.equal(map.board.className,'piano-roll');
}
exercise(read('mode-lab-core.js'),read('mode-lab-ui.js'),read('index.html'));
console.log('PASS: actual UI selections, piano/guitar switch preserves question/options/score, correct and wrong feedback, next and settings.');

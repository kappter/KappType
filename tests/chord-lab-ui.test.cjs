const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..','KappSight','chords'),read=n=>fs.readFileSync(path.join(root,n),'utf8');
function node(){const events={},attrs={},classes=new Set();return {children:[],attrs,hidden:false,disabled:false,checked:false,textContent:'',className:'',
classList:{add(n){classes.add(n);},contains(n){return classes.has(n);}},
setAttribute(k,v){attrs[k]=v;},append(...v){this.children.push(...v);},replaceChildren(...v){this.children=v;},
addEventListener(k,fn){events[k]=fn;},focus(){},trigger(k){if(k!=='click'||!this.disabled)events[k]?.();},get firstElementChild(){return this.children[0]||null;}};}
const ids=[...read('index.html').matchAll(/id="([^"]+)"/g)].map(x=>x[1]),map=Object.fromEntries(ids.map(id=>[id,node()]));
map.tuning.value='dropD';map.level.value='mixed';
const document={getElementById:id=>map[id],createElement:()=>node()},ctx=vm.createContext({document});ctx.window=ctx;
vm.runInContext(read('chord-lab-core.js'),ctx);
const lab=ctx.KappSightChordLab;let s;const create=lab.createSession;lab.createSession=(...args)=>(s=create(...args));
vm.runInContext(read('chord-lab-ui.js'),ctx);
const q=s.question;assert.equal(map.board.className,'chord-fretboard');assert.equal(map.board.children.length,7);assert(map.check.disabled);
const roots=map['root-options'].children,qualities=map['quality-options'].children;
roots.find(b=>b.textContent===lab.ROOTS[q.root]).trigger('click');qualities.find(b=>b.textContent===lab.quality(q.quality).name).trigger('click');assert(!map.check.disabled);
map['show-names'].checked=true;map['show-names'].trigger('change');assert.equal(s.question,q);
map['view-piano'].trigger('click');assert.equal(s.question,q);assert.equal(map.board.children.length,24);assert.equal(map['root-options'].children,roots);assert.equal(map['quality-options'].children,qualities);
map.check.trigger('click');assert.equal(s.correct,1);assert.equal(s.attempts,1);assert(map.feedback.textContent.startsWith('Correct!'));assert(!map.next.hidden);
map.next.trigger('click');assert.notEqual(s.question,q);assert.equal(map.board.className,'chord-piano');
map.level.value='inversions';map.level.trigger('change');assert.equal(s.attempts,0);assert(!map['inversion-group'].hidden);
const adv=s.question;
map['root-options'].children.find(b=>b.textContent===lab.ROOTS[adv.root]).trigger('click');map['quality-options'].children.find(b=>b.textContent===lab.quality(adv.quality).name).trigger('click');assert(map.check.disabled);
map['inversion-options'].children.find(b=>b.textContent===lab.INVERSION_NAMES[adv.inversion]).trigger('click');assert(!map.check.disabled);
map['view-guitar'].trigger('click');assert.equal(s.question,adv);
map.check.trigger('click');assert.equal(s.correct,1);assert.equal(s.inversions,1);assert(map.feedback.textContent.includes('Bass:'));
map.next.trigger('click');const wrong=s.question;
map['root-options'].children.find(b=>b.textContent!==lab.ROOTS[wrong.root]).trigger('click');map['quality-options'].children.find(b=>b.textContent===lab.quality(wrong.quality).name).trigger('click');map['inversion-options'].children.find(b=>b.textContent===lab.INVERSION_NAMES[wrong.inversion]).trigger('click');map.check.trigger('click');assert.equal(s.correct,1);assert.equal(s.attempts,2);assert(map.feedback.textContent.startsWith('Not quite.'));
map.tuning.value='standard';map.tuning.trigger('change');assert.equal(s.question.tuning,'standard');assert.equal(s.attempts,0);
map.level.value='triads';map.level.trigger('change');assert(map['inversion-group'].hidden);assert.equal(s.question.tones.length,3);
console.log('PASS: actual UI controller, note labels, both instruments, correct and wrong answers, inversion choices, score preservation, settings and reset.');

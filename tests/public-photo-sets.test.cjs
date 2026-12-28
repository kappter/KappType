const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..','KappSight'), E=require(path.join(root,'assets/embedded.js'));
const ctx={window:{}};for (const file of ['public-sets.js','public-computer-hardware.js']) vm.runInNewContext(fs.readFileSync(path.join(root,'assets',file),'utf8'),ctx);
const sets=ctx.window.KAPPSIGHT_PUBLIC_SETS;assert.equal(sets.length,2);
const studio=sets.find(s=>s.id==='studio-equipment'),res=E.parse(studio.csvText);
assert.equal(res.errors.length,0);assert.equal(res.answers.length,30);assert.equal(res.meta.totalPhotos,30);
const hardware=sets.find(s=>s.id==='computer-hardware'), hw=E.parse(hardware.csvText);
assert.equal(hw.errors.length,0);assert.equal(hw.answers.length,30);assert.equal(hw.meta.totalPhotos,30);
const cells=studio.csvText.split('\r\n');
for(const bad of ['https://example.invalid/photo.jpg','data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,AAAA']){
 const wrong='term,photo,aliases,definition,hint\n"thing","'+bad+'","","",""';
 assert.throws(()=>E.parse(wrong));
}
assert.throws(()=>E.parse(cells[0]+'\r\n'+cells[1]+'\r\n'+cells[1]));
assert.match(E.prompt('Studio lights',10),/Studio lights/);assert.match(E.prompt('Studio lights',10),/10 data rows/);
console.log('PASS: studio and hardware sets 30 photos each; schema, image byte checks, duplicate and remote URL rejection, topic prompt.');

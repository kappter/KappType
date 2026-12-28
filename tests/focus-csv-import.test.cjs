/* Synthetic, no records or photos of real students. Run: node tests/focus-csv-import.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../KappSight/assets/focus.js');
const C = require('../KappSight/assets/core.js');
const hardware = fs.readFileSync(path.join(__dirname,'../KappSight/sample-data/sample-photos/CPU.jpg')).toString('base64');
const photo = "<div><img src='data:image/jpeg;base64,"+hardware+"' class='profile-photo'/></div>";
const quote = v => '"'+String(v).replace(/"/g,'""')+'"';
const csv = rows => rows.map(row=>row.map(quote).join(',')).join('\r\n');
const headers = ['Print Date','School','Teacher','Class','Last, First Middle','Student ID','Grade','Profile Photo'];
const report = csv([headers,
 ['2026-01-01','Fictional school','Fictional teacher','Example A','Example, Rowan Middle','FAKE001','10',photo],
 ['','','','Example A','Sample, Rowan Middle','FAKE002','10',photo],
 ['','','','Example B','Illustration, Avery','FAKE003','11',photo],
 ['','','','Example B','Missing, Person','FAKE004','11','<img src="https://example.invalid/photo.jpg">'],
 ['','','','Example B','No, First…','FAKE005','11',photo]]);
const parsed=F.parseReport('\uFEFF'+report);
assert.equal(parsed.groups.length,2);
assert.equal(parsed.groups[0].students.length,2);
assert.equal(parsed.groups[0].students[0].term,'Rowan Example');
assert.notEqual(parsed.groups[0].students[0].id,parsed.groups[0].students[1].id);
assert.equal(parsed.groups[1].students.length,1);
assert.equal(parsed.groups[1].warnings.length,2);
assert.equal(parsed.groups[0].students[0].photo.mime,'image/jpeg');
assert(!JSON.stringify(parsed,(_,v)=>v instanceof Uint8Array?null:v).includes('FAKE001'));
assert(!JSON.stringify(parsed,(_,v)=>v instanceof Uint8Array?null:v).includes('Fictional teacher'));
assert.throws(()=>F.parseReport('foo,bar\nx,y'),/must include/);
assert.throws(()=>F.embeddedPhoto('<img src="https://example.invalid/a.jpg">'),/never loaded/);
assert.throws(()=>F.embeddedPhoto('<img src="data:image/svg+xml;base64,AAAA">'),/never loaded/);
assert.throws(()=>F.embeddedPhoto('data:image/jpeg;base64,AAAA'),/do not match/);
assert.throws(()=>F.embeddedPhoto(photo+photo),/single embedded/);
assert.equal(F.nameFromReport("Van Sample, Rowan Middle"),"Rowan Van Sample");
assert.equal(F.nameFromReport("Sample, Rowan…"),"");
const group=parsed.groups[0];
group.students[0].hint='Synthetic clue, with comma';
const zip=F.exportClass(group.name,group.students);
const bytes=Buffer.concat(zip.parts.map(p=>Buffer.from(p)));
assert.equal(bytes.readUInt32LE(0),0x04034b50);
let offset=0, files={};
while(bytes.readUInt32LE(offset)===0x04034b50){
 const count=bytes.readUInt16LE(offset+26), extra=bytes.readUInt16LE(offset+28), size=bytes.readUInt32LE(offset+18);
 const name=bytes.subarray(offset+30,offset+30+count).toString();
 const start=offset+30+count+extra;files[name]=bytes.subarray(start,start+size);offset=start+size;
}
assert.equal(Object.keys(files).length,4);
assert.equal(bytes.readUInt32LE(offset),0x02014b50);
const prefix='KappSight_Example_A/';
const manifest=files[prefix+'photo-map.csv'].toString();
const imported=C.validateCsvImport(Object.keys(files).map(name=>({path:name.slice(prefix.length)})),manifest);
assert.equal(imported.errors.length,0);
assert.equal(imported.answers.length,2);
assert.equal(imported.answers[0].hint,'Synthetic clue, with comma');
assert(!bytes.includes(Buffer.from('FAKE001')));
assert(C.findAcceptedConflicts(imported.answers,{answerMode:'first'}).length===1);
assert.throws(()=>F.exportClass('a',[group.students[0],{...group.students[0],id:'other'}]),/same full practice name/);
if(process.env.FOCUS_TEST_ZIP) fs.writeFileSync(process.env.FOCUS_TEST_ZIP,bytes);
if(process.env.FOCUS_TEST_CSV) fs.writeFileSync(process.env.FOCUS_TEST_CSV,report);
console.log('PASS: Focus CSV fields, multi-class grouping, local embedded photo validation, missing/truncated names, remote URI rejection, duplicate first-name identities, private metadata removal, and backward-compatible ZIP export.');

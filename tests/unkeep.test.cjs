const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '../skills/unkeep');
const sharp = require(require.resolve('sharp',{paths:[root]}));
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'unkeep-'));
test.after(()=>fs.rmSync(tmp,{recursive:true, force:true}));
const file = n => path.join(tmp, n+'.png');
const [a,b,c,m,out] = ['a','b','c','mask','out'].map(file);
const pixels = file => sharp(file).raw().toBuffer();
function cli(...args) {
  return spawnSync(process.execPath,[path.join(root,'scripts/unkeep.cjs'),...args],{encoding:'utf8'});
}
function ok(...args) {
  const r=cli(...args);
  assert.equal(r.status,0,r.stderr);
  return JSON.parse(r.stdout);
}
test.before(async()=>{
  for (const [p,buf] of [
    [a,[200,0,0,0, 20,30,40,255, 10,20,30,255]],
    [b,[200,0,0,0, 22,30,40,255, 75,20,30,255]],
    [c,[222,0,0,255, 90,30,40,255, 90,20,30,255]],
    [m,[255,255,255,255, 255,255,255,0, 255,255,255,255]]
  ]) await sharp(Buffer.from(buf),{raw:{width:3,height:1,channels:4}}).png().toFile(p);
});
test('report first drift relative to reference and export localized map',async()=>{
  const map=file('map');
  const report=ok('scan',a,b,c,'--box','1,0,1,1','--map',map);
  assert.equal(report.firstFlagged,3);
  assert.deepEqual(report.revisions.map(x=>x.changed),[0,1]);
  assert.deepEqual([...(await pixels(map))],[0,0,0,0,255,72,36,255,0,0,0,0]);
});
test('threshold and percentage control flagging',()=>{
  assert.equal(ok('scan',a,b,'--percent','40').firstFlagged,null);
  assert.equal(ok('scan',a,b,'--percent','40','--threshold','0').firstFlagged,2);
});
test('noncontiguous mask preserves middle pixel and copies transparent RGB',async()=>{
  const r=ok('restore',a,c,'--mask',m,'--out',out);
  assert.equal(r.changedOutside,0);
  assert.deepEqual([...(await pixels(out))],[200,0,0,0,90,30,40,255,10,20,30,255]);
});
test('refuse overwrites, unsafe rectangles and missing regions',()=>{
  const before=fs.readFileSync(c);
  for(const args of [['--box','0,0,1,1','--out',c],['--box','2,0,2,1','--out',file('bad')],['--out',file('bad')]]){
    assert.equal(cli('restore',a,c,...args).status,1);
  }
  assert.deepEqual(fs.readFileSync(c),before);
  assert.equal(fs.existsSync(file('bad')),false);
});
test('reject different dimensions and empty masks',async()=>{
  for(const width of [2,3]){
    const p=file('black'+width);
    await sharp({create:{width,height:1,channels:3,background:'black'}}).png().toFile(p);
    assert.equal(cli('scan',a,b,'--mask',p).status,1);
  }
});
test('demo matches the published result',async()=>{
  const demo=n=>path.join(__dirname,'../demo/'+n+'.png');
  const r=ok('restore',demo('v1'),demo('v3'),'--box','60,44,56,52','--out',file('result'));
  assert.equal(r.changed,648);
  assert.equal(r.verifiedOutside,1455088);
  assert.deepEqual(await pixels(file('result')),await pixels(demo('restored')));
});
test('verify detects both missing repairs and collateral damage',()=>{
  const region=['--box','1,0,1,1'];
  const missing=cli('verify',a,c,c,...region);
  assert.equal(missing.status,2);
  assert.equal(JSON.parse(missing.stdout).wrongInside,1);
  const collateral=cli('verify',a,c,a,...region);
  assert.equal(collateral.status,2);
  assert.equal(JSON.parse(collateral.stdout).changedOutside,2);
  assert.equal(ok('verify',a,c,out,'--mask',m).ok,true);
});
test('disjoint rectangles work in a single pass, overlaps count once',async()=>{
  const boxes=['--box','0,0,1,1','--box','2,0,1,1','--box','2,0,1,1'];
  const dest=file('two');
  assert.equal(ok('restore',a,c,...boxes,'--out',dest).selected,2);
  assert.equal(ok('verify',a,c,dest,...boxes).ok,true);
  assert.deepEqual(await pixels(dest), await pixels(out));
  assert.equal(ok('scan',a,c,...boxes).selected,2);
});
test('the dot in İstanbul disappears in the second proof',()=>{
  const files=[1,2,3].map(n=>path.join(__dirname,'../demo/v'+n+'.png'));
  const s=ok('scan',...files,'--box','60,44,56,52','--threshold','0');
  assert.equal(s.firstFlagged,2);
  assert.equal(s.revisions[0].changed,648);
});

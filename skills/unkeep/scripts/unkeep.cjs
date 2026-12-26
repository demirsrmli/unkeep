#!/usr/bin/env node
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {parseArgs} = require('node:util');
const help = `Unkeep 1.1.0 | Supply aligned images, oldest first.
  node unkeep.cjs scan a.png b.png c.png [--box x,y,w,h | --mask region.png]
                   [--threshold 12] [--percent 1] [--map changes.png]
  node unkeep.cjs restore good.png latest.png (--box x,y,w,h | --mask region.png)
                   --out restored.png
  node unkeep.cjs verify good.png latest.png output.png (--box x,y,w,h | --mask region.png)
Repeat --box to select more than one region. Masks select opaque white and protect black or transparent pixels. Hard edges.
Output files must be new. All paths are local.`;

function check(ok, message) {
  if (!ok) throw Error(message);
}

async function run() {
  const {values:opt, positionals:[mode,...files]} = parseArgs({allowPositionals:true,
    options:Object.fromEntries(['box','mask','out','map','percent','threshold'].map(k=>[k,{type:'string',multiple:k==='box'}]))});
  check(['scan','restore','verify'].includes(mode) && files.length >= 2, help);
  const restore = mode === 'restore';
  const verify = mode === 'verify';
  const allowed = verify ? ['box','mask'] : restore ? ['box','mask','out'] : ['box','mask','map','threshold','percent'];
  for (const [key,value] of Object.entries(opt)) {
    check(allowed.includes(key) && [value].flat().every(s=>s.trim()), 'Invalid option for '+mode+': --'+key);
  }
  check(!(opt.box && opt.mask), 'Choose either box or mask.');
  if (verify) check(files.length===3 && (opt.box || opt.mask),help);
  if (restore) check(files.length===2 && opt.out && (opt.box || opt.mask), help);
  const threshold=Number(opt.threshold ?? 12), percent=Number(opt.percent ?? 1);
  check(Number.isInteger(threshold) && threshold>=0 && threshold<255, 'Threshold must be 0..254.');
  check(percent>0 && percent<=100, 'Percent must be >0 and <=100.');
  const target=opt.out || opt.map;
  if (target) check(/\.png$/i.test(target),'Output must be PNG.');
  const sharp = require('sharp');
  let width, height;
  async function load(file) {
    const stat=await fs.stat(file);
    check(stat.isFile(), 'Expected a local file.');
    const input=sharp(file,{limitInputPixels:25000000,failOn:'error'});
    const meta=await input.metadata();
    check(['jpeg','webp','png'].includes(meta.format) && (meta.pages||1)===1 &&
      meta.depth==='uchar','Use a static 8-bit PNG, JPEG or WebP.');
    const {data,info}=await input.autoOrient().toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
    width ??= info.width;
    height ??= info.height;
    check(info.width===width && info.height===height && info.channels===4,'Different dimensions. Supply aligned revisions.');
    return data;
  }
  const source=await load(files[0]);
  const size=width*height;
  const region=new Uint8Array(size);
  if (opt.mask) {
    const mask=await load(opt.mask);
    for(let i=0;i<size;i++) {
      const k=i*4;
      region[i]=Number(mask[k+3]>=128 && (mask[k]+mask[k+1]+mask[k+2])>=384);
    }
  } else {
    for (const box of opt.box ?? ['0,0,'+width+','+height]) {
      check(/^\d+,\d+,\d+,\d+$/.test(box),'Use x,y,width,height.');
      const [x,y,w,h]=box.split(',').map(Number);
      check(w>0 && h>0 && x+w<=width && y+h<=height,'Selection outside image.');
      for(let r=y;r<y+h;r++) region.fill(1,r*width+x,r*width+x+w);
    }
  }
  const selected=region.reduce((a,b)=>a+b,0);
  check(selected,'Empty selection.');
  const report={width,height,selected};
  async function encode(data) {
    return sharp(data,{raw:{width,height,channels:4}}).png().toBuffer();
  }
  async function save(png) {
    await fs.writeFile(target,png,{flag:'wx'});
    report.output=path.basename(target);
  }
  function audit(current, candidate) {
    let changedOutside=0, wrongInside=0;
    for (let i=0;i<size;i++) {
      const k=i*4;
      const expected=region[i]?source:current;
      if (candidate.readUInt32LE(k)!==expected.readUInt32LE(k)) {
        if (region[i]) wrongInside++;
        else changedOutside++;
      }
    }
    return {verifiedOutside:size-selected,changedOutside,wrongInside,ok:!wrongInside && !changedOutside};
  }
  if (verify) {
    const current=await load(files[1]);
    Object.assign(report,audit(current,await load(files[2])));
    if (!report.ok) process.exitCode=2;
  } else if(restore) {
    const current=await load(files[1]);
    const result=Buffer.from(current);
    let changed=0;
    for(let i=0;i<size;i++) if(region[i]) {
      const k=i*4;
      if(source.readUInt32LE(k)!==current.readUInt32LE(k)) changed++;
      result.writeUInt32LE(source.readUInt32LE(k),k);
    }
    const png=await encode(result);
    const decoded=await sharp(png).raw().toBuffer();
    Object.assign(report,{changed},audit(current,decoded));
    check(report.ok,'PNG verification failed.');
    await save(png);
  } else {
    const map=opt.map ? Buffer.alloc(size*4) : null;
    Object.assign(report,{threshold,percent,firstFlagged:null,revisions:[]});
    for(let v=1;v<files.length;v++) {
      const next=await load(files[v]);
      let changed=0;
      for(let i=0;i<size;i++) if(region[i]){
        const k=i*4;
        let d=0;
        for(let c=k;c<k+4;c++) d=Math.max(d,Math.abs(source[c]-next[c]));
        if(d>threshold){
          changed++;
          if(map && v===files.length-1) map.writeUInt32BE(0xff4824ff,k);
        }
      }
      const rate=100*changed/selected;
      if(rate>=percent && report.firstFlagged===null) report.firstFlagged=v+1;
      report.revisions.push({revision:v+1,file:path.basename(files[v]),changed,percentChanged:+rate.toFixed(5)});
    }
    if(map) await save(await encode(map));
  }
  console.log(JSON.stringify(report,null,2));
}
if(process.argv.length<=2 || process.argv.includes('--help')) console.log(help);
else run().catch(err=>{console.error(err.message);process.exitCode=1});

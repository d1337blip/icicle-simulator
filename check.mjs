// Run with node check.mjs
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const source=readFileSync(new URL('./model.js',import.meta.url),'utf8');
const {winterRoof,Roof,DAY,HOUR,radiusAt,Profile}=vm.runInNewContext(source+'\n;({winterRoof,Roof,DAY,HOUR,radiusAt,Profile})');
const dry=new Roof();
dry.pack=0;
dry.add(.12e-6,17,32,.05);
dry.advance(6*HOUR);
assert.equal(dry.frozen,0);
const p=new Profile(.16e-6);
let previous=0;
for(let i=1;i<p.mass.length;i++){
  assert(p.mass[i]>previous);
  const c={ice:p.mass[i]};p.lookup(c);
  assert(Math.abs(c.length-i*p.dz)<1e-10);
  previous=c.ice;
}
const exponent=Math.log2(radiusAt(.6,p.a)/radiusAt(.3,p.a));
assert(Math.abs(exponent-.75)<.025);
function audit(r){
  assert(r.channels.every(c=>c.ice>=0&&c.drip>=-1e-11&&c.length>=0&&c.length<1));
  assert(r.water>=0&&r.pack>=0);
  const balance=23+r.snowfall-r.out-r.frozen-r.pack-r.water;
  assert(Math.abs(balance)<1e-6,'Mass imbalance in kg: '+balance);
}
for(const bias of [-.8,0,1]){
  const roof=winterRoof();
  let max=0,min=1;
  roof.bias=bias;
  for(let i=0;i<30*24;i++){
    roof.advance(HOUR);
    audit(roof);
    const longest=Math.max(...roof.channels.map(c=>c.length));
    min=Math.min(min,longest);max=Math.max(max,longest);
  }
  console.log('30 days', {bias,min,max});
}
const roof=winterRoof(),start=roof.frozen;
assert(roof.runoff>0&&roof.weather.air<0&&roof.weather.sun>0);
roof.advance(.85*HOUR);
assert(roof.frozen>start);
roof.advance(11*HOUR);
assert(roof.frozen<.3*start);
assert(roof.channels.some(c=>c.ice===0));
const evening=roof.frozen;
roof.advance(5*HOUR);
assert(roof.frozen>evening&&roof.weather.sun===0&&roof.runoff>0);
audit(roof);
console.log('Profile, water balance, dry conditions and daily growth cycle passed.');

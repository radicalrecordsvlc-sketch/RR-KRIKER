// Writes timeline.txt for render-audio.cpp: V <t> <param index> <value> | N <t> <note> <dur> <vel> | D <t> <kick|hat> | F <t> <type> <dur>
const c=require('./choreo.cjs'),fs=require('node:fs'),path=require('node:path');const L=[];
const last={};for(let t=0;t<c.DURATION;t+=0.005){const {values}=c.valuesAt(t);c.specs.forEach((s,i)=>{if(last[i]!==values[s.id]){last[i]=values[s.id];L.push(`V ${t.toFixed(4)} ${i} ${values[s.id]}`)}})}
for(const n of c.notes)L.push(`N ${n.t.toFixed(5)} ${n.n} ${n.d.toFixed(5)} ${n.v}`);
for(const d of c.drums)L.push(`D ${d.t.toFixed(5)} ${d.type} ${d.v??1}`);
for(const n of c.bass)L.push(`M ${n.t.toFixed(5)} ${n.n} ${n.d.toFixed(5)} 1`);
{const v={...c.presets[9],cut:420,res:.3};c.specs.forEach((sp,i)=>L.push(`W 0 ${i} ${v[sp.id]}`))}
for(const b of c.bends)L.push(`B ${b.t.toFixed(5)} ${b.to}`);
for(const f of c.fx)L.push(`F ${f.t.toFixed(5)} ${f.type} ${(f.d||0).toFixed(4)}`);
L.push(`E ${c.DURATION.toFixed(4)}`);
fs.writeFileSync(path.join(__dirname,'build','timeline.txt'),L.join('\n')+'\n');console.log('timeline lines',L.length);

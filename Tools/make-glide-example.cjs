const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),events=[];
const vlq=n=>{const a=[n&127];while(n>>=7)a.unshift((n&127)|128);return a};
events.push({tick:0,data:[255,81,3,6,138,27]}); // 428571 microseconds: approximately 140 BPM
const title=Buffer.from('STING MONO LEGATO GLIDE 120ms');events.push({tick:0,data:[255,3,...vlq(title.length),...title]});
const notes=[[0,960,60],[720,960,67],[1440,960,72],[2160,960,65],[3600,480,60],[4320,480,72]];
for(const [start,length,pitch] of notes){events.push({tick:start,data:[144,pitch,100]});events.push({tick:start+length,data:[128,pitch,0]})}
events.sort((a,b)=>a.tick-b.tick);let last=0,data=[];for(const e of events){data.push(...vlq(e.tick-last),...e.data);last=e.tick}data.push(0,255,47,0);
const header=Buffer.from([77,84,104,100,0,0,0,6,0,0,0,1,1,224]),track=Buffer.alloc(8);track.write('MTrk');track.writeUInt32BE(data.length,4);
fs.mkdirSync(path.join(root,'Examples'),{recursive:true});fs.writeFileSync(path.join(root,'Examples/Portamento - notas normales.mid'),Buffer.concat([header,track,Buffer.from(data)]));
console.log('MIDI example: six normal notes, four connected notes and two detached notes.');

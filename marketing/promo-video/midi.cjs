// Minimal Standard MIDI File reader (format 0/1): returns notes in beats, plus the file's own tempo.
const fs=require('node:fs');
module.exports=function readMidi(file){const b=fs.readFileSync(file);let p=0;
 const str=n=>{const s=b.toString('latin1',p,p+n);p+=n;return s},u32=()=>{const v=b.readUInt32BE(p);p+=4;return v},u16=()=>{const v=b.readUInt16BE(p);p+=2;return v};
 const vlq=()=>{let v=0,c;do{c=b[p++];v=(v<<7)|(c&127)}while(c&128);return v};
 if(str(4)!=='MThd')throw Error('not a MIDI file: '+file);const hl=u32();const format=u16(),ntr=u16(),div=u16();p+=hl-6;
 const notes=[],open=new Map();let tempo=500000;
 for(let t=0;t<ntr;t++){if(str(4)!=='MTrk')break;const len=u32(),end=p+len;let tick=0,status=0;
  while(p<end){tick+=vlq();let s=b[p];if(s&128){p++;status=s}else s=status;const type=s&0xf0;
   if(s===0xff){const mt=b[p++];const l=vlq();if(mt===0x51)tempo=(b[p]<<16)|(b[p+1]<<8)|b[p+2];p+=l;continue}
   if(s===0xf0||s===0xf7){p+=vlq();continue}
   if(type===0x90||type===0x80){const n=b[p++],v=b[p++],ch=s&15,key=ch*128+n;
    if(type===0x90&&v>0){open.set(key,{tick,v})}else{const o=open.get(key);if(o){notes.push({beat:o.tick/div,len:(tick-o.tick)/div,n,v:o.v/127,ch});open.delete(key)}}}
   else if(type===0xc0||type===0xd0)p+=1;else p+=2;}
  p=end}
 notes.sort((a,b)=>a.beat-b.beat||a.n-b.n);return {notes,bpm:60000000/tempo,format,ppq:div}};

const fs=require('node:fs');
function parse(file){const b=fs.readFileSync(file);if(b.toString('ascii',0,4)!=='FLhd')throw Error('Not FL preset');let pos=b.indexOf(Buffer.from('FLdt'))+8;const events=[];
 while(pos<b.length){const offset=pos,id=b[pos++];let len=id<64?1:id<128?2:id<192?4:0;
  if(id>=192){let shift=0,x;do{x=b[pos++];len|=(x&127)<<shift;shift+=7;if(shift>28)throw Error('Bad event length')}while(x&128)}
  const data=b.subarray(pos,pos+len);if(data.length!==len)throw Error('Truncated');pos+=len;events.push({offset,id,len,data});}
 return events;
}
if(require.main===module)for(const file of process.argv.slice(2)){console.log('\nFILE '+file.split(/[\\/]/).pop());for(const e of parse(file)){if(e.id===213){console.log('PLUGIN DATA',e.len,'versionbyte',e.data[0]);for(let offset=0;offset<Math.min(4,e.len);offset++){const ints=[];for(let i=offset;i+4<=e.len;i+=4)ints.push(e.data.readInt32LE(i));console.log('alignment',offset,JSON.stringify(ints))}}
 else console.log(e.id,e.len,e.id>=192?e.data.toString('hex'):e.data.toString('hex'));}}
module.exports={parse};

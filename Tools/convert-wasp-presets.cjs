/* Original preset data is read only from user-supplied files. No plugin binaries
   or Image-Line implementation are included in the conversion or distribution. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{parse}=require('./inspect-fst.cjs');
const root=path.resolve(__dirname,'..');
const inputs=process.argv.slice(2);if(inputs.length!==3)throw Error('Provide exactly three Wasp classic .fst files, in desired order');
const names=['OSC1 shape','OSC1 coarse','OSC1 fine','OSC2 shape','OSC2 coarse','OSC2 fine','OSC3 shape','OSC3 amount','OSC1/2 mix','Pulse width','FM','Ring modulation','Amp attack','Amp decay','Amp sustain','Amp release','Filter attack','Filter decay','Filter sustain','Filter release','Keyboard tracking','Filter type','Cutoff','Resonance','Envelope amount','LFO1 shape','LFO1 target','LFO1 amount','LFO1 speed','LFO1 sync','LFO1 reset','LFO2 shape','LFO2 target','LFO2 amount','LFO2 speed','LFO2 sync','LFO2 reset','Distortion on','Distortion drive','Distortion tone','Dual voice'];
const ids=['wave1','coarse1','fine1','wave2','coarse2','fine2','subWave','sub','mix','pw','fm','ring','attack','decay','sustain','release','fAttack','fDecay','fSustain','fRelease','track','filter','cut','res','env','l1Wave','l1Dest','l1Amt','l1Rate','l1Sync','l1Reset','l2Wave','l2Dest','l2Amt','l2Rate','l2Sync','l2Reset','dist','drive','tone','dual'];
const binaryIds=new Set(['ring','track','l1Sync','l1Reset','l2Sync','l2Reset','dist','dual']);
const choiceIds=new Set(['wave1','wave2','subWave','filter','l1Wave','l1Dest','l2Wave','l2Dest']);
const coarse=new Set(['coarse1','coarse2']),fine=new Set(['fine1','fine2']),times=new Set(['attack','decay','release','fAttack','fDecay','fRelease']);
function mapped(id,v){if(binaryIds.has(id))return v?1:0;if(choiceIds.has(id))return v;if(coarse.has(id))return (v-64)*36/64;if(fine.has(id))return (v-64)*100/64;
 if(times.has(id))return Math.max(id.toLowerCase().includes('decay')?.0001:0,.001*(2**(v/128*13)-1));
 if(id==='cut')return Math.min(20000,20*2**(v/512*10));if(id==='env')return v/128*8;if(id==='drive')return v/128*36;
 if(id==='l1Rate'||id==='l2Rate')return .02*2000**(v/128);return v/128;}
const reports=inputs.map((file,i)=>{const bytes=fs.readFileSync(file),events=parse(file),plugin=events.find(e=>e.id===201),data=events.find(e=>e.id===213)?.data;
 if(!plugin||!data)throw Error('Missing native plugin event');const pluginName=plugin.data.toString('utf16le').replace(/\0/g,'');if(pluginName!=='Wasp')throw Error('Only this exact classic Wasp layout is supported; got '+pluginName);
 if(data.length!==169||data.readInt32LE(0)!==1)throw Error('Unrecognised Wasp state layout');
 const values={},parameters=[];for(let p=0;p<41;++p){const raw=data.readInt32LE(4+p*4),id=ids[p],value=mapped(id,raw);if(!Number.isFinite(value))throw Error('Nonfinite parameter');values[id]=+value.toFixed(7);parameters.push({index:p,name:names[p],raw,target:id,value:values[id]});}
 values.link=data[168]?1:0;values.quality=0;values.mode=0;values.glide=0;values.velocity=0;values.volume=-12;
 return {name:'Newstyle '+(i+1),factoryIndex:8+i,source:path.basename(file),sha256:crypto.createHash('sha256').update(bytes).digest('hex'),plugin:pluginName,sourceVersion:data.readInt32LE(0),linkByte:data[168],parameters,values,
  fidelity:'Raw source values and routing are preserved in this report. Frequency/time/FM/drive response curves are explicit STING mappings, not a measured identity with the original DSP. A/B calibration remains pending.'};});
fs.mkdirSync(path.join(root,'Presets'),{recursive:true});fs.writeFileSync(path.join(root,'Presets/NEWSTYLE_CONVERSION.json'),JSON.stringify(reports,null,2));
let cpp='#pragma once\n#include "Parameters.h"\nnamespace sting {\ninline constexpr int factoryCount=11;\ninline const std::array<Values,3> newstylePresets{{\n';
for(const r of reports){cpp+=' []{auto v=defaults();\n';for(const [id,v]of Object.entries(r.values)){const specIndex=ids.indexOf(id);const enumNames=['Wave1','Coarse1','Fine1','Wave2','Coarse2','Fine2','SubWave','Sub','Mix','Pw','Fm','Ring','Attack','Decay','Sustain','Release','FAttack','FDecay','FSustain','FRelease','Track','Filter','Cut','Res','Env','L1Wave','L1Dest','L1Amt','L1Rate','L1Sync','L1Reset','L2Wave','L2Dest','L2Amt','L2Rate','L2Sync','L2Reset','Dist','Drive','Tone','Dual'];const key=specIndex>=0?enumNames[specIndex]:({link:'Link',quality:'Quality',mode:'Mode',glide:'Glide',velocity:'Velocity',volume:'Volume'})[id];cpp+=' v['+key+']='+Number(v).toFixed(7)+'f;\n';}cpp+=' return v;}(),\n';}cpp+='}};\n}\n';fs.writeFileSync(path.join(root,'Source/FactoryPresets.h'),cpp);console.log('Converted 3 classic Wasp states; 41 parameters + LINK each; report and factory bank generated.');
// Re-append Radical Records' own Newstyle 4+ (Presets/Radical) after the conversions.
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'import-stingpresets.cjs')],{stdio:'inherit'});

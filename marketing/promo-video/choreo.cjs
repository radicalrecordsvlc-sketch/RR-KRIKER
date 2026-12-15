// Single source of truth for the promo: what the synth plays, which parameters move, where the cursor goes,
// captions and camera. build.cjs exports the audio part for render-audio.cpp and capture.cjs plays the rest.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..','..');
const BPM=161.5,B=60/BPM,BAR=4*B,S16=B/4,bar=n=>n*BAR,FPS=30,DURATION=bar(28);
// ---- parameters and presets (parsed from the plugin sources, so the promo always matches the real presets)
const enumNames=fs.readFileSync(path.join(root,'Source/Parameters.h'),'utf8').match(/enum Param \{([^}]*)\}/)[1].split(',').map(s=>s.trim()).filter(Boolean);
const specSrc=fs.readFileSync(path.join(root,'Source/Parameters.h'),'utf8');
const specs=[...specSrc.matchAll(/\{"(\w+)","[^"]*",([-\d.]+)f?,([-\d.]+)f?,([-\d.]+)f?,/g)].map(m=>({id:m[1],min:+m[2],max:+m[3],def:+m[4]}));
const idOf=name=>specs[enumNames.indexOf(name)].id;
const defaults=()=>Object.fromEntries(specs.map(s=>[s.id,s.def]));
const plugin=fs.readFileSync(path.join(root,'Source/Plugin.cpp'),'utf8');
const presets=[defaults()];
for(let i=1;i<=7;i++){const body=plugin.match(new RegExp('case '+i+':(.*?)break;'))[1];const v=defaults();for(const m of body.matchAll(/set\((\w+),([-\d.]+)f?\)/g))v[idOf(m[1])]=+m[2];presets.push(v)}
const fac=fs.readFileSync(path.join(root,'Source/FactoryPresets.h'),'utf8');
for(const block of fac.split('[]{auto v=defaults();').slice(1)){const v=defaults();for(const m of block.matchAll(/v\[(\w+)\]=([-\d.e]+)f;/g))v[idOf(m[1])]=+m[2];presets.push(v)}
// ---- music: newstyle at 161.5 BPM in A, built on the plugin's own Newstyle 2 ("pito") and Newstyle 3 presets
const notes=[],presetAt=[],ramps=[],drums=[],fx=[],bends=[];
const N=(t,n,d,v=1)=>notes.push({t,n,d,v});
const NS2=9,NS3=10,P=83; // Newstyle 2 at MIDI 83 sounds A6, like the reference pito
// pito pattern: kick on every beat, pito on the three 16ths between kicks; last beat of each 2 bars runs up
function pito(b0,bars,opts={}){for(let b=0;b<bars;b++)for(let q=0;q<4;q++){const beat=bar(b0+b)+q*B;
  const run=(b%2===1&&q===3&&opts.runs!==false);const tones=run?[P+3,P+5,P+7]:(opts.alt&&q===2?[P,P-2,P]:[P,P,P]);
  [1,2,3].forEach((st,i)=>N(beat+st*S16,tones[i],S16*.78));
  if(b%4===3&&q===3)bends.push({t:beat+S16,to:-2},{t:beat+S16*3.8,to:0});      // slide down and back on phrase ends
  if(b%2===0&&q===0&&opts.scoop!==false)bends.push({t:beat+S16*.98,to:-1},{t:beat+S16*1.6,to:0}); // scoop into the first note
 }}
// intro bars 0-2: Newstyle 3 long note, filter opening, riser
presetAt.push({t:0,index:NS3});N(0.02,85,bar(2)-0.1,1);ramps.push({t0:0,t1:bar(1.9),id:'cut',from:60,to:3500});bends.push({t:bar(1.6),to:0},{t:bar(1.98),to:-2});
// S1 bars 2-6: pito enters with the kick
presetAt.push({t:bar(2),index:NS2});pito(2,4);
// S2 bars 6-10: CUT closed and opened by hand
presetAt.push({t:bar(6),index:NS2});pito(6,4,{alt:true});
ramps.push({t0:bar(6.5),t1:bar(7.5),id:'cut',from:121,to:60},{t0:bar(7.5),t1:bar(9.2),id:'cut',from:60,to:1400},{t0:bar(9.3),t1:bar(9.9),id:'res',from:.59,to:.85});
// S3 bars 10-14: Newstyle 3 riff, RING on bar 12, DUAL on bar 13
presetAt.push({t:bar(10),index:NS3});
const riff3=[[0,85],[3,85],[6,88],[8,85],[10,92],[12,90],[14,88]];
for(let b=0;b<4;b++)for(const [p,n] of riff3)N(bar(10+b)+p*S16,n+(b===3?-2:0),S16*1.5);
ramps.push({t0:bar(10.5),t1:bar(11.8),id:'fm',from:.31,to:.7},{t0:bar(12),t1:bar(12),id:'ring',from:1,to:1},{t0:bar(13),t1:bar(13),id:'dual',from:1,to:1});
// S4 bars 14-18: breakdown, no kick: Newstyle 3 long notes, LFO vibrato deepens, release grows
presetAt.push({t:bar(14),index:NS3});
[[0,85],[1,81],[2,83],[3,80]].forEach(([b,n])=>N(bar(14+b)+.01,n,BAR*.92,1));
ramps.push({t0:bar(14.5),t1:bar(15.5),id:'l1Amt',from:.375,to:.9},{t0:bar(16),t1:bar(16),id:'l2Wave',from:2,to:2},{t0:bar(16.6),t1:bar(17.6),id:'release',from:.0003,to:.5});
// S5 bars 18-22: second drop, DRIVE pushed from clean to full
presetAt.push({t:bar(18),index:NS2});pito(18,4,{alt:true});
ramps.push({t0:bar(18),t1:bar(18),id:'drive',from:4,to:4},{t0:bar(18.5),t1:bar(19.8),id:'drive',from:4,to:36},{t0:bar(20.5),t1:bar(20.5),id:'filter',from:2,to:2});
// S6 bars 22-26: final, played on the preview keyboard
presetAt.push({t:bar(22),index:NS2});
const riff=[[1,P],[2,P],[3,P],[5,P],[6,P+3],[7,P],[9,P],[10,P],[11,P+5],[13,P+3],[14,P+5],[15,P+7]];
for(let b=0;b<4;b++)for(const [p,n] of riff)N(bar(22+b)+p*S16,n+(b===3&&p>12?2:0),S16*.78);
bends.push({t:bar(25)+12*S16,to:-2},{t:bar(25)+15.5*S16,to:0});
// outro bars 26-28: last hit, Newstyle 3 tail falling
presetAt.push({t:bar(26),index:NS3});N(bar(26),85,bar(1.6));bends.push({t:bar(26),to:0},{t:bar(27.6),to:-2});
// drums: kick every beat except intro and breakdown; offbeat hats; snare roll building into each drop
for(let b=2;b<26;b++){if(b>=14&&b<18)continue;for(let q=0;q<4;q++){const t=bar(b)+q*B;if((b===5||b===9||b===13||b===21)&&q===3)continue;drums.push({t,type:'kick'});drums.push({t:t+B/2,type:'hat'})}}
for(let i=0;i<32;i++){const k=i/32;drums.push({t:bar(16)+bar(2)*(1-Math.pow(1-k,1.6)),type:'snare',v:.3+.7*k})}
drums.push({t:bar(26),type:'kick'});
// ---- cursor, camera and captions
const cursor=[],captions=[],camera=[];
const C=(t,sel,o={})=>cursor.push({t,sel,...o});
const drag=(t0,t1,knob,from,to)=>cursor.push({t:t0,t1,knob,from,to,drag:true});
captions.push({t0:bar(2.1),t1:bar(5.8),title:'16 VOCES',sub:'Stabs newstyle al instante'},{t0:bar(6.1),t1:bar(9.8),title:'FILTRO 6 MODOS',sub:'Cutoff, resonancia y envolvente'},
 {t0:bar(10.1),t1:bar(13.8),title:'FM · RING · DUAL',sub:'Timbres metálicos y anchos'},{t0:bar(14.1),t1:bar(17.8),title:'2 LFO · 2 ADSR',sub:'Movimiento sincronizado al tempo'},
 {t0:bar(18.1),t1:bar(21.8),title:'DISTORSIÓN',sub:'Hoovers y leads con carácter'},{t0:bar(22.1),t1:bar(25.8),title:'PRESETS NEWSTYLE',sub:'Listos para tu track'});
// camera keyframes: {t, sel|null, zoom}
camera.push({t:0,sel:null,zoom:1},{t:bar(2.2),sel:null,zoom:1},{t:bar(2.8),sel:'.toolbar',zoom:1.7},{t:bar(3.0),sel:'#keyboard',zoom:1.6},{t:bar(5.5),sel:'#keyboard',zoom:1.6},{t:bar(5.9),sel:null,zoom:1},{t:bar(6.15),sel:null,zoom:1},{t:bar(6.5),sel:'.panel.filter',zoom:3.0},{t:bar(9.7),sel:'.panel.filter',zoom:3.0},
 {t:bar(9.95),sel:null,zoom:1},{t:bar(10.15),sel:null,zoom:1},{t:bar(10.5),sel:'#osc1',zoom:2.3},{t:bar(13.7),sel:'#osc1',zoom:2.3},{t:bar(13.95),sel:null,zoom:1},{t:bar(14.15),sel:null,zoom:1},{t:bar(14.5),sel:'#lfo1',zoom:2.9},{t:bar(15.6),sel:'#lfo1',zoom:2.9},{t:bar(16.3),sel:'#amp',zoom:2.2},{t:bar(17.7),sel:'#amp',zoom:2.2},
 {t:bar(17.95),sel:null,zoom:1},{t:bar(18.15),sel:null,zoom:1},{t:bar(18.5),sel:'.distortion',zoom:3.2},{t:bar(19.9),sel:'.distortion',zoom:3.2},{t:bar(20.3),sel:'.panel.filter',zoom:3.0},{t:bar(21.6),sel:'.panel.filter',zoom:3.0},{t:bar(21.95),sel:null,zoom:1},{t:bar(22.2),sel:null,zoom:1},{t:bar(22.7),sel:'#keyboard',zoom:1.7},{t:bar(25.6),sel:'#keyboard',zoom:1.7},{t:bar(26),sel:null,zoom:1},{t:bar(28),sel:null,zoom:1});
C(bar(1.7),null,{x:1.05,y:.6});C(bar(2),'#presets',{click:true});C(bar(3.2),'.key[data-note="60"]',{dy:.3});C(bar(4.4),'.key[data-note="64"]',{dy:.3});C(bar(5.7),'#presets');C(bar(6),'#presets',{click:true});
C(bar(6.2),'[data-knob=cut] canvas');drag(bar(6.5),bar(7.5),'cut',480,140);drag(bar(7.5),bar(9.2),'cut',140,4200);C(bar(9.25),'[data-knob=res] canvas');drag(bar(9.3),bar(9.9),'res',.45,.75);
C(bar(9.95),'#presets');C(bar(10),'#presets',{click:true});C(bar(10.4),'[data-knob=fm] canvas');drag(bar(10.5),bar(11.8),'fm',.32,.62);C(bar(11.9),'[data-toggle=ring]');C(bar(12),'[data-toggle=ring]',{click:true});C(bar(12.9),'[data-toggle=dual]');C(bar(13),'[data-toggle=dual]',{click:true});
C(bar(13.95),'#presets');C(bar(14),'#presets',{click:true});C(bar(14.4),'#lfo1 [data-knob=l1Amt] canvas');drag(bar(14.5),bar(15.5),'l1Amt',.7,1);C(bar(15.8),'[data-choice=l2Wave] button:nth-child(3)');C(bar(16),'[data-choice=l2Wave] button:nth-child(3)',{click:true});
C(bar(16.5),'[data-knob=release] canvas');drag(bar(16.6),bar(17.6),'release',.12,.6);
C(bar(17.95),'#presets');C(bar(18),'#presets',{click:true});C(bar(18.4),'[data-knob=drive] canvas');drag(bar(18.5),bar(19.8),'drive',10,26);C(bar(20.3),'[data-choice=filter] button:nth-child(3)');C(bar(20.5),'[data-choice=filter] button:nth-child(3)',{click:true});
C(bar(21.75),'#presets');C(bar(22),'#presets',{click:true});
// S6: the cursor plays the riff on the preview keyboard
const fold=n=>{while(n>71)n-=12;while(n<48)n+=12;return n},blk=n=>[1,3,6,8,10].includes(n%12)?.25:.35;
for(let b=0;b<4;b++)for(const [p,n] of riff){if(![1,6,11,15].includes(p))continue;const note=fold(n+(b===3&&p>12?2:0)),t=bar(22+b)+p*S16;C(t-0.07,`.key[data-note="${note}"]`,{dy:blk(note)});C(t,`.key[data-note="${note}"]`,{click:true,silent:true,dy:blk(note)})}
C(bar(26),null,{x:1.1,y:1.1});
// FX: clicks at cursor clicks, whooshes before camera moves and sections, impacts
for(const c of cursor)if(c.click&&!c.silent)fx.push({t:c.t,type:'click'});
for(let s of [2,6,10,14,18,22,26])fx.push({t:bar(s)-0.45,type:'whoosh'});
fx.push({t:0,type:'riser',d:bar(1)},{t:bar(1),type:'impact'},{t:bar(26),type:'impact'},{t:bar(16),type:'riser',d:bar(2)},{t:bar(18),type:'impact'});
const keyboardNotes=notes.filter(n=>n.t>=bar(22)&&n.t<bar(26));
module.exports={bends,BPM,B,BAR,bar,FPS,DURATION,specs,presets,notes,presetAt,ramps,drums,fx,cursor,captions,camera,keyboardNotes};
// Parameter values at time t: the active preset plus any ramps since it was loaded (same rule for audio and UI).
module.exports.valuesAt=function(t){const m=module.exports;let p=m.presetAt[0];for(const e of m.presetAt)if(e.t<=t)p=e;
 const v={...m.presets[p.index]};for(const r of m.ramps){if(r.t0<p.t||r.t0>t)continue;const k=r.t1>r.t0?Math.min(1,(t-r.t0)/(r.t1-r.t0)):1;v[r.id]=r.from+(r.to-r.from)*k}return {values:v,patch:p.index}};

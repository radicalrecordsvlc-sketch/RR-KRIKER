// Single source of truth for the promo: what the synth plays, which parameters move, where the cursor goes,
// captions and camera. build.cjs exports the audio part for render-audio.cpp and capture.cjs plays the rest.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..','..');
const BPM=140,B=60/BPM,BAR=4*B,S16=B/4,bar=n=>n*BAR,FPS=30,DURATION=bar(28);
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
// ---- music (A minor, 140 BPM)
const notes=[],presetAt=[],ramps=[],drums=[],fx=[];
const N=(t,n,d,v=1)=>notes.push({t,n,d,v});
const chords=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]]; // Am F C G
// intro: pad
presetAt.push({t:0,index:6});for(const n of [57,60,64,69])N(0.05,n,bar(2)-0.3,.9);
// S1 bars 2-6: Radical Stab off-beat stabs
presetAt.push({t:bar(2),index:1});
for(let b=0;b<4;b++)for(const p of [0,3,6,10,12])for(const n of chords[b])N(bar(2+b)+p*S16,n+12,S16*1.4);
// S2 bars 6-10: Sub Pressure rolling bass + CUT sweep
presetAt.push({t:bar(6),index:4});
const roots=[45,41,48,43];for(let b=0;b<4;b++)for(let q=0;q<4;q++)for(const p of [2,3])N(bar(6+b)+(q*4+p)*S16,roots[b],S16*.9);
ramps.push({t0:bar(6.5),t1:bar(7.5),id:'cut',from:480,to:140},{t0:bar(7.5),t1:bar(9.2),id:'cut',from:140,to:4200},{t0:bar(9.2),t1:bar(9.9),id:'res',from:.45,to:.75});
// S3 bars 10-14: Metal FM arpeggio, FM up, then RING, then DUAL
presetAt.push({t:bar(10),index:3});
const arp=[57,60,64,69,64,60];for(let i=0;i<64;i++){const ch=chords[Math.floor(i/16)];N(bar(10)+i*S16,[ch[0],ch[1],ch[2],ch[0]+12][i%4]+12,S16*.9)}
ramps.push({t0:bar(10.5),t1:bar(11.8),id:'fm',from:.32,to:.62},{t0:bar(12),t1:bar(12),id:'ring',from:1,to:1},{t0:bar(12),t1:bar(12),id:'coarse2',from:7,to:7},{t0:bar(13),t1:bar(13),id:'dual',from:1,to:1});
// S4 bars 14-18: Pulse Movement chords with LFOs
presetAt.push({t:bar(14),index:7});
for(let b=0;b<4;b++)for(const n of chords[b])N(bar(14+b)+.01,n+12,BAR-.06,.9);
ramps.push({t0:bar(14.5),t1:bar(15.5),id:'l1Amt',from:.7,to:1},{t0:bar(16),t1:bar(16),id:'l2Wave',from:2,to:2},{t0:bar(16.6),t1:bar(17.6),id:'release',from:.12,to:.6});
// S5 bars 18-22: Old School Hoover lead + DRIVE + filter mode
presetAt.push({t:bar(18),index:2});
const hook=[[0,69,3],[3,72,3],[6,76,2],[8,74,4],[12,72,2],[14,71,2]];
for(let b=0;b<4;b++)for(const [p,n,d] of hook)N(bar(18+b)+p*S16,n-(b===1?4:b===2?2:0),d*S16*.95);
ramps.push({t0:bar(18.5),t1:bar(19.8),id:'drive',from:10,to:26},{t0:bar(20.5),t1:bar(20.5),id:'filter',from:2,to:2});
// S6 bars 22-26: Newstyle 2 riff, played on the preview keyboard
presetAt.push({t:bar(22),index:9});
const riff=[[0,57],[3,57],[6,60],[8,57],[10,64],[12,62],[14,60]];
for(let b=0;b<4;b++)for(const [p,n] of riff)N(bar(22+b)+p*S16,n-12+(b===3?-2:0),S16*1.6);
// outro bars 26-28: Newstyle 3 hit
presetAt.push({t:bar(26),index:10});N(bar(26),45,bar(1.5));
// drums: kick on every beat bars 2-26 (drop 2 beats before each section), hat off-beats
for(let b=2;b<26;b++)for(let q=0;q<4;q++){const t=bar(b)+q*B;if((b%4===1)&&q>=2)continue;drums.push({t,type:'kick'});drums.push({t:t+B/2,type:'hat'})}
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
for(let b=0;b<4;b++)for(const [p,n] of riff){const note=n+(b===3?-2:0),t=bar(22+b)+p*S16;C(t-0.06,`.key[data-note="${note}"]`,{dy:note%12===1||note%12===3||note%12===6||note%12===8||note%12===10?.25:.35});C(t,`.key[data-note="${note}"]`,{click:true,silent:true,dy:note%12===1||note%12===3||note%12===6||note%12===8||note%12===10?.25:.35})}
C(bar(26),null,{x:1.1,y:1.1});
// FX: clicks at cursor clicks, whooshes before camera moves and sections, impacts
for(const c of cursor)if(c.click&&!c.silent)fx.push({t:c.t,type:'click'});
for(let s of [2,6,10,14,18,22,26])fx.push({t:bar(s)-0.45,type:'whoosh'});
fx.push({t:0,type:'riser',d:bar(1)},{t:bar(1),type:'impact'},{t:bar(26),type:'impact'});
const keyboardNotes=notes.filter(n=>n.t>=bar(22)&&n.t<bar(26));
module.exports={BPM,B,BAR,bar,FPS,DURATION,specs,presets,notes,presetAt,ramps,drums,fx,cursor,captions,camera,keyboardNotes};
// Parameter values at time t: the active preset plus any ramps since it was loaded (same rule for audio and UI).
module.exports.valuesAt=function(t){const m=module.exports;let p=m.presetAt[0];for(const e of m.presetAt)if(e.t<=t)p=e;
 const v={...m.presets[p.index]};for(const r of m.ramps){if(r.t0<p.t||r.t0>t)continue;const k=r.t1>r.t0?Math.min(1,(t-r.t0)/(r.t1-r.t0)):1;v[r.id]=r.from+(r.to-r.from)*k}return {values:v,patch:p.index}};

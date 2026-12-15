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
// ---- music: newstyle melody at 161.5 BPM in A minor, played only by the plugin (no drums)
// Lead "pito" = Newstyle 2 (shown in the UI, follows the knob moves). Bass = a second Newstyle 2 an octave+ lower.
const notes=[],bass=[],presetAt=[],ramps=[],drums=[],fx=[],bends=[];
const N=(t,n,d,v=1)=>notes.push({t,n,d,v}),Bs=(t,n,d)=>bass.push({t,n,d});
const NS2=9,NS3=10,P=83; // Newstyle 2 at MIDI 83 sounds A6
const deg={A:0,B:2,C:3,D:5,E:7,F:8,G:10,Gs:11,a:-12,g:-2,f:-4,e:-5,gs:-1,c2:15,d2:17,e2:19};
// phrases: [step, degree, length in 16ths]
const phraseA=[[0,'A',2],[2,'A',1],[3,'A',1],[4,'C',2],[6,'A',1],[7,'A',1],[8,'E',3],[11,'D',1],[12,'C',2],[14,'B',1],[15,'C',1],
               [16,'A',3],[19,'g',1],[20,'A',2],[22,'A',1],[23,'A',1],[24,'C',2],[26,'B',1],[27,'A',1],[28,'gs',4]];
const phraseB=[[0,'A',1],[1,'A',1],[2,'C',1],[3,'D',1],[4,'E',2],[6,'E',1],[7,'F',1],[8,'E',2],[10,'D',1],[11,'C',1],[12,'D',2],[14,'C',1],[15,'B',1],
               [16,'A',4],[20,'C',1],[21,'B',1],[22,'A',1],[23,'gs',1],[24,'A',8]];
const phraseC=[[0,'E',1],[1,'E',1],[2,'E',1],[3,'F',1],[4,'E',1],[5,'D',1],[6,'C',2],[8,'D',1],[9,'D',1],[10,'D',1],[11,'E',1],[12,'D',1],[13,'C',1],[14,'B',2],
               [16,'C',1],[17,'C',1],[18,'C',1],[19,'D',1],[20,'C',1],[21,'B',1],[22,'A',2],[24,'B',1],[25,'C',1],[26,'D',1],[27,'E',1],[28,'Gs',2],[30,'A',2]];
function phrase(b0,ph,shift=0,opts={}){for(const [st,dg,len] of ph){const t=bar(b0)+st*S16,n=P+deg[dg]+shift;N(t,n,len*S16*(len>1?.92:.8));
  if(len>=4&&opts.slides!==false)bends.push({t:t+S16*(len-1.4),to:-2},{t:t+S16*len*.98,to:0});
  if(st%16===0&&opts.scoop)bends.push({t:t-0.01,to:-1},{t:t+S16*.6,to:0});}}
// galloping bass: off-beat 8ths + 16th pickup, following A A F E (and G before the loop)
function bassline(b0,bars,roots=['a','a','f','e']){for(let b=0;b<bars;b++){const r=47+deg[roots[b%roots.length]]+12;for(let q=0;q<4;q++){const beat=bar(b0+b)+q*B;Bs(beat+S16*2,r,S16*.9);Bs(beat+S16*3,r,S16*.7);}}}
// intro bars 0-2: Newstyle 3 long note, filter opening
presetAt.push({t:0,index:NS3});N(0.02,85,bar(2)-0.1,1);ramps.push({t0:0,t1:bar(1.9),id:'cut',from:60,to:3500});bends.push({t:bar(1.6),to:0},{t:bar(1.98),to:-2});
// S1 bars 2-6: melody A + B with bass
presetAt.push({t:bar(2),index:NS2});bends.push({t:bar(2)-0.02,to:0});phrase(2,phraseA,0,{scoop:true});phrase(4,phraseB);bassline(2,4);
// S2 bars 6-10: same melody while CUT is closed and opened by hand
presetAt.push({t:bar(6),index:NS2});phrase(6,phraseA);phrase(8,phraseC);bassline(6,4,['a','a','f','g']);
ramps.push({t0:bar(6.5),t1:bar(7.5),id:'cut',from:121,to:60},{t0:bar(7.5),t1:bar(9.2),id:'cut',from:60,to:1400},{t0:bar(9.3),t1:bar(9.9),id:'res',from:.59,to:.85});
// S3 bars 10-14: Newstyle 3 answers, RING on bar 12, DUAL on bar 13
presetAt.push({t:bar(10),index:NS3});
const riff3=[[0,85,3],[3,85,1],[4,88,2],[6,85,2],[8,92,3],[11,90,1],[12,88,2],[14,87,2]];
for(let b=0;b<4;b++)for(const [p,n,l] of riff3)N(bar(10+b)+p*S16,n+(b===3?-2:0),l*S16*.9);
bassline(10,4,['a','f','g','e']);
ramps.push({t0:bar(10.5),t1:bar(11.8),id:'fm',from:.31,to:.7},{t0:bar(12),t1:bar(12),id:'ring',from:1,to:1},{t0:bar(13),t1:bar(13),id:'dual',from:1,to:1});
// S4 bars 14-18: breakdown, melody alone and slow on Newstyle 3 with deepening vibrato
presetAt.push({t:bar(14),index:NS3});
[[0,85,8],[8,88,4],[12,87,4],[16,85,12],[28,83,4],[32,81,8],[40,83,8],[48,80,16]].forEach(([st,n,l])=>N(bar(14)+st*S16+.01,n,l*S16*.95,1));
ramps.push({t0:bar(14.5),t1:bar(15.5),id:'l1Amt',from:.375,to:.9},{t0:bar(16),t1:bar(16),id:'l2Wave',from:2,to:2},{t0:bar(16.6),t1:bar(17.6),id:'release',from:.0003,to:.5});
// S5 bars 18-22: melody up a fourth then home, DRIVE pushed from clean to full
presetAt.push({t:bar(18),index:NS2});bends.push({t:bar(18)-0.02,to:0});phrase(18,phraseA,0,{scoop:true});phrase(20,phraseC);bassline(18,4,['a','a','f','g']);
ramps.push({t0:bar(18),t1:bar(18),id:'drive',from:4,to:4},{t0:bar(18.5),t1:bar(19.8),id:'drive',from:4,to:36},{t0:bar(20.5),t1:bar(20.5),id:'filter',from:2,to:2});
// S6 bars 22-26: final, played on the preview keyboard: B then A with the long slide
presetAt.push({t:bar(22),index:NS2});phrase(22,phraseB,0,{scoop:true});phrase(24,phraseA);bassline(22,4,['a','a','f','e']);
const riff=[...phraseB.map(([st,d])=>[st,P+deg[d],22]),...phraseA.map(([st,d])=>[st,P+deg[d],24])];
// outro bars 26-28: last note on Newstyle 3, falling
presetAt.push({t:bar(26),index:NS3});N(bar(26),85,bar(1.6));bends.push({t:bar(26),to:0},{t:bar(27.6),to:-2});Bs(bar(26),59,bar(1.5));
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
for(const [st,n,b0] of riff){if(st%4!==0)continue;const note=fold(n),t=bar(b0)+st*S16;C(t-0.07,`.key[data-note="${note}"]`,{dy:blk(note)});C(t,`.key[data-note="${note}"]`,{click:true,silent:true,dy:blk(note)})}
C(bar(26),null,{x:1.1,y:1.1});
// FX: clicks at cursor clicks, whooshes before camera moves and sections, impacts
for(const c of cursor)if(c.click&&!c.silent)fx.push({t:c.t,type:'click'});
for(let s of [2,6,10,14,18,22,26])fx.push({t:bar(s)-0.45,type:'whoosh'});
fx.push({t:0,type:'riser',d:bar(1)},{t:bar(16),type:'riser',d:bar(2)});
const keyboardNotes=notes.filter(n=>n.t>=bar(22)&&n.t<bar(26));
module.exports={bass,bends,BPM,B,BAR,bar,FPS,DURATION,specs,presets,notes,presetAt,ramps,drums,fx,cursor,captions,camera,keyboardNotes};
// Parameter values at time t: the active preset plus any ramps since it was loaded (same rule for audio and UI).
module.exports.valuesAt=function(t){const m=module.exports;let p=m.presetAt[0];for(const e of m.presetAt)if(e.t<=t)p=e;
 const v={...m.presets[p.index]};for(const r of m.ramps){if(r.t0<p.t||r.t0>t)continue;const k=r.t1>r.t0?Math.min(1,(t-r.t0)/(r.t1-r.t0)):1;v[r.id]=r.from+(r.to-r.from)*k}return {values:v,patch:p.index}};

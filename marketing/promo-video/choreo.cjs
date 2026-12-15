// Single source of truth for the promo: what the synth plays, which parameters move, where the cursor goes,
// captions and camera. build.cjs exports the audio part for render-audio.cpp and capture.cjs plays the rest.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..','..');
const BPM=160,B=60/BPM,BAR=4*B,S16=B/4,bar=n=>n*BAR,FPS=30,DURATION=bar(28);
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
// ---- music: the user's own presets (user-presets/*.stingpreset) played by their own MIDI (midi/Presset_*.mid)
// at 160 BPM, plus the user's kick sample. They replace Newstyle 1 and Newstyle 2 in the preset list, so the UI
// shows those names and the exact values from the files. No bass.
const readMidi=require('./midi.cjs');
const notes=[],bass=[],presetAt=[],ramps=[],drums=[],fx=[],bends=[];
const N=(t,n,d,v=1)=>notes.push({t,n,d,v});
const NS1=8,NS2=9;
const loadPreset=f=>{const x=fs.readFileSync(path.join(__dirname,'user-presets',f),'latin1');const v=defaults();
 for(const m of x.matchAll(/<PARAM id="(\w+)" value="([-\d.e]+)"\/>/g))if(m[1] in v)v[m[1]]=+m[2];return v};
presets[NS1]=loadPreset('Presset_Newstyle_1.stingpreset');presets[NS2]=loadPreset('Presset_Newstyle_2.stingpreset');
const load=name=>{const m=readMidi(path.join(__dirname,'midi',name+'.mid'));const b0=Math.floor(m.notes[0].beat/4)*4;
 const bars=Math.max(.5,Math.ceil((Math.max(...m.notes.map(n=>n.beat+n.len))-b0-0.05)/2)/2);return {bars,notes:m.notes.map(n=>({beat:n.beat-b0,len:n.len,n:n.n}))}};
const pat={ns1:load('Presset_Newstyle_1'),ns2:load('Presset_Newstyle_2')};
// play pattern k from bar b0, looped to fill `bars` bars; lengths as written (overlaps make the mono legato glide)
function play(k,b0,bars,shift=0){const p=pat[k];for(let r=0;r*p.bars<bars;r++)for(const n of p.notes){const t=bar(b0+r*p.bars)+n.beat*B;if(t>=bar(b0+bars)-1e-6)continue;N(t,n.n+shift,n.len*B)}}
const P1=presets[NS1],P2=presets[NS2];
// intro bars 0-2: Newstyle 1 riff, filter opening
presetAt.push({t:0,index:NS1});play('ns1',0,2);ramps.push({t0:0,t1:bar(1.9),id:'cut',from:300,to:P1.cut});
// S1 bars 2-6: Newstyle 2 with its MIDI, as saved
presetAt.push({t:bar(2),index:NS2});play('ns2',2,4);
// S2 bars 6-10: Newstyle 1, CUT closed and opened by hand, then resonance up
presetAt.push({t:bar(6),index:NS1});play('ns1',6,4);
ramps.push({t0:bar(6.5),t1:bar(7.5),id:'cut',from:P1.cut,to:700},{t0:bar(7.5),t1:bar(9.2),id:'cut',from:700,to:P1.cut},{t0:bar(9.3),t1:bar(9.9),id:'res',from:P1.res,to:.85});
// S3 bars 10-14: Newstyle 2, FM pulled down, RING on bar 12, DUAL on bar 13
presetAt.push({t:bar(10),index:NS2});play('ns2',10,4);
ramps.push({t0:bar(10.5),t1:bar(11.8),id:'fm',from:P2.fm,to:.4},{t0:bar(12),t1:bar(12),id:'ring',from:1,to:1},{t0:bar(13),t1:bar(13),id:'dual',from:1,to:1});
// S4 bars 14-18: Newstyle 1, vibrato deepening, LFO2 wave, release growing
presetAt.push({t:bar(14),index:NS1});play('ns1',14,4);
ramps.push({t0:bar(14.5),t1:bar(15.5),id:'l1Amt',from:P1.l1Amt,to:.55},{t0:bar(16),t1:bar(16),id:'l2Wave',from:2,to:2},{t0:bar(16.6),t1:bar(17.6),id:'release',from:P1.release,to:.4});
// S5 bars 18-22: Newstyle 2, DRIVE pushed up, filter type LP FAT
presetAt.push({t:bar(18),index:NS2});play('ns2',18,4);
ramps.push({t0:bar(18.5),t1:bar(19.8),id:'drive',from:P2.drive,to:20},{t0:bar(20.5),t1:bar(20.5),id:'filter',from:2,to:2});
// S6 bars 22-26: Newstyle 1 riff played on the preview keyboard
presetAt.push({t:bar(22),index:NS1});play('ns1',22,4);
const riff=notes.filter(n=>n.t>=bar(22)-1e-6&&n.t<bar(26)).map(n=>[n.t,n.n]);
// outro bars 26-28: one long Newstyle 2 note, falling
presetAt.push({t:bar(26),index:NS2});N(bar(26),64,bar(1.6));bends.push({t:bar(26),to:0},{t:bar(27.6),to:-2});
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
C(bar(6.2),'[data-knob=cut] canvas');drag(bar(6.5),bar(7.5),'cut',P1.cut,700);drag(bar(7.5),bar(9.2),'cut',700,P1.cut);C(bar(9.25),'[data-knob=res] canvas');drag(bar(9.3),bar(9.9),'res',P1.res,.85);
C(bar(9.95),'#presets');C(bar(10),'#presets',{click:true});C(bar(10.4),'[data-knob=fm] canvas');drag(bar(10.5),bar(11.8),'fm',P2.fm,.4);C(bar(11.9),'[data-toggle=ring]');C(bar(12),'[data-toggle=ring]',{click:true});C(bar(12.9),'[data-toggle=dual]');C(bar(13),'[data-toggle=dual]',{click:true});
C(bar(13.95),'#presets');C(bar(14),'#presets',{click:true});C(bar(14.4),'#lfo1 [data-knob=l1Amt] canvas');drag(bar(14.5),bar(15.5),'l1Amt',P1.l1Amt,.55);C(bar(15.8),'[data-choice=l2Wave] button:nth-child(3)');C(bar(16),'[data-choice=l2Wave] button:nth-child(3)',{click:true});
C(bar(16.5),'[data-knob=release] canvas');drag(bar(16.6),bar(17.6),'release',P1.release,.4);
C(bar(17.95),'#presets');C(bar(18),'#presets',{click:true});C(bar(18.4),'[data-knob=drive] canvas');drag(bar(18.5),bar(19.8),'drive',P2.drive,20);C(bar(20.3),'[data-choice=filter] button:nth-child(3)');C(bar(20.5),'[data-choice=filter] button:nth-child(3)',{click:true});
C(bar(21.75),'#presets');C(bar(22),'#presets',{click:true});
// S6: the cursor plays the riff on the preview keyboard
const fold=n=>{while(n>71)n-=12;while(n<48)n+=12;return n},blk=n=>[1,3,6,8,10].includes(n%12)?.25:.35;
{let lastT=-1;for(const [t,n] of riff){if(t-lastT<B*.45)continue;lastT=t;const note=fold(n);C(t-0.07,`.key[data-note="${note}"]`,{dy:blk(note)});C(t,`.key[data-note="${note}"]`,{click:true,silent:true,dy:blk(note)})}}
C(bar(26),null,{x:1.1,y:1.1});
// FX: clicks at cursor clicks, whooshes before camera moves and sections, impacts
for(const c of cursor)if(c.click&&!c.silent)fx.push({t:c.t,type:'click'});
for(let s of [2,6,10,14,18,22,26])fx.push({t:bar(s)-0.45,type:'whoosh'});
fx.push({t:0,type:'riser',d:bar(1)},{t:bar(16),type:'riser',d:bar(2)});
// KICK: the user's sample (samples/kick.wav) on every beat from the first section to the outro,
// with short breaks before the filter drop and the second riser; one last hit on the outro note
for(let b=bar(2);b<bar(26)-1e-6;b+=B){const beat=Math.round((b-bar(2))/B);const barNo=2+Math.floor(beat/4),inBar=beat%4;
 if((barNo===9&&inBar>=2)||(barNo===17&&inBar>=2))continue;drums.push({t:b,type:'kicksample',v:inBar===0?1:.94});}
drums.push({t:bar(26),type:'kicksample',v:1});
const keyboardNotes=notes.filter(n=>n.t>=bar(22)&&n.t<bar(26));
module.exports={bass,bends,BPM,B,BAR,bar,FPS,DURATION,specs,presets,notes,presetAt,ramps,drums,fx,cursor,captions,camera,keyboardNotes};
// Parameter values at time t: the active preset plus any ramps since it was loaded (same rule for audio and UI).
module.exports.valuesAt=function(t){const m=module.exports;let p=m.presetAt[0];for(const e of m.presetAt)if(e.t<=t)p=e;
 const v={...m.presets[p.index]};for(const r of m.ramps){if(r.t0<p.t||r.t0>t)continue;const k=r.t1>r.t0?Math.min(1,(t-r.t0)/(r.t1-r.t0)):1;v[r.id]=r.from+(r.to-r.from)*k}return {values:v,patch:p.index}};

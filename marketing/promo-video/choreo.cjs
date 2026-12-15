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
const NS1=8,NS2=9,NS3=10;
const loadPreset=f=>{const x=fs.readFileSync(path.join(__dirname,'user-presets',f),'latin1');const v=defaults();
 for(const m of x.matchAll(/<PARAM id="(\w+)" value="([-\d.e]+)"\/>/g))if(m[1] in v)v[m[1]]=+m[2];return v};
presets[NS1]=loadPreset('Presset_Newstyle_1.stingpreset');presets[NS2]=loadPreset('Presset_Newstyle_2.stingpreset');presets[NS3]=loadPreset('Presset_Newstyle_3.stingpreset');
const load=name=>{const m=readMidi(path.join(__dirname,'midi',name+'.mid'));const b0=Math.floor(m.notes[0].beat/4)*4;
 const bars=Math.max(.5,Math.ceil((Math.max(...m.notes.map(n=>n.beat+n.len))-b0-0.05)/2)/2);return {bars,notes:m.notes.map(n=>({beat:n.beat-b0,len:n.len,n:n.n}))}};
const pat={ns1:load('Presset_Newstyle_1'),ns2:load('Presset_Newstyle_2'),ns3:load('Presset_Newstyle_3')};
// play pattern k from bar b0, looped to fill `bars` bars; lengths as written (overlaps make the mono legato glide)
function play(k,b0,bars,shift=0){const p=pat[k];for(let r=0;r*p.bars<bars;r++)for(const n of p.notes){const t=bar(b0+r*p.bars)+n.beat*B;if(t>=bar(b0+bars)-1e-6)continue;N(t,n.n+shift,n.len*B)}}
const P1=presets[NS1],P2=presets[NS2],P3=presets[NS3];
// intro bars 0-2: Newstyle 1 riff through a resonant low-pass opening from 120 Hz (exp ramps sound even)
presetAt.push({t:0,index:NS1});play('ns1',0,2);
ramps.push({t0:0,t1:0,id:'filter',from:0,to:0},{t0:0,t1:0,id:'res',from:.8,to:.8},{t0:0,t1:bar(1.9),id:'cut',from:120,to:P1.cut,exp:true});
// S1 bars 2-6: Newstyle 2 with its MIDI; the cursor's keyboard clicks move the riff: F at bar 4 (+5), back to C at bar 5
presetAt.push({t:bar(2),index:NS2});play('ns2',2,2);play('ns2',4,1,5);play('ns2',5,1);
// S2 bars 6-10: Newstyle 1 into LP, cutoff closed, resonance up while it is closed, then the resonant sweep opens
presetAt.push({t:bar(6),index:NS1});play('ns1',6,4);
ramps.push({t0:bar(6.3),t1:bar(6.3),id:'filter',from:0,to:0},{t0:bar(6.5),t1:bar(7.4),id:'cut',from:P1.cut,to:260,exp:true},
 {t0:bar(7.6),t1:bar(8.2),id:'res',from:P1.res,to:.92},{t0:bar(8.4),t1:bar(9.7),id:'cut',from:260,to:P1.cut,exp:true});
// S3 bars 10-14: Newstyle 2, OSC 1 coarse swept an octave up and back, RING on bar 12, DUAL on bar 13
presetAt.push({t:bar(10),index:NS2});play('ns2',10,4);
ramps.push({t0:bar(10.4),t1:bar(11),id:'coarse1',from:P2.coarse1,to:P2.coarse1+12},{t0:bar(11.1),t1:bar(11.8),id:'coarse1',from:P2.coarse1+12,to:P2.coarse1},{t0:bar(12),t1:bar(12),id:'ring',from:1,to:1},{t0:bar(13),t1:bar(13),id:'dual',from:1,to:1});
// S4 bars 14-18: the user's Newstyle 3 (wobbling pito, LFO1 sine on pitch): LFO1 speed pushed up, wave to SQUARE (trill), release growing
presetAt.push({t:bar(14),index:NS3});play('ns3',14,4);
ramps.push({t0:bar(14.5),t1:bar(15.5),id:'l1Rate',from:P3.l1Rate,to:12,exp:true},{t0:bar(15.85),t1:bar(15.85),id:'l1Wave',from:1,to:1},{t0:bar(16.6),t1:bar(17.6),id:'release',from:P3.release,to:.4});
// S5 bars 18-22: Newstyle 2, DRIVE pushed up, then LOW-PASS with the cutoff swept down and back up
presetAt.push({t:bar(18),index:NS2});play('ns2',18,4);
ramps.push({t0:bar(18.5),t1:bar(19.8),id:'drive',from:P2.drive,to:20},{t0:bar(20.2),t1:bar(20.2),id:'filter',from:0,to:0},
 {t0:bar(20.3),t1:bar(21),id:'cut',from:P2.cut,to:150,exp:true},{t0:bar(21.1),t1:bar(21.8),id:'cut',from:150,to:P2.cut,exp:true});
// S6 bars 22-26: Newstyle 1 riff played on the preview keyboard, an octave up from bar 24, bend up into the outro
presetAt.push({t:bar(22),index:NS1});play('ns1',22,2);play('ns1',24,2,12);bends.push({t:bar(25.5),to:0},{t:bar(25.98),to:2});
const riff=notes.filter(n=>n.t>=bar(22)-1e-6&&n.t<bar(26)).map(n=>[n.t,n.n]);
// outro bars 26-28: one long Newstyle 2 note; from 40 s the pitch dives to the bottom (both oscillators to -36 st)
presetAt.push({t:bar(26),index:NS2});N(bar(26),64,bar(1.97));bends.push({t:bar(26),to:0},{t:bar(26.67),to:0},{t:bar(27.9),to:-2});
ramps.push({t0:bar(26.67),t1:bar(27.9),id:'coarse1',from:P2.coarse1,to:-36},{t0:bar(26.67),t1:bar(27.9),id:'coarse2',from:P2.coarse2,to:-36});
// ---- cursor, camera and captions
const cursor=[],captions=[],camera=[];
const C=(t,sel,o={})=>cursor.push({t,sel,...o});
const drag=(t0,t1,knob,from,to)=>cursor.push({t:t0,t1,knob,from,to,drag:true});
captions.push({t0:bar(2.1),t1:bar(5.8),title:'16 VOCES',sub:'Stabs newstyle al instante'},{t0:bar(6.1),t1:bar(9.8),title:'FILTRO 6 MODOS',sub:'Cutoff, resonancia y envolvente'},
 {t0:bar(10.1),t1:bar(13.8),title:'OSC · RING · DUAL',sub:'Afinación, ring mod y voz doble'},{t0:bar(14.1),t1:bar(17.8),title:'2 LFO · 2 ADSR',sub:'Movimiento sincronizado al tempo'},
 {t0:bar(18.1),t1:bar(21.8),title:'DISTORSIÓN',sub:'Hoovers y leads con carácter'},{t0:bar(22.1),t1:bar(25.8),title:'PRESETS NEWSTYLE',sub:'Listos para tu track'});
// camera keyframes: {t, sel|null, zoom}
camera.push({t:0,sel:null,zoom:1},{t:bar(2.2),sel:null,zoom:1},{t:bar(2.8),sel:'.toolbar',zoom:1.7},{t:bar(3.0),sel:'#keyboard',zoom:1.6},{t:bar(5.5),sel:'#keyboard',zoom:1.6},{t:bar(5.9),sel:null,zoom:1},{t:bar(6.15),sel:null,zoom:1},{t:bar(6.5),sel:'.panel.filter',zoom:3.0},{t:bar(9.7),sel:'.panel.filter',zoom:3.0},
 {t:bar(9.95),sel:null,zoom:1},{t:bar(10.15),sel:null,zoom:1},{t:bar(10.5),sel:'#osc1',zoom:2.3},{t:bar(13.7),sel:'#osc1',zoom:2.3},{t:bar(13.95),sel:null,zoom:1},{t:bar(14.15),sel:null,zoom:1},{t:bar(14.5),sel:'#lfo1',zoom:2.9},{t:bar(16.0),sel:'#lfo1',zoom:2.9},{t:bar(16.4),sel:'#amp',zoom:2.2},{t:bar(17.7),sel:'#amp',zoom:2.2},
 {t:bar(17.95),sel:null,zoom:1},{t:bar(18.15),sel:null,zoom:1},{t:bar(18.5),sel:'.distortion',zoom:3.2},{t:bar(19.85),sel:'.distortion',zoom:3.2},{t:bar(20.1),sel:'.panel.filter',zoom:3.0},{t:bar(21.6),sel:'.panel.filter',zoom:3.0},{t:bar(21.95),sel:null,zoom:1},{t:bar(22.2),sel:null,zoom:1},{t:bar(22.7),sel:'#keyboard',zoom:1.7},{t:bar(25.6),sel:'#keyboard',zoom:1.7},{t:bar(26),sel:null,zoom:1},{t:bar(28),sel:null,zoom:1});
C(bar(1.7),null,{x:1.05,y:.6});C(bar(2),'#presets',{click:true});C(bar(3.85),'.key[data-note="65"]',{dy:.3});C(bar(4),'.key[data-note="65"]',{click:true,dy:.3});C(bar(4.85),'.key[data-note="60"]',{dy:.3});C(bar(5),'.key[data-note="60"]',{click:true,dy:.3});C(bar(5.7),'#presets');C(bar(6),'#presets',{click:true});
C(bar(6.2),'[data-choice=filter] button:nth-child(1)');C(bar(6.3),'[data-choice=filter] button:nth-child(1)',{click:true});C(bar(6.45),'[data-knob=cut] canvas');drag(bar(6.5),bar(7.4),'cut',P1.cut,260);C(bar(7.5),'[data-knob=res] canvas');drag(bar(7.6),bar(8.2),'res',P1.res,.92);C(bar(8.3),'[data-knob=cut] canvas');drag(bar(8.4),bar(9.7),'cut',260,P1.cut);
C(bar(9.95),'#presets');C(bar(10),'#presets',{click:true});C(bar(10.3),'[data-knob=coarse1] canvas');drag(bar(10.4),bar(11),'coarse1',P2.coarse1,P2.coarse1+12);drag(bar(11.1),bar(11.8),'coarse1',P2.coarse1+12,P2.coarse1);C(bar(11.9),'[data-toggle=ring]');C(bar(12),'[data-toggle=ring]',{click:true});C(bar(12.9),'[data-toggle=dual]');C(bar(13),'[data-toggle=dual]',{click:true});
C(bar(13.95),'#presets');C(bar(14),'#presets',{click:true});C(bar(14.4),'#lfo1 [data-knob=l1Rate] canvas');drag(bar(14.5),bar(15.5),'l1Rate',P3.l1Rate,12);C(bar(15.7),'[data-choice=l1Wave] button:nth-child(2)');C(bar(15.85),'[data-choice=l1Wave] button:nth-child(2)',{click:true});
C(bar(16.5),'[data-knob=release] canvas');drag(bar(16.6),bar(17.6),'release',P3.release,.4);
C(bar(17.95),'#presets');C(bar(18),'#presets',{click:true});C(bar(18.4),'[data-knob=drive] canvas');drag(bar(18.5),bar(19.8),'drive',P2.drive,20);C(bar(20.05),'[data-choice=filter] button:nth-child(1)');C(bar(20.2),'[data-choice=filter] button:nth-child(1)',{click:true});C(bar(20.25),'[data-knob=cut] canvas');drag(bar(20.3),bar(21),'cut',P2.cut,150);drag(bar(21.1),bar(21.8),'cut',150,P2.cut);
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
// one last hit on the outro note
// DRUM FILL: the user's one-bar fill (samples/fill.wav) replaces the kick in the bars before the second, third and outro drops
const fillBars=[9,17,25];
for(let b=bar(2);b<bar(26)-1e-6;b+=B){const beat=Math.round((b-bar(2))/B);const barNo=2+Math.floor(beat/4),inBar=beat%4;
 if(fillBars.includes(barNo))continue;drums.push({t:b,type:'kicksample',v:inBar===0?1:.94});}
for(const f of fillBars)drums.push({t:bar(f),type:'fillsample',v:1.25});
// VISUAL FX: waveform tunnel inside the oscilloscope during each drum fill; macro shots of the knob being turned
const tunnels=fillBars.map(b=>({t0:bar(b),t1:bar(b+1)}));
const macros=[{t0:bar(6.5),t1:bar(7.4),knob:'cut',label:'CUT',unit:'Hz'},{t0:bar(18.5),t1:bar(19.8),knob:'drive',label:'DRIVE',unit:'dB'}];
drums.push({t:bar(26),type:'kicksample',v:1});
const keyboardNotes=notes.filter(n=>n.t>=bar(22)&&n.t<bar(26));
module.exports={tunnels,macros,bass,bends,BPM,B,BAR,bar,FPS,DURATION,specs,presets,notes,presetAt,ramps,drums,fx,cursor,captions,camera,keyboardNotes};
// Parameter values at time t: the active preset plus any ramps since it was loaded (same rule for audio and UI).
module.exports.valuesAt=function(t){const m=module.exports;let p=m.presetAt[0];for(const e of m.presetAt)if(e.t<=t)p=e;
 const v={...m.presets[p.index]};for(const r of m.ramps){if(r.t0<p.t||r.t0>t)continue;const k=r.t1>r.t0?Math.min(1,(t-r.t0)/(r.t1-r.t0)):1;v[r.id]=r.exp?r.from*Math.pow(r.to/r.from,k):r.from+(r.to-r.from)*k}return {values:v,patch:p.index}};

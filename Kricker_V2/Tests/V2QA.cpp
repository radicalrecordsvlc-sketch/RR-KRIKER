#include "../Source/Engine.h"
#include "../Source/SynthRandom.h"
#define sting original
#include "Baseline_V1/Engine.h"
#undef sting
#include <iostream>
#include <chrono>
#include <random>
#include <cstdlib>
#include <memory>
#include <new>
bool trackAllocations=false;size_t audioAllocations=0;
void* operator new(size_t n){if(trackAllocations)++audioAllocations;if(void* p=std::malloc(n?n:1))return p;throw std::bad_alloc();}
void operator delete(void* p)noexcept{std::free(p);}
void operator delete(void* p,size_t)noexcept{std::free(p);}
int main(){using namespace sting;int failed=0;auto check=[&](bool ok,const char* name){std::cout<<(ok?"PASS ":"FAIL ")<<name<<'\n';if(!ok)++failed;};
 {RandomPlan plan;plan.keepGesture=false;plan.amount=1;plan.explore=true;for(auto& r:plan.rules)r.enabled=true;const auto base=defaults();bool safe=true,changed=false;for(uint32_t seed=0;seed<500;++seed){const auto values=randomVariation(base,plan,seed);for(size_t i=0;i<Count;++i){safe&=values[i]>=specs[i].min&&values[i]<=specs[i].max;if(!randomEligible(i))safe&=values[i]==base[i];else changed|=values[i]!=base[i];}}check(safe&&changed,"Randomize rejects every FX, routing, rack order and master target across 500 seeds");check(randomVariation(base,plan,12345)==randomVariation(base,plan,12345),"Randomizer seed is reproducible");plan.keepGesture=true;const auto gesture=randomVariation(base,plan,54321);bool preserved=true;for(size_t i=0;i<Count;++i)if(gestureParameter(i))preserved&=gesture[i]==base[i];check(preserved,"Keep gesture preserves pitch, glide, LFO curves and articulation");plan.keepGesture=false;plan.rules[Cut].min=400;plan.rules[Cut].max=2000;bool bounded=true;for(uint32_t seed=1;seed<100;++seed){const auto v=randomVariation(base,plan,seed);bounded&=v[Cut]>=400&&v[Cut]<=2000;}plan.rules[Cut].locked=true;check(bounded&&randomVariation(base,plan,12)[Cut]==base[Cut],"Per-control random ranges and locks are enforced");RandomRuntime runtime;Values render=base;runtime.setBase(base,render);trackAllocations=true;for(uint32_t seed=1;seed<100;++seed)runtime.trigger(plan,render,seed);trackAllocations=false;bool fxSafe=true;for(size_t i=0;i<Count;++i)if(!randomEligible(i))fxSafe&=render[i]==base[i];check(fxSafe&&audioAllocations==0,"Automatic variations allocate no memory and cannot touch FX");}
 bool legacy=true;
 for(double sr:{44100.,48000.,96000.})for(int clean=0;clean<2;++clean){Engine now;original::Engine old;now.values[Quality]=(float)clean;now.values[Mode]=1;now.values[Legato]=1;now.values[Glide]=.12f;now.values[Mix]=.4f;now.values[Fm]=.2f;for(size_t i=0;i<original::Count;++i)old.values[i]=now.values[i];now.prepare(sr);old.prepare(sr);
  for(int n=0;n<24000;++n){if(n==0){now.noteOn(1,60,1);old.noteOn(1,60,1);}if(n==5000){now.noteOn(1,72,.7f);old.noteOn(1,72,.7f);}if(n==8000){now.noteOff(1,72);old.noteOff(1,72);}if(n==11000){now.pitchWheel(1,10000);old.pitchWheel(1,10000);}if(n==14000){now.noteOff(1,60);old.noteOff(1,60);}legacy&=now.next()==old.next();}}
 check(legacy,"V1 bit-identical audio including glide, legato, fallback, pitch bend, FM and both quality modes at three sample rates");
 auto p=defaults();for(int i=0;i<16;++i)p[(size_t)Step0+i]=i/15.f*2-1;
 check(motionValue(0,p)==-1&&std::abs(motionValue(.5,p)-p[Step8])<1e-6,"Motion step timing and bipolar values");p[MotionShape]=1;check(std::abs(motionValue(.03125,p)-(-1+1/15.f))<1e-5,"Motion linear interpolation between points");p[MotionShape]=2;p[MotionSwing]=.7f;bool bounded=true;for(int i=0;i<1000;++i)bounded&=std::abs(motionValue(i/1000.,p))<=1;check(bounded,"Curved Motion and swing remain bounded");
 {Engine e;e.values[Mode]=1;e.values[Legato]=1;e.values[Glide]=.1f;e.values[MotionOn]=1;e.values[MotionPitch]=24;e.prepare(48000);e.noteOn(1,60,1);for(int n=0;n<2000;++n)e.next();e.noteOn(1,72,1);for(int n=0;n<2400;++n)e.next();check(e.voices[0].pitch>65.9&&e.voices[0].pitch<66.1,"Motion does not corrupt the original glide pitch trajectory");}
 {FxRack fx;fx.prepare(48000);auto v=defaults(),s=v;v[DelayOn]=1;v[DelayDiv]=9;v[DelayMix]=.5f;s=v;bool tail=false;for(int n=0;n<30000;++n){auto out=fx.tick({n==1000?.5f:0.f,0.f},v,s,160);if(n>2000)tail|=std::abs(out[0])+std::abs(out[1])>1e-6;}check(tail,"Delay produces an audible tail from an impulse");fx.clear();bool silent=true;for(int n=0;n<20000;++n)silent&=fx.tick({0,0},v,s,160)==std::array<float,2>{};check(silent,"Panic clears delay and reverb memory");}
 {FxRack fx;fx.prepare(48000);auto v=defaults();v[ReverbOn]=1;v[ReverbMix]=.7f;bool tail=false;for(int n=0;n<24000;++n){auto out=fx.tick({n==1000?.5f:0.f,0.f},v,v,160);if(n>2000)tail|=std::abs(out[0])+std::abs(out[1])>1e-6;}check(tail,"Stereo reverb produces a diffusion tail");}
 {Glitch g;g.prepare(48000);auto v=defaults();v[GlitchOn]=1;v[GlitchDiv]=11;v[GlitchMix]=1;for(int i=0;i<16;++i)v[(size_t)Step0+i]=-1;for(int n=0;n<12000;++n)g.tick({.2f,.2f},v,v,160,0);v[Step0]=1;bool captured=false;for(int n=0;n<3000;++n)captured|=g.tick({0,0},v,v,160,0)[0]>.01f;check(captured,"Stutter replays captured audio rather than just gating the input");g.clear();bool silent=true;for(int n=0;n<500;++n)silent&=g.tick({0,0},v,v,160,0)==std::array<float,2>{};check(silent,"Glitch panic cannot replay a stale capture");}
 bool stable=true;std::mt19937 rng(123);
 for(double sr:{44100.,48000.,96000.})for(int mode=0;mode<3;++mode){Engine e;auto& v=e.values;v[Quality]=(float)(mode%2);v[Wt1]=v[Wt2]=1;v[Fm1Source]=v[Fm2Source]=3;v[Fm1Amount]=v[Fm2Amount]=1;v[MotionOn]=1;v[MotionPitch]=48;v[MotionFilter]=6;v[MotionAmp]=1;v[ExtraLevel]=1;v[FxFilter]=1;v[DelayOn]=v[ReverbOn]=v[GlitchOn]=1;v[GlitchMode]=(float)mode;v[DelayFeedback]=.85f;v[ReverbSize]=1;e.prepare(sr);for(int i=0;i<8;++i)e.noteOn(1,36+i*7,1);
  for(int n=0;n<16000;++n){if(n%512==0){v[Wt1Pos]=(rng()%1000)/1000.f;v[Wt2Pos]=(rng()%1000)/1000.f;v[FxOrder]=(float)(rng()%2);e.bpm=80+rng()%160;}for(float x:e.next())stable&=std::isfinite(x)&&std::abs(x)<=1.00001f;}}
 check(stable,"Wavetable, dual noise FM, Motion, stereo FX, all Glitch modes and tempo changes remain finite at three sample rates");
 {Engine e;e.values[L1Custom]=1;e.values[L1Dest]=0;e.values[L1Amt]=1;for(int i=0;i<16;++i)e.values[(size_t)L1Step0+i]=1;e.prepare(48000);e.noteOn(1,60,1);Engine reference;reference.values[Coarse1]=12;reference.prepare(48000);reference.noteOn(1,60,1);bool match=true;for(int n=0;n<2000;++n)match&=e.next()==reference.next();check(match,"A drawn constant LFO shifts OSC1 pitch by exactly one octave");}
 {Engine e;e.values[Route0Source]=7;e.values[Route0Dest]=1;e.values[Route0Amount]=.5f;e.values[Macro1]=1;e.prepare(48000);e.noteOn(1,60,1);Engine reference;reference.values[Coarse1]=12;reference.prepare(48000);reference.noteOn(1,60,1);bool match=true;for(int n=0;n<2000;++n)match&=e.next()==reference.next();check(match,"Macro matrix produces the expected exact oscillator pitch shift");}
 {bool allFinite=true,changed=false;for(int type=1;type<=22;++type){Engine e;e.values[Slot0Type]=(float)type;e.values[Slot0Mix]=.7f;e.values[Slot0P1]=.7f;e.values[Slot0P2]=.6f;e.values[Slot0P3]=.4f;e.values[Slot1Type]=(float)type;e.values[Slot1Mix]=.3f;e.values[L1Custom]=1;e.values[Route0Source]=1;e.values[Route0Dest]=17;e.values[Route0Amount]=.4f;e.prepare(48000);e.noteOn(1,60,1);trackAllocations=true;for(int n=0;n<12000;++n){if(n==4000)e.values[Slot0On]=0;if(n==6000)e.values[Slot0On]=1;if(n==8000)e.values[Slot0Type]=type==22?1.f:(float)(type+1);for(float x:e.next()){allFinite&=std::isfinite(x)&&std::abs(x)<=1.00001f;changed|=std::abs(x)>1e-4;}}trackAllocations=false;}check(allFinite&&changed,"All 22 modular FX work in duplicate, with bypass/type automation and FX pitch modulation");check(audioAllocations==0,"No heap allocations during rendering, bypass or FX type changes");}
 {ModularRack a,b;auto va=defaults();va[Slot0Type]=1;va[Slot0P2]=.3f;va[Slot0Mix]=1;va[Slot1Type]=4;va[Slot1P1]=.8f;va[Slot1Mix]=1;auto vb=va;vb[RackOrder0]=1;vb[RackOrder1]=0;a.prepare(48000);b.prepare(48000);bool different=false;for(int n=0;n<3000;++n){const float x=(float)std::sin(n*.06)*.3f;different|=std::abs(a.tick({x,x},va,va,160,0)[0]-b.tick({x,x},vb,vb,160,0)[0])>1e-4f;}check(different,"Rack order changes audio order without changing instance parameters or automation IDs");}
 {ModularRack a,b;auto va=defaults();va[Slot0Type]=9;va[Slot0P1]=.5f;va[Slot0Mix]=.7f;va[Slot0DrawOn]=1;va[Slot0DrawAmount]=1;for(int i=0;i<16;++i)va[(size_t)Slot0DrawStep0+i]=1;auto vb=va;vb[Slot0DrawOn]=0;vb[Slot0P1]=1;a.prepare(48000);b.prepare(48000);bool identical=true;for(int n=0;n<12000;++n){const float x=(float)std::sin(n*.04)*.3f;identical&=a.tick({x,x},va,va,160,0)==b.tick({x,x},vb,vb,160,0);}check(identical,"Per-effect drawn automation really modulates pitch shifter by the exact target amount");}
 {ModularRack a,b;auto va=defaults();va[Slot0Type]=4;va[Slot1Type]=1;auto vb=va;for(int i=0;i<8;++i)vb[(size_t)RackOrder0+i]=0;a.prepare(48000);b.prepare(48000);bool match=true;for(int n=0;n<1000;++n){const float x=(float)std::sin(n*.1)*.2f;match&=a.tick({x,x},va,va,160,0)==b.tick({x,x},vb,vb,160,0);}check(match,"Duplicate host rack-order values safely resolve to one instance of each effect");}
 {Engine e;auto& v=e.values;v[Slot0Type]=9;v[Slot1Type]=3;v[Slot0DrawOn]=v[Slot1DrawOn]=1;v[Slot0DrawAmount]=1;v[Slot1DrawDest]=3;v[Slot1DrawAmount]=1;e.prepare(96000);e.noteOn(1,72,1);bool finite=true;trackAllocations=true;for(int n=0;n<12000;++n){if(n==3000){v[RackOrder0]=1;v[RackOrder1]=0;}for(float x:e.next())finite&=std::isfinite(x)&&std::abs(x)<=1;}trackAllocations=false;check(finite&&audioAllocations==0,"Independent per-FX curves and live reordering remain finite and allocation-free at 96 kHz");}
 for(int effects=0;effects<2;++effects){Engine e;e.values[Wt1]=(float)effects;e.values[MotionOn]=(float)effects;e.values[Slot0Type]=effects?5.f:0.f;e.values[Slot1Type]=effects?3.f:0.f;e.values[Slot2Type]=effects?9.f:0.f;e.values[Slot3Type]=effects?10.f:0.f;e.prepare(48000);for(int i=0;i<16;++i)e.noteOn(1,48+i,1);auto start=std::chrono::steady_clock::now();double checksum=0;for(int i=0;i<48000;++i)checksum+=e.next()[0];double elapsed=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();std::cout<<"BENCH 16 voices / classic / "<<(effects?"WT + Motion + Chorus + Reverb + Pitch + Glitch":"FX bypass")<<": "<<elapsed<<" seconds per audio second; checksum "<<checksum<<'\n';}
 {ModularRack a,b;auto va=defaults();va[Slot0Type]=9;va[Slot0P1]=.75f;va[Slot0Mix]=0;va[Slot0DrawOn]=1;va[Slot0DrawDest]=3;va[Slot0DrawAmount]=1;for(int i=0;i<16;++i)va[(size_t)Slot0DrawStep0+i]=1;auto vb=va;vb[Slot0Mix]=.5f;vb[Slot0DrawOn]=0;a.prepare(48000);b.prepare(48000);bool same=true;for(int n=0;n<8000;++n){const float x=(float)std::sin(n*.06)*.3f;same&=a.tick({x,x},va,va,160,0)==b.tick({x,x},vb,vb,160,0);}check(same,"FX modulation can lift Mix from zero without being disabled by the bypass envelope");}
 {Engine changed,reference;changed.values[Wave1]=reference.values[Wave1]=2;changed.prepare(48000);reference.prepare(48000);changed.noteOn(1,60,1);reference.noteOn(1,60,1);for(int n=0;n<1000;++n){changed.next();reference.next();}changed.values[Wave1]=1;bool startsAtOldWave=true;for(int n=0;n<=16;++n)startsAtOldWave&=changed.next()==reference.next();check(startsAtOldWave&&changed.sourceFade[0]>0&&changed.sourceFade[0]<1,"Wave changes start from the previous signal and crossfade over 3 ms");}
 {AdvancedFx normal,multi;normal.prepare(48000);multi.prepare(48000);std::array<float,8> p{.3f,.6f,.2f,.05f,.3f,0,0,1};bool different=false,finite=true;for(int n=0;n<24000;++n){const float x=.5f*std::sin(n*.03f)+.3f*std::sin(n*.8f);p[6]=0;auto a=normal.compress({x,x},p);p[6]=1;auto b=multi.compress({x,x},p);different|=std::abs(a[0]-b[0])>1e-4;finite&=std::isfinite(b[0]);}check(different&&finite,"Compressor normal and multiband modes produce distinct stable dynamics");}
 {FmNoiseTexture white,air,comb;double airDifference=0,combDifference=0;uint32_t seed=123;
  for(int n=0;n<4096;++n){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;const float x=(float)(seed/2147483648.-1);airDifference+=std::abs(white.tick(x,0,48000)-air.tick(x,1,48000));combDifference+=std::abs(x-comb.tick(x,3,48000));}
  check(airDifference>10&&combDifference>10,"Independent FM noise textures produce different air and comb spectra");}
 {Engine loud,quiet;loud.values[Volume]=-12;quiet.values[Volume]=-24;for(auto* e:{&loud,&quiet}){e->values[Slot0Type]=4;e->values[Slot0Mix]=1;e->values[Slot0P1]=.9f;e->prepare(48000);e->noteOn(1,57,1);}const float ratio=std::pow(10.f,-12.f/20);bool scaled=true;for(int n=0;n<16000;++n){const auto a=loud.next(),b=quiet.next();if(n>8000)scaled&=std::abs(a[0]*ratio-b[0])<1e-6f;}check(scaled,"Master fades and scales the processed output without changing drive into the rack");}
 {ModularRack rack;rack.prepare(48000);auto p=defaults();p[Slot0Type]=19;p[Slot0P1]=.4f;p[Slot0P2]=.7f;p[Slot0P3]=.6f;p[Slot0Mix]=1;const auto extra=fxExtraDefaults(19);for(size_t i=0;i<5;++i)p[Slot0P4+i]=extra[i];bool delayed=false;for(int n=0;n<16000;++n){const auto y=rack.tick(n==6000?std::array<float,2>{.4f,.4f}:std::array<float,2>{},p,p,160,0);if(n>6200)delayed|=std::abs(y[0])+std::abs(y[1])>1e-5;}check(delayed,"Convolve returns delayed reflections from an impulse input");}
 {ModularRack parallel;auto p=defaults();parallel.prepare(48000);
  p[Slot0Type]=p[Slot1Type]=18;p[Slot0Lane]=1;p[Slot1Lane]=2;p[Slot0P3]=p[Slot1P3]=0;p[Slot0P4]=p[Slot1P4]=1;p[Slot0P5]=p[Slot1P5]=0;p[Slot0P7]=p[Slot1P7]=0;p[Slot0Mix]=p[Slot1Mix]=1;
  p[Slot0P2]=1;p[Slot1P2]=0;p[BusALevel]=.25f;p[BusBLevel]=.5f;
  std::array<float,2> x{};for(int n=0;n<8000;++n)x=parallel.tick({.2f,.4f},p,p,160,0);
  check(std::abs(x[0]-.15f)<1e-5f&&std::abs(x[1]-.2f)<1e-5f,"Parallel returns share input and sum wet differences at independent gains");}
 {bool reconstructs=true,isolated=true;for(int type=20;type<=22;++type){ModularRack split;split.prepare(48000);auto p=defaults();p[Slot0Type]=(float)type;p[Slot0Mix]=1;
  for(int n=0;n<8000;++n){const std::array<float,2> x{.3f*(float)std::sin(n*.036),.3f*(float)std::cos(n*.22)};const auto restored=split.tick(x,p,p,160,0);
   for(int c=0;c<2;++c)reconstructs&=std::abs(x[c]-restored[c])<1e-6;}
  if(type==22){p[Slot0Algorithm]=2;for(int n=0;n<2000;++n){const auto side=split.tick({.37f,-.21f},p,p,160,0);isolated&=std::abs(side[0]+side[1])<1e-6;}}
 }
 check(reconstructs&&isolated,"All splitters reconstruct unity and Mid/Side solo isolates the chosen component");}
 {AdvancedFx peak,rms,adaptive;peak.prepare(48000);rms.prepare(48000);adaptive.prepare(48000);
  std::array<float,8> p{.2f,.7f,.5f,.03f,.25f,0,0,1};
  float peakSum=0,rmsSum=0,adaptiveSum=0;
  for(int n=0;n<24000;++n){const float x=n%2400<100?.7f:.04f;peakSum+=std::abs(peak.compress({x,x},p,0)[0]);rmsSum+=std::abs(rms.compress({x,x},p,1)[0]);adaptiveSum+=std::abs(adaptive.compress({x,x},p,2)[0]);}
  check(std::abs(peakSum-rmsSum)>1&&std::abs(peakSum-adaptiveSum)>1&&peak.meterPeak[0]>3,"Dynamics detectors affect audio and report actual gain reduction");
  p[6]=1;for(int n=0;n<24000;++n){const float x=.8f*std::sin(n*.004f)+.6f*std::sin(n*.1f)+.5f*std::sin(n*.7f);peak.compress({x,x},p,0);}
  check(peak.meterPeak[0]>0&&peak.meterPeak[1]>0&&peak.meterPeak[2]>0,"Multiband compressor measures each band independently");}
 {Engine a,b;a.values[Route11Source]=7;a.values[Route11Dest]=1;a.values[Route11Amount]=.5f;a.values[Macro1]=1;b.values[Coarse1]=12;a.prepare(48000);b.prepare(48000);a.noteOn(1,60,1);b.noteOn(1,60,1);bool match=true;for(int n=0;n<2000;++n)match&=a.next()==b.next();check(match,"Route 12 pitches up an exact octave without touching legacy route IDs");}
 {FmNoiseTexture plain,grained;bool changed=false;for(int i=0;i<960;++i){const float noise=(float)std::sin(i*.618);changed|=plain.tick(noise,0,48000)!=grained.tick(noise,0,48000,.2f,.9f);}check(changed,"Independent tone and grain change the FM source signal");}
 {Wavetable deck;double a=0,b=0,c=0;bool newFrames=false,shaped=false,phaseMatch=true;
  for(int n=0;n<1200;++n){const auto classic=deck.next(a,140,48000,.5f,0);const auto newer=deck.next(b,140,48000,.5f,4);const auto warp=deck.next(c,140,48000,.5f,4,.72f);
   newFrames|=std::abs(classic-newer)>.01f;shaped|=std::abs(newer-warp)>.01f;phaseMatch&=a==b&&b==c;
  }
  check(newFrames&&shaped&&phaseMatch,"Fresh wavetable banks and graphical warp change the spectrum without tuning drift");}
 {
  const auto renderMixer=[](Values values){
   auto engine=std::make_unique<Engine>();
   engine->values=values;engine->prepare(48000);engine->noteOn(1,57,1);
   StereoSignal magnitude{};
   trackAllocations=true;
   for(int n=0;n<8192;++n){
    const auto sample=engine->next();
    if(n>=4096)for(size_t c=0;c<2;++c)magnitude[c]+=sample[c]*sample[c];
   }
   trackAllocations=false;
   return std::pair{magnitude,engine->consumeMixerPeaks()};
  };
  auto patch=defaults();patch[MixerOn]=1;patch[Wave1]=2;patch[MixOsc1Route]=MixDirectPath;
  const auto initialAllocations=audioAllocations;
  const auto [direct,directPeaks]=renderMixer(patch);
  patch[MixMainMute]=1;patch[Slot0Type]=4;patch[Slot0P1]=1;patch[Slot0Mix]=1;
  const auto [dryWithRack,unused]=renderMixer(patch);
  check(direct==dryWithRack&&direct[0]>2&&directPeaks[MixMainChannel][0]==0&&directPeaks[MixDirectChannel][0]>.1f,
        "Direct bypasses Main, rack processing and Main mute");
  patch[MixMainMute]=0;patch[Slot0Type]=0;patch[MixOsc1Route]=MixFilter2Path;patch[MixF2Cut]=42;
  const auto [filtered,filterPeaks]=renderMixer(patch);
  patch[Route0Source]=7;patch[Route0MixerTarget]=0;patch[Route0Amount]=1;patch[Macro1]=1;
  const auto [opened,openPeaks]=renderMixer(patch);
  check(filtered[0]<direct[0]*.05f&&opened[0]>filtered[0]*8&&filterPeaks[MixF2Channel][0]>0
        &&openPeaks[MixF1Channel][0]==0,"Filter 2 processes its own inputs and has independent macro modulation");
  patch[Mix]=.5f;patch[Wave2]=2;patch[MixOsc1Route]=MixBusAPath;patch[MixOsc2Route]=MixBusBPath;
  patch[MixBusAPan]=-1;patch[MixBusBPan]=1;patch[MixBusBRoute]=1;
  const auto [parallel,parallelPeaks]=renderMixer(patch);
  patch[MixOsc2Solo]=1;
  const auto [solo,soloPeaks]=renderMixer(patch);
  check(parallel[0]>2&&parallel[1]>2&&parallelPeaks[MixAChannel][1]==0&&parallelPeaks[MixBChannel][0]==0
        &&solo[0]==0&&solo[1]==parallel[1]&&soloPeaks[MixAChannel][0]==0,
        "Mixer buses stay independent and Solo only silences the other sources");
  patch[MixOsc2Solo]=0;patch[MixOsc1Mute]=patch[MixOsc2Mute]=1;patch[MixNoiseLevel]=.8f;patch[MixNoiseRoute]=MixDirectPath;
  patch[Quality]=1;
  const auto [noise,noisePeaks]=renderMixer(patch);
  check(noise[0]>.1f&&noisePeaks[MixNoiseChannel][0]>.1f&&audioAllocations==initialAllocations,
        "Noise is an independent source and Classic or 2x routing allocates no audio memory");
 }
 {
  AdvancedFx close,wide;close.prepare(48000);wide.prepare(48000);
  const std::array<float,8> params{.14f,.8f,.3f,.03f,.05f,0,1,1};
  float error=0;
  for(int n=0;n<4800;++n){
   const float signal=.7f*(float)std::sin(2*pi*630*n/48000)+.2f*(float)std::sin(2*pi*4800*n/48000);
   const auto a=close.compress({signal,signal},params,1,90,1600);
   const auto b=wide.compress({signal,signal},params,1,1000,9000);
   error+=std::abs(a[0]-b[0]);
  }
  check(error>3,"Independent compressor crossovers audibly change the three-band detector");
 }
 {
  auto engine=std::make_unique<Engine>();
  auto& v=engine->values;v[L1Custom]=v[L1HiRes]=v[L1OneShot]=1;v[L1Curve]=1;v[L1Rate]=8;
  v[L1Point17]=.7f;v[L1Point18]=-.6f;v[L1Point63]=-.4f;
  engine->prepare(48000);
  check(std::abs(engine->lfoSignal(0,17.5/64.,0,true)-.05f)<1e-6f
        &&std::abs(engine->lfoSignal(0,1,0,true)+.4f)<1e-6f,
        "Freehand LFO evaluates all 64 positions, including between the former 16-point grid");
  engine->noteOn(1,60,1);
  for(int n=0;n<9600;++n)engine->next();
  check(engine->voices[0].lfo[0]==1,"Envelope LFO plays once and holds its final value");
 }
 {
  auto a=std::make_unique<Engine>(),b=std::make_unique<Engine>();
  a->values[Route0Source]=3;a->values[Route0ExtraLfo]=2;a->values[Route0Dest]=1;
  a->values[Route0Amount]=.5f;a->values[L4Custom]=1;
  for(size_t n=0;n<64;++n)a->values[L4Point0+n]=1;
  b->values[Coarse1]=12;
  a->prepare(48000);b->prepare(48000);a->noteOn(1,60,1);b->noteOn(1,60,1);
  bool match=true;for(int n=0;n<2000;++n)match&=a->next()==b->next();
  check(match,"LFO 4 routes to an exact octave without changing the existing source IDs");
  a->values[Route0ExtraLfo]=0;a->values[Route0WideLfo]=6;a->values[L10Custom]=1;
  for(size_t n=0;n<64;++n)a->values[L10Point0+n]=1;
  a->prepare(48000);b->prepare(48000);a->noteOn(1,60,1);b->noteOn(1,60,1);
  match=true;for(int n=0;n<2000;++n)match&=a->next()==b->next();
  check(match&&a->visibleLfoPhases()[9]>0,"LFO 10 reaches the DSP route and reports real phase");
  DrawnWave authored;
  std::array<float,64> shape{};
  for(size_t n=0;n<shape.size();++n)shape[n]=(float)std::sin(2*pi*n/64);
  authored.update(shape.data());
  double cleanPhase=0,warpedPhase=0;
  float error=0;bool finite=true;
  for(int n=0;n<400;++n){
   const float clean=authored.tick(cleanPhase,420,48000);
   const float warped=authored.tick(warpedPhase,420,48000,.75f);
   error+=std::abs(clean-warped);finite&=std::isfinite(warped);
  }
  check(finite&&cleanPhase==warpedPhase&&error>5,"Drawn waves respond to phase warp with stable tuning");
  auto morph=std::make_unique<Engine>();
  morph->values[Osc1DrawOn]=morph->values[Osc1DrawBOn]=1;
  for(size_t n=0;n<shape.size();++n){
   morph->values[Osc1DrawPoint0+n]=shape[n];
   morph->values[Osc1DrawB0+n]=-shape[n];
  }
  morph->prepare(48000);
  double phaseA=.25,phaseB=.25,phaseMid=.25;
  const float first=morph->tickDrawn(0,phaseA,440,48000,0,0);
  const float last=morph->tickDrawn(0,phaseB,440,48000,1,0);
  const float mid=morph->tickDrawn(0,phaseMid,440,48000,.5f,0);
  check(first>.9f&&last<-.9f&&std::abs(mid)<1e-6f&&phaseA==phaseB&&phaseA==phaseMid,
        "Two custom frames morph phase coherently over one oscillator cycle");
 }
 {
  for(int style=6;style<=13;++style){
   auto texture=std::make_unique<FmNoiseTexture>();
   float difference=0;bool valid=true;
   uint32_t seed=12345;
   for(int n=0;n<1700;++n){
    const float noise=(float)(randomNext(seed)/2147483648.-1);
    const float result=texture->tick(noise,style,48000);
    valid&=std::isfinite(result);difference+=std::abs(noise-result);
   }
   check(valid&&difference>2,"Extended FM noise is stable and has its own character");
  }
 }
 {
  auto rack=std::make_unique<ModularRack>();rack->prepare(48000);
  for(int type=1;type<=22;++type){
   auto p=defaults();p[Slot0Type]=(float)type;p[Slot0Mix]=1;
   p[Slot0P1]=.69f;p[Slot0P2]=.57f;p[Slot0P3]=.27f;
   const auto extra=fxExtraDefaults(type);
   for(size_t n=0;n<extra.size();++n)p[Slot0P4+n]=extra[n];
   if(type>=20)p[Slot0Algorithm]=1;
   rack->clear();
   float difference=0;
   bool finite=true,dry=true;
   for(int n=0;n<60000;++n){
    if(n==56000)p[Slot0On]=0;
    const float bass=(float)std::sin(n*.017)*.38f,bright=(float)std::sin(n*.263)*.34f;
    const StereoSignal input{bass+bright,.65f*bass-.9f*bright};
    const auto output=rack->tick(input,p,p,167,0);
    for(size_t channel=0;channel<2;++channel){
     finite&=std::isfinite(output[channel]);
     if(n>=5000&&n<56000)difference+=std::abs(input[channel]-output[channel]);
     if(n>=59300)dry&=input[channel]==output[channel];
    }
   }
   if(!finite||!dry||difference<.15f){++failed;std::cout<<"FAIL Rack FX "<<type<<" finite="<<finite<<" dry="<<dry<<" delta="<<difference<<'\n';}
   else std::cout<<"PASS Rack FX "<<type<<" offline wet, stereo and settled bypass\n";
  }
 }
 {
  OscSample sample;
  for(int n=0;n<2048;++n){
   const auto x=(float)std::sin(n*3.141592653589793*.85);
   sample.frames.push_back({x,x});
  }
  sample.prepareStudio();
  SampleCursor classic,studio;
  double rawEnergy=0,studioEnergy=0;
  for(int n=0;n<500;++n){
   const auto a=classic.render(sample,2,0,1,false,false);
   const auto b=studio.render(sample,2,0,1,false,false,true);
   if(n>50){rawEnergy+=a[0]*a[0];studioEnergy+=b[0]*b[0];}
  }
  if(!(rawEnergy>1&&studioEnergy<rawEnergy*.05)){++failed;std::cout<<"FAIL Sampler Studio anti-aliasing\n";}
  else std::cout<<"PASS Sampler Studio attenuates out-of-band signal during repitch\n";
 }
 {
  Envelope envelope;
  envelope.on();
  const float first=envelope.next(.01f,.08f,.52f,48000,.06f,.8f);
  for(int n=0;n<2000;++n)envelope.next(.01f,.08f,.52f,48000,.06f,.8f);
  const bool held=envelope.stage==Envelope::H&&envelope.lastOutput==1;
  envelope.off(.04f,48000);
  const float release=envelope.next(.01f,.08f,.52f,48000,.06f,.8f);
  for(int n=0;n<3000;++n)envelope.next(.01f,.08f,.52f,48000,.06f,.8f);
  if(!(first>1.f/480&&held&&release>.99f&&envelope.stage==Envelope::Idle)){++failed;std::cout<<"FAIL envelope hold, curve and release\n";}
  else std::cout<<"PASS envelope hold, curve and release\n";
 }
 {
  auto engine=std::make_unique<Engine>();
  engine->prepare(48000);
  auto& v=engine->values;
  v[L1Wave]=2;v[L1Delay]=.2f;v[L1Rise]=.4f;v[L1Direction]=1;v[L1Phase]=.125f;v[L1Effect]=1;
  const float gated=engine->lfoSignal(0,.375,0,false,.1);
  const float swell=engine->lfoSignal(0,.375,0,false,.4);
  const float complete=engine->lfoSignal(0,.375,0,false,1);
  v[L1Smooth]=1;
  const float softened=engine->lfoSignal(0,.375,0,false,1);
  engine->restartLfo(0);
  if(!(gated==0&&std::abs(swell-.5f)<.001f&&complete>.999f&&softened<.95f)){++failed;std::cout<<"FAIL LFO shape effects, delay and ramp\n";}
  else std::cout<<"PASS LFO shape effects, delay and ramp\n";
 }
 return failed?1:0;

}

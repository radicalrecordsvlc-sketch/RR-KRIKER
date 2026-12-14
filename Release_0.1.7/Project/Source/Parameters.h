#pragma once
#include <array>
namespace sting {
enum Param { Cut,Res,Env,Track,Filter,Coarse1,Fine1,Wave1,Coarse2,Fine2,Wave2,Mix,Sub,SubWave,Pw,Fm,Ring,Dual,
 L1Wave,L1Dest,L1Sync,L1Reset,L1Amt,L1Rate,L1Div,L2Wave,L2Dest,L2Sync,L2Reset,L2Amt,L2Rate,L2Div,
 Attack,Decay,Sustain,Release,FAttack,FDecay,FSustain,FRelease,Link,Dist,Drive,Tone,Volume,Mode,Glide,Velocity,Quality,Legato,Count };
struct Spec {const char* id;const char* name;float min,max,def,step,skew;const char* choices;const char* unit;};
inline constexpr std::array<Spec,Count> specs{{
 {"cut","Filter Cutoff",20,20000,20000,.01f,.25f,"","Hz"},
 {"res","Filter Resonance",0,1,0,.001f,1,"",""},
 {"env","Filter Envelope Amount",0,8,0,.001f,1,"","oct"},
 {"track","Keyboard Track",0,1,0,1,1,"Off|On",""},
 {"filter","Filter Type",0,5,0,1,1,"LP|LP+NOTCH|LP FAT|DBL NOTCH|BP|HP",""},
 {"coarse1","OSC1 Coarse",-36,36,0,.001f,1,"","st"},
 {"fine1","OSC1 Fine",-100,100,0,.1f,1,"","ct"},
 {"wave1","OSC1 Wave",0,3,0,1,1,"Saw|Pulse|Sine|Noise",""},
 {"coarse2","OSC2 Coarse",-36,36,0,.001f,1,"","st"},
 {"fine2","OSC2 Fine",-100,100,0,.1f,1,"","ct"},
 {"wave2","OSC2 Wave",0,3,0,1,1,"Saw|Pulse|Sine|Noise",""},
 {"mix","OSC1 / OSC2 Mix",0,1,0,.001f,1,"",""},
 {"sub","OSC3 Amount",0,1,0,.001f,1,"",""},
 {"subWave","OSC3 Wave",0,1,0,1,1,"Saw|Pulse",""},
 {"pw","Pulse Width",0,1,0,.001f,1,"",""},
 {"fm","OSC1 to OSC2 FM",0,1,0,.001f,1,"",""},
 {"ring","Ring Modulation",0,1,0,1,1,"Off|On",""},
 {"dual","Dual Voice",0,1,0,1,1,"Off|On",""},
 {"l1Wave","LFO1 Wave",0,3,2,1,1,"Saw|Square|Sine|Noise",""},
 {"l1Dest","LFO1 Destination",0,2,1,1,1,"OSC 1+2|FILTER|PW",""},
 {"l1Sync","LFO1 Sync",0,1,0,1,1,"Off|On",""},
 {"l1Reset","LFO1 Reset",0,1,1,1,1,"Off|On",""},
 {"l1Amt","LFO1 Amount",0,1,0,.001f,1,"",""},
 {"l1Rate","LFO1 Speed",.02f,40,4,.001f,.3f,"","Hz"},
 {"l1Div","LFO1 Division",0,11,5,1,1,"4/1|2/1|1/1|1/2|1/4.|1/4|1/8.|1/8|1/8T|1/16|1/16T|1/32",""},
 {"l2Wave","LFO2 Wave",0,3,2,1,1,"Saw|Square|Sine|Noise",""},
 {"l2Dest","LFO2 Destination",0,2,2,1,1,"OSC 1|OSC MIX|AMP",""},
 {"l2Sync","LFO2 Sync",0,1,0,1,1,"Off|On",""},
 {"l2Reset","LFO2 Reset",0,1,1,1,1,"Off|On",""},
 {"l2Amt","LFO2 Amount",0,1,0,.001f,1,"",""},
 {"l2Rate","LFO2 Speed",.02f,40,4,.001f,.3f,"","Hz"},
 {"l2Div","LFO2 Division",0,11,5,1,1,"4/1|2/1|1/1|1/2|1/4.|1/4|1/8.|1/8|1/8T|1/16|1/16T|1/32",""},
 {"attack","Amplitude Attack",0,10,.003f,.0001f,.3f,"","s"},
 {"decay","Amplitude Decay",.0001f,10,.2f,.0001f,.3f,"","s"},
 {"sustain","Amplitude Sustain",0,1,1,.001f,1,"",""},
 {"release","Amplitude Release",0,10,.12f,.0001f,.3f,"","s"},
 {"fAttack","Filter Attack",0,10,.003f,.0001f,.3f,"","s"},
 {"fDecay","Filter Decay",.0001f,10,.2f,.0001f,.3f,"","s"},
 {"fSustain","Filter Sustain",0,1,1,.001f,1,"",""},
 {"fRelease","Filter Release",0,10,.12f,.0001f,.3f,"","s"},
 {"link","Link Envelopes",0,1,0,1,1,"Off|On",""},
 {"dist","Distortion",0,1,0,1,1,"Off|On",""},
 {"drive","Distortion Drive",0,36,6,.01f,1,"","dB"},
 {"tone","Distortion Tone",0,1,.5f,.001f,1,"",""},
 {"volume","Master Volume",-48,0,-12,.01f,1,"","dB"},
 {"mode","Voice Mode",0,1,0,1,1,"Poly 16|Mono",""},
 {"glide","Mono Glide",0,.5f,0,.001f,.4f,"","s"},
 {"velocity","Velocity Sensitivity",0,1,0,.001f,1,"",""},
 {"quality","Oscillator Engine",0,1,0,1,1,"Classic Digital|Clean 2x",""},
 // Appended: preserve every pre-0.1.2 parameter index and normalized range.
 {"legato","Mono Legato",0,1,0,1,1,"Off|On",""}
}};
using Values=std::array<float,Count>;
inline Values defaults(){Values v{};for(size_t i=0;i<v.size();++i)v[i]=specs[i].def;return v;}
}

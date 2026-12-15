#pragma once
#include "Motion.h"
#include <array>
#include <vector>
#include <cmath>
namespace sting {
class Glitch {
 std::array<std::vector<float>,2> history;size_t head=0,recorded=0,start=0,length=1;
 double read=0,sr=48000;float wet=0;bool triggered=false,activeLast=false,frozen=false;
public:
 void prepare(double rate){sr=rate;for(auto& b:history)b.assign((size_t)(sr*2)+2,0);clear();}
 void clear(){head=recorded=0;read=0;wet=0;triggered=activeLast=frozen=false;}
 std::array<float,2> tick(std::array<float,2> x,const Values& p,const Values& smooth,double bpm,double phase,float attack=.003f,float release=.003f){
  if(history[0].empty())return x;
  // Capture remains active only while the module is armed. No stale audio on rearm.
  if(p[GlitchOn]<.5f&&wet==0){recorded=0;triggered=activeLast=frozen=false;return x;}
  const bool gate=p[GlitchOn]>.5f&&motionValue(phase,p)>p[GlitchThreshold];const int mode=(int)p[GlitchMode];if(mode==3){if(gate&&!triggered&&recorded>0)frozen=!frozen;}else frozen=false;const bool active=p[GlitchOn]>.5f&&(mode==3?frozen:gate);
  if(active&&!activeLast){length=std::max(size_t(1),std::min(recorded,(size_t)std::clamp(sr*60/std::max(20.,bpm)*divisionBeats(p[GlitchDiv]),1.,(double)history[0].size()-2)));start=(head+history[0].size()-length)%history[0].size();read=0;}
  const double speed=mode==1?std::max(0.,1-read/length):1;
  const double pos=mode==2?length-1-read:mode==1?std::min(read,(double)length-1):read;double wrapped=std::fmod(std::max(0.,pos),(double)length);
  const size_t a=(start+(size_t)wrapped)%history[0].size(),b=(start+((size_t)wrapped+1)%length)%history[0].size();const float f=(float)(wrapped-std::floor(wrapped));
  const float target=active&&recorded>0?smooth[GlitchMix]:0;wet+=(target-wet)*(float)(1-std::exp(-1/(std::max(.0001f,target>wet?attack:release)*sr)));if(std::abs(wet-target)<1e-6f)wet=target;
  const float edge=(float)std::min({1.,wrapped/std::max(1.,sr*.001),(length-wrapped)/std::max(1.,sr*.001)});
  auto out=x;for(size_t c=0;c<2;++c){const float g=(history[c][a]+f*(history[c][b]-history[c][a]))*edge;out[c]=x[c]*(1-wet)+g*wet;}
  // Freeze the captured window during the gesture; resume recording between gates.
  if(!active){for(size_t c=0;c<2;++c)history[c][head]=x[c];if(++head==history[0].size())head=0;recorded=std::min(recorded+1,history[0].size()-2);}
  if(active){read+=speed;if(mode!=1)read=std::fmod(read,(double)length);}
  triggered=gate;activeLast=active;return out;
 }
};
}

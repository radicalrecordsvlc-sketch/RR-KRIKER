#pragma once
#include "Parameters.h"
#include <algorithm>
#include <cmath>
namespace sting {
inline double divisionBeats(float division){constexpr double beats[]={16,8,4,2,1.5,1,.75,.5,1./3,.25,1./6,.125};return beats[std::clamp((int)division,0,11)];}
// One cycle contains all 16 points. Swing stretches the first half of each pair.
inline float patternValue(double phase,const Values& p,size_t base,float shape,float swing,int length=16,bool loop=true){
 phase=loop?phase-std::floor(phase):std::clamp(phase,0.,1.);
 if(phase==1)return p[base+length-1];
 double pair=phase*(length/2);const int group=(int)pair;double t=pair-group;
 const double split=.5+.25*swing;
 const double position=group*2+(t<split?t/split:1+(t-split)/(1-split));
 const int index=std::min(length-1,(int)position);float f=(float)(position-index);
 if(shape<.5f)f=0;else if(shape>1.5f)f=f*f*(3-2*f);
 const float a=p[base+index],b=p[base+(loop?(index+1)%length:std::min(index+1,length-1))];
 return a+(b-a)*f;
}
inline float motionValue(double phase,const Values& p){return patternValue(phase+p[MotionPhase],p,Step0,p[MotionShape],p[MotionSwing]);}
}

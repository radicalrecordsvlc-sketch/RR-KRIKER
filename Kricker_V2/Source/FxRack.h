#pragma once
#include "Parameters.h"
#include "Motion.h"
#include <vector>
#include <array>
#include <algorithm>
#include <cmath>
namespace sting {
struct SpaceControls {float delayRightRatio=1,feedbackHighPass=0,feedbackLowPass=20000,saturation=1,diffusion=.5f,decaySeconds=0;int algorithm=0;float wetScale=1;bool pingPong=true;};
// All storage is allocated in prepare(), never on the audio thread in tick().
class FxRack {
 struct Line {
  std::vector<float> data;size_t head=0,length=1;float low=0;
  void prepare(size_t n){length=std::max(size_t(1),n);data.assign(length*2+8,0);head=0;low=0;}
  void clear(){std::fill(data.begin(),data.end(),0.f);head=0;low=0;}
  float comb(float x,float feedback,float damp){float y=data[head];low=y*(1-damp)+low*damp;data[head]=x+low*feedback;if(++head==length)head=0;return y;}
  float allpass(float x,float gain){const float y=data[head]-gain*x;data[head]=x+gain*y;if(++head==length)head=0;return y;}
 };
 std::array<std::vector<float>,2> delay;
 std::array<std::array<Line,4>,2> combs;
 std::array<std::array<Line,2>,2> diffusion;
 std::array<float,2> hpIn{},hpOut{},lp{};
 std::array<float,2> feedbackLow{},feedbackIn{},feedbackHigh{};
 size_t head=0,delayWritten=0;bool reverbDirty=false;int currentAlgorithm=0;double sr=48000,delaySamples=12000;
 float filterWet=0,delayWet=0,reverbWet=0;
 void tuneSpace(int algorithm){
  constexpr double combTimes[4][4]={{.0297,.0371,.0411,.0437},{.0127,.0179,.0229,.0271},{.0199,.0323,.0479,.0533},{.0473,.0539,.0677,.0797}};
  constexpr double diffuserTimes[4][2]={{.005,.0067},{.0029,.0043},{.0037,.0083},{.0079,.0113}};
  for(size_t c=0;c<2;++c){
   for(size_t i=0;i<4;++i){auto& line=combs[c][i];line.clear();line.length=std::clamp((size_t)(sr*(combTimes[algorithm][i]+c*.0011)),size_t{1},line.data.size());}
   for(size_t i=0;i<2;++i){auto& line=diffusion[c][i];line.clear();line.length=std::clamp((size_t)(sr*(diffuserTimes[algorithm][i]+c*.0003)),size_t{1},line.data.size());}
  }currentAlgorithm=algorithm;
 }
public:
 void prepare(double rate){sr=rate;for(auto& d:delay)d.assign((size_t)(sr*8)+2,0);
  constexpr double times[]={.0297,.0371,.0411,.0437};
  for(size_t c=0;c<2;++c){for(size_t i=0;i<4;++i)combs[c][i].prepare((size_t)(sr*(times[i]+c*.0011)));for(size_t i=0;i<2;++i)diffusion[c][i].prepare((size_t)(sr*(.005+i*.0017+c*.0003)));}currentAlgorithm=0;clear();}
 void clear(){delayWritten=0;for(auto& c:combs)for(auto& l:c)l.clear();for(auto& c:diffusion)for(auto& l:c)l.clear();reverbDirty=false;hpIn={};hpOut={};lp={};feedbackLow={};feedbackIn={};feedbackHigh={};head=0;filterWet=delayWet=reverbWet=0;delaySamples=sr*.25;}
 std::array<float,2> tick(std::array<float,2> x,const Values& p,const Values& smooth,double bpm,const SpaceControls* options=nullptr){
  if(delay[0].empty())return x;
  const int algorithm=options&&p[ReverbOn]>.5f?options->algorithm:0;if(algorithm!=currentAlgorithm)tuneSpace(algorithm);
  if(p[DelayOn]==0&&delayWet==0)delayWritten=0;
  if(p[ReverbOn]==0&&reverbWet==0&&reverbDirty){for(auto& c:combs)for(auto& l:c)l.clear();for(auto& c:diffusion)for(auto& l:c)l.clear();reverbDirty=false;}
  if(p[FxFilter]==0&&filterWet==0){hpIn={};hpOut={};lp={};}
  if(p[FxFilter]==0&&p[DelayOn]==0&&p[ReverbOn]==0&&filterWet==0&&delayWet==0&&reverbWet==0)return x;
  const float slew=(float)(1-std::exp(-1/(.005*sr)));
  auto fade=[&](float& v,float target){v+=slew*(target-v);if(std::abs(v-target)<1e-6f)v=target;};
  fade(filterWet,p[FxFilter]);fade(delayWet,p[DelayOn]*smooth[DelayMix]);fade(reverbWet,p[ReverbOn]*smooth[ReverbMix]);
  if(filterWet>0){const float high=std::min(smooth[FxHigh],(float)sr*.44f),low=std::min(smooth[FxLow],high);
   const float h=(float)std::exp(-6.28318530718*low/sr),l=(float)(1-std::exp(-6.28318530718*high/sr));
   for(size_t c=0;c<2;++c){hpOut[c]=h*(hpOut[c]+x[c]-hpIn[c]);hpIn[c]=x[c];lp[c]+=l*(hpOut[c]-lp[c]);x[c]+=(lp[c]-x[c])*filterWet;}}
  const double target=std::clamp(sr*60/std::max(20.,bpm)*divisionBeats(p[DelayDiv]),1.,(double)delay[0].size()-2);
  delaySamples+=(target-delaySamples)*(1-std::exp(-1/(.02*sr)));
  auto echo=[&](std::array<float,2> input){std::array<float,2> wet{};
   if(p[DelayOn]==0&&delayWet==0)return input;
   for(size_t c=0;c<2;++c){const double time=std::clamp(delaySamples*(c&&options?options->delayRightRatio:1),1.,(double)delay[c].size()-2);double pos=(double)head-time;if(pos<0)pos+=delay[c].size();const size_t a=(size_t)pos,b=(a+1)%delay[c].size();const float f=(float)(pos-a);if(delayWritten>=(size_t)std::ceil(time))wet[c]=delay[c][a]+f*(delay[c][b]-delay[c][a]);}
   auto loop=wet;if(options){const float low=(float)(1-std::exp(-2*3.14159265359*std::min((double)options->feedbackLowPass,sr*.44)/sr)),high=(float)std::exp(-2*3.14159265359*options->feedbackHighPass/sr);for(size_t c=0;c<2;++c){feedbackLow[c]+=low*(loop[c]-feedbackLow[c]);feedbackHigh[c]=high*(feedbackHigh[c]+feedbackLow[c]-feedbackIn[c]);feedbackIn[c]=feedbackLow[c];loop[c]=feedbackHigh[c];}}
   for(size_t c=0;c<2;++c){const float drive=options?options->saturation:1;delay[c][head]=p[DelayOn]>.5f?std::tanh((input[c]+loop[options&&!options->pingPong?c:1-c]*smooth[DelayFeedback])*drive)/drive:0;input[c]+=wet[c]*delayWet*(options?options->wetScale:1);}if(++head==delay[0].size())head=0;delayWritten=std::min(delayWritten+1,delay[0].size());return input;};
  auto space=[&](std::array<float,2> input){if(p[ReverbOn]==0&&reverbWet==0)return input;reverbDirty=true;for(size_t c=0;c<2;++c){float wet=0;for(auto& l:combs[c]){const float feedback=options&&options->decaySeconds>0?(float)std::exp(std::log(.001)*l.length/(sr*options->decaySeconds)):.65f+smooth[ReverbSize]*.32f;wet+=l.comb(p[ReverbOn]>.5f?input[c]*.18f:0,feedback,.1f+smooth[ReverbDamp]*.85f);}for(auto& l:diffusion[c])wet=l.allpass(wet,options?options->diffusion:.5f);input[c]+=wet*reverbWet;}return input;};
  x=p[FxOrder]<.5f?space(echo(x)):echo(space(x));
  if(filterWet>0||delayWet>0||reverbWet>0)for(auto& v:x)v=std::isfinite(v)?std::clamp(v,options?-64.f:-1.f,options?64.f:1.f):0;return x;
 }
};
}

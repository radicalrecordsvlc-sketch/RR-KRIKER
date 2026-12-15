#pragma once
#include "Parameters.h"
#include <algorithm>
#include <cmath>

namespace sting {
using StereoSignal=std::array<float,2>;
enum MixerPath : size_t { MixMainPath, MixBusAPath, MixBusBPath, MixDirectPath, MixFilter1Path, MixFilter2Path, MixerPathCount };
enum MixerChannel : size_t { MixOsc1Channel, MixOsc2Channel, MixSubChannel, MixAuxChannel, MixNoiseChannel, MixF1Channel, MixF2Channel, MixAChannel, MixBChannel, MixMainChannel, MixDirectChannel, MixerChannelCount };
using MixerPaths=std::array<StereoSignal,MixerPathCount>;
using MixerLevels=std::array<StereoSignal,MixerChannelCount>;

inline StereoSignal mixerBalance(StereoSignal input,float gain,float pan){
 return {input[0]*gain*(1-std::max(0.f,pan)),input[1]*gain*(1+std::min(0.f,pan))};
}
inline void mixerAdd(StereoSignal& bus,StereoSignal signal,float gain=1.f){
 for(size_t c=0;c<2;++c)bus[c]+=signal[c]*gain;
}

struct MixerStrip {
 std::array<float,MixerPathCount> gains{};
 float pan=0;
 void update(int route,float level,float balance,float sendA,float sendB,float nextPan,float slew){
  std::array<float,MixerPathCount> target{};
  if(route==6){
   target[MixFilter1Path]=level*(1-balance);
   target[MixFilter2Path]=level*balance;
  }else if(route>=0&&route<(int)MixerPathCount)target[(size_t)route]=level;
  if(route>=0&&route<7){
   if(route!=MixBusAPath)target[MixBusAPath]=level*sendA;
   if(route!=MixBusBPath)target[MixBusBPath]=level*sendB;
  }
  for(size_t path=0;path<target.size();++path){
   gains[path]+=slew*(target[path]-gains[path]);
   if(std::abs(gains[path]-target[path])<1e-5f)gains[path]=target[path];
  }
  pan=nextPan;
 }
 void route(MixerPaths& paths,StereoSignal signal)const {
  signal=mixerBalance(signal,1,pan);
  for(size_t path=0;path<gains.size();++path)
   if(gains[path]>0)mixerAdd(paths[path],signal,gains[path]);
 }
 float activeGain()const {return *std::max_element(gains.begin(),gains.end());}
};

struct MixerFxIO {
 std::array<StereoSignal,2> inputs{},returns{};
 StereoSignal direct{};
 std::array<float,2> returnGain{},returnPan{},directAmount{};
};

struct MixerConfig {
 std::array<MixerStrip,MixF2Channel+1> strips;
 std::array<float,4> unmuted{};
 std::array<float,2> busToDirect{};
 void update(const Values& values,const Values& smooth,float slew){
  bool anySolo=false;
  for(size_t i=0;i<5;++i)anySolo|=values[MixOsc1Solo+i*8]>.5f;
  for(size_t i=0;i<5;++i){
   const size_t base=MixOsc1Level+i*8;
   const bool audible=values[base+2]<.5f&&(!anySolo||values[base+3]>.5f);
   strips[i].update((int)values[base+4],audible?smooth[base]:0,
                    smooth[base+5],smooth[base+6],smooth[base+7],smooth[base+1],slew);
  }
  for(size_t i=0;i<2;++i){
   const size_t base=MixF1Level+i*7;
   const int choice=(int)values[base+3];
   const int route=choice==4?7:choice==5?(int)MixFilter2Path:choice;
   strips[MixF1Channel+i].update(route,values[base+2]<.5f?smooth[base]:0,
                                0,smooth[base+5],smooth[base+6],smooth[base+1],slew);
  }
  const std::array<size_t,4> mutes{MixBusAMute,MixBusBMute,MixMainMute,MixDirectMute};
  for(size_t i=0;i<mutes.size();++i)
   unmuted[i]+=slew*((values[mutes[i]]<.5f?1.f:0.f)-unmuted[i]);
  for(size_t i=0;i<2;++i)
   busToDirect[i]+=slew*(values[MixBusARoute+i*3]-busToDirect[i]);
 }
};

// Independently remove DC and decimate each path. The Classic and 2x paths
// share the instrument's existing 16 sample latency.
struct MixerDecimator {
 using Outputs=std::array<StereoSignal,4>;
 std::array<Outputs,65> history{};
 Outputs previousInput{},previousOutput{};
 size_t head=0;
 Outputs push(const MixerPaths& input,const std::array<double,65>& taps,
              float dcFactor,bool clean,bool decimate){
  Outputs signal{},output{};
  for(size_t lane=0;lane<signal.size();++lane)for(size_t c=0;c<2;++c){
   const float dc=input[lane][c]-previousInput[lane][c]+dcFactor*previousOutput[lane][c];
   previousInput[lane][c]=input[lane][c];previousOutput[lane][c]=dc;
   signal[lane][c]=std::isfinite(dc)?std::clamp(dc,-64.f,64.f):0.f;
  }
  if(!clean)output=history[head];
  history[head]=signal;
  if(clean&&decimate){
   for(size_t tap=0;tap<taps.size();++tap){
    const auto& frame=history[(head+taps.size()-tap)%taps.size()];
    const float weight=(float)taps[tap];
    for(size_t lane=0;lane<output.size();++lane)mixerAdd(output[lane],frame[lane],weight);
   }
  }
  head=(head+1)%(clean?65:16);
  return output;
 }
};
}

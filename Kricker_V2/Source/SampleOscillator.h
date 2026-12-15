#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <vector>

namespace sting {
struct OscSample {
 using Frame=std::array<float,2>;
 double rate=48000;
 std::vector<Frame> frames;
 std::array<std::vector<Frame>,6> lowerBands;
 void prepareStudio(){
  constexpr int radius=9;
  constexpr double pi=3.14159265358979323846;
  std::array<float,2*radius+1> kernel{};
  float sum=0;
  for(int n=-radius;n<=radius;++n){
   const double sinc=n?std::sin(.46*pi*n)/(pi*n):.46;
   const double window=.42+.5*std::cos(pi*n/radius)+.08*std::cos(2*pi*n/radius);
   sum+=(kernel[(size_t)(n+radius)]=(float)(sinc*window));
  }
  for(auto& coefficient:kernel)coefficient/=sum;
  const auto* source=&frames;
  for(auto& target:lowerBands){
   if(source->size()<4)break;
   target.assign((source->size()+1)/2,{});
   const int last=(int)source->size()-1;
   for(size_t i=0;i<target.size();++i)for(int n=-radius;n<=radius;++n){
    const auto& sample=(*source)[(size_t)std::clamp((int)i*2+n,0,last)];
    for(size_t c=0;c<2;++c)target[i][c]+=sample[c]*kernel[(size_t)(n+radius)];
   }
   source=&target;
  }
 }
 Frame studio(double position,double step,double first,double last)const noexcept {
  int level=0;
  double scale=1;
  while(level<(int)lowerBands.size()&&step>=scale*2&&!lowerBands[(size_t)level].empty()){
   ++level;scale*=2;
  }
  auto interpolate=[&](const std::vector<Frame>& source,double downsample){
   const auto bound=[&](int i){return (size_t)std::clamp(i,0,(int)source.size()-1);};
   const auto lo=bound((int)std::floor(first/downsample)),hi=bound((int)std::ceil(last/downsample));
   const double at=position/downsample;
   const int base=(int)at;
   const float f=(float)(at-base);
   auto read=[&](int offset)->const Frame&{return source[std::clamp(bound(base+offset),lo,hi)];};
   Frame result{};
   for(size_t c=0;c<2;++c){
    const float a=read(-1)[c],b=read(0)[c],d=read(1)[c],e=read(2)[c];
    result[c]=b+f*.5f*(d-a+f*(2*a-5*b+4*d-e+f*(3*(b-d)+e-a)));
   }
   return result;
  };
  auto out=interpolate(level?lowerBands[(size_t)level-1]:frames,scale);
  if(level<(int)lowerBands.size()&&!lowerBands[(size_t)level].empty()){
   const float blend=(float)std::clamp(step/scale-1,0.,1.);
   if(blend>0){
    const auto filtered=interpolate(lowerBands[(size_t)level],scale*2);
    for(size_t c=0;c<2;++c)out[c]+=(filtered[c]-out[c])*blend;
   }
  }
  return out;
 }
};

struct SampleCursor {
 double distance=0;
 std::array<float,2> render(const OscSample& sample, double step, float start,
                            float end, bool loop, bool reverse,bool studio=false,float crossfadeMs=0) noexcept {
  const auto count=sample.frames.size();
  if(count<2)return {};
  const double scale=(double)(count-1);
  const double last=std::clamp(end*scale,1.,scale);
  const double first=std::clamp(start*scale,0.,last-1);
  const double length=last-first;
  const double fade=std::min(loop&&crossfadeMs>0?sample.rate*crossfadeMs*.001:32.0,length*.2);
  if(distance>=length){
   if(!loop)return {};
   const double period=length-fade;
   distance=fade+std::fmod(distance-length,period);
  }
  auto read=[&](double offset){
   const double position=std::clamp(reverse?last-offset:first+offset,0.,double(count-1));
   if(studio)return sample.studio(position,step,first,last);
   const size_t a=(size_t)position,b=std::min(a+1,count-1);
   const float fraction=(float)(position-a);
   return std::array<float,2>{
    sample.frames[a][0]+fraction*(sample.frames[b][0]-sample.frames[a][0]),
    sample.frames[a][1]+fraction*(sample.frames[b][1]-sample.frames[a][1])
   };
  };
  auto output=read(distance);
  if(loop&&distance>length-fade){
   const auto incoming=read(distance-length+fade);
   const float mix=(float)((distance-length+fade)/fade);
   for(size_t channel=0;channel<2;++channel)output[channel]+=(incoming[channel]-output[channel])*mix;
  }else if(!loop&&distance>length-fade){
   for(auto& channel:output)channel*=(float)((length-distance)/fade);
  }
  const double onset=std::min(32.,length*.2);
  if(distance<onset)for(auto& channel:output)channel*=(float)(distance/onset);
  distance+=std::clamp(step,0.,64.);
  return output;
 }
};
}

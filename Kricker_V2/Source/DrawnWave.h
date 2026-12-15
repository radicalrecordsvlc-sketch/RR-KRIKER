#pragma once
#include <array>
#include <algorithm>
#include <cmath>
#include <vector>

namespace sting {
// A freehand cycle is projected onto harmonics. Four tables let playback
// discard upper harmonics at high pitches while keeping the same period.
class DrawnWave {
 static constexpr size_t points=64, length=128;
 static constexpr std::array<int,4> harmonics{16,8,4,1};
 struct Kernel {
  std::array<std::array<float,length>,16> sine{},cosine{};
  Kernel(){
   for(size_t h=0;h<sine.size();++h)for(size_t n=0;n<length;++n){
    const double phase=6.283185307179586*(h+1)*n/length;
    sine[h][n]=(float)std::sin(phase);cosine[h][n]=(float)std::cos(phase);
   }
  }
 };
 static const Kernel& kernel(){static const auto tables=Kernel{};return tables;}
 std::array<float,points> last{};
 std::array<std::array<float,length>,4> levels{};
public:
 DrawnWave(){(void)kernel();}
 void update(const float* shape){
  if(std::equal(last.begin(),last.end(),shape))return;
  std::copy_n(shape,points,last.begin());
  const auto& k=kernel();
  std::array<float,16> x{},y{};
  for(size_t h=0;h<x.size();++h)for(size_t n=0;n<points;++n){
   x[h]+=shape[n]*k.cosine[h][n*2]*(2.f/points);
   y[h]+=shape[n]*k.sine[h][n*2]*(2.f/points);
  }
  float peak=1;
  for(size_t n=0;n<length;++n){
   for(size_t level=0;level<levels.size();++level){
    float value=0;
    for(int h=0;h<harmonics[level];++h)value+=x[h]*k.cosine[h][n]+y[h]*k.sine[h][n];
    levels[level][n]=value;peak=std::max(peak,std::abs(value));
   }
  }
  if(peak>1)for(auto& table:levels)for(auto& value:table)value/=peak;
 }
 float sample(double phase,double hz,double sr,float warp=0)const {
  hz=std::clamp(hz,1.,sr*.45);
  size_t level=0;
  const double speed=hz*(1+.85*std::abs(warp));
  while(level+1<levels.size()&&speed*harmonics[level]>sr*.45)++level;
  const double pos=(phase+.85*warp*phase*(1-phase))*length;const size_t index=(size_t)pos;
  const auto& table=levels[level];
  const float a=table[index],b=table[(index+1)%length];
  return a+(b-a)*(float)(pos-index);
 }
 float tick(double& phase,double hz,double sr,float warp=0)const {
  const float value=sample(phase,hz,sr,warp);
  phase+=std::clamp(hz,1.,sr*.45)/sr;phase-=std::floor(phase);
  return value;
 }
};
}

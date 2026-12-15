#pragma once
#include <vector>
#include <cmath>
#include <algorithm>
namespace sting {
// Fifty-six original harmonic frames, four bandwidth levels, no external assets.
class Wavetable {
 static constexpr int size=2048,frames=56,levels=4;
 static std::vector<float> makeFrames(){std::vector<float> data(size*frames*levels);constexpr int harmonics[]={8,4,2,1};
  for(int l=0;l<levels;++l)for(int f=0;f<frames;++f){float peak=0;
   for(int i=0;i<size;++i){double value=0;for(int h=1;h<=harmonics[l];++h){double gain=1.;
    switch(f){case 0:gain=h==1?1:0;break;case 1:gain=1./h;break;case 2:gain=h%2?1./h:0;break;case 3:gain=h%2?(h%4==1?1.:-1.)/(h*h):0;break;case 4:gain=std::cos(h*1.1)/h;break;case 5:gain=h==1?.3:h==3?1:h==5?.7:0;break;case 6:gain=std::sin(h*.7)/std::sqrt((double)h);break;case 7:gain=h==1?.4:h==2?1:h==7?.6:0;break;
    default:{
     const int step=(f-8)%8;
     if(f<16){const double tilt=.45+.16*step;gain=(h==1?.55:0)+std::cos(h*(.67+.27*step))*std::sin(h*(.41+.38*step))/std::pow((double)h,tilt);}
     else if(f<24){const double center=2+.6*step,width=.5+.09*step,d=h-center;gain=(h==1?.4:0)+std::exp(-d*d/(2*width*width))*std::sin(h*(.73+.16*step));}
     else if(f<32){const double bite=.17+step*.083;gain=(h==1?.42:0)+std::sin(h*6.283185307179586*bite)*std::cos(h*.51)/std::sqrt((double)h);}
     else if(f<40){const double formant=2.2+.67*step,d=h-formant;gain=(h==1?.35:0)+std::exp(-d*d/2.5)*std::cos(h*.49)+.25*std::sin(h*(step+2)*.61)/h;}
     else if(f<48){const double d=h-(2.3+.68*step);gain=(h==1?.5:0)+(h%2==0?-.44:1)*std::exp(-d*d/3.2);}
     else{const double spread=.12+.09*step;gain=(h==1?.5:0)+std::cos(h*(1.9+spread))*(1-std::cos(h*spread))/std::sqrt((double)h);}
     break;
    }}
    value+=gain*std::sin(6.283185307179586*h*i/size);}
    auto& out=data[(l*frames+f)*size+i];out=(float)value;peak=std::max(peak,std::abs(out));}
   if(peak>0)for(int i=0;i<size;++i)data[(l*frames+f)*size+i]/=peak;
  }
  return data;
 }
 static const std::vector<float>& framesForEngine(){static const auto tables=makeFrames();return tables;}
 const std::vector<float>& data=framesForEngine();
public:
 float next(double& phase,double frequency,double sr,float position,int bank=0,float warp=0)const{
  frequency=std::clamp(frequency,1.,sr*.45);int level=0;constexpr int harmonics[]={8,4,2,1};const double effective=frequency*(1+.85*std::abs(warp));while(level<3&&effective*harmonics[level]>sr*.45)++level;
  const float frame=std::clamp(position,0.f,1.f)*7;const int local=(int)frame,offset=std::clamp(bank,0,6)*8,a=offset+local,b=offset+std::min(7,local+1);const float morph=frame-local;
  // Monotonic phase bending keeps endpoints aligned and preserves tuning.
  const double warped=phase+.85*warp*phase*(1-phase);
  const double point=warped*size;const int i=(int)point,j=(i+1)%size;const float frac=(float)(point-i);
  auto read=[&](int f){const int base=(level*frames+f)*size;return data[base+i]+frac*(data[base+j]-data[base+i]);};
  const float x=read(a),y=read(b);phase+=frequency/sr;phase-=std::floor(phase);return x+(y-x)*morph;
 }
};
}

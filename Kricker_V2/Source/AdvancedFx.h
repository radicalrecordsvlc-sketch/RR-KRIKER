#pragma once
#include <array>
#include <vector>
#include <algorithm>
#include <cmath>
#include <cstdint>
namespace sting {
inline constexpr double fxPi=3.14159265358979323846;
struct FxBiquad {
 double b0=1,b1=0,b2=0,a1=0,a2=0,z1=0,z2=0;float lastFrequency=-1,lastQ=-1,lastGain=-1000;int lastKind=-1;
 void clear(){z1=z2=0;lastKind=-1;}
 void set(int kind,float frequency,float q,float gain,double sr){frequency=std::clamp(frequency,5.f,(float)sr*.44f);q=std::clamp(q,.15f,12.f);if(kind==lastKind&&frequency==lastFrequency&&q==lastQ&&gain==lastGain)return;lastKind=kind;lastFrequency=frequency;lastQ=q;lastGain=gain;
  const double w=2*fxPi*frequency/sr,c=std::cos(w),s=std::sin(w),alpha=s/(2*q),A=std::pow(10.,gain/40);double denominator=1+alpha;
  if(kind==0){b0=(1-c)*.5;b1=1-c;b2=b0;a1=-2*c;a2=1-alpha;}
  else if(kind==1){b0=(1+c)*.5;b1=-(1+c);b2=b0;a1=-2*c;a2=1-alpha;}
  else if(kind==2){b0=alpha;b1=0;b2=-alpha;a1=-2*c;a2=1-alpha;}
  else if(kind==3){b0=1;b1=-2*c;b2=1;a1=-2*c;a2=1-alpha;}
  else if(kind==5){const double root=2*std::sqrt(A)*alpha;denominator=(A+1)+(A-1)*c+root;b0=A*((A+1)-(A-1)*c+root);b1=2*A*((A-1)-(A+1)*c);b2=A*((A+1)-(A-1)*c-root);a1=-2*((A-1)+(A+1)*c);a2=(A+1)+(A-1)*c-root;}
  else if(kind==6){const double root=2*std::sqrt(A)*alpha;denominator=(A+1)-(A-1)*c+root;b0=A*((A+1)+(A-1)*c+root);b1=-2*A*((A-1)+(A+1)*c);b2=A*((A+1)+(A-1)*c-root);a1=2*((A-1)-(A+1)*c);a2=(A+1)-(A-1)*c-root;}
  else {denominator=1+alpha/A;b0=1+alpha*A;b1=-2*c;b2=1-alpha*A;a1=-2*c;a2=1-alpha/A;}
  b0/=denominator;b1/=denominator;b2/=denominator;a1/=denominator;a2/=denominator;
 }
 float tick(float x){const double y=b0*x+z1;z1=b1*x-a1*y+z2;z2=b2*x-a2*y;return std::isfinite(y)?(float)y:0;}
};
inline std::array<float,5> fxExtraDefaults(int type){switch(type){
 case 1:return {0,0,0,.5f,.5f};case 2:return {.5f,0,.5f,0,.5f};case 3:return {0,0,1,.15f,.5f};case 4:return {0,1,.5f,0,.5f};
 case 5:return {.4f,.7f,1.f/3,1,.5f};case 6:return {.2f,.5f,0,1,.5f};case 7:return {.45f,.4f,.5f,0,.5f};case 8:return {0,0,0,1,.5f};
 case 9:return {.5f,0,0,1,.5f};case 10:return {0,0,5.f/11,0,1};case 11:return {.15f,.2f,0,0,1};case 12:return {0,0,1,0,.5f};
 case 13:return {.5f,.25f,.6f,.5f,.5f};case 14:return {0,0,0,1,.5f};case 15:return {.1f,.2f,0,.5f,.5f};case 16:return {.3f,.6f,0,.75f,.5f};case 17:return {.5f,.5f,.25f,.5f,.5f};case 18:return {1,0,0,0,.5f};case 19:return {.1f,.4f,.5f,.8f,.5f};default:return {.5f,.5f,.5f,.5f,.5f};}}
struct AdvancedFx {
 std::array<std::array<FxBiquad,4>,2> filters;
 std::array<std::array<float,4>,2> cross{};
 std::array<std::array<float,4>,2> dynamicsEnvelope{},detectorPower{};
 std::array<float,3> gainReduction{},meterPeak{};
 std::array<float,2> low{},high{},dcIn{},dcOut{};
 std::array<std::array<float,63>,2> hilbertHistory{};std::array<double,63> hilbertCoefficients{};size_t hilbertHead=0;
 std::array<std::vector<float>,2> resonatorBuffer;size_t resonatorHead=0,resonatorWritten=0;
 double sr=48000,shiftPhase=0;uint32_t seed=0x9e3779b9;int control=0;
 void prepare(double rate){sr=rate;for(auto& b:resonatorBuffer)b.assign((size_t)(sr*.06)+4,0);for(int i=0;i<63;++i){const int n=i-31;hilbertCoefficients[(size_t)i]=n&&std::abs(n)%2?2./(fxPi*n)*(.54-.46*std::cos(2*fxPi*i/62)):0;}clear();}
 void clear(){for(auto& c:filters)for(auto& f:c)f.clear();cross={};dynamicsEnvelope={};detectorPower={};gainReduction={};meterPeak={};low={};high={};dcIn={};dcOut={};hilbertHistory={};hilbertHead=0;resonatorHead=resonatorWritten=0;shiftPhase=0;seed=0x9e3779b9;control=0;}
 float random(){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return (float)(seed/2147483648.-1);}
 bool update(){return (control++&7)==0;}
 float dc(float x,size_t channel){const float y=x-dcIn[channel]+(float)std::exp(-2*fxPi*8/sr)*dcOut[channel];dcIn[channel]=x;dcOut[channel]=std::isfinite(y)?y:0;return dcOut[channel];}
 void tone(float hp,float lp){for(auto& c:filters){c[2].set(1,hp,.7071f,0,sr);c[3].set(0,lp,.7071f,0,sr);}}
 float toneSample(float x,size_t channel){return filters[channel][3].tick(filters[channel][2].tick(x));}
 std::array<float,2> equalizer(std::array<float,2> x,const std::array<float,8>& p,int mode){if(update())for(auto& c:filters){c[0].set(mode==1?4:mode==2?1:5,50*std::pow(30.f,p[0]),.7071f,(p[1]-.5f)*36,sr);c[1].set(4,200*std::pow(40.f,p[2]),.2f+p[4]*7.8f,(p[3]-.5f)*36,sr);c[2].set(mode==1?4:mode==2?0:6,1500*std::pow(12.f,p[5]),.7071f,(p[6]-.5f)*36,sr);}const float gain=std::pow(10.f,(p[7]-.5f)*24/20);for(size_t c=0;c<2;++c)x[c]=filters[c][2].tick(filters[c][1].tick(filters[c][0].tick(x[c])))*gain;return x;}
 std::array<float,2> multiband(std::array<float,2> x,const std::array<float,8>& p){const float lo=60*std::pow(10.f,p[3]),hi=800*std::pow(10.f,p[4]),a=(float)(1-std::exp(-2*fxPi*lo/sr)),b=(float)(1-std::exp(-2*fxPi*hi/sr)),tone=(float)(1-std::exp(-2*fxPi*(250+18000*p[6]*p[6])/sr)),gain=std::pow(10.f,(p[7]-.5f)*24/20);
  for(size_t c=0;c<2;++c){auto& s=cross[c];s[0]+=a*(x[c]-s[0]);s[1]+=a*(s[0]-s[1]);s[2]+=b*(x[c]-s[2]);s[3]+=b*(s[2]-s[3]);const float bands[]={s[1],s[3]-s[1],x[c]-s[3]};float out=0;for(size_t band=0;band<3;++band){const float input=bands[band]*std::pow(10.f,p[band]*36/20);out+=p[5]<.333f?std::tanh(input):p[5]<.667f?std::clamp(input,-1.f,1.f):(float)(2/fxPi*std::asin(std::sin(input)));}low[c]+=tone*(out-low[c]);x[c]=dc(low[c],c)*gain;}return x;}
 std::array<float,2> frequencyShift(std::array<float,2> x,const std::array<float,8>& p){const double bipolar=p[0]*2-1,hz=bipolar*bipolar*bipolar*2000+(p[1]*2-1)*50;shiftPhase+=hz/sr;shiftPhase-=std::floor(shiftPhase);if(update())tone(20*std::pow(100.f,p[5]),1000*std::pow(20.f,p[6]));const int mode=(int)std::round(p[3]*2);const float gain=std::pow(10.f,(p[7]-.5f)*24/20);
  for(size_t c=0;c<2;++c){hilbertHistory[c][hilbertHead]=std::tanh(x[c]+high[c]*p[2]*.75f);double imaginary=0;for(size_t tap=0;tap<63;++tap)imaginary+=hilbertCoefficients[tap]*hilbertHistory[c][(hilbertHead+63-tap)%63];const float real=hilbertHistory[c][(hilbertHead+63-31)%63];const double angle=2*fxPi*(shiftPhase+(c?p[4]*.5:0)),sign=mode==1?-1:mode==2&&c?-1:1;high[c]=toneSample((float)(real*std::cos(angle)-sign*imaginary*std::sin(angle)),c);x[c]=high[c]*gain;}hilbertHead=(hilbertHead+1)%63;return x;}
 std::array<float,2> resonator(std::array<float,2> x,const std::array<float,8>& p){const double frequency=35*std::pow(4000./35,p[0]),seconds=.2+9.8*p[1]*p[1],feedback=std::min(.9999,std::exp(std::log(.001)/(seconds*frequency)));const float damp=.02f+(1-p[2])*.95f,drive=std::pow(10.f,p[5]*24/20),gain=std::pow(10.f,(p[7]-.5f)*24/20);auto out=x;
  for(size_t c=0;c<2;++c){const double hz=frequency*std::exp2((c?1:-1)*p[3]/12),time=std::clamp(sr/hz,1.,(double)resonatorBuffer[c].size()-2);double pos=resonatorHead-time;if(pos<0)pos+=resonatorBuffer[c].size();const size_t a=(size_t)pos,b=(a+1)%resonatorBuffer[c].size();const float f=(float)(pos-a),delayed=resonatorWritten>=(size_t)std::ceil(time)?resonatorBuffer[c][a]+f*(resonatorBuffer[c][b]-resonatorBuffer[c][a]):0;low[c]+=damp*(delayed-low[c]);const float coloured=low[c]*(1-p[4])+(low[c]-high[c])*p[4]*.5f;high[c]=low[c];resonatorBuffer[c][resonatorHead]=std::tanh((x[c]+coloured*(float)feedback)*drive)/drive;out[c]=(x[c]*.35f+coloured*.8f)*gain;}const float mid=(out[0]+out[1])*.5f,side=(out[0]-out[1])*p[6];out={mid+side,mid-side};if(++resonatorHead==resonatorBuffer[0].size())resonatorHead=0;resonatorWritten=std::min(resonatorWritten+1,resonatorBuffer[0].size());return out;}
 // Positive dB reduction is kept separate from makeup gain for the meter.
 static float reductionDb(float over,float ratio,float knee){
  if(over<=-knee*.5f)return 0;
  const float slope=1-1/ratio;
  if(knee>0&&over<knee*.5f){const float distance=over+knee*.5f;return slope*distance*distance/(2*knee);}
  return slope*over;
 }
 std::array<float,2> compress(std::array<float,2> input,const std::array<float,8>& p,int detectorMode=0,float lowFrequency=180,float highFrequency=2800){
  const bool multiband=p[6]>=.5f;
  const float threshold=-36+p[0]*30,ratio=1+p[1]*19,knee=p[4]*24;
  const float makeup=std::pow(10.f,p[5]*24/20),link=p[7];
  const float attack=std::exp(-1/(sr*(.0001+p[3]*.1)));
  const float release=std::exp(-1/(sr*(.02+p[2]*.8)));
  const float fastRelease=std::exp(-1/(sr*(.02+p[2]*.2)));
  const float rmsSlew=1-std::exp(-1/(sr*.012));
  std::array<std::array<float,2>,3> bands{};
  if(multiband){
   // Complementary splits sum to the original signal at unity ratio.
   const float lowAlpha=1-std::exp(-2*fxPi*std::min<double>(lowFrequency,sr*.4)/sr);
   const float highAlpha=1-std::exp(-2*fxPi*std::min<double>(highFrequency,sr*.45)/sr);
   for(size_t c=0;c<2;++c){
    auto& x=cross[c];x[0]+=lowAlpha*(input[c]-x[0]);x[1]+=lowAlpha*(x[0]-x[1]);
    x[2]+=highAlpha*(input[c]-x[2]);x[3]+=highAlpha*(x[2]-x[3]);
    bands[0][c]=x[1];bands[1][c]=x[3]-x[1];bands[2][c]=input[c]-x[3];
   }
  }else bands[0]=input;
  std::array<float,2> output{};gainReduction={};
  for(size_t band=0;band<(multiband?3u:1u);++band){
   const size_t index=multiband?band+1:0;
   std::array<float,2> detector{};
   for(size_t c=0;c<2;++c){
    const float sample=bands[band][c];
    if(detectorMode==1){auto& power=detectorPower[c][index];power+=rmsSlew*(sample*sample-power);detector[c]=std::sqrt(std::max(0.f,power));}
    else detector[c]=std::abs(sample);
   }
   const float linked=std::max(detector[0],detector[1]);
   for(size_t c=0;c<2;++c){
    const float level=detector[c]+(linked-detector[c])*link;
    auto& envelope=dynamicsEnvelope[c][index];
    const float releaseFactor=detectorMode==2?fastRelease+(release-fastRelease)*std::min(1.f,envelope):release;
    envelope=level+(envelope-level)*(level>envelope?attack:releaseFactor);
    const float reduction=reductionDb(20*std::log10(std::max(envelope,1e-8f))-threshold,ratio,knee);
    gainReduction[band]=std::max(gainReduction[band],reduction);
    output[c]+=bands[band][c]*std::pow(10.f,-reduction/20)*makeup;
   }
   meterPeak[band]=std::max(meterPeak[band],gainReduction[band]);
  }
  return output;
 }
};
}

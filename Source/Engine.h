#pragma once
#include "Parameters.h"
#include "PolyBlep.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
namespace sting {
constexpr double pi=3.14159265358979323846;
inline double ratio(double st){return std::exp2(st/12.);}
inline float clamp(float x,float a,float b){return std::clamp(x,a,b);}
struct Envelope {
 enum Stage{Idle,A,D,S,R};Stage stage=Idle;float level=0,releaseStep=0;
 void on(){stage=A;}
 void off(float seconds,double sr){if(seconds<=0){level=0;stage=Idle;return;}if(stage!=Idle){stage=R;releaseStep=level/(float)(seconds*sr);}}
 float next(float a,float d,float s,double sr){switch(stage){
 case A:level+=a<=0?1.f:(float)(1./(a*sr));if(level>=1){level=1;stage=D;}break;
 case D:level-=(float)((1-s)/(std::max(.00001f,d)*sr));if(level<=s){level=s;stage=S;}break;
 case S:level=s;break;
 case R:level-=releaseStep;if(level<=0){level=0;stage=Idle;}break;
 default:level=0;break;}return level;}
};
// Topology-preserving transform state variable filter. Separate state for each cascade.
struct SVF {
 double i1=0,i2=0,cachedG=-1,cachedK=-1,cachedA=0;
 struct Out{float low,band,high,notch;};
 Out tick(float x,double g,double k){if(g!=cachedG||k!=cachedK){cachedG=g;cachedK=k;cachedA=1./(1+g*(g+k));}const double a=cachedA,v1=a*(i1+g*(x-i2)),v2=i2+g*v1;
  i1=2*v1-i1;i2=2*v2-i2;const double hp=x-k*v1-v2;
  return {(float)v2,(float)(v1*k),(float)hp,(float)(hp+v2)};}
};
struct Voice {
 int note=-1,channel=1;bool held=false,sustained=false;uint64_t age=0;
 double pitch=60,glideFrom=60,glideProgress=1,glideSeconds=0;float velocity=1,velocityTarget=1;
 std::array<double,6> phase{};std::array<double,2> lfo{};std::array<float,2> random{};
 std::array<double,2> frequencyKey{1.e99,1.e99},frequencyCache{};
 double cutoffKey=-1,filterG=0;
 double frequency(size_t n,double key){if(key!=frequencyKey[n]){frequencyKey[n]=key;frequencyCache[n]=440*ratio(key);}return frequencyCache[n];}
 Envelope amp,filter;std::array<std::array<SVF,2>,2> filters{};
};
class Engine {
public:
 double sampleRate=48000,bpm=140;Values values=defaults();
 static constexpr size_t kVoices=16,kGhosts=4;   // voices[16..19] are "ghosts": stolen voices fading out in 3 ms (no click)
 std::array<Voice,kVoices+kGhosts> voices{};
 std::array<double,2> freePhase{};std::array<float,2> freeRandom{};
 std::array<float,16> bends{},modWheels{};std::array<bool,16> pedal{};
 std::array<std::array<bool,128>,16> heldNotes{};std::array<std::array<float,128>,16> velocities{};
 std::array<std::array<uint64_t,128>,16> heldOrder{};
 std::array<std::array<uint16_t,128>,16> heldCounts{};
 std::array<double,16> previousMonoPitch{};std::array<bool,16> haveMonoPitch{};
 std::array<float,2048> noise{};uint32_t seed=0x52414449;uint64_t counter=0;
 float master=.25f;Values smooth=defaults();int lastMode=0,lastQuality=0;
 float parameterSlew=0,cutSlew=0,velocitySlew=0,dcFactor=0,decimatorG=0;
 float lastVolume=999,masterTarget=0,lastDrive=-999,driveCached=1,lastTone=-999;double lastToneSr=0,toneCached=0;
 std::array<std::array<SVF,4>,2> decimator{};   // Clean: 8th-order Butterworth before dropping every other sample (B7)
 static constexpr double decimatorK[4]={1.961570560806461,1.662939224605090,1.111140466039204,.390180644032256};  // 1/Q per section
 int latency()const{return 0;}
 
 std::array<float,2> tone{},dcIn{},dcOut{};
 Engine(){for(auto& x:noise)x=rnd();}
 float rnd(){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return (float)(seed/2147483648.-1);}
 void prepare(double sr){sampleRate=sr;panic();smooth=values;master=std::pow(10.f,values[Volume]/20);updateRates();}
 // Sample-rate dependent coefficients. Changing Mode/Quality only calls this, so sounding voices keep playing.
 void updateRates(){const double sr=sampleRate;lastMode=(int)values[Mode];lastQuality=(int)values[Quality];
  parameterSlew=(float)(1-std::exp(-1/(.004*sr)));cutSlew=(float)(1-std::exp(-1/(.00075*sr)));
  velocitySlew=(float)(1-std::exp(-1/(.004*sr*(values[Quality]>.5f?2:1))));
  dcFactor=(float)std::exp(-2*pi*8/(sr*(values[Quality]>.5f?2:1)));decimatorG=(float)std::tan(pi*.225);}
 void panic(){for(auto& v:voices)v=Voice{};for(auto& c:heldNotes)c.fill(false);for(auto& c:heldCounts)c.fill(0);haveMonoPitch.fill(false);pedal.fill(false);bends.fill(0);modWheels.fill(0);freePhase={};freeRandom={};tone={};dcIn={};dcOut={};decimator={};}
 void synchronise(){if((int)values[Mode]!=lastMode||(int)values[Quality]!=lastQuality){const bool qualityChanged=(int)values[Quality]!=lastQuality;updateRates();if(qualityChanged){tone={};dcIn={};dcOut={};decimator={};}}
 }
 void spawnGhost(const Voice& old){Voice* slot=nullptr;
  for(size_t i=kVoices;i<voices.size();++i)if(voices[i].amp.stage==Envelope::Idle){slot=&voices[i];break;}
  if(!slot)slot=&*std::min_element(voices.begin()+(long)kVoices,voices.end(),[](auto& a,auto& b){return a.amp.level<b.amp.level;});
  *slot=old;slot->held=false;slot->sustained=false;slot->age=0;slot->amp.off(.003f,sampleRate*(values[Quality]>.5f?2:1));}
 void release(Voice& v){v.held=false;v.sustained=false;const double sr=sampleRate*(values[Quality]>.5f?2:1);v.amp.off(values[Release],sr);v.filter.off(values[FRelease],sr);}
 void targetPitch(Voice& v,int note,bool glide){
  v.note=note;v.glideFrom=v.pitch;v.glideSeconds=glide?values[Glide]:0;v.glideProgress=v.glideSeconds>0?0:1;
  if(v.glideProgress==1)v.pitch=note;
 }
 bool anyKeyHeld()const{for(const auto& c:heldNotes)for(bool held:c)if(held)return true;return false;}
 void noteOn(int channel,int note,float velocity){if(note<0||note>127||channel<1||channel>16)return;if(velocity<=0){noteOff(channel,note);return;}
  synchronise();
  const bool mono=values[Mode]>.5f,overlap=mono&&anyKeyHeld();const auto c=(size_t)channel-1;
  if(heldCounts[c][(size_t)note]<UINT16_MAX)++heldCounts[c][(size_t)note];
  heldNotes[(size_t)channel-1][(size_t)note]=true;velocities[(size_t)channel-1][(size_t)note]=velocity;
  heldOrder[(size_t)channel-1][(size_t)note]=++counter;
  Voice* v=nullptr;
  if(values[Mode]>.5f)v=&voices[0];else{
   for(size_t i=0;i<kVoices;++i)if(voices[i].amp.stage==Envelope::Idle){v=&voices[i];break;}
   if(!v)v=&*std::min_element(voices.begin(),voices.begin()+(long)kVoices,[](auto& a,auto& b){if(a.held!=b.held)return !a.held;return a.age<b.age;});
  }
  const bool active=v->amp.stage!=Envelope::Idle;
  if(active&&!mono)spawnGhost(*v);
  const bool connected=mono&&values[Legato]>.5f&&overlap&&active;
  const bool canGlide=mono&&values[Glide]>0&&(values[Legato]<.5f||connected)&&(active||haveMonoPitch[c]);
  const double startPitch=active?v->pitch:previousMonoPitch[c];
  // Oscillators start at deterministic phase on each trigger, as in a digital synth.
  if(!active||values[Mode]<.5f)*v=Voice{};
  v->channel=channel;v->held=true;v->sustained=false;v->velocityTarget=velocity;if(!connected)v->velocity=velocity;v->age=++counter;
  v->pitch=canGlide?startPitch:note;targetPitch(*v,note,canGlide);
  if(mono){previousMonoPitch[c]=v->pitch;haveMonoPitch[c]=true;}
  if(!connected){
   if(values[L1Reset]>.5f){v->lfo[0]=0;v->random[0]=rnd();}else{v->lfo[0]=freePhase[0];v->random[0]=freeRandom[0];}
   if(values[L2Reset]>.5f){v->lfo[1]=0;v->random[1]=rnd();}else{v->lfo[1]=freePhase[1];v->random[1]=freeRandom[1];}
   v->amp.on();v->filter.on();
  }
 }
 void noteOff(int channel,int note){if(note<0||note>127||channel<1||channel>16)return;const auto c=(size_t)channel-1;
  if(heldCounts[c][(size_t)note]>0)--heldCounts[c][(size_t)note];heldNotes[c][(size_t)note]=heldCounts[c][(size_t)note]>0;
  Voice* released=nullptr;for(auto& v:voices)if(v.note==note&&v.channel==channel&&v.held&&(!released||v.age<released->age))released=&v;
  if(!released)return;auto& v=*released;
  if(values[Mode]>.5f){if(heldNotes[c][(size_t)note])return;int fallback=-1,nextChannel=channel;uint64_t latest=0;
   for(int ch=0;ch<16;++ch)for(int n=0;n<128;++n)if(heldNotes[(size_t)ch][(size_t)n]&&heldOrder[(size_t)ch][(size_t)n]>latest){fallback=n;nextChannel=ch+1;latest=heldOrder[(size_t)ch][(size_t)n];}
   if(fallback>=0){v.channel=nextChannel;v.velocityTarget=velocities[(size_t)nextChannel-1][(size_t)fallback];if(values[Legato]<.5f)v.velocity=v.velocityTarget;targetPitch(v,fallback,values[Glide]>0);return;}
  }
  v.held=false;if(pedal[c])v.sustained=true;else release(v);
 }
 void controller(int ch,int cc,int val){if(ch<1||ch>16)return;const auto c=(size_t)ch-1;
  if(cc==1)modWheels[c]=val/127.f;
  if(cc==64){pedal[c]=val>=64;if(!pedal[c])for(auto& v:voices)if(v.channel==ch&&v.sustained&&!v.held)release(v);}
  if(cc==120){for(auto& v:voices)if(v.channel==ch)v=Voice{};heldNotes[c].fill(false);heldCounts[c].fill(0);haveMonoPitch[c]=false;pedal[c]=false;}
  if(cc==123){heldNotes[c].fill(false);heldCounts[c].fill(0);haveMonoPitch[c]=false;for(auto& v:voices)if(v.channel==ch&&v.amp.stage!=Envelope::Idle){v.held=false;if(pedal[c])v.sustained=true;else release(v);}}
 }
 void pitchWheel(int ch,int val){if(ch>=1&&ch<=16)bends[(size_t)ch-1]=(val-8192)/8192.f*2;}
 double lfoRate(int n)const{constexpr double beats[]={16,8,4,2,1.5,1,.75,.5,1./3,.25,1./6,.125};const int b=n?L2Wave:L1Wave;
  return values[(size_t)b+2]>.5f?bpm/60./beats[(size_t)std::clamp((int)values[(size_t)b+6],0,11)]:smooth[(size_t)b+5];}
 static float lfoValue(double p,float random,int shape){switch(shape){case 0:return (float)(2*p-1);case 1:return p<.5?1.f:-1.f;case 2:return (float)std::sin(2*pi*p);default:return random;}}
 float osc(double& phase,double freq,int shape,float pw,double sr,bool clean){const double dt=std::clamp(freq/sr,.0000001,.45);float out=0;
  switch(shape){case 0:out=(float)(2*phase-1-(clean?polyBlep(phase,dt):0));break;
   case 1:{const double width=std::clamp((double)pw,dt,1-dt);out=phase<width?1.f:-1.f;if(clean){out+=(float)polyBlep(phase,dt);double t=phase-width;if(t<0)t+=1;out-=(float)polyBlep(t,dt);}break;}
   case 2:out=(float)std::sin(2*pi*phase);break;
   default:out=rnd();break;}
  phase+=dt;if(phase>=1)phase-=1;return out;
 }
 std::array<float,2> next(){
  synchronise();
  const bool clean=values[Quality]>.5f;const int factor=clean?2:1;const double sr=sampleRate*factor;
  const float slew=parameterSlew;
  for(size_t p=0;p<Count;++p)if(specs[p].step<1)smooth[p]+=(p==Cut?cutSlew:slew)*(values[p]-smooth[p]);else smooth[p]=values[p];
  if(smooth[Volume]!=lastVolume){lastVolume=smooth[Volume];masterTarget=std::pow(10.f,smooth[Volume]/20);}
  master+=slew*(masterTarget-master);
  // pow/exp only when DRIVE or TONE actually move (they are smoothed, so this is most samples while a knob is still)
  if(smooth[Drive]!=lastDrive){lastDrive=smooth[Drive];driveCached=std::pow(10.f,lastDrive/20);}
  if(smooth[Tone]!=lastTone||sr!=lastToneSr){lastTone=smooth[Tone];lastToneSr=sr;toneCached=1-std::exp(-2*pi*(250+lastTone*15000)/sr);}
  const float driveGain=values[Dist]>.5f?driveCached:1.f;
  const float toneCoeff=values[Dist]>.5f?(float)toneCached:0;
  const std::array<double,2> rates{lfoRate(0),lfoRate(1)};
  std::array<float,2> sum{};
  for(int subSample=0;subSample<factor;++subSample){
   std::array<float,2> bus{};
   for(size_t n=0;n<2;++n){freePhase[n]+=rates[n]/sr;if(freePhase[n]>=1){freePhase[n]-=std::floor(freePhase[n]);freeRandom[n]=rnd();}}
   for(auto& v:voices){if(v.amp.stage==Envelope::Idle)continue;
    float lv[2]{};for(size_t n=0;n<2;++n){const int b=n?L2Wave:L1Wave;const bool reset=values[(size_t)b+3]>.5f;
     lv[n]=lfoValue(reset?v.lfo[n]:freePhase[n],reset?v.random[n]:freeRandom[n],(int)values[(size_t)b]);
     v.lfo[n]+=rates[n]/sr;if(v.lfo[n]>=1){v.lfo[n]-=std::floor(v.lfo[n]);v.random[n]=rnd();}}
    const float a=v.amp.next(smooth[Attack],smooth[Decay],smooth[Sustain],sr),e=v.filter.next(smooth[FAttack],smooth[FDecay],smooth[FSustain],sr);
    if(values[Mode]>.5f&&values[Glide]>0&&v.glideProgress<1){
     v.glideProgress=std::min(1.,v.glideProgress+1./(std::max(.001,v.glideSeconds)*sr));v.pitch=v.glideFrom+(v.note-v.glideFrom)*v.glideProgress;
    }else{v.pitch=v.note;v.glideProgress=1;}
    if(values[Mode]>.5f){previousMonoPitch[(size_t)v.channel-1]=v.pitch;haveMonoPitch[(size_t)v.channel-1]=true;}
    if(values[Mode]>.5f&&values[Legato]>.5f)v.velocity+=(v.velocityTarget-v.velocity)*velocitySlew;
    const auto channel=(size_t)v.channel-1;
    const float m1=lv[0]*std::min(1.f,smooth[L1Amt]+modWheels[channel]),m2=lv[1]*smooth[L2Amt];
    const double pitch=v.pitch+bends[channel],both=values[L1Dest]<.5f?m1*12:0,one=values[L2Dest]<.5f?m2*12:0;
    const double f1=v.frequency(0,pitch-69+smooth[Coarse1]+smooth[Fine1]/100+both+one),f2=v.frequency(1,pitch-69+smooth[Coarse2]+smooth[Fine2]/100+both);
    const float pw=clamp(.5f-smooth[Pw]*.48f+(values[L1Dest]>1.5f?m1*.45f:0),.02f,.98f);
    const float mix=clamp(smooth[Mix]+((int)values[L2Dest]==1?m2*.5f:0),0,1);
    float cutoff=smooth[Cut]*std::exp2(smooth[Env]*e+(values[Track]>.5f?(float)(v.pitch-60)/12:0)+((int)values[L1Dest]==1?m1*5:0));
    cutoff=clamp(cutoff,10,(float)sr*.44f);if(cutoff!=v.cutoffKey){v.cutoffKey=cutoff;v.filterG=std::tan(pi*cutoff/sr);}const double g=v.filterG,k=2.-1.94*smooth[Res];
    const float velocity=1-smooth[Velocity]+smooth[Velocity]*v.velocity;
    const float tremolo=(int)values[L2Dest]==2?1-smooth[L2Amt]*(1-lv[1])*.5f:1;
    const int copies=values[Dual]>.5f?2:1;float pair[2]{};
    for(int u=0;u<copies;++u){const double detune=u?ratio(.07):1;const auto base=(size_t)u*3;
     const float x=osc(v.phase[base],f1*detune,(int)values[Wave1],pw,sr,clean);
     const float y=osc(v.phase[base+1],std::max(1.,f2*detune*(1+x*smooth[Fm]*4)),(int)values[Wave2],pw,sr,clean);
     const float z=smooth[Sub]>.00001f?osc(v.phase[base+2],f1*.5*detune,(int)values[SubWave],pw,sr,clean):0;
     float signal=(values[Ring]>.5f?x*y:x*(1-mix)+y*mix)+z*smooth[Sub];
     auto b=v.filters[(size_t)u][0].tick(signal,g,k);float out=b.low;
     switch((int)values[Filter]){case 0:break;case 1:out=v.filters[(size_t)u][1].tick(b.low,g,k).notch;break;
      case 2:out=v.filters[(size_t)u][1].tick(b.low,g,k).low;break;
      case 3:out=v.filters[(size_t)u][1].tick(b.notch,g,k).notch;break;
      case 4:out=v.filters[(size_t)u][1].tick(b.band,g,k).band;break;
      case 5:out=v.filters[(size_t)u][1].tick(b.high,g,k).high;break;}
     out*=a*velocity*tremolo;
     pair[u]=std::isfinite(out)?out:0;
    }
    const float left=copies==2?(pair[0]*.7f+pair[1]*.3f)*.8f:pair[0],right=copies==2?(pair[0]*.3f+pair[1]*.7f)*.8f:pair[0];
    bus[0]+=left;bus[1]+=right;
   }
   for(size_t c=0;c<2;++c){float out=bus[c];
    if(values[Dist]>.5f){const float shaped=std::tanh(out*driveGain);tone[c]+=toneCoeff*(shaped-tone[c]);out=tone[c];}
    const float dc=out-dcIn[c]+dcFactor*dcOut[c];dcIn[c]=out;dcOut[c]=dc;out=std::isfinite(dc)?dc*master:0;
    // Master protection (B6): untouched below -1 dBFS, then a smooth tanh knee that never exceeds full scale
    // (was a hard clip). Slope 1 at the knee, so normal levels are bit-identical.
    {constexpr float knee=.891f;const float a=std::abs(out);if(a>knee)out=std::copysign(knee+(1-knee)*std::tanh((a-knee)/(1-knee)),out);}
    if(clean){  // cutoff 0.45·fs of the output rate; k = 1/Q of the four Butterworth sections
     float filtered=out;for(size_t s4=0;s4<4;++s4)filtered=decimator[c][s4].tick(filtered,decimatorG,decimatorK[s4]).low;if(subSample==1)sum[c]=filtered;}
    else sum[c]=out;
   }
  }
  return sum;
 }
 int active()const{int n=0;for(size_t i=0;i<kVoices;++i)if(voices[i].amp.stage!=Envelope::Idle)++n;return n;}
};
}

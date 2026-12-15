#pragma once
#include "Parameters.h"
#include "PolyBlep.h"
#include "Motion.h"
#include "FxRack.h"
#include "Glitch.h"
#include "Wavetable.h"
#include "DrawnWave.h"
#include "SampleOscillator.h"
#include "ModularRack.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
namespace sting {
inline constexpr size_t lfoCount=10;
constexpr double pi=3.14159265358979323846;
inline double ratio(double st){return std::exp2(st/12.);}
inline float clamp(float x,float a,float b){return std::clamp(x,a,b);}
struct Envelope {
 enum Stage{Idle,A,D,S,R,H};Stage stage=Idle;
 float level=0,releaseStep=0,releaseLevel=0,lastOutput=0;
 double holdRemaining=0;
 void on(){stage=A;holdRemaining=0;}
 void off(float seconds,double sr){
  if(seconds<=0){level=lastOutput=0;stage=Idle;return;}
  if(stage!=Idle){stage=R;releaseLevel=level=lastOutput;releaseStep=level/(float)(seconds*sr);}
 }
 static float shape(float x,float curve){return x+curve*x*(1-x);}
 float next(float a,float d,float s,double sr,float hold=0,float curve=0){
  const Stage current=stage;
  switch(stage){
   case A:
    level+=a<=0?1.f:(float)(1./(a*sr));
    if(level>=1){level=1;holdRemaining=hold;stage=hold>0?H:D;}
    break;
   case H:holdRemaining-=1/sr;if(holdRemaining<=0)stage=D;break;
   case D:
    level-=(float)((1-s)/(std::max(.00001f,d)*sr));
    if(level<=s){level=s;stage=S;}
    break;
   case S:level=s;break;
   case R:level-=releaseStep;if(level<=0){level=0;stage=Idle;}break;
   default:level=0;break;
  }
  lastOutput=level;
  if(curve!=0){
   if(current==A)lastOutput=shape(level,curve);
   if(current==D&&s<1)lastOutput=s+(1-s)*shape(clamp((level-s)/(1-s),0,1),curve);
   if(current==R&&releaseLevel>0)lastOutput=releaseLevel*shape(clamp(level/releaseLevel,0,1),curve);
  }
  return lastOutput;
 }
};
// Topology-preserving transform state variable filter. Separate state for each cascade.
struct SVF {
 double i1=0,i2=0;
 struct Out{float low,band,high,notch;};
 Out tick(float x,double g,double k){const double a=1./(1+g*(g+k)),v1=a*(i1+g*(x-i2)),v2=i2+g*v1;
  i1=2*v1-i1;i2=2*v2-i2;const double hp=x-k*v1-v2;
  return {(float)v2,(float)(v1*k),(float)hp,(float)(hp+v2)};}
};
struct FmNoiseTexture {
 std::array<float,1024> delay{};
 size_t head=0;
 float airLow=0,bandLow=0,blend=1,held=0,slow=0,medium=0,lastWhite=0;
 unsigned holdSamples=0;
 int previous=0,current=0;
 float tick(float white,int selection,double rate,float tone=.5f,float grain=0,double pitch=1){
  if(selection!=current){previous=current;current=selection;blend=0;}
  // Air keeps the top of the spectrum. Comb textures use short tuned taps.
  bandLow+=std::min(1.f,(float)pitch)*(white-bandLow);
  if(pitch<1)white=bandLow;
  airLow+=std::min(.9f,(float)(14000*pitch/rate))*(white-airLow);
  if(current>=6||(previous>=6&&blend<1)){
   slow+=std::min(.8f,(float)(730*pitch/rate))*(white-slow);
   medium+=std::min(.9f,(float)(5900*pitch/rate))*(white-medium);
  }
  constexpr double seconds[]{.00017,.00029,.00047,.00071};
  auto render=[&](int texture){
   if(texture==0)return white;
   if(texture==1)return (white-airLow)*.8f;
   if(texture<6){
    const auto tap=(size_t)std::clamp(seconds[texture-2]*rate/pitch,1.,pitch==1?255.:(double)delay.size()-1);
    return (white+delay[(head+delay.size()-tap)%delay.size()]*(texture%2==0?.8f:-.8f))*.56f;
   }
   switch(texture){
    case 6:return .38f*white+.72f*medium+1.4f*slow;
    case 7:return slow*3;
    case 8:return (white-lastWhite)*.53f;
    case 9:return std::abs(white)>.94f?std::copysign(.8f,white):0.f;
    case 10:return std::abs(white)>.83f?(white-lastWhite)*.5f:0.f;
    case 11:return std::round(white*2)*.5f;
    case 12:{
     const auto tap=(size_t)std::clamp(.00031*rate/pitch,1.,(double)delay.size()-1);
     return (white-delay[(head+delay.size()-tap)%delay.size()])*.55f;
    }
    default:return (medium-slow)*1.5f;
   }
  };
  const float a=render(current),b=blend<1?render(previous):a;
  delay[head]=white;head=(head+1)%delay.size();lastWhite=white;
  blend=std::min(1.f,blend+(float)(1/(.003*rate)));
  float colored=b+(a-b)*blend;
  const float tilt=(tone-.5f)*2;
  if(tilt<0)colored+=(airLow-colored)*(-tilt*.86f);
  else if(tilt>0)colored-=airLow*tilt*.84f;
  if(grain<=.0001f){holdSamples=0;return held=colored;}
  if(holdSamples==0){held=colored;holdSamples=1+(unsigned)(grain*grain*.009*rate);}
  --holdSamples;return held;
 }
};
struct Voice {
 int note=-1,channel=1;bool held=false,sustained=false;uint64_t age=0;
 double pitch=60,glideFrom=60,glideProgress=1,glideSeconds=0;float velocity=1,velocityTarget=1;
 std::array<float,2> previousOsc2{};uint32_t fmSeed=0x9e3779b9;
 double motionPhase=0;float motionSmooth=0;
 std::array<double,8> phase{};std::array<double,lfoCount> lfo{},lfoElapsed{};std::array<float,2> random{};
 std::array<float,lfoCount> lastLfo{};float lastMotion=0;
 Envelope amp,filter;std::array<std::array<SVF,2>,2> filters{},sampleSideFilters{};
 std::array<std::array<SampleCursor,2>,2> sampleCursors{};
};
struct MixerVoiceState {
 std::array<std::array<std::array<std::array<SVF,2>,2>,2>,2> filters{};
 FmNoiseTexture noise;
 float noiseLow=0;
 uint32_t noiseSeed=0x6ad53f21;
};
class Engine {
public:
 ModularRack modular;Wavetable table;Glitch glitch;double glitchPhase=0;FxRack fx;double motionFree=0;
 double sampleRate=48000,bpm=140;Values values=defaults();
 std::array<float,2> heldPitchOffset{};float variationPitchBlend=0;
 float parameterSlew=0;std::array<float,2> dcFilterFactor{};
 std::array<Voice,16> voices{};
 using VoiceNoise=std::array<std::array<FmNoiseTexture,2>,2>;
 std::vector<VoiceNoise> fmTextures=std::vector<VoiceNoise>(voices.size());
 std::vector<MixerVoiceState> mixerVoices=std::vector<MixerVoiceState>(voices.size());
 std::array<const OscSample*,2> oscSamples{};
 void setOscSample(size_t slot,const OscSample* sample){oscSamples[slot]=sample;for(auto& voice:voices)for(auto& oscillator:voice.sampleCursors)oscillator[slot]={};}
 std::array<double,lfoCount> freePhase{},freeElapsed{};std::array<float,2> freeRandom{};
 std::vector<DrawnWave> drawnWaves=std::vector<DrawnWave>(6);
 void updateDrawnWaves(){
  for(size_t i=0;i<3;++i)if(values[Osc1DrawOn+i]>.5f){
   drawnWaves[i].update(values.data()+Osc1DrawPoint0+i*64);
   if(values[Osc1DrawBOn+i]>.5f)drawnWaves[i+3].update(values.data()+Osc1DrawB0+i*64);
  }
 }
 float tickDrawn(size_t index,double& phase,double hz,double sr,float position,float warp)const {
  const double start=phase;
  const float a=drawnWaves[index].tick(phase,hz,sr,warp);
  if(values[Osc1DrawBOn+index]<.5f||position<=0)return a;
  const float b=drawnWaves[index+3].sample(start,hz,sr,warp);
  return a+(b-a)*position;
 }
 static size_t lfoBase(size_t index){return index<4?L3Wave+(index-2)*(L4Wave-L3Wave):L5Wave+(index-4)*(L6Wave-L5Wave);}
 bool extraLfoOneShot(size_t index)const {return values[lfoBase(index)+2]>.5f;}
 bool extraLfoReset(size_t index)const {return extraLfoOneShot(index)||values[lfoBase(index)+1]>.5f;}
 int routeSource(size_t row)const {
  const int base=(int)values[routeBase(row)];
  const int extra=(int)values[Route0ExtraLfo+row];
  if(base!=3)return base;
  const int wide=(int)values[Route0WideLfo+row];
  return wide>0?14+wide:extra>0?12+extra:base;
 }
 std::array<float,16> bends{},modWheels{};std::array<bool,16> pedal{};
 std::array<std::array<bool,128>,16> heldNotes{};std::array<std::array<float,128>,16> velocities{};
 std::array<std::array<uint64_t,128>,16> heldOrder{};
 std::array<std::array<uint16_t,128>,16> heldCounts{};
 std::array<double,16> previousMonoPitch{};std::array<bool,16> haveMonoPitch{};
 std::array<float,2048> noise{};uint32_t seed=0x52414449;uint64_t counter=0;
 float master=.25f;Values smooth=defaults();int lastMode=0,lastQuality=0;
 std::array<int,2> oscillatorSource{},previousSource{};std::array<float,2> sourceFade{1,1};
 std::array<float,2> tone{},dcIn{},dcOut{};std::array<double,65> fir{};
 std::array<std::array<float,65>,2> history{};size_t historyHead=0;
 std::array<std::array<float,16>,2> classicDelay{};size_t classicHead=0;
 std::array<std::array<float,65>,2> preMasterHistory{};
 std::array<std::array<float,16>,2> preMasterDelay{};
 float rackBlend=0;
 MixerConfig mixerConfig;
 MixerDecimator mixerDecimator;
 MixerLevels mixerPeaks{};
 bool mixerActive=false;
 float mixerTransition=1;
 MixerLevels consumeMixerPeaks(){const auto peaks=mixerPeaks;mixerPeaks={};return peaks;}
 void resetMixer(){
  mixerActive=values[MixerOn]>.5f;mixerTransition=1;mixerPeaks={};mixerDecimator={};
  mixerConfig={};mixerConfig.update(values,values,1);
  std::fill(mixerVoices.begin(),mixerVoices.end(),MixerVoiceState{});
 }
 Engine(){for(auto& x:noise)x=rnd();double sum=0;for(int n=0;n<65;++n){const double t=n-32.,w=.42-.5*std::cos(2*pi*n/64)+.08*std::cos(4*pi*n/64);fir[(size_t)n]=(t==0?.47:std::sin(2*pi*.235*t)/(pi*t))*w;sum+=fir[(size_t)n];}for(auto& x:fir)x/=sum;}
 float rnd(){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return (float)(seed/2147483648.-1);}
 void prepare(double sr){sampleRate=sr;parameterSlew=(float)(1-std::exp(-1/(.004*sr)));
 dcFilterFactor={(float)std::exp(-2*pi*8/sr),(float)std::exp(-2*pi*8/(2*sr))};modular.prepare(sr);fx.prepare(sr);glitch.prepare(sr);panic();smooth=values;updateDrawnWaves();master=std::pow(10.f,values[Volume]/20);lastMode=(int)values[Mode];lastQuality=(int)values[Quality];}
 int waveSource(size_t oscillator)const{
  if(values[oscillator?Wt2:Wt1]<.5f)return (int)values[oscillator?Wave2:Wave1];
  if(const int studio=(int)values[Wt1StudioBank+oscillator];studio>0)return 8+studio;
  const int extra=(int)values[oscillator?Wt2ExtraBank:Wt1ExtraBank];
  return extra?6+extra:4+(int)values[oscillator?Wt2Bank:Wt1Bank];
 }
 void panic(){variationPitchBlend=0;heldPitchOffset={};for(size_t n=0;n<2;++n)oscillatorSource[n]=previousSource[n]=waveSource(n);sourceFade={1,1};modular.clear();fx.clear();glitch.clear();glitchPhase=0;motionFree=0;for(auto& v:voices)v=Voice{};std::fill(fmTextures.begin(),fmTextures.end(),VoiceNoise{});for(auto& c:heldNotes)c.fill(false);for(auto& c:heldCounts)c.fill(0);haveMonoPitch.fill(false);pedal.fill(false);bends.fill(0);modWheels.fill(0);freePhase={};freeElapsed={};freeRandom={};tone={};dcIn={};dcOut={};history={};historyHead=0;classicDelay={};classicHead=0;preMasterHistory={};preMasterDelay={};rackBlend=0;resetMixer();}
 void synchronise(){if((int)values[Mode]!=lastMode||(int)values[Quality]!=lastQuality){panic();lastMode=(int)values[Mode];lastQuality=(int)values[Quality];}}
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
   for(auto& x:voices)if(x.amp.stage==Envelope::Idle){v=&x;break;}
   if(!v)v=&*std::min_element(voices.begin(),voices.end(),[](auto& a,auto& b){if(a.held!=b.held)return !a.held;return a.age<b.age;});
  }
  const bool active=v->amp.stage!=Envelope::Idle;
  const bool connected=mono&&values[Legato]>.5f&&overlap&&active;
  const bool canGlide=mono&&values[Glide]>0&&(values[Legato]<.5f||connected)&&(active||haveMonoPitch[c]);
  const double startPitch=active?v->pitch:previousMonoPitch[c];
  // Oscillators start at deterministic phase on each trigger, as in a digital synth.
  if(!active||values[Mode]<.5f){*v=Voice{};fmTextures[(size_t)(v-voices.data())]={};}
  v->channel=channel;v->held=true;v->sustained=false;v->velocityTarget=velocity;if(!connected)v->velocity=velocity;v->age=++counter;
  v->pitch=canGlide?startPitch:note;targetPitch(*v,note,canGlide);
  if(mono){previousMonoPitch[c]=v->pitch;haveMonoPitch[c]=true;}
  if(!connected){
   v->sampleCursors={};v->sampleSideFilters={};
   auto& mixVoice=mixerVoices[(size_t)(v-voices.data())];
   mixVoice={};mixVoice.noiseSeed=0x6ad53f21u^(uint32_t)(note+1)*0x9e3779b9u;
   if(values[MotionReset]>.5f)glitchPhase=0;v->motionPhase=values[MotionReset]>.5f?0:motionFree;v->motionSmooth=motionValue(v->motionPhase,values);
   if(values[L1Reset]>.5f||values[L1OneShot]>.5f){v->lfo[0]=0;v->random[0]=rnd();}else{v->lfo[0]=freePhase[0];v->random[0]=freeRandom[0];}
   if(values[L2Reset]>.5f||values[L2OneShot]>.5f){v->lfo[1]=0;v->random[1]=rnd();}else{v->lfo[1]=freePhase[1];v->random[1]=freeRandom[1];}
   for(size_t n=2;n<lfoCount;++n)v->lfo[n]=extraLfoReset(n)?0:freePhase[n];
   v->lfoElapsed={};v->amp.on();v->filter.on();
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
  if(n>=2){const auto base=lfoBase((size_t)n);return values[base+3]>.5f?bpm/60./divisionBeats(values[base+7]):values[base+6];}
  return values[(size_t)b+2]>.5f?bpm/60./beats[(size_t)std::clamp((int)values[(size_t)b+6],0,11)]:smooth[(size_t)b+5];}
 static float lfoValue(double p,float random,int shape){switch(shape){case 0:return (float)(2*p-1);case 1:return p<.5?1.f:-1.f;case 2:return (float)std::sin(2*pi*p);default:return random;}}
 float rawLfoSignal(size_t index,double phase,float sampleHold,bool oneShot)const{
  if(index>=2){
   const auto base=lfoBase(index);
   const float signal=values[base+4]>.5f?patternValue(phase,values,base+10,values[base+9],0,64,!oneShot)
                                      :lfoValue(phase,0,(int)values[base]);
   return signal*values[base+8];
  }
  if(values[index?L2Custom:L1Custom]>.5f){
   const bool detail=values[L1HiRes+index]>.5f;
   const size_t base=detail?(index?L2Point0:L1Point0):(index?L2Step0:L1Step0);
   return patternValue(phase,values,base,values[index?L2Curve:L1Curve],0,detail?64:16,!oneShot);
  }
  return lfoValue(phase,sampleHold,(int)values[index?L2Wave:L1Wave]);
 }
 double lfoPhase(size_t index,double phase,bool oneShot)const{
  const auto direction=(int)values[L1Direction+index];
  if(direction==1)phase=1-phase;
  else if(direction==2)phase=1-std::abs(2*phase-1);
  const float offset=values[L1Phase+index];
  if(offset==0)return phase;
  phase+=offset;
  return oneShot?std::min(1.,phase):phase-std::floor(phase);
 }
 float lfoSignal(size_t index,double phase,float sampleHold,bool oneShot,double elapsed=2)const{
  const float delay=values[L1Delay+index],rise=values[L1Rise+index];
  if(delay>0&&elapsed<delay)return 0;
  phase=lfoPhase(index,phase,oneShot);
  const double width=values[L1Smooth+index]*.085;
  const auto at=[&](double position){
   if(position<0||position>1)position=oneShot?std::clamp(position,0.,1.):position-std::floor(position);
   return rawLfoSignal(index,position,sampleHold,oneShot);
  };
  float signal=at(phase);
  const float depth=index<2?1.f:values[lfoBase(index)+8];
  if(width>0)signal=.5f*signal+.25f*(at(phase-width)+at(phase+width));
  switch((int)values[L1Effect+index]){
   case 1:signal=std::abs(signal);break;
   case 2:signal=depth-std::abs(signal*2);break;
   case 3:signal=depth>0?std::round(signal*4/depth)*depth*.25f:0;break;
   default:break;
  }
  return rise>0?signal*clamp((float)((elapsed-delay)/rise),0,1):signal;
 }
 void transitionPitch(const Values& next){
  for(size_t n=0;n<2;++n)heldPitchOffset[n]=smooth[n?Coarse2:Coarse1]+heldPitchOffset[n]*variationPitchBlend-next[n?Coarse2:Coarse1];
  variationPitchBlend=1;
 }
 void restartLfo(size_t index){
  freePhase[index]=freeElapsed[index]=0;
  for(auto& voice:voices)voice.lfo[index]=voice.lfoElapsed[index]=0;
 }
 void advanceLfo(size_t index,double& phase,double& elapsed,double rate,double sr){
  const float delay=values[L1Delay+index];
  if(elapsed<4)elapsed+=1/sr;
  if(elapsed>=delay)phase+=rate/sr;
 }
 std::array<float,21> visibleModulation()const {
  std::array<float,21> outputs{};
  const Voice* recent=nullptr;
  for(const auto& voice:voices)
   if(voice.amp.stage!=Envelope::Idle&&(!recent||voice.age>recent->age))recent=&voice;
  for(size_t n=0;n<4;++n)outputs[7+n]=smooth[Macro1+n];
  for(size_t n=0;n<lfoCount;++n){
   const auto source=n<2?n+1:n+11;
   const bool reset=n<2?(values[n?L2Reset:L1Reset]>.5f||values[L1OneShot+n]>.5f):extraLfoReset(n);
   outputs[source]=recent?recent->lastLfo[n]:(reset?0:lfoSignal(n,freePhase[n],n<2?freeRandom[n]:0,false,freeElapsed[n]));
  }
  if(recent){
   outputs[3]=recent->lastMotion;outputs[4]=recent->velocity;outputs[5]=modWheels[(size_t)recent->channel-1];
   outputs[6]=clamp((float)(recent->pitch-60)/48,-1,1);
   outputs[11]=recent->amp.lastOutput;outputs[12]=recent->filter.lastOutput;
  }
  return outputs;
 }
 std::array<float,lfoCount> visibleLfoPhases()const {
  const Voice* recent=nullptr;
  for(const auto& voice:voices)
   if(voice.amp.stage!=Envelope::Idle&&(!recent||voice.age>recent->age))recent=&voice;
  std::array<float,lfoCount> result{};
  for(size_t n=0;n<result.size();++n){
   const bool reset=n<2?(values[n?L2Reset:L1Reset]>.5f||values[L1OneShot+n]>.5f):extraLfoReset(n);
   const double phase=reset?(recent?recent->lfo[n]:-1.):freePhase[n];
   const bool oneShot=n<2?values[L1OneShot+n]>.5f:extraLfoOneShot(n);
   result[n]=phase<0?-1.f:(float)lfoPhase(n,phase,oneShot);
  }
  return result;
 }
 float osc(double& phase,double freq,int shape,float pw,double sr,bool clean){const double dt=std::clamp(freq/sr,.0000001,.45);float out=0;
  switch(shape){case 0:out=(float)(2*phase-1-(clean?polyBlep(phase,dt):0));break;
   case 1:{const double width=std::clamp((double)pw,dt,1-dt);out=phase<width?1.f:-1.f;if(clean){out+=(float)polyBlep(phase,dt);double t=phase-width;if(t<0)t+=1;out-=(float)polyBlep(t,dt);}break;}
   case 2:out=(float)std::sin(2*pi*phase);break;
   default:out=noise[(size_t)(phase*noise.size())%noise.size()];break;}
  phase+=dt;if(phase>=1)phase-=1;return out;
 }
 float oscillator(double& phase,double frequency,size_t index,float position,float pw,double sr,bool clean,float warp){const double start=phase;const int source=oscillatorSource[index];float output=source>=4?table.next(phase,frequency,sr,position,source-4,warp):osc(phase,frequency,source,pw,sr,clean);if(sourceFade[index]<1){double oldPhase=start;const int old=previousSource[index];const float previous=old>=4?table.next(oldPhase,frequency,sr,position,old-4,warp):osc(oldPhase,frequency,old,pw,sr,clean);output=previous+(output-previous)*sourceFade[index];}return output;}
 static float filterSignal(std::array<SVF,2>& stages,int mode,float signal,double g,double k,float stage=-1){
  const auto filtered=stages[0].tick(signal,g,k);
  if(stage>=0){
   const auto first=mode==3?filtered.notch:mode==4?filtered.band:mode==5?filtered.high:filtered.low;
   if(stage==0)return first;
   const auto filteredAgain=stages[1].tick(first,g,k);
   const auto second=mode==1||mode==3?filteredAgain.notch:mode==4?filteredAgain.band:mode==5?filteredAgain.high:filteredAgain.low;
   return stage==1?second:first+(second-first)*stage;
  }
  switch(mode){
   case 1:return stages[1].tick(filtered.low,g,k).notch;
   case 2:return stages[1].tick(filtered.low,g,k).low;
   case 3:return stages[1].tick(filtered.notch,g,k).notch;
   case 4:return stages[1].tick(filtered.band,g,k).band;
   case 5:return stages[1].tick(filtered.high,g,k).high;
   default:return filtered.low;
  }
 }
 float filterStage(size_t filter,int type)const {
  const float studio=smooth[Filter1Studio+filter];
  if(studio<1e-5f)return -1;
  const float classic=type==0?0.f:1.f;
  return classic+(smooth[Filter1Slope+filter]-classic)*studio;
 }
 void routeMixerStrip(size_t index,StereoSignal signal,MixerPaths& paths,MixerLevels& levels)const{
  const auto& strip=mixerConfig.strips[index];
  if(const float gain=strip.activeGain();gain>0)mixerAdd(levels[index],mixerBalance(signal,gain,strip.pan));
  strip.route(paths,signal);
 }
 void routeMixerFilter(MixerVoiceState& voice,size_t copy,size_t filter,MixerPaths& paths,MixerLevels& levels,
                       double cutoffCoef,double damping,float drive,int type,float mix){
  const auto input=paths[MixFilter1Path+filter];
  const float stage=filterStage(filter,type);
  StereoSignal signal{};
  for(size_t c=0;c<2;++c){
   float shaped=input[c];
   if(filter==0&&values[FilterCharacter]>.5f)
    shaped=values[FilterCharacter]<1.5f?std::tanh(shaped*drive):clamp(shaped*drive,-1,1);
   if(filter==1&&drive>1.f)shaped=std::tanh(shaped*drive);
   const float wet=filterSignal(voice.filters[copy][filter][c],type,shaped,cutoffCoef,damping,stage);
   signal[c]=std::isfinite(wet)?input[c]+(wet-input[c])*mix:0.f;
  }
  routeMixerStrip(MixF1Channel+filter,signal,paths,levels);
 }
 void recordMixerLevel(size_t channel,StereoSignal samples){
  for(size_t c=0;c<2;++c)mixerPeaks[channel][c]=std::max(mixerPeaks[channel][c],std::abs(samples[c]));
 }
 StereoSignal processMixerOutput(MixerDecimator::Outputs signals){
  MixerFxIO io;
  io.inputs={signals[MixBusAPath],signals[MixBusBPath]};
  io.returnGain={smooth[BusALevel]*mixerConfig.unmuted[0],smooth[BusBLevel]*mixerConfig.unmuted[1]};
  io.returnPan={smooth[MixBusAPan],smooth[MixBusBPan]};
  io.directAmount=mixerConfig.busToDirect;
  io.direct=signals[MixDirectPath];
  auto main=processEffects(signals[MixMainPath],&io);
  main=mixerBalance(main,smooth[MixMainLevel]*mixerConfig.unmuted[2],smooth[MixMainPan]);
  const auto direct=mixerBalance(io.direct,smooth[MixDirectLevel]*mixerConfig.unmuted[3],smooth[MixDirectPan]);
  recordMixerLevel(MixAChannel,io.returns[0]);recordMixerLevel(MixBChannel,io.returns[1]);
  recordMixerLevel(MixMainChannel,main);recordMixerLevel(MixDirectChannel,direct);
  mixerAdd(main,direct);
  for(auto& channel:main)channel=clamp(channel*master*mixerTransition,-1,1);
  return main;
 }
 std::array<float,2> next(){
  synchronise();
  for(size_t n=0;n<2;++n){const int source=waveSource(n);if(source!=oscillatorSource[n]){previousSource[n]=oscillatorSource[n];oscillatorSource[n]=source;sourceFade[n]=0;}else sourceFade[n]=std::min(1.f,sourceFade[n]+(float)(1/(.003*sampleRate)));}
  variationPitchBlend=std::max(0.f,variationPitchBlend-1.f/(float)(sampleRate*.018));
  const bool clean=values[Quality]>.5f;const int factor=clean?2:1;const double sr=sampleRate*factor;
  const float slew=parameterSlew;
  const size_t paramCount=values[MixerOn]>.5f||mixerActive?Slot0CompLow:MixerOn;
  for(size_t p=0;p<paramCount;++p)if(specs[p].step<1)smooth[p]+=slew*(values[p]-smooth[p]);else smooth[p]=values[p];
  for(size_t p=Slot0CompLow;p<L1HiRes;++p)smooth[p]+=slew*(values[p]-smooth[p]);
  for(size_t p=Filter1Studio;p<=Slot7OutTrim;++p)smooth[p]+=slew*(values[p]-smooth[p]);
  for(size_t p=Fm1NoisePitch;p<=MixNoisePitch;++p)smooth[p]+=slew*(values[p]-smooth[p]);
  for(size_t p=AmpCurve;p<=NoiseLowCut;++p)smooth[p]+=slew*(values[p]-smooth[p]);
  master+=slew*(std::pow(10.f,smooth[Volume]/20)-master);
  const bool requestMixer=values[MixerOn]>.5f;
  if(requestMixer==mixerActive)mixerTransition=std::min(1.f,mixerTransition+1.f/(float)(sampleRate*.006));
  else {
   mixerTransition=std::max(0.f,mixerTransition-1.f/(float)(sampleRate*.003));
   if(mixerTransition==0){
    mixerActive=requestMixer;mixerDecimator={};mixerConfig.update(values,smooth,1);
    history={};preMasterHistory={};classicDelay={};preMasterDelay={};dcIn={};dcOut={};tone={};
    modular.clear();fx.clear();glitch.clear();
   }
  }
  if(mixerActive)mixerConfig.update(values,smooth,slew);
  bool rackEnabled=values[FxFilter]>.5f||values[DelayOn]>.5f||values[ReverbOn]>.5f||values[GlitchOn]>.5f;
  for(size_t bank=0;bank<8;++bank){const size_t index=(size_t)Slot0Type+bank*6;rackEnabled|=values[index]>.5f&&values[index+1]>.5f;}
  struct VoiceRoute {int source,destination;float depth;};
  std::array<VoiceRoute,routeCount> voiceRoutes{};
  size_t usedVoiceRoutes=0;
  bool motionUsed=values[MotionOn]>.5f;
  std::array<bool,lfoCount-2> extraLfoUsed{};
  // Decode the matrix once per sample rather than scanning twelve rows per voice.
  for(size_t row=0;row<routeCount;++row){
   const size_t base=routeBase(row);
   const int source=routeSource(row),extra=(int)values[routeExtended(row)];
   if(source>=13)extraLfoUsed[(size_t)source-13]=true;
   const int mixerTarget=(int)values[Route0MixerTarget+row],detail=(int)values[Route0DetailTarget+row];
   const int noiseTarget=(int)values[Route0NoiseTarget+row];
   const int dest=noiseTarget>=0?32+noiseTarget:detail>=0?25+detail:mixerTarget>=0?23+mixerTarget:extra<0?(int)values[base+1]:13+extra;
   if(source==0||values[routeFxTarget(row)]>=0||(noiseTarget<0&&detail<0&&mixerTarget<0&&extra<0&&dest>=13))continue;
   voiceRoutes[usedVoiceRoutes++]={source,dest,smooth[base+2]};
   motionUsed|=source==3;
  }
  const float rackTarget=rackEnabled?1.f:0.f;
  rackBlend+=(rackTarget-rackBlend)*slew;
  if(std::abs(rackBlend-rackTarget)<1e-4f)rackBlend=rackTarget;
  std::array<float,2> sum{},preMaster{};
  MixerDecimator::Outputs mixerOutputs{};
  const float dcFactor=dcFilterFactor[clean?1:0];
  const float filter2Drive=mixerActive?std::pow(10.f,smooth[MixF2Drive]/20):1.f;
  const std::array<double,2> noisePitch{smooth[Fm1NoisePitch]==0?1:ratio(smooth[Fm1NoisePitch]),
                                      smooth[Fm2NoisePitch]==0?1:ratio(smooth[Fm2NoisePitch])};
  const double mixerNoisePitch=smooth[MixNoisePitch]==0?1:ratio(smooth[MixNoisePitch]);
  for(int subSample=0;subSample<factor;++subSample){
   std::array<float,2> bus{};
   MixerPaths mixPaths{};
   MixerLevels channelSignals{};
   const double motionRate=bpm/60./divisionBeats(values[MotionDiv]);
   motionFree+=motionRate/sr;motionFree-=std::floor(motionFree);
   std::array<double,lfoCount> rates{lfoRate(0),lfoRate(1)};
   for(size_t n=2;n<rates.size();++n)rates[n]=lfoRate((int)n);
   for(size_t n=0;n<2;++n){advanceLfo(n,freePhase[n],freeElapsed[n],rates[n],sr);if(freePhase[n]>=1){freePhase[n]-=std::floor(freePhase[n]);freeRandom[n]=rnd();}}
   for(size_t n=2;n<lfoCount;++n){advanceLfo(n,freePhase[n],freeElapsed[n],rates[n],sr);freePhase[n]-=std::floor(freePhase[n]);}
   for(auto& v:voices){if(v.amp.stage==Envelope::Idle)continue;
    std::array<float,lfoCount> lv{};for(size_t n=0;n<2;++n){const int b=n?L2Wave:L1Wave;
     const bool oneShot=values[L1OneShot+n]>.5f,reset=oneShot||values[(size_t)b+3]>.5f;
     const double phase=reset?v.lfo[n]:freePhase[n];
     lv[n]=lfoSignal(n,phase,reset?v.random[n]:freeRandom[n],oneShot,reset?v.lfoElapsed[n]:freeElapsed[n]);
     advanceLfo(n,v.lfo[n],v.lfoElapsed[n],rates[n],sr);
     if(v.lfo[n]>=1){if(oneShot)v.lfo[n]=1;else{v.lfo[n]-=std::floor(v.lfo[n]);v.random[n]=rnd();}}
    }
    for(size_t n=2;n<lfoCount;++n){
     const bool oneShot=extraLfoOneShot(n);
     if(extraLfoUsed[n-2])lv[n]=lfoSignal(n,extraLfoReset(n)?v.lfo[n]:freePhase[n],0,oneShot,extraLfoReset(n)?v.lfoElapsed[n]:freeElapsed[n]);
     advanceLfo(n,v.lfo[n],v.lfoElapsed[n],rates[n],sr);
     if(v.lfo[n]>=1)v.lfo[n]=oneShot?1:v.lfo[n]-std::floor(v.lfo[n]);
    }
    v.lastLfo=lv;
    const float a=v.amp.next(smooth[Attack],smooth[Decay],smooth[Sustain],sr,values[AmpHold],smooth[AmpCurve]),e=v.filter.next(smooth[FAttack],smooth[FDecay],smooth[FSustain],sr,values[FilterHold],smooth[FilterCurve]);
    if(values[Mode]>.5f&&values[Glide]>0&&v.glideProgress<1){
     v.glideProgress=std::min(1.,v.glideProgress+1./(std::max(.001,v.glideSeconds)*sr));v.pitch=v.glideFrom+(v.note-v.glideFrom)*v.glideProgress;
    }else{v.pitch=v.note;v.glideProgress=1;}
    if(values[Mode]>.5f){previousMonoPitch[(size_t)v.channel-1]=v.pitch;haveMonoPitch[(size_t)v.channel-1]=true;}
    if(values[Mode]>.5f&&values[Legato]>.5f)v.velocity+=(v.velocityTarget-v.velocity)*(float)(1-std::exp(-1/(.004*sr)));
    float motion=0;
    if(motionUsed){const float target=motionValue(values[MotionReset]>.5f?v.motionPhase:motionFree,values);
     const float amount=smooth[MotionSlew]<=0?1.f:(float)(1-std::exp(-1/(std::max(.00001f,smooth[MotionSlew])*sr)));
     v.motionSmooth+=amount*(target-v.motionSmooth);motion=v.motionSmooth;}
    v.lastMotion=motion;
    v.motionPhase+=motionRate/sr;v.motionPhase-=std::floor(v.motionPhase);
    double motionPitch=values[MotionOn]>.5f?motion*smooth[MotionPitch]:0;if(values[MotionQuant]>.5f)motionPitch=std::round(motionPitch);
    const auto channel=(size_t)v.channel-1;
    std::array<float,35> modulation{};
    for(size_t slot=0;slot<usedVoiceRoutes;++slot){
     const auto [source,dest,depth]=voiceRoutes[slot];float value=0;
     switch(source){case 1:value=lv[0];break;case 2:value=lv[1];break;case 13:case 14:case 15:case 16:case 17:case 18:case 19:case 20:value=lv[(size_t)source-11];break;case 3:value=motion;break;case 4:value=v.velocity;break;case 5:value=modWheels[channel];break;case 6:value=clamp((float)(v.pitch-60)/48,-1,1);break;case 11:value=a;break;case 12:value=e;break;default:if(source>=7&&source<=10)value=smooth[(size_t)Macro1+source-7];break;}
     modulation[(size_t)dest]+=value*depth;}
    const float m1=lv[0]*std::min(1.f,smooth[L1Amt]+modWheels[channel]),m2=lv[1]*smooth[L2Amt];
    const double pitch=v.pitch+bends[channel]+motionPitch+modulation[0]*24,both=values[L1Dest]<.5f?m1*12:0,one=values[L2Dest]<.5f?m2*12:0;
    const double f1=440*ratio(pitch-69+smooth[Coarse1]+heldPitchOffset[0]*variationPitchBlend+smooth[Fine1]/100+both+one+modulation[1]*24),f2=440*ratio(pitch-69+smooth[Coarse2]+heldPitchOffset[1]*variationPitchBlend+smooth[Fine2]/100+both+modulation[2]*24);
    const float pw=clamp(.5f-smooth[Pw]*.48f+(values[L1Dest]>1.5f?m1*.45f:0)+modulation[4]*.45f,.02f,.98f);
    const float mix=clamp(smooth[Mix]+((int)values[L2Dest]==1?m2*.5f:0)+modulation[11],0,1);
    const float envDepth=smooth[Env]+modulation[30]*6;
    float cutoff=smooth[Cut]*std::exp2(envDepth*e+(values[Track]>.5f?(float)(v.pitch-60)/12:0)+((int)values[L1Dest]==1?m1*5:0)+(values[MotionOn]>.5f?motion*smooth[MotionFilter]:0)+modulation[3]*5);
    cutoff=clamp(cutoff,10,(float)sr*.44f);const double g=std::tan(pi*cutoff/sr),k=2.-1.94*clamp(smooth[Res]+modulation[13],0,1);
    const float velocity=1-smooth[Velocity]+smooth[Velocity]*v.velocity;
    const float tremolo=(int)values[L2Dest]==2?1-smooth[L2Amt]*(1-lv[1])*.5f:1;
    const int copies=values[Dual]>.5f?2:1;float pair[2]{},sidePair[2]{};
    const float gain=a*velocity*tremolo*clamp(1+modulation[9],0,2)*(1-smooth[MotionAmp]*(1-motion)*.5f*(values[MotionOn]>.5f?1.f:0.f));
    const float filterDrive=values[FilterCharacter]>.5f?std::pow(10.f,clamp(smooth[FilterInput]+modulation[14]*24,0,24)/20):1.f;
    float injectedNoise=0;
    double filter2g=0,filter2k=0;
    auto& mixVoice=mixerVoices[(size_t)(&v-voices.data())];
    if(mixerActive){
     const float hz=clamp(smooth[MixF2Cut]*std::exp2(modulation[23]*5),10,(float)sr*.44f);
     filter2g=std::tan(pi*hz/sr);filter2k=2.-1.94*clamp(smooth[MixF2Res]+modulation[24],0,1);
     if(mixerConfig.strips[MixNoiseChannel].activeGain()>0){
      auto& noiseSeed=mixVoice.noiseSeed;
      noiseSeed^=noiseSeed<<13;noiseSeed^=noiseSeed>>17;noiseSeed^=noiseSeed<<5;
      const float grain=clamp(smooth[NoiseGrain]+modulation[32],0,1);
      const float drive=clamp(smooth[NoiseDrive]+modulation[33],0,1);
      const float lowCut=clamp(smooth[NoiseLowCut]+modulation[34],0,1);
      float noise=mixVoice.noise.tick((float)(noiseSeed/2147483648.-1),(int)values[MixNoiseModel],sr,smooth[MixNoiseColor],grain,mixerNoisePitch);
      if(lowCut>0){
       mixVoice.noiseLow+=std::min(.75f,(float)((90+8500*lowCut*lowCut)/sr))*(noise-mixVoice.noiseLow);
       noise-=mixVoice.noiseLow*std::min(1.f,lowCut*8);
      }
      if(drive>0){noise*=1+drive*5;noise/=1+std::abs(noise)*drive;}
      injectedNoise=noise*.5f;
     }
    }
    for(int u=0;u<copies;++u){const double detune=u?ratio(.07):1;const auto base=(size_t)u*3;
     float noiseFm=0;if((values[Fm1Source]>=2&&smooth[Fm1Amount]+modulation[5]>0)||(values[Fm2Source]>=2&&smooth[Fm2Amount]+modulation[6]>0)){v.fmSeed^=v.fmSeed<<13;v.fmSeed^=v.fmSeed>>17;v.fmSeed^=v.fmSeed<<5;noiseFm=(float)(v.fmSeed/2147483648.-1);}
     auto source=[&](float osc,int selection,size_t index){
      if(selection<2)return selection==1?osc:0.f;
      const float tone=clamp(smooth[Fm1NoiseTone+index]+modulation[15+index],0,1);
      const float balance=clamp(smooth[Fm1NoiseBlend+index]+modulation[17+index],0,1);
      const float grain=clamp(smooth[Fm1NoiseGrain+index]+modulation[19+index],0,1);
      const int bank=(int)values[Fm1NoiseColorBank+index];
      const int texture=bank?bank+5:(int)values[index?Fm2Noise:Fm1Noise];
      const auto texturePitch=modulation[25+index]==0?noisePitch[index]:ratio(clamp(smooth[Fm1NoisePitch+index]+modulation[25+index]*24,-24,24));
      const float color=fmTextures[(size_t)(&v-voices.data())][(size_t)u][index].tick(noiseFm,texture,sr,tone,grain,texturePitch);
      return selection==2?color:balance==.5f?(osc+color)*.5f:osc*(1-balance)+color*balance;
     };
     const double hz1=std::max(1.,f1*detune*(1+source(v.previousOsc2[(size_t)u],(int)values[Fm1Source],0)*clamp(smooth[Fm1Amount]+modulation[5],0,1)*4));
     auto renderOsc=[&](size_t index,double hz){
      if(values[Osc1Sample+index]>.5f){
       if(const auto* sample=oscSamples[index]){
        const double root=440*ratio(values[Osc1Root+index]-69);
        const auto stereo=v.sampleCursors[(size_t)u][index].render(*sample,hz/root*sample->rate/sr,
         clamp(smooth[Osc1Start+index]+modulation[7+index],0,1),smooth[Osc1End+index],
         values[Osc1Loop+index]>.5f,values[Osc1Reverse+index]>.5f,values[Osc1SampleHq+index]>.5f,values[Osc1LoopFade+index]);
        return std::array<float,2>{(stereo[0]+stereo[1])*.5f,(stereo[0]-stereo[1])*.5f};
       }
       return std::array<float,2>{};
      }
      const auto warp=clamp(smooth[Wt1Warp+index]+modulation[21+index],-1,1);
      const auto position=clamp(smooth[index?Wt2Pos:Wt1Pos]+modulation[7+index],0,1);
      if(values[Osc1DrawOn+index]>.5f)return StereoSignal{tickDrawn(index,v.phase[base+index],hz,sr,position,warp),0};
      return StereoSignal{oscillator(v.phase[base+index],hz,index,position,pw,sr,clean,warp),0.f};
     };
     const auto first=renderOsc(0,hz1);const float x=first[0];
     const double hz2=std::max(1.,f2*detune*(1+x*smooth[Fm]*4+source(x,(int)values[Fm2Source],1)*clamp(smooth[Fm2Amount]+modulation[6],0,1)*4));
     const auto second=renderOsc(1,hz2);const float y=second[0];v.previousOsc2[(size_t)u]=y;
     const float z=smooth[Sub]>.00001f?osc(v.phase[base+2],f1*.5*detune,(int)values[SubWave],pw,sr,clean):0;
     float extraSignal=0;
     const float auxGain=clamp(smooth[ExtraLevel]+modulation[27],0,1);
     if(auxGain>.000001f){double& phase=v.phase[(size_t)6+u];const double frequency=440*ratio(pitch-69+smooth[ExtraTune]+modulation[12]*24)*detune;
      const int shape=(int)values[ExtraOscShape];
      float extra;
      const auto position=clamp(values[ExtraOscPosition]+modulation[31],0,1);
      if(values[Osc3DrawOn]>.5f)extra=tickDrawn(2,phase,frequency,sr,position,0);
      else if(shape==3)extra=table.next(phase,frequency,sr,position,3);
      else if(shape==1||shape==2)extra=osc(phase,frequency,shape-1,pw,sr,clean);
      else {extra=values[ExtraWave]<.5f?(float)std::sin(2*pi*phase):(float)(1-4*std::abs(phase-.5));phase+=std::clamp(frequency/sr,.0000001,.45);phase-=std::floor(phase);}
      extraSignal=extra*auxGain;}
     if(mixerActive){
      MixerPaths voicePaths{};
      const float left=gain*(copies==1?1.f:u==0?.56f:.24f);
      const float right=gain*(copies==1?1.f:u==0?.24f:.56f);
      const float pan=clamp(modulation[10],-1,1);
      auto stereo=[&](float mid,float side,float level){
       return mixerBalance({(mid+side)*left,(mid-side)*right},level,pan);
      };
      if(values[Ring]>.5f){
       routeMixerStrip(MixOsc1Channel,stereo(x*y,first[1]*y,1-mix),voicePaths,channelSignals);
       routeMixerStrip(MixOsc2Channel,stereo(x*y,second[1]*x,mix),voicePaths,channelSignals);
      }else{
       routeMixerStrip(MixOsc1Channel,stereo(x,first[1],1-mix),voicePaths,channelSignals);
       routeMixerStrip(MixOsc2Channel,stereo(y,second[1],mix),voicePaths,channelSignals);
      }
      routeMixerStrip(MixSubChannel,stereo(z,0,smooth[Sub]),voicePaths,channelSignals);
      routeMixerStrip(MixAuxChannel,stereo(extraSignal,0,1),voicePaths,channelSignals);
      routeMixerStrip(MixNoiseChannel,stereo(injectedNoise,0,1),voicePaths,channelSignals);
      routeMixerFilter(mixVoice,(size_t)u,0,voicePaths,channelSignals,g,k,filterDrive,(int)values[Filter],smooth[MixF1Wet]);
      const auto drive=modulation[29]==0?filter2Drive:std::pow(10.f,clamp(smooth[MixF2Drive]+modulation[29]*24,0,24)/20);
      routeMixerFilter(mixVoice,(size_t)u,1,voicePaths,channelSignals,filter2g,filter2k,drive,
                       (int)values[MixF2Mode],clamp(smooth[MixF2Wet]+modulation[28],0,1));
      for(size_t lane=0;lane<4;++lane)mixerAdd(mixPaths[lane],voicePaths[lane]);
      continue;
     }
     float signal=(values[Ring]>.5f?x*y:x*(1-mix)+y*mix)+z*smooth[Sub];
     signal+=extraSignal;
     if(values[FilterCharacter]>.5f){const float input=signal*filterDrive;signal=values[FilterCharacter]<1.5f?std::tanh(input):clamp(input,-1,1);}
     const auto filterType=(int)values[Filter];
     const auto stage=filterStage(0,filterType);
     const float out=filterSignal(v.filters[(size_t)u],filterType,signal,g,k,stage)*gain;
     pair[u]=std::isfinite(out)?out:0;
     if(values[Osc1Sample]>.5f||values[Osc2Sample]>.5f){
      const float side=values[Ring]>.5f?first[1]*y+second[1]*x:first[1]*(1-mix)+second[1]*mix;
      const float filtered=filterSignal(v.sampleSideFilters[(size_t)u],filterType,side,g,k,stage)*gain;
      sidePair[u]=std::isfinite(filtered)?filtered:0;
     }
    }
    const float left=copies==2?(pair[0]*.7f+pair[1]*.3f)*.8f:pair[0],right=copies==2?(pair[0]*.3f+pair[1]*.7f)*.8f:pair[0];
    const float side=copies==2?(sidePair[0]+sidePair[1])*.4f:sidePair[0];
    bus[0]+=(left+side)*(1-std::max(0.f,clamp(modulation[10],-1,1)));bus[1]+=(right-side)*(1+std::min(0.f,clamp(modulation[10],-1,1)));
   }
   if(mixerActive){
    if(values[Dist]>.5f){
     const float gain=std::pow(10.f,smooth[Drive]/20);
     const float coefficient=(float)(1-std::exp(-2*pi*(250+smooth[Tone]*15000)/sr));
     for(size_t c=0;c<2;++c){
      tone[c]+=coefficient*(std::tanh(mixPaths[MixMainPath][c]*gain)-tone[c]);
      mixPaths[MixMainPath][c]=tone[c];
     }
    }
    for(size_t channel=0;channel<7;++channel)recordMixerLevel(channel,channelSignals[channel]);
    const auto processed=mixerDecimator.push(mixPaths,fir,dcFactor,clean,subSample==0);
    if(subSample==0)mixerOutputs=processed;
    continue;
   }
   for(size_t c=0;c<2;++c){float out=bus[c];
    if(values[Dist]>.5f){const float shaped=std::tanh(out*std::pow(10.f,smooth[Drive]/20));const float coeff=(float)(1-std::exp(-2*pi*(250+smooth[Tone]*15000)/sr));tone[c]+=coeff*(shaped-tone[c]);out=tone[c];}
    const float dc=out-dcIn[c]+dcFactor*dcOut[c];dcIn[c]=out;dcOut[c]=dc;out=std::isfinite(dc)?dc*master:0;
    // Master protection does not colour signals below full scale.
    out=clamp(out,-1,1);
    const float pre=std::isfinite(dc)?clamp(dc,-64,64):0;
    if(clean){
     history[c][historyHead]=out;preMasterHistory[c][historyHead]=pre;
     if(subSample==0){
      double filtered=0,rawFiltered=0;
      for(size_t tap=0;tap<65;++tap){const size_t n=(historyHead+65-tap)%65;filtered+=fir[tap]*history[c][n];if(rackBlend>0)rawFiltered+=fir[tap]*preMasterHistory[c][n];}
      sum[c]=(float)filtered;preMaster[c]=(float)rawFiltered;
     }
    }else{
     sum[c]=classicDelay[c][classicHead];classicDelay[c][classicHead]=out;
     preMaster[c]=preMasterDelay[c][classicHead];preMasterDelay[c][classicHead]=pre;
    }
   }
   if(clean)historyHead=(historyHead+1)%65;else classicHead=(classicHead+1)%16;
  }
  if(mixerActive)return processMixerOutput(mixerOutputs);
  if(mixerTransition<1)for(auto& channel:sum)channel*=mixerTransition;
  if(rackBlend==0)return processEffects(sum);
  const auto wet=processEffects(preMaster);
  for(size_t c=0;c<2;++c)sum[c]=clamp(sum[c]+(wet[c]*master*mixerTransition-sum[c])*rackBlend,-1,1);
  return sum;
 }
 std::array<float,2> processExternal(std::array<float,2> input){
  const float slew=parameterSlew;
  for(size_t p=0;p<MixerOn;++p)if(specs[p].step<1)smooth[p]+=slew*(values[p]-smooth[p]);else smooth[p]=values[p];
  for(size_t p=Slot0CompLow;p<L1HiRes;++p)smooth[p]+=slew*(values[p]-smooth[p]);
  for(size_t p=Slot0OutTrim;p<=Slot7OutTrim;++p)smooth[p]+=slew*(values[p]-smooth[p]);
  for(size_t n=0;n<2;++n){
   advanceLfo(n,freePhase[n],freeElapsed[n],lfoRate((int)n),sampleRate);
   if(freePhase[n]>=1){freePhase[n]-=std::floor(freePhase[n]);freeRandom[n]=rnd();}
  }
  for(size_t n=2;n<lfoCount;++n){advanceLfo(n,freePhase[n],freeElapsed[n],lfoRate((int)n),sampleRate);freePhase[n]-=std::floor(freePhase[n]);}
  return processEffects(input);
 }
 std::array<float,2> processEffects(std::array<float,2> sum,MixerFxIO* mixer=nullptr){
  std::array<float,8> fxMod{};FxSlotModulation slotMod{};
  const Voice* recent=nullptr;
  for(size_t slot=0;slot<routeCount;++slot){const size_t index=routeBase(slot);const int source=routeSource(slot),dest=(int)values[index+1],instance=(int)values[routeFxTarget(slot)];if(source==0||(instance<0&&(dest<13||values[routeExtended(slot)]>=0||values[Route0MixerTarget+slot]>=0||values[Route0DetailTarget+slot]>=0||values[Route0NoiseTarget+slot]>=0)))continue;
   if(!recent){
    recent=&voices[0];
    for(const auto& voice:voices)if(voice.age>recent->age)recent=&voice;
   }
   float value=0;
   switch(source){case 1:case 2:{const auto n=(size_t)(source-1);
    const bool oneShot=values[L1OneShot+n]>.5f;
    const bool notePhase=recent->age>0&&(oneShot||(values[L1HiRes+n]>.5f&&values[n?L2Reset:L1Reset]>.5f));
    value=lfoSignal(n,notePhase?recent->lfo[n]:freePhase[n],notePhase?recent->random[n]:freeRandom[n],oneShot&&notePhase,notePhase?recent->lfoElapsed[n]:freeElapsed[n]);
    break;}case 13:case 14:case 15:case 16:case 17:case 18:case 19:case 20:{const auto n=(size_t)(source-11);const bool reset=recent->age>0&&extraLfoReset(n);value=lfoSignal(n,reset?recent->lfo[n]:freePhase[n],0,reset&&extraLfoOneShot(n),reset?recent->lfoElapsed[n]:freeElapsed[n]);break;}case 3:value=motionValue(glitchPhase,values);break;case 4:value=recent->velocity;break;case 5:value=modWheels[(size_t)recent->channel-1];break;case 6:value=clamp((float)(recent->pitch-60)/48,-1,1);break;case 11:value=recent->amp.lastOutput;break;case 12:value=recent->filter.lastOutput;break;default:if(source>=7&&source<=10)value=smooth[(size_t)Macro1+source-7];break;}
   if(instance>=0&&instance<72)slotMod[(size_t)instance/9][(size_t)instance%9]+=value*smooth[index+2];else fxMod[(size_t)dest-13]+=value*smooth[index+2];}
  auto output=fx.tick(sum,values,smooth,bpm);
  output=modular.tick(output,values,smooth,bpm,glitchPhase,fxMod,slotMod,mixer);
  output=glitch.tick(output,values,smooth,bpm,glitchPhase);
  glitchPhase+=bpm/60./divisionBeats(values[MotionDiv])/sampleRate;glitchPhase-=std::floor(glitchPhase);return output;
 }
 int active()const{int n=0;for(auto& v:voices)if(v.amp.stage!=Envelope::Idle)++n;return n;}
};
}

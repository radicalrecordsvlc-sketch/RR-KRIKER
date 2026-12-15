#pragma once
#include "FxRack.h"
#include "Glitch.h"
#include "AdvancedFx.h"
#include "Mixer.h"
namespace sting {
class ExternalImpulse {
public:
 virtual ~ExternalImpulse()=default;
 virtual void reset()=0;
 virtual std::array<float,2> process(std::array<float,2>)=0;
};
using FxSlotModulation=std::array<std::array<float,9>,8>;
class ModularRack {
 struct Unit {
  ExternalImpulse* external=nullptr;float impulseFade=0;
  FxRack space;Glitch glitch;AdvancedFx advanced;Values config=defaults();
  std::array<std::vector<float>,2> buffer;
  std::array<float,2> low{},feedback{};
  std::array<std::array<float,12>,2> apX{},apY{};
  size_t head=0,written=0;double sr=48000,phase=0,holdPhase=0,glitchCycle=0;std::array<double,2> pitchPhase{};std::array<float,2> held{};int type=0,algorithm=0;float algorithmWet=1,duckEnvelope=0;
  void prepare(double rate){sr=rate;space.prepare(sr);glitch.prepare(sr);advanced.prepare(sr);for(auto& b:buffer)b.assign((size_t)(sr*.3)+4,0);clear();}
  void clear(){space.clear();glitch.clear();advanced.clear();head=written=0;phase=holdPhase=glitchCycle=0;pitchPhase={};low={};feedback={};apX={};apY={};held={};duckEnvelope=0;impulseFade=0;if(external)external->reset();}
  float read(size_t c,double samples)const{if(samples>=written)return 0;double pos=head-std::clamp(samples,1.,(double)buffer[c].size()-2);if(pos<0)pos+=buffer[c].size();const size_t a=(size_t)pos,b=(a+1)%buffer[c].size();return buffer[c][a]+(float)(pos-a)*(buffer[c][b]-buffer[c][a]);}
  // Radical Dimension's feed-forward taps form a side signal. The Hyper pair
  // adds independent pitch motion at two delay lengths, also in the side path.
  std::array<float,2> hyperDimension(std::array<float,2> input,const std::array<float,8>& p){
   const float mid=(input[0]+input[1])*.5f,side=(input[0]-input[1])*.5f;
   if(advanced.update())for(auto& filter:advanced.filters[0])filter.set(1,40*std::pow(100.f,p[2]),.7071f,0,sr);
   auto& filters=advanced.filters[0];
   buffer[0][head]=filters[1].tick(filters[0].tick(mid));
   const double size=.5+p[3],motion=std::sin(2*fxPi*phase)*p[4],rate=.03+p[0]*7;
   holdPhase+=rate*1.371/sr;holdPhase-=std::floor(holdPhase);
   const double other=std::sin(2*fxPi*holdPhase)*p[4];
   auto tap=[&](double ms){return read(size_t{0},sr*.001*size*ms);};
   const float dimension=.36f*(tap(7.1+.8*motion)-tap(11.3-.6*motion))+.22f*(tap(17.9-.7*motion)-tap(23.3+.5*motion));
   const float hyper=.5f*(tap(13.1+2.3*motion)-tap(18.9+2.4*other));
   const float cleanSide=filters[2].tick(side),generated=filters[3].tick(dimension*p[6]+hyper*p[5]);
   const float wide=side+(cleanSide+generated-side)*p[1]*2;
   const float gain=std::pow(10.f,(p[7]-.5f)*24/20);
   return {(mid+wide)*gain,(mid-wide)*gain};
  }
  std::array<float,2> utility(std::array<float,2> input,const std::array<float,8>& p){
   if(advanced.update()){
    advanced.tone(20*std::pow(100.f,p[2]),1000*std::pow(20.f,p[3]));
    advanced.filters[0][0].set(1,35*std::pow(20.f,p[5]),.7071f,0,sr);
   }
   for(size_t c=0;c<2;++c){
    const int polarity=(int)std::round(p[6]*3);
    if(polarity==3||polarity==(int)c+1)input[c]=-input[c];
    if(p[2]>.001f||p[3]<.999f)input[c]=advanced.toneSample(input[c],c);
   }
   const float mid=(input[0]+input[1])*.5f,side=(input[0]-input[1])*.5f;
   const float highSide=advanced.filters[0][0].tick(side),wide=(side+(highSide-side)*p[4])*p[0]*2;
   const float pan=p[1]*2-1,gain=std::pow(10.f,(p[7]-.5f)*24/20);
   return {(mid+wide)*(1-std::max(0.f,pan))*gain,(mid-wide)*(1+std::min(0.f,pan))*gain};
  }
  // Sparse stereo FIR built from original reflection patterns. Every tap is
  // feed-forward, so it remains stable even under drastic automation.
  std::array<std::array<float,24>,2> impulseTime{},impulseGain{};
  std::array<float,2> convolve(std::array<float,2> input,const std::array<float,8>& p){
   if(advanced.update()){
    const float decay=.15f+.85f*p[2],attack=p[4]*.4f,extent=.008f+p[0]*.185f,predelay=p[3]*.085f;
    for(size_t c=0;c<2;++c){
     float sum=0;
     for(size_t tap=0;tap<24;++tap){
      const unsigned key=(unsigned)(tap+1)*2654435761u+(unsigned)(c+1)*2246822519u+(unsigned)algorithm*3266489917u;
      const float jitter=(float)((key>>16)&255u)/255.f;
      const float t=((float)tap+jitter*.9f)/24.f;
      const float spread=algorithm==1?std::sqrt(t):algorithm==2?t*t:algorithm==3?.6f*t+.4f*t*t:t;
      impulseTime[c][tap]=(float)(sr*(predelay+extent*spread));
      const float envelope=std::exp(-t*4/decay)*(attack>0?std::min(1.f,(t+.02f)/attack):1.f);
      impulseGain[c][tap]=(key&32u?-1.f:1.f)*envelope;sum+=std::abs(impulseGain[c][tap]);
     }
     for(auto& coefficient:impulseGain[c])coefficient/=std::max(1.f,sum)*.7f;
    }
    advanced.tone(20+380*p[5]*p[5],600+19000*p[1]*p[1]);
   }
   std::array<float,2> wet{};
   for(size_t c=0;c<2;++c){
    if(impulseFade<1)for(size_t tap=0;tap<24;++tap)wet[c]+=read(c,impulseTime[c][tap])*impulseGain[c][tap];
   }
   if(external&&algorithm==4){
    if(p[3]>.0001f)for(size_t c=0;c<2;++c)input[c]=read(c,sr*p[3]*.085);
    const auto custom=external->process(input);
    impulseFade=std::min(1.f,impulseFade+(float)(1/(sr*.005)));
    for(size_t c=0;c<2;++c)wet[c]+=(custom[c]-wet[c])*impulseFade;
   }
   for(size_t c=0;c<2;++c)wet[c]=advanced.toneSample(wet[c],c);
   const float mid=(wet[0]+wet[1])*.5f,side=(wet[0]-wet[1])*p[6],gain=std::pow(10.f,(p[7]-.5f)*24/20);
   return {(mid+side)*gain,(mid-side)*gain};
  }
  std::array<float,2> tick(std::array<float,2> input,int nextType,const std::array<float,8>& p,float mix,const Values& values,double bpm,int requestedAlgorithm,size_t bank,float compLow,float compHigh){
   requestedAlgorithm=std::clamp(requestedAlgorithm,0,nextType==19?4:3);
   if(nextType!=type){clear();type=nextType;algorithm=requestedAlgorithm;algorithmWet=1;}if(type==0)return input;
   const float modeSlew=(float)(1/(.005*sr));
   if(algorithm!=requestedAlgorithm){algorithmWet=std::max(0.f,algorithmWet-modeSlew);if(algorithmWet==0){clear();algorithm=requestedAlgorithm;}}else algorithmWet=std::min(1.f,algorithmWet+modeSlew);
   mix*=algorithmWet;
   auto wet=input;const float p1=p[0],p2=p[1],p3=p[2];phase+=(.03+p1*7)/sr;phase-=std::floor(phase);const float outputGain=std::pow(10.f,(p[7]-.5f)*24/20);
   config[FxFilter]=config[DelayOn]=config[ReverbOn]=0;
   if(type==1){if(advanced.update())for(size_t c=0;c<2;++c){const float frequency=100*std::pow(200.f,p2)*std::exp2((c?1:-1)*(p[6]-.5f)*.5f),q=.7071f+p[3]*10;const int kind=(int)std::round(p[4]*3);advanced.filters[c][0].set(kind,frequency,q,0,sr);advanced.filters[c][1].set(kind,frequency,q,0,sr);advanced.filters[c][2].set(1,20*std::pow(100.f,p1),.7071f,0,sr);}for(size_t c=0;c<2;++c){float x=std::tanh(input[c]*std::pow(10.f,p3*24/20));x=advanced.filters[c][0].tick(x);if(p[5]>=.5f)x=advanced.filters[c][1].tick(x);wet[c]=advanced.filters[c][2].tick(x)*outputGain;}}
   else if(type==2){SpaceControls settings;settings.delayRightRatio=.5f+p[3];settings.feedbackHighPass=20*std::pow(100.f,p[4]);settings.feedbackLowPass=300+17000*p3*p3;settings.saturation=std::pow(10.f,p[6]*24/20);settings.pingPong=algorithm!=1;if(algorithm==2){const float level=std::max(std::abs(input[0]),std::abs(input[1]));duckEnvelope+=(level-duckEnvelope)*(level>duckEnvelope?.02f:.0001f);settings.wetScale=1/(1+duckEnvelope*10);}if(algorithm==3){settings.delayRightRatio+=.007f*std::sin(phase*2*fxPi);settings.saturation*=1.6f;}config[DelayOn]=1;config[DelayDiv]=std::round(p1*11);config[DelayFeedback]=p2*.85f;config[DelayMix]=1;wet=space.tick(input,config,config,bpm,&settings);for(size_t c=0;c<2;++c)wet[c]-=input[c];const float mid=(wet[0]+wet[1])*.5f,side=(wet[0]-wet[1])*p[5];wet={(mid+side)*outputGain,(mid-side)*outputGain};}
   else if(type==3){SpaceControls settings;settings.algorithm=algorithm;settings.diffusion=.1f+p[7]*.75f;settings.decaySeconds=.2f+19.8f*p1*p1;config[ReverbOn]=1;config[ReverbSize]=p1;config[ReverbDamp]=algorithm==3?.6f+p2*.4f:p2;config[ReverbMix]=1;auto delayed=input;for(size_t c=0;c<2;++c)if(p[3]>.0001f)delayed[c]=read(c,p[3]*sr*.2);wet=space.tick(delayed,config,config,bpm,&settings);if(advanced.update())advanced.tone(20*std::pow(100.f,p[4]),1000*std::pow(20.f,p[5]));for(size_t c=0;c<2;++c)wet[c]=advanced.toneSample(wet[c]-delayed[c]+p[6]*(read(c,sr*(.012+c*.009))*.4f+read(c,sr*(.031+c*.007))*.2f),c);const float mid=(wet[0]+wet[1])*.5f,side=(wet[0]-wet[1])*p3;wet={mid+side,mid-side};}
   else if(type==4){if(advanced.update())advanced.tone(20*std::pow(100.f,p[3]),1000*std::pow(20.f,p[4]));const float gain=std::pow(10.f,p1*36/20),coefficient=(float)(1-std::exp(-2*fxPi*(200+18000*p2*p2)/sr));for(size_t c=0;c<2;++c){const float x=input[c]*gain+(p[5]-.5f)*2,shaped=p3<.333f?std::tanh(x):p3<.667f?std::clamp(x,-1.f,1.f):(float)(2/fxPi*std::asin(std::sin(x))),rectified=shaped+(std::abs(shaped)-shaped)*p[6];low[c]+=coefficient*(rectified-low[c]);wet[c]=advanced.toneSample(advanced.dc(low[c],c),c)*outputGain;}}
   else if(type==5||type==6){if(advanced.update())advanced.tone(10,500*std::pow(40.f,p[6]));const int voices=1+(int)std::round(p[5]*3);for(size_t c=0;c<2;++c){float sum=0;for(int voice=0;voice<voices;++voice){const double lfo=std::sin(2*fxPi*(phase+c*p[4]*.5+voice/(double)voices));const double base=type==5?.004+p[3]*.03:.0002+p[3]*.008,depth=type==5?p2*.012:p2*.004;sum+=read(c,std::max(1.,sr*(base+depth*lfo)));}wet[c]=advanced.toneSample(sum/voices,c);buffer[c][head]=std::tanh(input[c]+feedback[c]*p3*.85f);feedback[c]=wet[c];wet[c]=(input[c]+wet[c])*.70710678f*outputGain;}}
   else if(type==7){const int stages=2+2*(int)std::round(p[4]*5);for(size_t c=0;c<2;++c){const float lfo=(float)std::sin(2*fxPi*(phase+c*p[5]*.5)),frequency=80*std::pow(80.f,p[3])*std::exp2(lfo*p2*3),g=(float)std::tan(fxPi*std::clamp(frequency,10.f,(float)sr*.44f)/sr),a=(1-g)/(1+g),sign=p[6]<.5f?1.f:-1.f;float x=std::tanh(input[c]+feedback[c]*p3*.85f*sign);for(int stage=0;stage<stages;++stage){const size_t s=(size_t)stage;const float y=-a*x+apX[c][s]+a*apY[c][s];apX[c][s]=x;apY[c][s]=y;x=y;}feedback[c]=x;wet[c]=(x+input[c])*.5f*outputGain;}}
   else if(type==8){if(advanced.update())advanced.tone(20*std::pow(100.f,p[5]),1000*std::pow(20.f,p[6]));const float levels=std::pow(2.f,2+std::round(p1*14)),jitter=1+advanced.random()*p[4]*.5f;holdPhase+=std::clamp((200+p2*p2*(sr-200))*jitter/sr,0.,1.);const bool sample=holdPhase>=1;if(sample)holdPhase-=1;for(size_t c=0;c<2;++c){if(sample){const float dither=(advanced.random()+advanced.random())*p[3]/levels;held[c]=std::round(std::clamp(input[c]*(1+p3*7)+dither,-1.f,1.f)*levels)/levels;}wet[c]=advanced.toneSample(held[c],c)*outputGain;}}
   else if(type==9){if(advanced.update())advanced.tone(20*std::pow(100.f,p[5]),1000*std::pow(20.f,p[6]));const double window=(.035+p2*.125)*sr;for(size_t c=0;c<2;++c){const double semitones=(p1-.5)*48+(c?(p[3]-.5):(.5-p[3])),ratio=std::exp2(semitones/12);pitchPhase[c]+=(1-ratio)/window;pitchPhase[c]-=std::floor(pitchPhase[c]);const double one=std::fmod(pitchPhase[c]+c*p[4]*.5,1.),other=std::fmod(one+.5,1.);const float weight=(float)(.5-.5*std::cos(one*2*fxPi));wet[c]=std::abs(semitones)<.001?input[c]:read(c,8+one*window)*weight+read(c,8+other*window)*(1-weight);wet[c]=advanced.toneSample(wet[c],c);buffer[c][head]=std::tanh(input[c]+wet[c]*p3*.65f);wet[c]*=outputGain;}}
   else if(type==10){config[GlitchOn]=1;config[GlitchMode]=std::round(p1*3);config[GlitchDiv]=std::round(p2*11);config[GlitchThreshold]=p3*2-1;config[GlitchMix]=1;config[MotionShape]=values[MotionShape];config[MotionSwing]=values[MotionSwing];config[MotionPhase]=p[6];const size_t pattern=algorithm==1?(size_t)Slot0DrawStep0+bank*21:(size_t)Step0;for(int i=0;i<16;++i)config[(size_t)Step0+i]=values[pattern+i];wet=glitch.tick(input,config,config,bpm,glitchCycle,.001f+p[3]*.049f,.001f+p[4]*.099f);glitchCycle+=bpm/60./divisionBeats(std::round(p[5]*11))/sr;glitchCycle-=std::floor(glitchCycle);if(advanced.update())advanced.tone(10,250*std::pow(80.f,p[7]));for(size_t c=0;c<2;++c)wet[c]=advanced.toneSample(wet[c],c);}
   else if(type==11)wet=advanced.compress(input,p,algorithm,compLow,compHigh);
   else if(type==12){holdPhase+=10*std::pow(1000.,p1)/sr;holdPhase-=std::floor(holdPhase);if(advanced.update())advanced.tone(20*std::pow(100.f,p[4]),1000*std::pow(20.f,p[5]));for(size_t c=0;c<2;++c){const double t=std::fmod(holdPhase+c*p2*.5,1.);const int shape=(int)std::round(p[3]*2);float modulator=shape==0?(float)std::sin(2*fxPi*t):shape==1?(float)(1-4*std::abs(t-.5)):(t<.5?1.f:-1.f);modulator+=(.5f*(modulator+1)-modulator)*p[6];wet[c]=advanced.toneSample(advanced.dc(std::tanh(input[c]*modulator*(1+p3*8)),c),c)*outputGain;}}
   else if(type==13)wet=advanced.equalizer(input,p,algorithm);
   else if(type==14)wet=advanced.frequencyShift(input,p);
   else if(type==15)wet=advanced.resonator(input,p);
   else if(type==16)wet=advanced.multiband(input,p);
   else if(type==17)wet=hyperDimension(input,p);
   else if(type==18)wet=utility(input,p);
   else if(type==19)wet=convolve(input,p);
   if(type!=5&&type!=6&&type!=9&&type!=17)for(size_t c=0;c<2;++c)buffer[c][head]=input[c];if(++head==buffer[0].size())head=0;written=std::min(written+1,buffer[0].size());
   for(size_t c=0;c<2;++c){const float x=input[c]+(wet[c]-input[c])*mix;wet[c]=std::isfinite(x)?std::clamp(x,-64.f,64.f):0;}return wet;
  }
 };
 std::array<Unit,8> units;std::array<float,8> wet{};std::array<double,8> drawPhase{};double sr=48000;
 std::array<StereoSignal,8> slotPeaks{};
 std::array<StereoSignal,8> slotInputPeaks{};
public:
 std::array<StereoSignal,8> consumeSlotPeaks(){const auto peaks=slotPeaks;slotPeaks={};return peaks;}
 std::array<StereoSignal,8> consumeSlotInputPeaks(){const auto peaks=slotInputPeaks;slotInputPeaks={};return peaks;}
 std::array<float,3> consumeGainReduction(size_t bank){
  auto& unit=units[bank];const auto out=unit.type==11?unit.advanced.meterPeak:std::array<float,3>{};unit.advanced.meterPeak={};return out;
 }
 void setImpulse(size_t bank,ExternalImpulse* impulse){if(units[bank].external!=impulse){units[bank].external=impulse;units[bank].impulseFade=0;}}
 void prepare(double rate){sr=rate;for(auto& u:units)u.prepare(sr);wet={};drawPhase={};}
 void clear(){for(auto& u:units)u.clear();wet={};drawPhase={};slotPeaks={};slotInputPeaks={};}
 std::array<float,2> tick(std::array<float,2> x,const Values& p,const Values& smooth,double bpm,double phase,const std::array<float,8>& fxMod={},const FxSlotModulation& slotMod={},MixerFxIO* mixer=nullptr){
  (void)phase;
  const float slew=(float)(1-std::exp(-1/(sr*.005)));
  std::array<size_t,8> order{};
  std::array<int,8> lanes{},types{};
  unsigned visited=0;
  for(size_t position=0;position<order.size();++position){
   size_t i=(size_t)std::clamp((int)p[(size_t)RackOrder0+position],0,7);
   if(visited&(1u<<i))for(i=0;i<8&&(visited&(1u<<i));++i){}
   visited|=1u<<i;order[position]=i;types[i]=(int)p[(size_t)Slot0Type+i*6];
  }
  for(size_t i=0;i<lanes.size();++i){
   const int lane=std::clamp((int)p[(size_t)Slot0Lane+i],0,26);
   if(lane<3){lanes[i]=lane;continue;}
   const int owner=(lane-3)/3,band=(lane-3)%3;
   if(types[i]<20&&types[owner]>=20&&(band<2||types[owner]==21))lanes[i]=lane;
  }
  auto record=[&](size_t i,StereoSignal x){
   for(size_t c=0;c<2;++c)slotPeaks[i][c]=std::max(slotPeaks[i][c],std::abs(x[c]));
   return x;
  };
  auto recordInput=[&](size_t i,const StereoSignal& x){
   for(size_t c=0;c<2;++c)slotInputPeaks[i][c]=std::max(slotInputPeaks[i][c],std::abs(x[c]));
  };
  auto output=[&](size_t i,StereoSignal result){
   const float db=smooth[Slot0OutTrim+i];
   if(std::abs(db)>.0001f){
    const float gain=std::pow(10.f,wet[i]*db/20);
    for(auto& c:result)c*=gain;
   }
   return record(i,result);
  };
  auto processEffect=[&](size_t i,std::array<float,2> x){
   const size_t base=(size_t)Slot0Type+i*6;const int type=(int)p[base];const float target=type&&p[base+1]>.5f?1.f:0.f;wet[i]+=slew*(target-wet[i]);if(std::abs(wet[i]-target)<1e-4f)wet[i]=target;
   if(type)recordInput(i,x);
   if((type==0&&units[i].type==0)||(wet[i]==0&&target==0)){if(units[i].type!=0){units[i].clear();units[i].type=0;}return type?record(i,x):x;}
   std::array<float,8> controls{};for(size_t n=0;n<3;++n)controls[n]=std::clamp(smooth[base+2+n]+slotMod[i][n]*.5f,0.f,1.f);for(size_t n=0;n<5;++n)controls[3+n]=std::clamp(smooth[(size_t)Slot0P4+i*5+n]+slotMod[i][3+n]*.5f,0.f,1.f);float mix=std::clamp(smooth[base+5]+slotMod[i][8]*.5f,0.f,1.f);
   if(type==1)controls[1]=std::clamp(controls[1]+fxMod[0]*.5f,0.f,1.f);if(type==2)mix=std::clamp(mix+fxMod[1],0.f,1.f);if(type==3)mix=std::clamp(mix+fxMod[2],0.f,1.f);if(type==10)mix=std::clamp(mix+fxMod[3],0.f,1.f);
   if(type==9)controls[0]=std::clamp(controls[0]+fxMod[4]*.5f,0.f,1.f);if(type==5||type==6||type==7||type==12)controls[0]=std::clamp(controls[0]+fxMod[5]*.5f,0.f,1.f);if(type==4)controls[0]=std::clamp(controls[0]+fxMod[6],0.f,1.f);if(type==8||type==12)controls[2]=std::clamp(controls[2]+fxMod[6],0.f,1.f);if(type==2)controls[1]=std::clamp(controls[1]+fxMod[7],0.f,1.f);if(type==5||type==6||type==9)controls[2]=std::clamp(controls[2]+fxMod[7],0.f,1.f);
   // Preserve curves stored by earlier V2 builds; new modulation is assigned in
   // Synth's matrix, and effect cards contain no separate drawing editor.
   const size_t draw=(size_t)Slot0DrawOn+i*21;if(p[draw]>.5f&&!(type==10&&p[(size_t)Slot0Algorithm+i]==1)){const float value=patternValue(drawPhase[i],p,draw+5,p[draw+4],0)*smooth[draw+2]*.5f;const int dest=(int)p[draw+1];if(dest<3)controls[(size_t)dest]=std::clamp(controls[(size_t)dest]+value,0.f,1.f);else mix=std::clamp(mix+value,0.f,1.f);drawPhase[i]+=bpm/60./divisionBeats(p[draw+3])/sr;drawPhase[i]-=std::floor(drawPhase[i]);}
   const int processingType=type?type:units[i].type;if(type&&type!=units[i].type)wet[i]=0;x=units[i].tick(x,processingType,controls,mix*wet[i],p,bpm,(int)p[(size_t)Slot0Algorithm+i],i,smooth[Slot0CompLow+i*2],smooth[Slot0CompHigh+i*2]);
   return output(i,x);
  };
  auto splitter=[&](size_t i,std::array<float,2> x){
   const int type=types[i],activeBands=type==21?3:2;
   recordInput(i,x);
   const size_t base=Slot0Type+i*6,extra=Slot0P4+i*5;
   const float target=p[base+1]>.5f?1.f:0.f;
   wet[i]+=slew*(target-wet[i]);if(std::abs(wet[i]-target)<1e-4f)wet[i]=target;
   auto& unit=units[i];
   if(unit.type!=type){unit.clear();unit.type=type;}
   if(wet[i]<=0)return record(i,x);
   auto control=[&](size_t index){const size_t indexInState=index<3?base+2+index:extra+index-3;return std::clamp(smooth[indexInState]+slotMod[i][index]*.5f,0.f,1.f);};
   const float mix=wet[i]*std::clamp(smooth[base+5]+slotMod[i][8]*.5f,0.f,1.f);
   std::array<std::array<float,2>,3> bands{};
   if(type==22){
    const float mid=(x[0]+x[1])*.5f,side=(x[0]-x[1])*.5f;
    bands[0]={mid,mid};bands[1]={side,-side};
   }else{
    const float hz=40*std::pow(150.f,control(0)),upper=std::max(hz*1.1f,200*std::pow(90.f,control(1)));
    const auto alpha=[&](float f){return (float)(1-std::exp(-2*fxPi*std::min(f,(float)sr*.44f)/sr));};
    const float a=alpha(hz),b=alpha(upper);
    for(size_t c=0;c<2;++c){
     auto& s=unit.advanced.cross[c];s[0]+=a*(x[c]-s[0]);s[1]+=a*(s[0]-s[1]);
     bands[0][c]=s[1];
     if(type==21){s[2]+=b*(x[c]-s[2]);s[3]+=b*(s[2]-s[3]);bands[1][c]=s[3]-s[1];bands[2][c]=x[c]-s[3];}
     else bands[1][c]=x[c]-s[1];
    }
   }
   std::array<float,2> result=x;
   const int solo=std::clamp((int)p[(size_t)Slot0Algorithm+i],0,activeBands);
   for(int band=0;band<activeBands;++band){
    const int lane=3+(int)i*3+band;
    auto sample=bands[band];for(size_t child:order)if(lanes[child]==lane)sample=processEffect(child,sample);
    if(type==22){const float coherent=(sample[0]+(band==0?sample[1]:-sample[1]))*.5f;sample={coherent,band==0?coherent:-coherent};}
    const float gain=(solo!=0&&solo!=band+1)?0:control(2+band)*2;
    for(size_t c=0;c<2;++c)result[c]+=(sample[c]*gain-bands[band][c])*mix;
   }
   return output(i,result);
  };
  const auto input=x;
  // Parallel branches return their processed difference. Unity/bypassed lanes
  // reconstruct the original signal, even with both sends at full level.
  for(int bus=1;bus<=2;++bus){
   auto branch=mixer?mixer->inputs[(size_t)bus-1]:input;
   for(size_t i:order)if(lanes[i]==bus)branch=types[i]>=20?splitter(i,branch):processEffect(i,branch);
   if(mixer){
    const auto index=(size_t)bus-1;
    branch=mixerBalance(branch,mixer->returnGain[index],mixer->returnPan[index]);
    mixer->returns[index]=branch;
    mixerAdd(mixer->direct,branch,mixer->directAmount[index]);
    mixerAdd(x,branch,1-mixer->directAmount[index]);
    continue;
   }
   const float level=smooth[(size_t)BusALevel+bus-1];
   for(size_t c=0;c<2;++c)x[c]+=(branch[c]-input[c])*level;
  }
  for(size_t i:order)if(lanes[i]==0)x=types[i]>=20?splitter(i,x):processEffect(i,x);
  return x;
 }
};
}

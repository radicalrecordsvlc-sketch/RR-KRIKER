#include "Plugin.h"
#include "BinaryData.h"
#include "FactoryPresets.h"
namespace {
juce::AudioProcessorValueTreeState::ParameterLayout layout(){juce::AudioProcessorValueTreeState::ParameterLayout l;
 for(const auto& s:sting::specs){const juce::ParameterID id{s.id,1};
  if(s.choices[0]){auto options=juce::StringArray::fromTokens(s.choices,"|","");
   if(options.size()==2&&s.max==1)l.add(std::make_unique<juce::AudioParameterBool>(id,s.name,s.def>.5f));
   else l.add(std::make_unique<juce::AudioParameterChoice>(id,s.name,options,(int)s.def));
  }else l.add(std::make_unique<juce::AudioParameterFloat>(id,s.name,juce::NormalisableRange<float>{s.min,s.max,s.step,s.skew},s.def));
 }return l;
}
}
StingProcessor::StingProcessor():AudioProcessor([]{
 auto buses=BusesProperties().withOutput("Output",juce::AudioChannelSet::stereo(),true);
 if constexpr(fxEdition)buses=buses.withInput("Input",juce::AudioChannelSet::stereo(),true);
 return buses;
}()),state(*this,nullptr,stateName,layout()){
 for(size_t i=0;i<sting::Count;++i)raw[i]=state.getRawParameterValue(sting::specs[i].id);
}
bool StingProcessor::isBusesLayoutSupported(const BusesLayout& l)const{
 const auto output=l.getMainOutputChannelSet();
 if(output!=juce::AudioChannelSet::stereo()&&output!=juce::AudioChannelSet::mono())return false;
 return fxEdition?l.getMainInputChannelSet()==output:l.getMainInputChannelSet().isDisabled();
}
double StingProcessor::getTailLengthSeconds()const{auto value=[this](sting::Param p){const auto* pointer=raw[(size_t)p];return pointer?pointer->load():sting::specs[(size_t)p].def;};
 auto delayTail=[&](float division,float feedback){const double seconds=std::clamp(60./std::max(20.,tempo.load())*sting::divisionBeats(division),.001,8.);return seconds*(feedback>.001f?1+std::ceil(std::log(1e-5)/std::log(std::min(.85f,feedback))):1);};double tail=fxEdition?0:10;
 if(value(sting::DelayOn)>.5f)tail+=delayTail(value(sting::DelayDiv),value(sting::DelayFeedback));if(value(sting::ReverbOn)>.5f)tail+=20;if(value(sting::GlitchOn)>.5f)tail=std::max(tail,360.);
 bool feedbackMod=false;for(size_t slot=0;slot<sting::routeCount;++slot){const size_t base=sting::routeBase(slot);feedbackMod|=value((sting::Param)base)>0&&value((sting::Param)(base+1))==20&&value((sting::Param)(base+2))!=0;}
 for(int slot=0;slot<8;++slot){const int base=(int)sting::Slot0Type+slot*6;if(value((sting::Param)(base+1))<.5f)continue;const int type=(int)value((sting::Param)base);if(type==2){const int draw=(int)sting::Slot0DrawOn+slot*21;const bool drawn=value((sting::Param)draw)>.5f&&value((sting::Param)(draw+1))==1;tail+=delayTail(value((sting::Param)(base+2))*11,feedbackMod||drawn?.85f:value((sting::Param)(base+3))*.85f);}else if(type==3)tail+=20;else if(type==10)tail=std::max(tail,360.);else if(type==5||type==6||type==7||type==9||type==14)tail+=3;else if(type==15)tail+=10;else if(type==17)tail+=.05;else if(type==19)tail+=4.2;}
 return tail;
}
void StingProcessor::prepareToPlay(double sr,int){randomMailbox.consume(randomPlan,randomRevision);randomRuntime.reset();randomGeneration=0;randomBeat=expectedBeat=0;lastRandomCycle=INT64_MIN;wasPlaying=false;for(size_t i=0;i<sting::Count;++i)engine.values[i]=raw[i]->load();lastCompleteBase=engine.values;heardVariation=variationRevision.load();lastOutput={};variationOffset={};variationFadeLeft=0;for(size_t i=0;i<8;++i)engine.modular.setImpulse(i,nullptr);impulses.prepare(sr);impulses.updateAudio(engine.modular);if constexpr(!fxEdition)samples.updateAudio(engine);engine.prepare(sr);setLatencySamples(fxEdition?0:16);keyboard.reset();peak=0;activeVoices=0;scopeWrite=0;scopeDivider=0;for(auto& x:scope)x=0;}
void StingProcessor::midi(const juce::MidiMessage& m){if(m.isNoteOn()||m.isController()||m.isPitchWheel())++midiActivity;if(m.isNoteOn()){if(randomPlan.autoMode==1){randomRuntime.trigger(randomPlan,engine.values,randomRuntime.generation);randomGeneration=randomRuntime.generation;}engine.noteOn(m.getChannel(),m.getNoteNumber(),m.getFloatVelocity());}
 else if(m.isNoteOff())engine.noteOff(m.getChannel(),m.getNoteNumber());else if(m.isController())engine.controller(m.getChannel(),m.getControllerNumber(),m.getControllerValue());
 else if(m.isPitchWheel())engine.pitchWheel(m.getChannel(),m.getPitchWheelValue());}
void StingProcessor::processBlock(juce::AudioBuffer<float>& buffer,juce::MidiBuffer& messages){juce::ScopedNoDenormals noDenormals;impulses.updateAudio(engine.modular);if constexpr(!fxEdition){samples.updateAudio(engine);buffer.clear();}
 sting::Values base=lastCompleteBase;
 const auto revision=variationRevision.load(std::memory_order_acquire);
 if(!(revision&1)){
  for(size_t i=0;i<sting::Count;++i)base[i]=raw[i]->load();
  if(revision==variationRevision.load(std::memory_order_acquire))lastCompleteBase=base;
  else base=lastCompleteBase;
 }
 bool softenVariation=!(revision&1)&&revision!=heardVariation&&revision==variationRevision.load(std::memory_order_acquire);
 if(softenVariation&&buffer.getNumSamples()>0){heardVariation=revision;engine.transitionPitch(base);}
 const int variationFadeLength=std::max(1,(int)(engine.sampleRate*.012));
 if(randomMailbox.consume(randomPlan,randomRevision)){randomRuntime.reset();randomGeneration=0;lastRandomCycle=INT64_MIN;}
 randomRuntime.setBase(base,engine.values);
 if constexpr(!fxEdition)engine.updateDrawnWaves();
 engine.synchronise();
 if(const auto restart=lfoRestarts.exchange(0,std::memory_order_relaxed))for(size_t n=0;n<sting::lfoCount;++n)if(restart&(1u<<n))engine.restartLfo(n);
 bool playing=true,hasPosition=false;double beat=randomBeat;
 if(auto* ph=getPlayHead())if(auto pos=ph->getPosition()){playing=pos->getIsPlaying();if(auto bpm=pos->getBpm())if(std::isfinite(*bpm)&&*bpm>0)tempo=*bpm;if(auto ppq=pos->getPpqPosition())if(std::isfinite(*ppq)){beat=*ppq;hasPosition=true;}}
 if(hasPosition&&playing&&(!wasPlaying||std::abs(beat-expectedBeat)>.001)){randomRuntime.reset();randomRuntime.setBase(base,engine.values);lastRandomCycle=INT64_MIN;}
 wasPlaying=playing;engine.bpm=tempo.load();const double beatStep=engine.bpm/(60*engine.sampleRate);
 if(panicRequested.exchange(false)){engine.panic();randomRuntime.reset();randomRuntime.setBase(base,engine.values);randomGeneration=0;lastRandomCycle=INT64_MIN;}
 if constexpr(!fxEdition)keyboard.processNextMidiBuffer(messages,0,buffer.getNumSamples(),true);else messages.clear();
 auto it=messages.cbegin();const auto end=messages.cend();float p=0,pl=0,pr=0;
 for(int n=0;n<buffer.getNumSamples();++n){if(randomPlan.autoMode==2&&playing){const auto cycle=(int64_t)std::floor((beat+n*beatStep)/sting::divisionBeats((float)randomPlan.division)+1e-10);if(cycle!=lastRandomCycle){randomRuntime.trigger(randomPlan,engine.values,(uint32_t)cycle);randomGeneration=randomRuntime.generation;lastRandomCycle=cycle;}}while(it!=end&&(*it).samplePosition<=n){midi((*it).getMessage());++it;}
  std::array<float,2> out;
  if constexpr(fxEdition){const float left=buffer.getSample(0,n),right=buffer.getNumChannels()>1?buffer.getSample(1,n):left;out=engine.processExternal({left,right});}
  else {
   out=engine.next();
   if(softenVariation){
    for(size_t c=0;c<2;++c)variationOffset[c]=lastOutput[c]-out[c];
    variationFadeLeft=variationFadeLength;
    softenVariation=false;
   }
   if(variationFadeLeft>0){
    const float weight=(float)variationFadeLeft--/(float)variationFadeLength;
    for(size_t c=0;c<2;++c)out[c]+=variationOffset[c]*weight*weight;
   }
   lastOutput=out;
  }
 if(buffer.getNumChannels()==1)buffer.setSample(0,n,(out[0]+out[1])*.5f);
  else{buffer.setSample(0,n,out[0]);buffer.setSample(1,n,out[1]);}
  pl=std::max(pl,std::abs(out[0]));pr=std::max(pr,std::abs(out[1]));p=std::max(pl,pr);if(++scopeDivider>=8){scopeDivider=0;scope[scopeWrite++%scope.size()].store((out[0]+out[1])*.5f,std::memory_order_relaxed);}
 }
 const float meterDecay=(float)std::exp(-buffer.getNumSamples()/(engine.sampleRate*.25));
 const auto rackSignals=engine.modular.consumeSlotPeaks();
 const auto rackInputs=engine.modular.consumeSlotInputPeaks();
 const auto phases=engine.visibleLfoPhases();
 const auto activeModulation=engine.visibleModulation();
 for(size_t i=0;i<activeModulation.size();++i)modulationLevels[i].store(activeModulation[i],std::memory_order_relaxed);
 for(size_t i=0;i<phases.size();++i)lfoPositions[i].store(phases[i],std::memory_order_relaxed);
 for(size_t slot=0;slot<rackSignals.size();++slot)for(size_t c=0;c<2;++c){
  auto& level=rackLevels[slot][c];
  level.store(std::max(rackSignals[slot][c],level.load(std::memory_order_relaxed)*meterDecay),std::memory_order_relaxed);
  auto& input=rackInputLevels[slot][c];
  input.store(std::max(rackInputs[slot][c],input.load(std::memory_order_relaxed)*meterDecay),std::memory_order_relaxed);
 }
 if constexpr(!fxEdition){
  const auto levels=engine.consumeMixerPeaks();
  for(size_t channel=0;channel<levels.size();++channel)for(size_t c=0;c<2;++c){
   auto& level=mixerMeters[channel][c];
   level.store(std::max(levels[channel][c],level.load(std::memory_order_relaxed)*meterDecay),std::memory_order_relaxed);
  }
 }
 for(size_t slot=0;slot<8;++slot){const auto reduction=engine.modular.consumeGainReduction(slot);for(size_t band=0;band<3;++band){auto& meter=rackReduction[slot][band];meter.store(std::max(reduction[band],meter.load(std::memory_order_relaxed)*meterDecay),std::memory_order_relaxed);}}
 randomBeat=expectedBeat=beat+(playing?buffer.getNumSamples()*beatStep:0);scopeHead.store(scopeWrite,std::memory_order_release);peak=std::max(p,peak.load()*.9f);peakL=std::max(pl,peakL.load()*.9f);peakR=std::max(pr,peakR.load()*.9f);activeVoices=engine.active();messages.clear();
}
juce::String StingProcessor::getRandomSettings()const{const juce::ScopedLock lock(randomSettingsLock);return randomSettingsText;}
bool StingProcessor::setRandomSettings(const juce::String& text){if(text.length()>262144)return false;const auto input=juce::JSON::parse(text);if(!input.isObject())return false;sting::RandomPlan plan;
 auto number=[](const juce::var& value,float fallback){const float f=(float)value;return (value.isInt()||value.isInt64()||value.isDouble())&&std::isfinite(f)?f:fallback;};
 const bool newstyle=input.getProperty("mode","newstyle").toString()=="newstyle";
 plan.seed=(uint32_t)(juce::int64)input.getProperty("seed",12345);plan.amount=std::clamp(number(input.getProperty("amount",.35f),.35f),0.f,1.f);plan.keepGesture=(bool)input.getProperty("keepGesture",!newstyle);plan.explore=input.getProperty("mode","variation").toString()=="explore";plan.autoMode=std::clamp((int)input.getProperty("autoMode",0),0,2);plan.division=std::clamp((int)input.getProperty("division",5),0,11);
 auto* clean=new juce::DynamicObject();clean->setProperty("seed",(juce::int64)plan.seed);clean->setProperty("amount",plan.amount);clean->setProperty("keepGesture",plan.keepGesture);clean->setProperty("mode",newstyle?"newstyle":(plan.explore?"explore":"variation"));clean->setProperty("autoMode",plan.autoMode);clean->setProperty("division",plan.division);auto* targets=new juce::DynamicObject();const auto requested=input.getProperty("targets",juce::var{});
 for(size_t i=0;i<sting::Count;++i){if(!sting::randomEligible(i))continue;const auto& spec=sting::specs[i];auto& r=plan.rules[i];const auto item=requested.getProperty(spec.id,juce::var{});if(item.isObject()){r.enabled=(bool)item.getProperty("enabled",false);r.locked=(bool)item.getProperty("locked",false);r.min=std::clamp(number(item.getProperty("min",spec.min),spec.min),spec.min,spec.max);r.max=std::clamp(number(item.getProperty("max",spec.max),spec.max),r.min,spec.max);r.amount=std::clamp(number(item.getProperty("amount",1),1),0.f,1.f);}auto* rule=new juce::DynamicObject();rule->setProperty("enabled",r.enabled);rule->setProperty("locked",r.locked);rule->setProperty("min",r.min);rule->setProperty("max",r.max);rule->setProperty("amount",r.amount);targets->setProperty(spec.id,juce::var(rule));}
 const juce::var cleanTargets(targets);if(requested.isObject()||!newstyle)clean->setProperty("targets",cleanTargets);juce::Array<juce::var> favorites;if(auto* array=input.getProperty("favorites",juce::var{}).getArray()){for(int n=0;n<std::min(8,array->size());++n){const auto& f=array->getReference(n);auto* item=new juce::DynamicObject();item->setProperty("name",f.getProperty("name","Variante").toString().substring(0,32));auto* values=new juce::DynamicObject();const auto source=f.getProperty("values",juce::var{});for(size_t i=0;i<sting::Count;++i)if(sting::randomEligible(i)&&source.hasProperty(sting::specs[i].id)){const auto& s=sting::specs[i];values->setProperty(s.id,std::clamp(number(source.getProperty(s.id,s.def),s.def),s.min,s.max));}item->setProperty("values",juce::var(values));favorites.add(juce::var(item));}}
 clean->setProperty("favorites",favorites);const juce::var sanitized(clean);{const juce::ScopedLock lock(randomSettingsLock);randomSettingsText=juce::JSON::toString(sanitized,true);if(!(plan==publishedRandomPlan)){publishedRandomPlan=plan;randomMailbox.publish(plan);}}return true;
}
bool StingProcessor::parameter(const juce::String& id,const juce::var& value){auto* p=state.getParameter(id);if(!p)return false;
 const auto action=value.toString();if(action=="begin"){p->beginChangeGesture();return true;}if(action=="end"){p->endChangeGesture();return true;}
 if(!value.isInt()&&!value.isInt64()&&!value.isDouble()&&!value.isBool())return false;
 const float f=(float)value;if(!std::isfinite(f))return false;p->setValueNotifyingHost(p->convertTo0to1(f));patch=-1;return true;
}
bool StingProcessor::applySynthVariation(const juce::var& values){
 const auto* data=values.getDynamicObject();
 if(!data||fxEdition)return false;
 const auto& properties=data->getProperties();
 for(const auto& item:properties){
  size_t index=0;
  while(index<sting::Count&&item.name.toString()!=sting::specs[index].id)++index;
  const auto& value=item.value;
  if(index==sting::Count||!sting::randomEligible(index)||(!value.isInt()&&!value.isDouble())||!std::isfinite((float)value))return false;
 }
 variationRevision.fetch_add(1,std::memory_order_acq_rel);
 for(const auto& item:properties){
  const auto id=item.name.toString();
  parameter(id,"begin");
  parameter(id,item.value);
  parameter(id,"end");
 }
 variationRevision.fetch_add(1,std::memory_order_release);
 return true;
}
void StingProcessor::init(){if constexpr(!fxEdition)samples.clear();setRandomSettings("{}");keyboard.allNotesOff(0);panicRequested=true;for(size_t i=0;i<sting::Count;++i){auto* p=state.getParameter(sting::specs[i].id);p->beginChangeGesture();p->setValueNotifyingHost(p->getDefaultValue());p->endChangeGesture();}patch=0;}
void StingProcessor::preset(int index){init();auto set=[&](sting::Param id,float v){auto* p=state.getParameter(sting::specs[(size_t)id].id);p->beginChangeGesture();p->setValueNotifyingHost(p->convertTo0to1(v));p->endChangeGesture();};
 if(index>=11&&index<sting::factoryCount){using namespace sting;
  set(Mode,1);set(Legato,1);set(Glide,.09f);set(Wave1,1);set(Wave2,0);set(Mix,.4f);set(Coarse1,12);set(Coarse2,12);set(Fine2,7);set(Cut,7200);set(Res,.28f);set(Dist,1);set(Drive,10);set(MotionDiv,3);set(MotionOn,1);set(MotionPitch,12);set(MotionFilter,1);set(MotionShape,2);
  auto fx=[&](int slot,int type,float p1,float p2,float p3,float mix){const auto extras=sting::fxExtraDefaults(type);for(int j=0;j<5;++j)set((Param)((int)Slot0P4+slot*5+j),extras[(size_t)j]);const auto base=(int)Slot0Type+slot*6;set((Param)base,(float)type);set((Param)(base+2),p1);set((Param)(base+3),p2);set((Param)(base+4),p3);set((Param)(base+5),mix);};
  fx(0,5,.12f,.4f,.12f,.2f); // gentle width for the basic bounce lead
  if(index==12){set(Quality,1);set(Wt1,1);set(Wt2,1);set(Wt1Pos,.65f);set(Wt2Pos,.8f);set(Fm2Source,1);set(Fm2Amount,.16f);set(Fm1Source,2);set(Fm1Amount,.025f);set(MotionPitch,24);set(MotionShape,0);set(MotionDiv,2);fx(0,4,.2f,.7f,0,.4f);fx(1,2,7.f/11,.3f,.6f,.18f);set(Route0Source,3);set(Route0Dest,19);set(Route0Amount,.06f);}
  if(index==13){set(MotionDiv,2);set(MotionPitch,7);fx(0,10,0,1,.5f,.85f);fx(1,4,.15f,.7f,0,.3f);fx(2,3,.35f,.55f,.5f,.12f);}
  if(index==14){set(MotionDiv,2);set(MotionPitch,-12);set(MotionShape,1);fx(0,9,.375f,.45f,0,.25f);fx(1,10,1.f/3,7.f/11,.5f,.8f);fx(2,3,.4f,.6f,.6f,.15f);set(Route0Source,3);set(Route0Dest,17);set(Route0Amount,.18f);}
  if(index==15){set(Quality,1);set(Wt1,1);set(Wt2,1);set(Wt1Pos,.7f);set(Wt2Pos,.9f);set(Mix,1);set(Fm2Source,3);set(Fm2Amount,.18f);set(MotionPitch,19);set(MotionSwing,.4f);set(MotionFilter,3);set(ExtraLevel,.25f);fx(0,12,.3f,.6f,.12f,.35f);fx(1,3,.45f,.55f,.75f,.2f);set(Route0Source,7);set(Route0Dest,1);set(Route0Amount,.5f);set(Route1Source,8);set(Route1Dest,7);set(Route1Amount,.5f);}
  patch=index;return;}
 if(index>=8&&index<11){const auto& imported=sting::newstylePresets[(size_t)index-8];for(size_t i=0;i<sting::Count;++i)set((sting::Param)i,imported[i]);patch=index;return;}
 using namespace sting;switch(index){case 1:set(Mix,.5f);set(Fine2,12);set(Filter,2);set(Cut,1700);set(Res,.4f);set(Env,3);set(FDecay,.17f);set(FSustain,.1f);set(Sustain,.6f);set(Release,.08f);set(Dist,1);set(Drive,14);set(Sub,.25f);break;
 case 2:set(Wave1,1);set(Wave2,1);set(Mix,.48f);set(Coarse2,12);set(Fine2,-8);set(Pw,.65f);set(Dual,1);set(Cut,6300);set(Res,.2f);set(Dist,1);set(Drive,10);set(Release,.2f);break;
 case 3:set(Wave1,2);set(Wave2,2);set(Coarse1,12);set(Mix,1);set(Fm,.32f);set(Cut,15000);set(Decay,.3f);set(Sustain,.1f);set(Release,.15f);set(Dist,1);set(Drive,7);break;
 case 4:set(Wave1,1);set(Coarse1,-12);set(Sub,.55f);set(SubWave,1);set(Filter,2);set(Cut,480);set(Res,.45f);set(Env,4);set(FDecay,.22f);set(FSustain,0);set(Mode,1);set(Glide,.04f);set(Dist,1);set(Drive,12);break;
 case 5:set(Mix,.5f);set(Coarse2,7);set(Ring,1);set(Cut,7500);set(Filter,4);set(Res,.25f);set(Dist,1);set(Drive,13);break;
 case 6:set(Mix,.4f);set(Dual,1);set(Fine2,9);set(Cut,1800);set(Env,2);set(FAttack,.8f);set(Attack,.65f);set(Release,1.8f);set(FRelease,1.8f);set(L1Dest,1);set(L1Amt,.16f);set(L1Rate,.35f);break;
 case 7:set(Wave1,1);set(Mix,.4f);set(L1Dest,2);set(L1Amt,.7f);set(L1Sync,1);set(L1Div,7);set(L2Dest,2);set(L2Wave,1);set(L2Amt,.75f);set(L2Sync,1);set(L2Div,9);set(Cut,8500);break;default:break;}patch=index;
}
void StingProcessor::getStateInformation(juce::MemoryBlock& b){auto tree=state.copyState();impulses.save(tree);if constexpr(!fxEdition)samples.save(tree);tree.setProperty("synthRandomSettings",getRandomSettings(),nullptr);tree.setProperty("schema",12,nullptr);tree.setProperty("patch",patch.load(),nullptr);tree.setProperty("editorScale",editorScale.load(),nullptr);tree.setProperty("editorScaleSet",editorScaleSet.load(),nullptr);copyXmlToBinary(*tree.createXml(),b);}
void StingProcessor::setStateInformation(const void* data,int bytes){if(auto xml=getXmlFromBinary(data,bytes))if(xml->hasTagName(state.state.getType())||(!fxEdition&&xml->hasTagName("RadicalSting"))){
 auto tree=juce::ValueTree::fromXml(*xml);juce::ValueTree normalized(state.state.getType());normalized.copyPropertiesAndChildrenFrom(tree,nullptr);tree=normalized;for(size_t i=0;i<sting::Count;++i){auto child=tree.getChildWithProperty("id",sting::specs[i].id);const auto& s=sting::specs[i];
  if(!child.isValid()){
   child=juce::ValueTree("PARAM");child.setProperty("id",s.id,nullptr);
   float fallback=s.def;
   if(i>=sting::Slot0P4&&i<=sting::Slot7P8){
    const size_t offset=i-sting::Slot0P4,bank=offset/5;
    const auto type=tree.getChildWithProperty("id",sting::specs[sting::Slot0Type+bank*6].id);
    fallback=sting::fxExtraDefaults((int)type.getProperty("value",0))[offset%5];
   }
   child.setProperty("value",fallback,nullptr);tree.addChild(child,-1,nullptr);
  }const float v=(float)child.getProperty("value",s.def);child.setProperty("value",std::isfinite(v)?juce::jlimit(s.min,s.max,v):s.def,nullptr);}
 impulses.restore(tree);if constexpr(!fxEdition)samples.restore(tree);
 if(auto assets=tree.getChildWithName("OscSamples");assets.isValid())tree.removeChild(assets,nullptr);if(auto ir=tree.getChildWithName("UserImpulses");ir.isValid())tree.removeChild(ir,nullptr);
 setRandomSettings(tree.getProperty("synthRandomSettings","{}").toString());state.replaceState(tree);patch=juce::jlimit(-1,sting::factoryCount-1,(int)tree.getProperty("patch",-1));const double scale=(double)tree.getProperty("editorScale",.8);editorScale=std::isfinite(scale)?juce::jlimit(.7,1.5,scale):.8;editorScaleSet=(bool)tree.getProperty("editorScaleSet",false);panicRequested=true;}}
juce::var StingProcessor::snapshot(bool includeSchema,int knownSampleRevision)const{auto* obj=new juce::DynamicObject();juce::Array<juce::var> schema;
 for(size_t i=0;i<sting::Count;++i){const auto& s=sting::specs[i];obj->setProperty(s.id,raw[i]->load());
  if(includeSchema){auto* p=new juce::DynamicObject();p->setProperty("id",s.id);p->setProperty("name",s.name);p->setProperty("min",s.min);p->setProperty("max",s.max);p->setProperty("def",s.def);p->setProperty("step",s.step);p->setProperty("skew",s.skew);p->setProperty("choices",s.choices);p->setProperty("unit",s.unit);schema.add(juce::var(p));}}
 juce::Array<juce::var> gainReduction,slotLevels;
 for(const auto& row:rackLevels){juce::Array<juce::var> stereo;for(const auto& level:row)stereo.add(level.load(std::memory_order_relaxed));slotLevels.add(stereo);}
 obj->setProperty("slotLevels",slotLevels);
 juce::Array<juce::var> inputLevels;
 for(const auto& row:rackInputLevels){
  juce::Array<juce::var> stereo;
  for(const auto& level:row)stereo.add(level.load(std::memory_order_relaxed));
  inputLevels.add(stereo);
 }
 obj->setProperty("slotInputLevels",inputLevels);
 juce::Array<juce::var> phases;
 for(const auto& phase:lfoPositions)phases.add(phase.load(std::memory_order_relaxed));
 obj->setProperty("lfoPositions",phases);
 juce::Array<juce::var> modulation;
 for(const auto& level:modulationLevels)modulation.add(level.load(std::memory_order_relaxed));
 obj->setProperty("modulationLevels",modulation);
 for(const auto& row:rackReduction){juce::Array<juce::var> bands;for(const auto& band:row)bands.add(band.load(std::memory_order_relaxed));gainReduction.add(bands);}
 if constexpr(!fxEdition){
  juce::Array<juce::var> levels;for(const auto& channel:mixerMeters){
   juce::Array<juce::var> stereo;for(const auto& level:channel)stereo.add(level.load(std::memory_order_relaxed));
   levels.add(stereo);
  }
  obj->setProperty("mixerMeters",levels);
 }
 obj->setProperty("gainReduction",gainReduction);obj->setProperty("irNames",impulses.labels());
 if constexpr(!fxEdition){const auto sampleInfo=samples.ui(knownSampleRevision);if(!sampleInfo.isVoid())obj->setProperty("samples",sampleInfo);}
 if(includeSchema)obj->setProperty("schema",schema);
 obj->setProperty("fxEdition",fxEdition);obj->setProperty("peak",peak.load());obj->setProperty("voices",activeVoices.load());obj->setProperty("tempo",tempo.load());obj->setProperty("patch",patch.load());
 obj->setProperty("peakL",peakL.load());obj->setProperty("peakR",peakR.load());obj->setProperty("midiActivity",(int)midiActivity.load());
 obj->setProperty("randomSettings",getRandomSettings());obj->setProperty("randomGeneration",(int)randomGeneration.load());
 juce::Array<juce::var> samples;const auto head=scopeHead.load(std::memory_order_acquire);for(size_t i=0;i<scope.size();++i)samples.add(scope[(head+i)%scope.size()].load(std::memory_order_relaxed));obj->setProperty("scope",samples);return obj;
}
class StingBrowser final:public juce::WebBrowserComponent {
public:explicit StingBrowser(const Options& o):WebBrowserComponent(o){}
 bool pageAboutToLoad(const juce::String& url)override{return url.startsWith(getResourceProviderRoot())||url=="about:blank";}
};
class StingEditor final:public juce::AudioProcessorEditor,private juce::Timer {
 StingProcessor& p;std::unique_ptr<StingBrowser> web;std::unique_ptr<juce::FileChooser> chooser;
 std::unique_ptr<juce::PropertiesFile> preferences;bool ready=false;
 double maximumScale()const{auto* display=juce::Desktop::getInstance().getDisplays().getDisplayForRect(getScreenBounds());if(!display)display=juce::Desktop::getInstance().getDisplays().getPrimaryDisplay();return display?juce::jlimit(.7,1.5,std::min((display->userArea.getWidth()-40)/1360.,(display->userArea.getHeight()-100)/960.)):1.;}
 void setScale(double scale){if(!std::isfinite(scale))return;scale=std::clamp(scale,.7,maximumScale());setSize(juce::roundToInt(1360*scale),juce::roundToInt(960*scale));}
 juce::var sizeState()const{auto* o=new juce::DynamicObject();o->setProperty("scale",getWidth()/1360.);o->setProperty("maximum",maximumScale());return o;}
 void commitSize(){if(!ready)return;p.editorScale=getWidth()/1360.;p.editorScaleSet=true;preferences->setValue("editorScale",p.editorScale.load());preferences->saveIfNeeded();p.updateHostDisplay(juce::AudioProcessor::ChangeDetails{}.withNonParameterStateChanged(true));}
 void timerCallback()override{stopTimer();commitSize();}
 juce::var fileAction(const juce::Array<juce::var>& args){if(chooser)return false;const bool save=args.size()&&args[0].toString()=="save";
  const juce::String extension=StingProcessor::presetExtension;
  chooser=std::make_unique<juce::FileChooser>(save?"Guardar preset":"Cargar preset",juce::File::getSpecialLocation(juce::File::userDocumentsDirectory).getChildFile(juce::String(StingProcessor::productName)+"."+extension),"*."+extension+(StingProcessor::fxEdition?"":";*.stingpreset"));
  auto safe=juce::Component::SafePointer<StingEditor>(this);
  chooser->launchAsync(save?(juce::FileBrowserComponent::saveMode|juce::FileBrowserComponent::canSelectFiles|juce::FileBrowserComponent::warnAboutOverwriting):(juce::FileBrowserComponent::openMode|juce::FileBrowserComponent::canSelectFiles),[safe,save](const juce::FileChooser& f){if(!safe)return;auto file=f.getResult();if(file!=juce::File{}){
    if(save){juce::MemoryBlock b;safe->p.getStateInformation(b);if(!file.withFileExtension(StingProcessor::presetExtension).replaceWithData(b.getData(),b.getSize()))juce::AlertWindow::showMessageBoxAsync(juce::AlertWindow::WarningIcon,"Preset","No se pudo guardar el preset.");}
    else{juce::MemoryBlock b;if(file.getSize()<128*1024*1024&&file.loadFileAsData(b))safe->p.setStateInformation(b.getData(),(int)b.getSize());}}
   juce::MessageManager::callAsync([safe]{if(safe)safe->chooser.reset();});});return true;
 }
 juce::var pickImpulse(int slot){
  if(chooser||slot<0||slot>=8)return false;
  chooser=std::make_unique<juce::FileChooser>("Cargar impulso mono o estéreo (hasta 4 segundos)",juce::File{},"*.wav;*.aif;*.aiff;*.flac");
  auto safe=juce::Component::SafePointer<StingEditor>(this);
  chooser->launchAsync(juce::FileBrowserComponent::openMode|juce::FileBrowserComponent::canSelectFiles,[safe,slot](const juce::FileChooser& f){
   if(!safe)return;const auto file=f.getResult();
   if(file!=juce::File{}){
    if(safe->p.impulses.load((size_t)slot,file)){
     safe->p.parameter("slot"+juce::String(slot)+"Algorithm",4);
     safe->p.updateHostDisplay(juce::AudioProcessor::ChangeDetails{}.withNonParameterStateChanged(true));
    }
    else juce::AlertWindow::showMessageBoxAsync(juce::AlertWindow::WarningIcon,"Convolve","Usa un impulso WAV, AIFF o FLAC mono o estéreo de hasta 4 segundos.");
   }
   juce::MessageManager::callAsync([safe]{if(safe)safe->chooser.reset();});
  });return true;
 }
 juce::var pickSample(int slot){
  if(chooser||slot<0||slot>=2||StingProcessor::fxEdition)return false;
  chooser=std::make_unique<juce::FileChooser>("Cargar muestra para OSC "+juce::String(slot+1),juce::File{},"*.wav;*.aif;*.aiff;*.flac");
  auto safe=juce::Component::SafePointer<StingEditor>(this);
  chooser->launchAsync(juce::FileBrowserComponent::openMode|juce::FileBrowserComponent::canSelectFiles,[safe,slot](const juce::FileChooser& f){
   if(!safe)return;const auto file=f.getResult();
   if(file!=juce::File{}){
    if(safe->p.samples.load((size_t)slot,file)){
     safe->p.parameter("osc"+juce::String(slot+1)+"Sample",1);
     safe->p.updateHostDisplay(juce::AudioProcessor::ChangeDetails{}.withNonParameterStateChanged(true));
    }else juce::AlertWindow::showMessageBoxAsync(juce::AlertWindow::WarningIcon,"Sample","Usa WAV, AIFF o FLAC mono o estéreo de hasta 12 segundos y 12 MiB.");
   }
   juce::MessageManager::callAsync([safe]{if(safe)safe->chooser.reset();});
  });return true;
 }
public:
 explicit StingEditor(StingProcessor& proc):AudioProcessorEditor(proc),p(proc){
  juce::PropertiesFile::Options pref;pref.applicationName=StingProcessor::stateName;pref.folderName="Radical Records";pref.filenameSuffix=".settings";pref.osxLibrarySubFolder="Application Support";preferences=std::make_unique<juce::PropertiesFile>(pref);
  setResizable(true,true);setResizeLimits(952,672,2040,1440);getConstrainer()->setFixedAspectRatio(1360./960);setScale(p.editorScaleSet.load()?p.editorScale.load():preferences->getDoubleValue("editorScale",.8));ready=true;
  auto options=juce::WebBrowserComponent::Options{};
  const auto support=juce::File::getSpecialLocation(juce::File::tempDirectory).getChildFile(StingProcessor::stateName);support.createDirectory();
  const auto loader=support.getChildFile("WebView2Loader.dll");if(!loader.existsAsFile())loader.replaceWithData(BinaryData::WebView2Loader_dll,BinaryData::WebView2Loader_dllSize);
  options=options.withBackend(juce::WebBrowserComponent::Options::Backend::webview2).withWinWebView2Options(juce::WebBrowserComponent::Options::WinWebView2{}.withDLLLocation(loader).withUserDataFolder(support.getChildFile("Profile")))
   .withNativeIntegrationEnabled().withKeepPageLoadedWhenBrowserIsHidden()
   .withUserScript(R"JS(window.addEventListener('error', event => {
    if (!event.message) return;
    const show = () => {
     const panel = document.createElement('pre');
     panel.style.cssText = 'position:fixed;top:3px;left:3px;z-index:9999;color:#fff;background:#331c29;padding:8px;white-space:pre-wrap;max-width:90vw';
     panel.textContent = event.message + ' (' + (event.filename || '').split('/').pop() + ':' + event.lineno + ')';
     document.body.append(panel);
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show, {once:true});
   });)JS")
   .withNativeFunction("snapshot",[this](const auto& args,auto done){auto result=p.snapshot(false,args.isEmpty()?-1:(int)args[0]);result.getDynamicObject()->setProperty("editorSizing",sizeState());done(result);})
   .withNativeFunction("randomSettings",[this](const auto& a,auto done){done(a.size()&&p.setRandomSettings(a[0].toString()));})
   .withNativeFunction("resize",[this](const auto& a,auto done){if(a.size()){const double requested=(double)a[0];setScale(requested<=0?std::min(.9,maximumScale()):requested);commitSize();}done(sizeState());})
   .withNativeFunction("restartLfo",[this](const auto& a,auto done){if(a.size()==1)p.restartLfo((unsigned)(int)a[0]);done(a.size()==1);})
   .withNativeFunction("synthVariation",[this](const auto& a,auto done){done(a.size()==1&&p.applySynthVariation(a[0]));})
   .withNativeFunction("parameter",[this](const auto& a,auto done){done(a.size()>=2&&p.parameter(a[0].toString(),a[1]));})
   .withNativeFunction("preset",[this](const auto& a,auto done){p.preset(a.size()?juce::jlimit(0,sting::factoryCount-1,(int)a[0]):0);done(p.snapshot(false));})
   .withNativeFunction("panic",[this](const auto&,auto done){p.keyboard.allNotesOff(0);p.panicRequested=true;done(true);})
   .withNativeFunction("note",[this](const auto& a,auto done){if(a.size()>=2){int note=juce::jlimit(0,127,(int)a[0]);if((bool)a[1])p.keyboard.noteOn(1,note,.8f);else p.keyboard.noteOff(1,note,0);}done(true);})
   .withNativeFunction("sample",[this](const auto& args,auto done){done(args.size()==1?pickSample((int)args[0]):juce::var(false));})
   .withNativeFunction("impulse",[this](const auto& args,auto done){
    if(args.size()<2){done(false);return;}
    const auto action=args[0].toString();const int slot=(int)args[1];
    if(slot<0||slot>=8){done(false);return;}
    if(action=="load"){done(pickImpulse(slot));return;}
    if(action=="copy"&&args.size()>2)p.impulses.copy((size_t)(int)args[2],(size_t)slot);
    else if(action=="clear")p.parameter("slot"+juce::String(slot)+"Algorithm",0);
    else{done(false);return;}
    p.updateHostDisplay(juce::AudioProcessor::ChangeDetails{}.withNonParameterStateChanged(true));done(true);
   })
   .withNativeFunction("file",[this](const auto& a,auto done){done(fileAction(a));})
   .withResourceProvider([](const juce::String& requestedPath)->std::optional<juce::WebBrowserComponent::Resource>{
    const auto path=requestedPath.startsWith("/ui-")?requestedPath.substring(1).fromFirstOccurrenceOf("/",true,false):requestedPath;
    const char* data=nullptr;int size=0;juce::String mime;
    if(path=="/"||path=="/index.html"){data=BinaryData::index_html;size=BinaryData::index_htmlSize;mime="text/html";}
    else if(path=="/style.css"){data=BinaryData::style_css;size=BinaryData::style_cssSize;mime="text/css";}
    else if(path=="/modern.css"){data=BinaryData::modern_css;size=BinaryData::modern_cssSize;mime="text/css";}
    else if(path=="/app.js"){data=BinaryData::app_js;size=BinaryData::app_jsSize;mime="text/javascript";}
    else if(path=="/v2.css"){data=BinaryData::v2_css;size=BinaryData::v2_cssSize;mime="text/css";}
    else if(path=="/random.css"){data=BinaryData::random_css;size=BinaryData::random_cssSize;mime="text/css";}
    else if(path=="/synth-random.js"){data=BinaryData::synthrandom_js;size=BinaryData::synthrandom_jsSize;mime="text/javascript";}
    else if(path=="/random-ui.js"){data=BinaryData::randomui_js;size=BinaryData::randomui_jsSize;mime="text/javascript";}
    else if(path=="/fx-icons.js"){data=BinaryData::fxicons_js;size=BinaryData::fxicons_jsSize;mime="text/javascript";}
    else if(path=="/studio.css"){data=BinaryData::studio_css;size=BinaryData::studio_cssSize;mime="text/css";}
    else if(path=="/fx-routing.js"){data=BinaryData::fxrouting_js;size=BinaryData::fxrouting_jsSize;mime="text/javascript";}
    else if(path=="/workbench.css"){data=BinaryData::workbench_css;size=BinaryData::workbench_cssSize;mime="text/css";}
    else if(path=="/mod-patch.js"){data=BinaryData::modpatch_js;size=BinaryData::modpatch_jsSize;mime="text/javascript";}
    else if(path=="/pito-lab.js"){data=BinaryData::pitolab_js;size=BinaryData::pitolab_jsSize;mime="text/javascript";}
    else if(path=="/synth-deck.js"){data=BinaryData::synthdeck_js;size=BinaryData::synthdeck_jsSize;mime="text/javascript";}
    else if(path=="/mixer-page.js"){data=BinaryData::mixerpage_js;size=BinaryData::mixerpage_jsSize;mime="text/javascript";}
    else if(path=="/lfo-workbench.js"){data=BinaryData::lfoworkbench_js;size=BinaryData::lfoworkbench_jsSize;mime="text/javascript";}
    else if(path=="/wave-drawing.js"){data=BinaryData::wavedrawing_js;size=BinaryData::wavedrawing_jsSize;mime="text/javascript";}
    else if(path=="/rack-workbench.js"){data=BinaryData::rackworkbench_js;size=BinaryData::rackworkbench_jsSize;mime="text/javascript";}
    else if(path=="/fx-units.js"){data=BinaryData::fxunits_js;size=BinaryData::fxunits_jsSize;mime="text/javascript";}
    else if(path=="/fx-graphs.js"){data=BinaryData::fxgraphs_js;size=BinaryData::fxgraphs_jsSize;mime="text/javascript";}
    else if(path=="/fx-pro.js"){data=BinaryData::fxpro_js;size=BinaryData::fxpro_jsSize;mime="text/javascript";}
    else if(path=="/fx-pro.css"){data=BinaryData::fxpro_css;size=BinaryData::fxpro_cssSize;mime="text/css";}
    else if(path=="/studio.js"){data=BinaryData::studio_js;size=BinaryData::studio_jsSize;mime="text/javascript";}
    else if(path=="/rack.js"){data=BinaryData::rack_js;size=BinaryData::rack_jsSize;mime="text/javascript";}
    else if(path=="/v2.js"){data=BinaryData::v2_js;size=BinaryData::v2_jsSize;mime="text/javascript";}
    else if(path=="/schema.js"){data=BinaryData::schema_js;size=BinaryData::schema_jsSize;mime="text/javascript";}else return {};
    std::vector<std::byte> bytes((size_t)size);std::memcpy(bytes.data(),data,(size_t)size);return juce::WebBrowserComponent::Resource{std::move(bytes),mime};});
  if(juce::WebBrowserComponent::areOptionsSupported(options)){
   static const auto uiRevision=[]{
    uint64_t hash=14695981039346656037ull;
    for(int i=0;i<BinaryData::namedResourceListSize;++i){
     int length=0;const char* data=BinaryData::getNamedResource(BinaryData::namedResourceList[i],length);
     for(int n=0;n<length;++n){hash^=(unsigned char)data[n];hash*=1099511628211ull;}
    }
    return juce::String::toHexString((juce::int64)hash);
   }();
   web=std::make_unique<StingBrowser>(options);addAndMakeVisible(*web);web->setBounds(getLocalBounds());
   web->goToURL(juce::WebBrowserComponent::getResourceProviderRoot()+"ui-"+uiRevision+"/index.html");
  }
 }
 ~StingEditor()override{stopTimer();commitSize();p.keyboard.allNotesOff(0);}
 void resized()override{if(web)web->setBounds(getLocalBounds());if(ready)startTimer(180);}
 void paint(juce::Graphics& g)override{g.fillAll(juce::Colour(0xff292a33));g.setColour(juce::Colours::white);g.drawFittedText("RADICAL KRICKER 2 — Se requiere Microsoft Edge WebView2 Runtime",getLocalBounds().reduced(30),juce::Justification::centred,2);}
};
juce::AudioProcessorEditor* StingProcessor::createEditor(){return new StingEditor(*this);}
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter(){return new StingProcessor();}

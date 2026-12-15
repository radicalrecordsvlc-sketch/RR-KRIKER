#pragma once
#include <JuceHeader.h>
#include <juce_dsp/juce_dsp.h>
#include "ModularRack.h"
#include <memory>

namespace sting {
// A direct FIR for the first 64 taps plus a buffered convolution for the
// remainder. The latter is offset by exactly one quantum in the impulse, so
// the total result introduces no plugin latency.
class PreparedImpulse final : public ExternalImpulse {
 static constexpr size_t quantum=64;
 std::array<std::array<float,quantum>,2> first{},history{},block{};
 juce::dsp::Convolution tail{juce::dsp::Convolution::NonUniform{256}};
 size_t cursor=0;
 bool hasTail=false;
public:
 PreparedImpulse(juce::AudioBuffer<float>&& samples,double sampleRate){
  const int count=samples.getNumSamples();
  for(int channel=0;channel<2;++channel)
   std::copy_n(samples.getReadPointer(channel),std::min(count,(int)quantum),first[channel].begin());
  if(count>(int)quantum){
   hasTail=true;
   juce::AudioBuffer<float> remainder(2,count-(int)quantum);
   for(int channel=0;channel<2;++channel)
    remainder.copyFrom(channel,0,samples,channel,(int)quantum,remainder.getNumSamples());
   tail.loadImpulseResponse(std::move(remainder),sampleRate,juce::dsp::Convolution::Stereo::yes,
    juce::dsp::Convolution::Trim::no,juce::dsp::Convolution::Normalise::no);
   tail.prepare({sampleRate,(juce::uint32)quantum,2});
  }
 }
 void reset() override {cursor=0;history={};block={};if(hasTail)tail.reset();}
 std::array<float,2> process(std::array<float,2> input) override {
  std::array<float,2> output{};
  for(size_t channel=0;channel<2;++channel){
   history[channel][cursor]=input[channel];
   float result=block[channel][cursor];
   for(size_t tap=0;tap<quantum;++tap)
    result+=first[channel][tap]*history[channel][(cursor+quantum-tap)%quantum];
   output[channel]=result;
   block[channel][cursor]=hasTail?input[channel]:0.f;
  }
  if(++cursor==quantum){
   cursor=0;
   if(hasTail){
    float* channels[]={block[0].data(),block[1].data()};
    juce::dsp::AudioBlock<float> audio(channels,2,quantum);
    tail.process(juce::dsp::ProcessContextReplacing<float>(audio));
   }
  }
  return output;
 }
};

class ImpulseBank {
 struct Asset {juce::String name;juce::MemoryBlock data;};
 struct Swap {std::unique_ptr<PreparedImpulse> value;Swap* next=nullptr;};
 static constexpr int maxFileBytes=7*1024*1024;
 static constexpr double maxSeconds=4;
 std::array<Asset,8> assets;
 std::array<std::unique_ptr<PreparedImpulse>,8> active;
 std::array<std::atomic<Swap*>,8> pending{},retired{};
 mutable juce::CriticalSection lock;
 double rate=48000;

 static std::unique_ptr<PreparedImpulse> build(const Asset& asset,double target){
  if(asset.data.isEmpty()||asset.data.getSize()>maxFileBytes)return {};
  juce::AudioFormatManager formats;formats.registerBasicFormats();
  std::unique_ptr<juce::AudioFormatReader> reader(formats.createReaderFor(
   std::make_unique<juce::MemoryInputStream>(asset.data,false)));
  if(!reader||reader->numChannels<1||reader->numChannels>2||reader->sampleRate<8000||
     reader->sampleRate>192000||reader->lengthInSamples<1||reader->lengthInSamples>reader->sampleRate*maxSeconds)return {};
  juce::AudioBuffer<float> decoded(2,(int)reader->lengthInSamples);
  if(!reader->read(&decoded,0,decoded.getNumSamples(),0,true,reader->numChannels==2))return {};
  if(reader->numChannels==1)decoded.copyFrom(1,0,decoded,0,0,decoded.getNumSamples());
  const int length=std::max(1,(int)std::lround(decoded.getNumSamples()*target/reader->sampleRate));
  juce::AudioBuffer<float> samples(2,length);
  float magnitude=0;
  for(int c=0;c<2;++c)for(int n=0;n<length;++n){
   const double index=n*reader->sampleRate/target;
   const int a=std::min((int)index,decoded.getNumSamples()-1),b=std::min(a+1,decoded.getNumSamples()-1);
   const float raw=decoded.getSample(c,a)+(float)(index-a)*(decoded.getSample(c,b)-decoded.getSample(c,a));
   const float sample=std::isfinite(raw)?raw:0;
   samples.setSample(c,n,sample);magnitude=std::max(magnitude,std::abs(sample));
  }
  if(magnitude<1e-8f)return {};
  // Preserve measured impulses up to full scale, including their polarity.
  if(magnitude>1)samples.applyGain(1/magnitude);
  return std::make_unique<PreparedImpulse>(std::move(samples),target);
 }
 static void reclaim(Swap* node){while(node){auto* next=node->next;delete node;node=next;}}
 void publish(size_t bank,std::unique_ptr<PreparedImpulse> engine){
  reclaim(retired[bank].exchange(nullptr));
  delete pending[bank].exchange(new Swap{std::move(engine)});
 }
public:
 ~ImpulseBank(){for(size_t i=0;i<8;++i){delete pending[i].exchange(nullptr);reclaim(retired[i].exchange(nullptr));}}
 bool load(size_t i,const juce::File& file){
  if(i>=8||file.getSize()<1||file.getSize()>maxFileBytes)return false;
  Asset asset{file.getFileName(),{}};if(!file.loadFileAsData(asset.data))return false;
  const juce::ScopedLock guard(lock);
  auto engine=build(asset,rate);if(!engine)return false;
  assets[i]=std::move(asset);publish(i,std::move(engine));return true;
 }
 void clear(size_t i){if(i>=8)return;const juce::ScopedLock guard(lock);assets[i]={};publish(i,{});}
 bool copy(size_t from,size_t to){
  if(from>=8||to>=8||from==to)return false;
  const juce::ScopedLock guard(lock);
  assets[to]=assets[from];publish(to,build(assets[to],rate));return true;
 }
 void prepare(double sampleRate){
  const juce::ScopedLock guard(lock);rate=sampleRate;
  for(size_t i=0;i<8;++i){
   delete pending[i].exchange(nullptr);reclaim(retired[i].exchange(nullptr));
   active[i]=build(assets[i],rate);
  }
 }
 void updateAudio(ModularRack& rack){
  for(size_t i=0;i<8;++i){
   if(auto* update=pending[i].exchange(nullptr)){
    active[i].swap(update->value);
    update->next=retired[i].load();
    while(!retired[i].compare_exchange_weak(update->next,update)){}
   }
   rack.setImpulse(i,active[i].get());
  }
 }
 void save(juce::ValueTree& tree)const {
  const juce::ScopedLock guard(lock);juce::ValueTree impulses("UserImpulses");
  if(auto old=tree.getChildWithName("UserImpulses");old.isValid())tree.removeChild(old,nullptr);
  for(size_t i=0;i<8;++i)if(!assets[i].data.isEmpty()&&
      (int)tree.getChildWithProperty("id",juce::String(specs[Slot0Type+i*6].id)).getProperty("value",0)==19&&
      (int)tree.getChildWithProperty("id",juce::String(specs[Slot0Algorithm+i].id)).getProperty("value",0)==4){
   juce::ValueTree item("Impulse");item.setProperty("slot",(int)i,nullptr);
   item.setProperty("name",assets[i].name,nullptr);item.setProperty("audio",assets[i].data.toBase64Encoding(),nullptr);
   impulses.appendChild(item,nullptr);
  }
  if(impulses.getNumChildren())tree.appendChild(impulses,nullptr);
 }
 void restore(const juce::ValueTree& tree){
  const juce::ScopedLock guard(lock);
  for(size_t i=0;i<8;++i){
   assets[i]={};const auto item=tree.getChildWithName("UserImpulses").getChildWithProperty("slot",(int)i);
   const auto encoded=item.getProperty("audio").toString();
   if(encoded.length()<maxFileBytes*2&&assets[i].data.fromBase64Encoding(encoded))assets[i].name=item.getProperty("name").toString().substring(0,128);
   auto engine=build(assets[i],rate);if(!engine)assets[i]={};
   publish(i,std::move(engine));
  }
 }
 juce::Array<juce::var> labels()const {
  const juce::ScopedLock guard(lock);juce::Array<juce::var> out;
  for(const auto& asset:assets)out.add(asset.name);return out;
 }
};
}

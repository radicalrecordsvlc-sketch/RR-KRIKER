#pragma once
#include <JuceHeader.h>
#include "SampleOscillator.h"
#include <atomic>
#include <memory>

namespace sting {
// Decode on the calling control thread. The audio thread only swaps immutable
// buffers; ownership of retired buffers returns to the control thread.
class OscSampleBank {
 struct Asset {
  juce::String name;
  juce::MemoryBlock bytes;
  std::array<float,128> peaks{};
  float seconds=0;
 };
 struct Update {
  std::unique_ptr<OscSample> sample;
  Update* next=nullptr;
 };
 static constexpr size_t maxBytes=12*1024*1024;
 static constexpr double maxSeconds=12;
 std::array<Asset,2> assets;
 std::array<std::unique_ptr<OscSample>,2> live;
 std::array<std::atomic<Update*>,2> pending{},retired{};
 mutable juce::CriticalSection lock;
 unsigned revision=0;

 static std::unique_ptr<OscSample> decode(Asset& asset){
  if(asset.bytes.isEmpty()||asset.bytes.getSize()>maxBytes)return {};
  juce::AudioFormatManager formats;formats.registerBasicFormats();
  std::unique_ptr<juce::AudioFormatReader> reader(formats.createReaderFor(
   std::make_unique<juce::MemoryInputStream>(asset.bytes,false)));
  if(!reader||reader->numChannels<1||reader->numChannels>2||reader->sampleRate<8000||
     reader->sampleRate>192000||reader->lengthInSamples<2||
     reader->lengthInSamples>reader->sampleRate*maxSeconds)return {};
  const int count=(int)reader->lengthInSamples;
  juce::AudioBuffer<float> buffer((int)reader->numChannels,count);
  if(!reader->read(&buffer,0,count,0,true,true))return {};
  auto sample=std::make_unique<OscSample>();
  sample->rate=reader->sampleRate;sample->frames.resize((size_t)count);
  asset.peaks={};asset.seconds=(float)(count/sample->rate);
  for(int n=0;n<count;++n){
   for(int channel=0;channel<2;++channel){
    const float value=buffer.getSample(std::min(channel,buffer.getNumChannels()-1),n);
    auto& output=sample->frames[(size_t)n][channel];
    output=std::isfinite(value)?std::clamp(value,-4.f,4.f):0.f;
    auto& peak=asset.peaks[(size_t)n*asset.peaks.size()/count];
    peak=std::max(peak,std::abs(output));
   }
  }
  sample->prepareStudio();
  return sample;
 }
 static void reclaim(Update* update){while(update){auto* next=update->next;delete update;update=next;}}
 void publish(size_t slot,std::unique_ptr<OscSample> sample){
  reclaim(retired[slot].exchange(nullptr));
  delete pending[slot].exchange(new Update{std::move(sample)});
 }
public:
 ~OscSampleBank(){for(size_t slot=0;slot<2;++slot){delete pending[slot].exchange(nullptr);reclaim(retired[slot].exchange(nullptr));}}
 bool load(size_t slot,const juce::File& file){
  if(slot>=2||file.getSize()<=0||(size_t)file.getSize()>maxBytes)return false;
  Asset asset;asset.name=file.getFileName();
  if(!file.loadFileAsData(asset.bytes))return false;
  auto decoded=decode(asset);if(!decoded)return false;
  const juce::ScopedLock guard(lock);
  assets[slot]=std::move(asset);publish(slot,std::move(decoded));++revision;return true;
 }
 void clear(){
  const juce::ScopedLock guard(lock);
  for(size_t slot=0;slot<2;++slot){assets[slot]={};publish(slot,{});}++revision;
 }
 template<class Engine>
 void updateAudio(Engine& engine){
  for(size_t slot=0;slot<2;++slot)if(auto* change=pending[slot].exchange(nullptr)){
   live[slot].swap(change->sample);
   engine.setOscSample(slot,live[slot].get());
   change->next=retired[slot].load();
   while(!retired[slot].compare_exchange_weak(change->next,change)){}
  }
 }
 void save(juce::ValueTree& tree)const {
  const juce::ScopedLock guard(lock);juce::ValueTree list("OscSamples");
  if(auto old=tree.getChildWithName("OscSamples");old.isValid())tree.removeChild(old,nullptr);
  for(size_t slot=0;slot<2;++slot)if(!assets[slot].bytes.isEmpty()){
   juce::ValueTree asset("Sample");
   asset.setProperty("slot",(int)slot,nullptr);
   asset.setProperty("name",assets[slot].name,nullptr);
   asset.setProperty("audio",assets[slot].bytes.toBase64Encoding(),nullptr);
   list.appendChild(asset,nullptr);
  }
  if(list.getNumChildren())tree.appendChild(list,nullptr);
 }
 void restore(const juce::ValueTree& tree){
  const juce::ScopedLock guard(lock);
  const auto list=tree.getChildWithName("OscSamples");
  for(size_t slot=0;slot<2;++slot){
   Asset asset;const auto item=list.getChildWithProperty("slot",(int)slot);
   const auto data=item.getProperty("audio").toString();
   std::unique_ptr<OscSample> decoded;
   if(data.length()<(int)maxBytes*2&&asset.bytes.fromBase64Encoding(data)){
    asset.name=item.getProperty("name").toString().substring(0,128);
    decoded=decode(asset);
   }
   assets[slot]=decoded?std::move(asset):Asset{};publish(slot,std::move(decoded));
  }
  ++revision;
 }
 juce::var ui(int knownRevision=-1)const {
  const juce::ScopedLock guard(lock);
  if(knownRevision==(int)revision)return {};
  auto* payload=new juce::DynamicObject();
  payload->setProperty("revision",(int)revision);
  juce::Array<juce::var> slots;
  for(const auto& asset:assets){
   auto* info=new juce::DynamicObject();info->setProperty("name",asset.name);info->setProperty("seconds",asset.seconds);
   juce::Array<juce::var> envelope;
   if(!asset.name.isEmpty())for(const auto peak:asset.peaks)envelope.add(peak);
   info->setProperty("peaks",envelope);slots.add(info);
  }
  payload->setProperty("slots",slots);return payload;
 }
};
}

#include <juce_audio_processors_headless/juce_audio_processors_headless.h>
#include <iostream>
#include <vector>
#include <chrono>
#include <fstream>
#include <algorithm>

namespace {
constexpr int rate=48000,block=256,blocks=1500,warm=150,channels=2;

struct Event {int sample,note;bool on;};

bool writeWave(const char* path,const std::vector<int16_t>& data){
 std::ofstream out(path,std::ios::binary);
 const uint32_t bytes=(uint32_t)(data.size()*sizeof(int16_t));
 const auto number=[&](uint32_t value,int length){
  for(int n=0;n<length;++n)out.put((char)(value>>(8*n)));
 };
 out.write("RIFF",4);number(36+bytes,4);
 out.write("WAVEfmt ",8);number(16,4);number(1,2);number(channels,2);
 number(rate,4);number(rate*channels*2,4);number(channels*2,2);number(16,2);
 out.write("data",4);number(bytes,4);
 for(const auto sample:data)number((uint16_t)sample,2);
 return (bool)out;
}

int benchmark(juce::VST3PluginFormatHeadless& format,const juce::PluginDescription& description,const char* path){
 juce::String error;
 auto plugin=format.createInstanceFromDescription(description,rate,block,error);
 if(!plugin){std::cerr<<error<<'\n';return 1;}
 plugin->setRateAndBufferSizeDetails(rate,block);plugin->prepareToPlay(rate,block);
 constexpr Event sequence[]={{0,60,true},{rate,60,false},{rate+1200,67,true},
  {2*rate,67,false},{2*rate+1200,60,true},{2*rate+1200,64,true},{2*rate+1200,67,true},
  {3*rate+24000,60,false},{3*rate+24000,64,false},{3*rate+24000,67,false},
  {4*rate,72,true},{5*rate,72,false},{5*rate+1200,55,true},{6*rate,55,false}};
 juce::AudioBuffer<float> audio(std::max(channels,plugin->getTotalNumOutputChannels()),block);
 juce::MidiBuffer midi;
 midi.ensureSize(256);
 std::vector<double> elapsed;
 std::vector<int16_t> pcm;
 elapsed.reserve(blocks);pcm.reserve(blocks*block*channels);
 double energy=0,peak=0;bool finite=true;
 for(int index=-warm;index<blocks;++index){
  audio.clear();midi.clear();
  if(index==-warm)midi.addEvent(juce::MidiMessage::noteOn(1,60,(juce::uint8)100),0);
  if(index==-24)midi.addEvent(juce::MidiMessage::noteOff(1,60),0);
  for(const auto& event:sequence){
   const int offset=event.sample-index*block;
   if(offset<0||offset>=block)continue;
   midi.addEvent(event.on?juce::MidiMessage::noteOn(1,event.note,(juce::uint8)100)
                        :juce::MidiMessage::noteOff(1,event.note),offset);
  }
  const auto start=std::chrono::steady_clock::now();
  plugin->processBlock(audio,midi);
  const auto stop=std::chrono::steady_clock::now();
  if(index<0)continue;
  elapsed.push_back(std::chrono::duration<double,std::micro>(stop-start).count());
  for(int n=0;n<block;++n)for(int c=0;c<channels;++c){
   const float value=audio.getSample(c,n);
   if(!std::isfinite(value)){finite=false;pcm.push_back(0);continue;}
   peak=std::max(peak,(double)std::abs(value));energy+=(double)value*value;
   pcm.push_back((int16_t)std::lrint(32767.f*std::clamp(value,-1.f,1.f)));
  }
 }
 std::sort(elapsed.begin(),elapsed.end());
 std::cout<<"BENCH "<<plugin->getName()<<" version="<<description.version
  <<" p50_us="<<elapsed[elapsed.size()/2]<<" p95_us="<<elapsed[(elapsed.size()*95)/100]
  <<" peak="<<peak<<" rms="<<std::sqrt(energy/pcm.size())<<" latency="<<plugin->getLatencySamples()<<'\n';
 plugin->releaseResources();
 return finite&&peak>1e-5&&writeWave(path,pcm)?0:1;
}
}

int main(int argc,char** argv){juce::ScopedJuceInitialiser_GUI gui;if(argc<2)return 2;int failed=0;auto check=[&](bool ok,const char* s){std::cout<<(ok?"PASS ":"FAIL ")<<s<<'\n';if(!ok)++failed;};
 juce::VST3PluginFormatHeadless format;juce::OwnedArray<juce::PluginDescription> types;const auto file=juce::File(argv[1]).getFullPathName();format.findAllTypesForFile(types,file);if(argc==4&&juce::String(argv[2])=="bench"){for(const auto* type:types)if(type->isInstrument)return benchmark(format,*type,argv[3]);return 1;}check(types.size()==1,"VST3 bundle discovered by independent host");if(types.isEmpty())return 1;
 if(argc>2&&juce::String(argv[2])=="fx"){
  check(!types[0]->isInstrument&&types[0]->name=="RADICAL KRICKER FX","Rack VST3 has its own effect identity");
  juce::String error;auto fx=format.createInstanceFromDescription(*types[0],48000,512,error);
  if(!fx){std::cerr<<error<<'\n';return 1;}
  fx->enableAllBuses();fx->prepareToPlay(48000,512);
  check(fx->getTotalNumInputChannels()==2&&fx->getTotalNumOutputChannels()==2&&fx->getLatencySamples()==0,"Rack accepts and returns stereo audio at zero reported latency in Init");
  juce::AudioBuffer<float> audio(2,512);juce::MidiBuffer notes;
  auto signal=[](int index){return .37f*std::sin(index*.071f);};
  auto fill=[&](int offset){for(int i=0;i<512;++i)for(int c=0;c<2;++c)audio.setSample(c,i,signal(offset+i));};
  fill(0);fx->processBlock(audio,notes);bool dry=true;
  for(int i=0;i<512;++i)for(int c=0;c<2;++c)dry&=audio.getSample(c,i)==signal(i);
  check(dry,"Empty FX rack passes external audio exactly");
  juce::AudioProcessorParameter* type=nullptr;
  for(auto* param:fx->getParameters())if(param->getName(64)=="FX Slot 1 Type")type=param;
  if(!type)return 1;
  constexpr float hyper=17.f/22.f;
  type->setValueNotifyingHost(hyper);
  bool widened=false,mono=true;
  for(int block=0;block<15;++block){fill(block*512);fx->processBlock(audio,notes);for(int i=0;i<512;++i){const float l=audio.getSample(0,i),r=audio.getSample(1,i);widened|=std::abs(l-r)>1e-4;mono&=std::abs((l+r)*.5f-signal(block*512+i))<1e-6f;}}
  check(widened&&mono,"Hyper Dimension widens external audio while preserving mono sum");
  juce::MemoryBlock state;fx->getStateInformation(state);type->setValueNotifyingHost(0);fx->setStateInformation(state.getData(),(int)state.getSize());
  check(std::abs(type->getValue()-hyper)<1e-6f,"Standalone rack VST3 state restores effect choice");
  fx->releaseResources();return failed?1:0;
 }
 check(types[0]->isInstrument&&types[0]->manufacturerName=="Radical Records","VST3 identifies as Radical Records instrument");juce::String error;
 check(types[0]->name=="RADICAL KRICKER 2"&&juce::File(types[0]->fileOrIdentifier).getFileName()=="RADICAL KRICKER 2.vst3","Host discovers RADICAL KRICKER 2 under RADICAL KRICKER 2.vst3, without the Sting filename");
 auto plugin=format.createInstanceFromDescription(*types[0],48000,512,error);check(plugin!=nullptr,"VST3 instance initializes");if(!plugin){std::cerr<<error<<'\n';return 1;}
 check(plugin->getName()=="RADICAL KRICKER 2","Instantiated VST3 reports RADICAL KRICKER 2 to the host");
 plugin->enableAllBuses();plugin->setRateAndBufferSizeDetails(48000,512);plugin->prepareToPlay(48000,512);check(plugin->getLatencySamples()==16,"Wrapper exposes 16 sample latency");
 juce::AudioBuffer<float> buffer(std::max(2,plugin->getTotalNumOutputChannels()),512);juce::MidiBuffer midi;midi.addEvent(juce::MidiMessage::noteOn(1,69,(juce::uint8)100),170);buffer.clear();plugin->processBlock(buffer,midi);bool leading=true,audible=false;for(int n=0;n<170;++n)leading&=buffer.getSample(0,n)==0;for(int n=190;n<512;++n)audible|=std::abs(buffer.getSample(0,n))>.001f;check(leading&&audible,"VST3 MIDI event reaches DSP at correct sample");
 juce::MemoryBlock stored;plugin->getStateInformation(stored);check(stored.getSize()>100,"VST3 exports persistent state");
 midi.clear();midi.addEvent(juce::MidiMessage::noteOff(1,69),0);plugin->processBlock(buffer,midi);for(int k=0;k<40;++k){midi.clear();buffer.clear();plugin->processBlock(buffer,midi);}check(buffer.getMagnitude(0,512)<1e-5,"VST3 note-off returns output to silence");
 plugin->releaseResources();
 int found=0;for(auto* p:plugin->getParameters()){const auto name=p->getName(64);if(name=="Voice Mode"){p->setValueNotifyingHost(1);++found;}else if(name=="Mono Glide"){p->setValueNotifyingHost(std::pow(.12f/.5f,.4f));++found;}else if(name=="Mono Legato"){p->setValueNotifyingHost(1);++found;}else if(name=="OSC1 Wave")p->setValueNotifyingHost(2.f/3);else if(name=="Amplitude Attack"||name=="Amplitude Release")p->setValueNotifyingHost(0);}
 check(found==3,"VST3 exposes original Mono/Glide and appended Legato for automation");
 auto render=[&](int block){constexpr int length=48000;std::vector<float> out;out.reserve(length);plugin->setRateAndBufferSizeDetails(48000,block);plugin->prepareToPlay(48000,block);
  for(int offset=0;offset<length;offset+=block){const int count=std::min(block,length-offset);juce::AudioBuffer<float> audio(2,count);audio.clear();juce::MidiBuffer notes;
   auto add=[&](int sample,const juce::MidiMessage& message){if(sample>=offset&&sample<offset+count)notes.addEvent(message,sample-offset);};
   add(0,juce::MidiMessage::noteOn(1,60,(juce::uint8)100));add(4800,juce::MidiMessage::noteOn(1,72,(juce::uint8)100));add(14400,juce::MidiMessage::noteOff(1,60));add(19200,juce::MidiMessage::noteOff(1,72));
   plugin->processBlock(audio,notes);for(int n=0;n<count;++n)out.push_back(audio.getSample(0,n));
  }plugin->releaseResources();return out;
 };
 const auto reference=render(128);bool consistent=true;for(int block:{64,512,1024}){const auto other=render(block);for(size_t n=0;n<reference.size();++n)consistent&=std::abs(reference[n]-other[n])<1e-6f;}check(consistent,"VST3 legato melody is sample-consistent across 64/128/512/1024 sample buffers");
 bool silent=true;for(size_t n=40000;n<reference.size();++n)silent&=std::abs(reference[n])<1e-5;check(silent,"VST3 legato sequence releases without a stuck voice");
 plugin.reset();std::cout<<(failed?"FAILED":"ALL WRAPPER TESTS PASSED")<<'\n';return failed?1:0;
}

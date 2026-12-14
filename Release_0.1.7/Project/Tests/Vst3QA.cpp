#include <juce_audio_processors_headless/juce_audio_processors_headless.h>
#include <iostream>
#include <vector>
int main(int argc,char** argv){juce::ScopedJuceInitialiser_GUI gui;if(argc<2)return 2;int failed=0;auto check=[&](bool ok,const char* s){std::cout<<(ok?"PASS ":"FAIL ")<<s<<'\n';if(!ok)++failed;};
 juce::VST3PluginFormatHeadless format;juce::OwnedArray<juce::PluginDescription> types;const auto file=juce::File(argv[1]).getFullPathName();format.findAllTypesForFile(types,file);check(types.size()==1,"VST3 bundle discovered by independent host");if(types.isEmpty())return 1;
 check(types[0]->isInstrument&&types[0]->manufacturerName=="Radical Records","VST3 identifies as Radical Records instrument");juce::String error;
 check(types[0]->name=="RADICAL KRICKER"&&juce::File(types[0]->fileOrIdentifier).getFileName()=="RADICAL KRICKER.vst3","Host discovers RADICAL KRICKER under RADICAL KRICKER.vst3, without the Sting filename");
 auto plugin=format.createInstanceFromDescription(*types[0],48000,512,error);check(plugin!=nullptr,"VST3 instance initializes");if(!plugin){std::cerr<<error<<'\n';return 1;}
 check(plugin->getName()=="RADICAL KRICKER","Instantiated VST3 reports RADICAL KRICKER to the host");
 plugin->enableAllBuses();plugin->setRateAndBufferSizeDetails(48000,512);plugin->prepareToPlay(48000,512);check(plugin->getLatencySamples()==0,"Wrapper exposes zero sample latency without any extra mode");
 juce::AudioBuffer<float> buffer(std::max(2,plugin->getTotalNumOutputChannels()),512);juce::MidiBuffer midi;midi.addEvent(juce::MidiMessage::noteOn(1,69,(juce::uint8)100),170);buffer.clear();plugin->processBlock(buffer,midi);bool leading=true,audible=false;for(int n=0;n<170;++n)leading&=buffer.getSample(0,n)==0;for(int n=190;n<512;++n)audible|=std::abs(buffer.getSample(0,n))>.001f;check(leading&&audible,"VST3 MIDI event reaches DSP at correct sample");
 juce::MemoryBlock stored;plugin->getStateInformation(stored);check(stored.getSize()>100,"VST3 exports persistent state");
 midi.clear();midi.addEvent(juce::MidiMessage::noteOff(1,69),0);plugin->processBlock(buffer,midi);for(int k=0;k<40;++k){midi.clear();buffer.clear();plugin->processBlock(buffer,midi);}check(buffer.getMagnitude(0,512)<1e-5,"VST3 note-off returns output to silence");
 plugin->releaseResources();
 bool matrixLatency=true,matrixOnset=true;int cases=0;
 for(double sr:{44100.,48000.,88200.,96000.,192000.})for(int quality=0;quality<2;++quality)for(int block:{32,128,512,1024}){
  plugin->setStateInformation(stored.getData(),(int)stored.getSize());for(auto* p:plugin->getParameters()){if(p->getName(64)=="Oscillator Engine")p->setValueNotifyingHost((float)quality);if(p->getName(64)=="Amplitude Attack")p->setValueNotifyingHost(0);}
  plugin->setRateAndBufferSizeDetails(sr,block);plugin->prepareToPlay(sr,block);matrixLatency&=plugin->getLatencySamples()==0;juce::AudioBuffer<float> audio(2,block);juce::MidiBuffer notes;notes.addEvent(juce::MidiMessage::noteOn(1,60,(juce::uint8)100),7);audio.clear();plugin->processBlock(audio,notes);matrixLatency&=plugin->getLatencySamples()==0;for(int n=0;n<7;++n)matrixOnset&=audio.getSample(0,n)==0;matrixOnset&=std::abs(audio.getSample(0,7))>1.e-8f;plugin->releaseResources();++cases;
 }
 check(matrixLatency&&cases==40,"VST3 reports 0 samples (0.00 ms) in 40 Classic/Clean, 44.1/48/88.2/96/192 kHz and 32/128/512/1024 buffer configurations");
 check(matrixOnset,"All 40 VST3 configurations emit audio on the MIDI event sample with attack zero");
 plugin->setStateInformation(stored.getData(),(int)stored.getSize());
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

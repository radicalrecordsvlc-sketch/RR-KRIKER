#include "../Source/Plugin.h"
#include <fstream>
#include <filesystem>
#include <vector>
#include <iostream>
int main(int argc,char** argv){juce::ScopedJuceInitialiser_GUI gui;if(argc!=2)return 2;StingProcessor processor;processor.tempo=160;std::vector<float> output;constexpr int sr=48000,section=sr*3;output.reserve(section*2*5);const int notes[]={60,67,72,65,60,79,72,67};bool finite=true;
 for(int part=0;part<5;++part){processor.preset(part<2?11:part==2?12:part==3?13:15);if(part==1)processor.setRandomSettings(R"({"seed":14791,"amount":0.6,"keepGesture":true,"autoMode":1,"targets":{"wave1":{"enabled":true,"min":0,"max":2},"wave2":{"enabled":true,"min":0,"max":2},"mix":{"enabled":true,"min":0.2,"max":0.7},"fm":{"enabled":true,"min":0,"max":0.3},"cut":{"enabled":true,"min":2000,"max":12000}}})");processor.prepareToPlay(sr,256);
  for(int start=0;start<section;start+=256){const int count=std::min(256,section-start);juce::AudioBuffer<float> audio(2,count);juce::MidiBuffer midi;for(int n=0;n<8;++n){const int on=n*9000,off=on+11000;if(on>=start&&on<start+count)midi.addEvent(juce::MidiMessage::noteOn(1,notes[n],(juce::uint8)100),on-start);if(off>=start&&off<start+count)midi.addEvent(juce::MidiMessage::noteOff(1,notes[n]),off-start);}processor.processBlock(audio,midi);for(int n=0;n<count;++n){const float fade=(float)std::min({1.,(start+n)/480.,(section-1-start-n)/480.});for(int c=0;c<2;++c){const float x=audio.getSample(c,n)*fade;finite&=std::isfinite(x)&&std::abs(x)<=1;output.push_back(x);}}}
 }
 if(!finite)return 1;const std::filesystem::path file=argv[1];std::filesystem::create_directories(file.parent_path());std::ofstream f(file,std::ios::binary);auto w16=[&](uint16_t v){f.put((char)v);f.put((char)(v>>8));};auto w32=[&](uint32_t v){w16((uint16_t)v);w16((uint16_t)(v>>16));};f.write("RIFF",4);w32((uint32_t)(36+output.size()*2));f.write("WAVEfmt ",8);w32(16);w16(1);w16(2);w32(sr);w32(sr*4);w16(4);w16(16);f.write("data",4);w32((uint32_t)(output.size()*2));for(float x:output)w16((uint16_t)(int16_t)(std::clamp(x,-1.f,1.f)*32767));f.close();if(!f)return 1;std::cout<<"PASS 15-second stereo Newstyle preview: base / Auto by note / FM / stutter / alien; 160 BPM\n";return 0;
}

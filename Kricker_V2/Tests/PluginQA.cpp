#include "../Source/Plugin.h"
#include "../Source/FactoryPresets.h"
#include <iostream>
int main(int argc,char** argv){juce::ScopedJuceInitialiser_GUI gui;int failed=0;auto check=[&](bool ok,const char* s){std::cout<<(ok?"PASS ":"FAIL ")<<s<<'\n';if(!ok)++failed;};
 auto instance=std::make_unique<StingProcessor>();auto& p=*instance;check(p.acceptsMidi()&&p.getTotalNumInputChannels()==0&&p.getTotalNumOutputChannels()==2,"Instrument bus and MIDI contract");check(p.getParameters().size()==sting::Count,"All V2 controls are host parameters");
 p.prepareToPlay(48000,512);check(p.getLatencySamples()==16,"Reports constant 16 sample latency");
 juce::AudioBuffer<float> b(2,512);juce::MidiBuffer m;m.addEvent(juce::MidiMessage::noteOn(1,69,(juce::uint8)100),170);p.processBlock(b,m);bool before=true,after=false;for(int i=0;i<170;++i)before&=b.getSample(0,i)==0;for(int i=190;i<512;++i)after|=std::abs(b.getSample(0,i))>.0001f;check(before&&after,"Sample-accurate MIDI onset inside block");
 m.addEvent(juce::MidiMessage::noteOff(1,69),0);p.processBlock(b,m);for(int k=0;k<30;++k)p.processBlock(b,m);check(p.activeVoices.load()==0&&b.getMagnitude(0,512)<1e-5,"Note off releases and returns to silence");
 p.parameter("cut",1234.5);p.parameter("wave2",2);p.parameter("fm",.315);juce::MemoryBlock stored;p.getStateInformation(stored);auto restoredInstance=std::make_unique<StingProcessor>();auto& restored=*restoredInstance;restored.setStateInformation(stored.getData(),(int)stored.getSize());check(std::abs(restored.state.getRawParameterValue("cut")->load()-1234.5f)<.1f&&std::abs(restored.state.getRawParameterValue("fm")->load()-.315f)<.002f,"DAW state roundtrip preserves patch");
 check(!p.parameter("cut",std::numeric_limits<double>::quiet_NaN())&&!p.parameter("unknown",.5),"Rejects nonfinite and unknown parameter writes");
 p.setStateInformation("bad",3);check(std::isfinite(p.state.getRawParameterValue("cut")->load()),"Malformed state is ignored");
 p.parameter("cut",-100);check(p.state.getRawParameterValue("cut")->load()>=20,"Parameter writes clamp to range");
 for(int i=0;i<sting::factoryCount;++i){p.preset(i);p.prepareToPlay(48000,512);m.addEvent(juce::MidiMessage::noteOn(1,60,(juce::uint8)100),0);float peak=0;bool finite=true;for(int block=0;block<100;++block){p.processBlock(b,m);for(int c=0;c<2;++c)for(int n=0;n<512;++n)finite&=std::isfinite(b.getSample(c,n));peak=std::max(peak,b.getMagnitude(0,512));}check(finite&&peak>.0001f,"Factory patch produces finite audible output");
  if(i>=8&&i<11){const auto& expected=sting::newstylePresets[(size_t)i-8];bool mapped=true;for(size_t n=0;n<sting::Count;++n)mapped&=std::abs(p.state.getRawParameterValue(sting::specs[n].id)->load()-expected[n])<=sting::specs[n].step+.0001f;check(mapped,"Newstyle import retains every mapped source parameter");
   if(argc>1){juce::File folder{argv[1]};folder.createDirectory();juce::MemoryBlock preset;p.getStateInformation(preset);auto file=folder.getChildFile("Newstyle "+juce::String(i-7)+".kricker2preset");check(file.replaceWithData(preset.getData(),preset.getSize()),"Portable Newstyle preset exported");StingProcessor roundtrip;roundtrip.setStateInformation(preset.getData(),(int)preset.getSize());check(roundtrip.patch.load()==i&&std::abs(roundtrip.state.getRawParameterValue("cut")->load()-expected[sting::Cut])<.1f,"Newstyle file reload retains bank index and sound parameters");}
  }
 }
 p.parameter("slot0Type",9);p.parameter("slot0P1",.75);p.parameter("l1Custom",1);p.parameter("l1Step3",-.42);p.parameter("route0Source",7);p.parameter("route0Dest",17);p.parameter("route0Amount",.5);p.parameter("macro1",.8);p.parameter("motionOn",1);p.parameter("step7",-.314);p.parameter("glitchMode",2);p.parameter("reverbOn",1);p.getStateInformation(stored);restored.setStateInformation(stored.getData(),(int)stored.getSize());check(restored.state.getRawParameterValue("motionOn")->load()==1&&std::abs(restored.state.getRawParameterValue("step7")->load()+.314f)<.002f&&restored.state.getRawParameterValue("glitchMode")->load()==2&&restored.state.getRawParameterValue("reverbOn")->load()==1,"V2 Motion, Glitch and FX survive DAW state roundtrip");
 check(restored.state.getRawParameterValue("slot0Type")->load()==9&&std::abs(restored.state.getRawParameterValue("slot0P1")->load()-.75f)<.002f&&restored.state.getRawParameterValue("l1Custom")->load()==1&&std::abs(restored.state.getRawParameterValue("l1Step3")->load()+.42f)<.002f&&restored.state.getRawParameterValue("route0Dest")->load()==17,"Modular rack, custom LFO and FX modulation matrix survive state roundtrip");
 p.init();check(p.state.getRawParameterValue("sub")->load()==0&&p.state.getRawParameterValue("dist")->load()==0&&p.state.getRawParameterValue("mix")->load()==0,"INIT resets optional sources and effects");
 {
  p.prepareToPlay(48000,512);
  m.addEvent(juce::MidiMessage::noteOn(1,63,(juce::uint8)100),0);
  for(int n=0;n<12;++n)p.processBlock(b,m);
  const float last=b.getSample(0,511);
  check(!p.applySynthVariation(juce::JSON::parse(R"({"wt1":1,"slot0Mix":0.8})"))&&p.state.getRawParameterValue("wt1")->load()==0,
   "A variation with any FX write is rejected before changing the synth");
  const auto variation=juce::JSON::parse(R"({"wt1":1,"wt1StudioBank":2,"fm1Source":2,"fm1Amount":0.18,"fm1NoiseColorBank":7,"l1Custom":1,"l1Step3":0.67})");
  check(p.applySynthVariation(variation),"Accepts a single coordinated synth variation");
  p.processBlock(b,m);
  check(std::abs(b.getSample(0,0)-last)<1e-6f&&std::isfinite(b.getMagnitude(0,512)),
   "Manual variation preserves sample continuity on a held note");
  p.init();
 }
 // Snapshot is also the native WebView bridge contract.
 auto snap=p.snapshot();check(snap.getProperty("schema",juce::var{}).size()==sting::Count&&snap.getProperty("scope",juce::var{}).size()==256,"UI snapshot schema and scope valid");
 p.editorScale=.7;p.editorScaleSet=true;p.getStateInformation(stored);restored.setStateInformation(stored.getData(),(int)stored.getSize());check(std::abs(restored.editorScale.load()-.7)<.001&&restored.editorScaleSet.load(),"Editor size persists with DAW state");
 check(snap.hasProperty("peakL")&&snap.hasProperty("peakR")&&snap.hasProperty("midiActivity"),"Stereo output and MIDI activity exposed to real UI LEDs");
 {bool legacyOK=true;for(int i=1;i<=3;++i){const auto file=juce::File(__FILE__).getSiblingFile("Baseline_0_1_1").getChildFile("Newstyle "+juce::String(i)+".stingpreset");juce::MemoryBlock original;legacyOK&=file.loadFileAsData(original);restored.parameter("legato",1);restored.setStateInformation(original.getData(),(int)original.getSize());legacyOK&=restored.state.getRawParameterValue("legato")->load()==0&&restored.patch.load()==i+7;const auto& reference=sting::newstylePresets[(size_t)i-1];for(size_t n=0;n<49;++n)legacyOK&=std::abs(restored.state.getRawParameterValue(sting::specs[n].id)->load()-reference[n])<=sting::specs[n].step+.0001f;}
  check(legacyOK,"Actual 0.1.1 Newstyle preset files retain all 49 old parameters and initialize Legato off");}
 p.parameter("legato",1);p.parameter("mode",1);p.parameter("glide",.12);p.getStateInformation(stored);restored.setStateInformation(stored.getData(),(int)stored.getSize());check(restored.state.getRawParameterValue("legato")->load()==1&&std::abs(restored.state.getRawParameterValue("glide")->load()-.12f)<.001f,"Mono Legato and portamento time survive state roundtrip");
 {const auto example=juce::File(__FILE__).getParentDirectory().getParentDirectory().getChildFile("Examples/Portamento - notas normales.mid");auto input=example.createInputStream();juce::MidiFile midiFile;bool valid=input&&midiFile.readFrom(*input)&&midiFile.getNumTracks()==1&&midiFile.getTimeFormat()==480;int notes=0;if(valid)for(int i=0;i<midiFile.getTrack(0)->getNumEvents();++i)if(midiFile.getTrack(0)->getEventPointer(i)->message.isNoteOn())++notes;check(valid&&notes==6,"Piano Roll example is a valid standard MIDI file with six normal notes");}
 {StingProcessor random;const juce::String config=R"({"seed":12345,"amount":1,"keepGesture":false,"autoMode":1,"targets":{"cut":{"enabled":true,"min":400,"max":2000,"amount":1},"wave1":{"enabled":true},"slot0Mix":{"enabled":true},"drive":{"enabled":true},"fxHigh":{"enabled":true},"rackOrder0":{"enabled":true}}})";check(random.setRandomSettings(config),"Native random settings accepted");const auto parsed=juce::JSON::parse(random.getRandomSettings()).getProperty("targets",juce::var{});check(parsed.hasProperty("cut")&&!parsed.hasProperty("slot0Mix")&&!parsed.hasProperty("drive")&&!parsed.hasProperty("fxHigh")&&!parsed.hasProperty("rackOrder0"),"Native random settings whitelist excludes every supplied FX and rack target");random.parameter("slot0Type",3);random.parameter("slot0Mix",.413);random.parameter("drive",17);random.prepareToPlay(48000,512);juce::AudioBuffer<float> audio(2,512);juce::MidiBuffer notes;for(int n=0;n<4;++n){notes.addEvent(juce::MidiMessage::noteOn(1,60+n,(juce::uint8)100),71);random.processBlock(audio,notes);}check(random.randomGeneration.load()==4&&std::abs(random.state.getRawParameterValue("slot0Mix")->load()-.413f)<.002f&&random.state.getRawParameterValue("drive")->load()==17,"Auto by note triggers at MIDI events and leaves FX state intact");juce::MemoryBlock state;random.getStateInformation(state);StingProcessor restoredRandom;restoredRandom.setStateInformation(state.getData(),(int)state.getSize());const auto saved=juce::JSON::parse(restoredRandom.getRandomSettings());check((int)saved.getProperty("autoMode",0)==1&&(int)saved.getProperty("seed",0)==12345,"Random targets, ranges, seed and Auto mode persist in DAW state");}
 {auto renderRandom=[](int block,int mode){StingProcessor random;random.setRandomSettings("{\"seed\":7654,\"amount\":1,\"keepGesture\":false,\"autoMode\":"+juce::String(mode)+",\"division\":11,\"targets\":{\"cut\":{\"enabled\":true,\"min\":400,\"max\":18000,\"amount\":1},\"wave1\":{\"enabled\":true}}}");random.prepareToPlay(48000,block);std::vector<float> output;for(int start=0;start<24000;start+=block){const int count=std::min(block,24000-start);juce::AudioBuffer<float> audio(2,count);juce::MidiBuffer midi;for(const int sample:{170,4000,8000})if(sample>=start&&sample<start+count)midi.addEvent(juce::MidiMessage::noteOn(1,60+sample/4000,(juce::uint8)100),sample-start);random.processBlock(audio,midi);for(int n=0;n<count;++n)output.push_back(audio.getSample(0,n));}return output;};for(int mode:{1,2}){const auto reference=renderRandom(128,mode);bool consistent=true;for(int block:{64,512,1024}){const auto output=renderRandom(block,mode);for(size_t n=0;n<reference.size();++n)consistent&=std::abs(reference[n]-output[n])<1e-6f;}check(consistent,mode==1?"Auto by MIDI note is sample-consistent across buffer sizes":"Auto musical cycles are sample-consistent across buffer sizes");}}
 {StingProcessor random;check(random.getTailLengthSeconds()==10,"Bypassed rack reports the original release tail instead of a fixed six minutes");random.parameter("slot0Type",2);random.parameter("slot0P1",0);random.parameter("slot0P2",1);check(random.getTailLengthSeconds()>20,"Delay tail follows time and feedback");random.parameter("slot0On",0);check(random.getTailLengthSeconds()==10,"Bypassing the delay restores the dry tail estimate");random.setRandomSettings(R"({"autoMode":1})");random.prepareToPlay(48000,512);juce::AudioBuffer<float> audio(2,512);juce::MidiBuffer midi;midi.addEvent(juce::MidiMessage::noteOn(1,60,(juce::uint8)100),0);random.processBlock(audio,midi);auto config=juce::JSON::parse(random.getRandomSettings());config.getDynamicObject()->setProperty("favorites",juce::JSON::parse(R"([{"name":"Favorita","values":{"wave1":1}}])"));random.setRandomSettings(juce::JSON::toString(config));random.processBlock(audio,midi);check(random.randomGeneration.load()==1,"Saving a favorite does not reset or retrigger automatic variation");}
 {juce::AudioBuffer<float> taps(2,300);taps.clear();taps.setSample(0,0,.4f);taps.setSample(0,64,.2f);taps.setSample(0,173,-.3f);taps.setSample(1,81,.5f);
  sting::PreparedImpulse convolve(std::move(taps),48000);bool match=true;
  for(int n=0;n<420;++n){const auto sample=convolve.process(n==0?std::array<float,2>{1,1}:std::array<float,2>{});
   const float left=n==0?.4f:n==64?.2f:n==173?-.3f:0.f,right=n==81?.5f:0.f;
   match&=std::abs(sample[0]-left)<2e-6f&&std::abs(sample[1]-right)<2e-6f;}
  check(match,"User IR preserves independent stereo taps across the direct and partitioned convolution boundary");}
 {p.parameter("route11Source",8);p.parameter("route11Extended",2);p.parameter("route11Amount",-.35);p.parameter("fm1NoiseTone",.73);
  p.getStateInformation(stored);restored.setStateInformation(stored.getData(),(int)stored.getSize());
  const auto snap=restored.snapshot();check((int)snap["route11Source"]==8&&(int)snap["route11Extended"]==2&&std::abs((float)snap["route11Amount"]+.35f)<.002f&&std::abs((float)snap["fm1NoiseTone"]-.73f)<.002f,"New routes and FM noise settings persist through host state");}
 {
  auto samplerInstance=std::make_unique<StingProcessor>();auto& sampler=*samplerInstance;
  juce::MemoryBlock embedded;
  sampler.prepareToPlay(48000,512);
  {
   juce::TemporaryFile file(".wav");
   constexpr int frames=4800, dataBytes=frames*4;
   juce::MemoryOutputStream wave;
   wave.write("RIFF",4);wave.writeInt(36+dataBytes);wave.write("WAVEfmt ",8);
   wave.writeInt(16);wave.writeShort(1);wave.writeShort(2);wave.writeInt(48000);
   wave.writeInt(48000*4);wave.writeShort(4);wave.writeShort(16);
   wave.write("data",4);wave.writeInt(dataBytes);
   for(int n=0;n<frames;++n){
    const auto value=std::sin(2*sting::pi*261.626*n/48000);
    wave.writeShort((short)(value*24000));wave.writeShort((short)(value*4000));
   }
   const auto& original=file.getFile();
   check(original.replaceWithData(wave.getData(),wave.getDataSize())&&sampler.samples.load(0,original),
         "Imports a stereo WAV for oscillator 1");
   sampler.parameter("osc1Sample",1);sampler.parameter("osc1Loop",1);
   sampler.parameter("osc1Reverse",1);sampler.parameter("osc1Start",.14);
   sampler.parameter("osc1End",.8);
   juce::AudioBuffer<float> loaded(2,512);
   juce::MidiBuffer note;
   note.addEvent(juce::MidiMessage::noteOn(1,60,(juce::uint8)100),0);
   sampler.processBlock(loaded,note);
   check(loaded.getMagnitude(0,0,512)>.003f,"A sample loaded after preparation plays in the next audio block");
   sampler.getStateInformation(embedded);
  }
  auto reopenedInstance=std::make_unique<StingProcessor>();auto& reopened=*reopenedInstance;
  reopened.setStateInformation(embedded.getData(),(int)embedded.getSize());
  reopened.prepareToPlay(48000,512);
  const auto display=reopened.snapshot()["samples"]["slots"];
  check(display[0]["peaks"].size()==128&&display[1]["peaks"].size()==0
        &&std::abs((float)reopened.snapshot()["osc1Start"]-.14f)<.002f,
        "Embedded sample and trim restore after deleting the external file");
  juce::AudioBuffer<float> audio(2,512);
  juce::MidiBuffer note;
  note.addEvent(juce::MidiMessage::noteOn(1,60,(juce::uint8)100),0);
  for(int block=0;block<16;++block){reopened.processBlock(audio,note);note.clear();}
  const float left=audio.getMagnitude(0,0,512),right=audio.getMagnitude(1,0,512);
  check(left>.01f&&right>.001f&&left>right*2,"Reopened sample plays in stereo beyond the reverse loop boundary");
 }
 p.init();p.parameter("mixerOn",1);p.parameter("mixOsc2Route",5);p.parameter("mixF2Route",2);
 p.parameter("mixBusBRoute",1);p.parameter("route11MixerTarget",1);p.parameter("slot1CompLow",420);
 p.parameter("l2HiRes",1);p.parameter("l2OneShot",1);p.parameter("l2Point63",-.321);
 p.parameter("route11Source",3);p.parameter("route11ExtraLfo",2);p.parameter("l4Point21",.714);
 p.parameter("route10Source",3);p.parameter("route10WideLfo",6);p.parameter("l10Point31",-.37);
 p.parameter("route10DetailTarget",1);p.parameter("fm2NoiseColorBank",8);
 p.parameter("osc1DrawOn",1);p.parameter("osc1DrawBOn",1);p.parameter("osc1DrawPoint24",.6);p.parameter("osc1DrawB24",-.4);
 p.getStateInformation(stored);restored.setStateInformation(stored.getData(),(int)stored.getSize());
 const auto settings=restored.snapshot(false);
 check((int)settings["mixerOn"]==1&&(int)settings["mixOsc2Route"]==5&&(int)settings["mixF2Route"]==2
       &&(int)settings["mixBusBRoute"]==1&&(int)settings["route11MixerTarget"]==1&&(int)settings["slot1CompLow"]==420,
       "Host state restores Mixer topology, modulation and compressor crossover");
 check((int)settings["l2HiRes"]==1&&(int)settings["l2OneShot"]==1&&std::abs((float)settings["l2Point63"]+.321f)<.002f,
       "Freehand LFO points and Envelope mode restore with the session");
 check((int)settings["route11ExtraLfo"]==2&&std::abs((float)settings["l4Point21"]-.714f)<.002f
       &&(int)settings["osc1DrawBOn"]==1&&std::abs((float)settings["osc1DrawPoint24"]-.6f)<.002f
       &&std::abs((float)settings["osc1DrawB24"]+.4f)<.002f,
       "Session restores LFO 4 assignment and both drawn oscillator frames");
 check((int)settings["route10WideLfo"]==6&&(int)settings["route10DetailTarget"]==1&&
       std::abs((float)settings["l10Point31"]+.37f)<.002f&&(int)settings["fm2NoiseColorBank"]==8,
       "Session restores LFO 10, tone routing and the extended FM noise bank");
 std::cout<<(failed?"FAILED":"ALL PASSED")<<'\n';return failed?1:0;
}

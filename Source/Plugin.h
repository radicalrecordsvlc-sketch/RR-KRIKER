#pragma once
#include <JuceHeader.h>
#include "Engine.h"
#include "License.h"
#include "Updater.h"
class StingUiSession;
class StingEditor;
class StingProcessor final:public juce::AudioProcessor {
public:
 StingProcessor();
 ~StingProcessor() override;
 juce::var uiDiagnostics() const;
 juce::AudioProcessorValueTreeState state;
 kricker::LicenseManager license;
 kricker::Updater updater;
 // Lock-free queue for notes played from the on-screen keyboard: the audio thread never waits on the UI.
 struct UiNotes {
  void noteOn(int,int n,float v){push(n,(int)(v*127)+1);heldNote[(size_t)n]=true;}
  void noteOff(int,int n,float){push(n,0);heldNote[(size_t)n]=false;}
  void allNotesOff(int){for(int n=0;n<128;++n)if(heldNote[(size_t)n].exchange(false))push(n,0);}
  void reset(){fifo.reset();for(auto& h:heldNote)h=false;}
  void drain(juce::MidiBuffer& out){int a,b,c,d;const int n=fifo.getNumReady();fifo.prepareToRead(n,a,b,c,d);
   for(int i=0;i<b;++i)add(out,items[(size_t)(a+i)]);for(int i=0;i<d;++i)add(out,items[(size_t)(c+i)]);fifo.finishedRead(b+d);}
 private:
  struct Item{int note,vel;};
  void push(int n,int v){int a,b,c,d;fifo.prepareToWrite(1,a,b,c,d);if(b>0){items[(size_t)a]={n,v};fifo.finishedWrite(1);}}
  static void add(juce::MidiBuffer& out,const Item& it){out.addEvent(it.vel>0?juce::MidiMessage::noteOn(1,it.note,(juce::uint8)juce::jlimit(1,127,it.vel-1)):juce::MidiMessage::noteOff(1,it.note),0);}
  juce::AbstractFifo fifo{1024};std::array<Item,1024> items{};std::array<std::atomic<bool>,128> heldNote{};
 } keyboard;
 void prepareToPlay(double,int)override;
 void releaseResources()override{}
 bool isBusesLayoutSupported(const BusesLayout&)const override;
 void processBlock(juce::AudioBuffer<float>&,juce::MidiBuffer&)override;
 const juce::String getName()const override{return "RADICAL KRICKER";}
 bool acceptsMidi()const override{return true;}bool producesMidi()const override{return false;}
 bool hasEditor()const override{return true;}
 juce::AudioProcessorEditor* createEditor()override;
 double getTailLengthSeconds()const override{return 4;}
 int getNumPrograms()override{return 1;}int getCurrentProgram()override{return 0;}
 void setCurrentProgram(int)override{}const juce::String getProgramName(int)override{return "User Patch";}
 void changeProgramName(int,const juce::String&)override{}
 void getStateInformation(juce::MemoryBlock&)override;
 void setStateInformation(const void*,int)override;
 // full=false: what the UI polls 60 times a second (no schema, no licence: those have their own calls)
 juce::var snapshot(bool full=true)const;
 bool parameter(const juce::String&,const juce::var&);
 void init();void preset(int);
 std::atomic<bool> panicRequested{false};
 std::atomic<float> peak{0};std::atomic<int> activeVoices{0};std::atomic<double> tempo{140};
 std::atomic<float> peakL{0},peakR{0};std::atomic<unsigned int> midiActivity{0};
 // Notes sounding right now from any source (host MIDI, piano roll, controller, on-screen keys): 128 bits the UI lights up.
 std::array<std::atomic<juce::uint32>,4> midiHeld{};
 void clearHeld(){for(auto& w:midiHeld)w.store(0,std::memory_order_relaxed);}
 std::atomic<double> editorScale{.8};std::atomic<bool> editorScaleSet{false};
 std::atomic<int> patch{0};
private:
 friend class StingEditor;
 std::unique_ptr<StingUiSession> uiSession;
 sting::Engine engine;
 std::array<std::atomic<float>*,sting::Count> raw{};
 juce::var schemaForUI;
 std::array<std::atomic<float>,256> scope{};size_t scopeWrite=0;int scopeDivider=0;
 std::atomic<size_t> scopeHead{0};bool audioBlocked=false;
 void midi(const juce::MidiMessage&);
};

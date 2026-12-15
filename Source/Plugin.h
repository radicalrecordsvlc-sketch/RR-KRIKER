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
 juce::MidiKeyboardState keyboard;
 void prepareToPlay(double,int)override;
 void releaseResources()override{}
 bool isBusesLayoutSupported(const BusesLayout&)const override;
 void processBlock(juce::AudioBuffer<float>&,juce::MidiBuffer&)override;
 const juce::String getName()const override{return "RADICAL KRICKER";}
 bool acceptsMidi()const override{return true;}bool producesMidi()const override{return false;}
 bool hasEditor()const override{return true;}
 juce::AudioProcessorEditor* createEditor()override;
 double getTailLengthSeconds()const override{return 10;}
 int getNumPrograms()override{return 1;}int getCurrentProgram()override{return 0;}
 void setCurrentProgram(int)override{}const juce::String getProgramName(int)override{return "User Patch";}
 void changeProgramName(int,const juce::String&)override{}
 void getStateInformation(juce::MemoryBlock&)override;
 void setStateInformation(const void*,int)override;
 juce::var snapshot()const;
 bool parameter(const juce::String&,const juce::var&);
 void init();void preset(int);
 std::atomic<bool> panicRequested{false};
 std::atomic<float> peak{0};std::atomic<int> activeVoices{0};std::atomic<double> tempo{140};
 std::atomic<float> peakL{0},peakR{0};std::atomic<unsigned int> midiActivity{0};
 std::atomic<double> editorScale{.8};std::atomic<bool> editorScaleSet{false};
 std::atomic<int> patch{0};
private:
 friend class StingEditor;
 std::unique_ptr<StingUiSession> uiSession;
 sting::Engine engine;
 std::array<std::atomic<float>*,sting::Count> raw{};
 juce::var schemaForUI;
 std::array<std::atomic<float>,256> scope{};size_t scopeWrite=0;int scopeDivider=0;
 std::atomic<size_t> scopeHead{0};
 void midi(const juce::MidiMessage&);
};

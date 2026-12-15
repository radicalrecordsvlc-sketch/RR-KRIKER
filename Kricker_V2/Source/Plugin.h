#pragma once
#include <JuceHeader.h>
#include "Engine.h"
#include "ImpulseBank.h"
#include "OscSampleBank.h"
#include "SynthRandom.h"
class StingProcessor final:public juce::AudioProcessor {
public:
#if defined(KRICKER_FX_EDITION)
 static constexpr bool fxEdition=true;
#else
 static constexpr bool fxEdition=false;
#endif
 static constexpr const char* productName=fxEdition?"RADICAL KRICKER FX":"RADICAL KRICKER 2";
 static constexpr const char* stateName=fxEdition?"RadicalKrickerFx":"RadicalKricker2";
 static constexpr const char* presetExtension=fxEdition?"krickerfxpreset":"kricker2preset";
 StingProcessor();
 juce::AudioProcessorValueTreeState state;
 juce::MidiKeyboardState keyboard;
 void prepareToPlay(double,int)override;
 void releaseResources()override{}
 bool isBusesLayoutSupported(const BusesLayout&)const override;
 void processBlock(juce::AudioBuffer<float>&,juce::MidiBuffer&)override;
 const juce::String getName()const override{return productName;}
 bool acceptsMidi()const override{return !fxEdition;}bool producesMidi()const override{return false;}
 bool hasEditor()const override{return true;}
 juce::AudioProcessorEditor* createEditor()override;
 double getTailLengthSeconds()const override;
 int getNumPrograms()override{return 1;}int getCurrentProgram()override{return 0;}
 void setCurrentProgram(int)override{}const juce::String getProgramName(int)override{return "User Patch";}
 void changeProgramName(int,const juce::String&)override{}
 void getStateInformation(juce::MemoryBlock&)override;
 void setStateInformation(const void*,int)override;
 juce::var snapshot(bool includeSchema=true,int knownSampleRevision=-1)const;
 bool parameter(const juce::String&,const juce::var&);
 void restartLfo(unsigned index){if(index<sting::lfoCount)lfoRestarts.fetch_or(1u<<index,std::memory_order_relaxed);}
 bool applySynthVariation(const juce::var&);
 bool setRandomSettings(const juce::String&);
 juce::String getRandomSettings()const;
 std::atomic<uint32_t> randomGeneration{0};
 void init();void preset(int);
 sting::ImpulseBank impulses;
 sting::OscSampleBank samples;
 std::atomic<bool> panicRequested{false};
 std::atomic<float> peak{0};std::atomic<int> activeVoices{0};std::atomic<double> tempo{140};
 std::atomic<float> peakL{0},peakR{0};std::atomic<unsigned int> midiActivity{0};
 std::atomic<double> editorScale{.8};std::atomic<bool> editorScaleSet{false};
 std::atomic<int> patch{0};
private:
 sting::Engine engine;
 sting::RandomMailbox randomMailbox;sting::RandomPlan randomPlan;sting::RandomRuntime randomRuntime;uint64_t randomRevision=0;
 mutable juce::CriticalSection randomSettingsLock;juce::String randomSettingsText="{}";sting::RandomPlan publishedRandomPlan;
 double randomBeat=0,expectedBeat=0;int64_t lastRandomCycle=INT64_MIN;bool wasPlaying=false;
 std::array<std::atomic<float>*,sting::Count> raw{};
 std::atomic<unsigned int> lfoRestarts{0};
 std::atomic<uint64_t> variationRevision{0};
 uint64_t heardVariation=0;
 sting::Values lastCompleteBase{};
 std::array<float,2> lastOutput{},variationOffset{};
 int variationFadeLeft=0;
 std::array<std::atomic<float>,256> scope{};size_t scopeWrite=0;int scopeDivider=0;
 std::atomic<size_t> scopeHead{0};
 std::array<std::array<std::atomic<float>,3>,8> rackReduction{};
 std::array<std::array<std::atomic<float>,2>,sting::MixerChannelCount> mixerMeters{};
 std::array<std::atomic<float>,sting::lfoCount> lfoPositions{};
 std::array<std::atomic<float>,21> modulationLevels{};
 std::array<std::array<std::atomic<float>,2>,8> rackLevels{};
 std::array<std::array<std::atomic<float>,2>,8> rackInputLevels{};
 void midi(const juce::MidiMessage&);
};

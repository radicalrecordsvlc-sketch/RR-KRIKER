#include "Plugin.h"
#include "BinaryData.h"
#include "FactoryPresets.h"
#if JUCE_WINDOWS
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#endif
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
StingProcessor::StingProcessor():AudioProcessor(BusesProperties().withOutput("Output",juce::AudioChannelSet::stereo(),true)),state(*this,nullptr,"RadicalSting",layout()){
 juce::Array<juce::var> schema;
 for(size_t i=0;i<sting::Count;++i){const auto& spec=sting::specs[i];raw[i]=state.getRawParameterValue(spec.id);auto* p=new juce::DynamicObject();p->setProperty("id",spec.id);p->setProperty("name",spec.name);p->setProperty("min",spec.min);p->setProperty("max",spec.max);p->setProperty("def",spec.def);p->setProperty("step",spec.step);p->setProperty("skew",spec.skew);p->setProperty("choices",spec.choices);p->setProperty("unit",spec.unit);schema.add(juce::var(p));}schemaForUI=juce::var(schema);
}
bool StingProcessor::isBusesLayoutSupported(const BusesLayout& l)const{return l.getMainInputChannelSet().isDisabled()&&(l.getMainOutputChannelSet()==juce::AudioChannelSet::stereo()||l.getMainOutputChannelSet()==juce::AudioChannelSet::mono());}
void StingProcessor::prepareToPlay(double sr,int){for(size_t i=0;i<sting::Count;++i)engine.values[i]=raw[i]->load();engine.prepare(sr);setLatencySamples(engine.latency());keyboard.reset();clearHeld();peak=0;activeVoices=0;scopeWrite=0;scopeDivider=0;for(auto& x:scope)x=0;}
void StingProcessor::midi(const juce::MidiMessage& m){if(m.isNoteOn()||m.isController()||m.isPitchWheel())++midiActivity;
 if(m.isNoteOn()){const int n=m.getNoteNumber();midiHeld[(size_t)(n>>5)].fetch_or(1u<<(n&31),std::memory_order_relaxed);}
 else if(m.isNoteOff()){const int n=m.getNoteNumber();midiHeld[(size_t)(n>>5)].fetch_and(~(1u<<(n&31)),std::memory_order_relaxed);}
 else if(m.isAllNotesOff()||m.isAllSoundOff())clearHeld();
if(m.isNoteOn())engine.noteOn(m.getChannel(),m.getNoteNumber(),m.getFloatVelocity());
 else if(m.isNoteOff())engine.noteOff(m.getChannel(),m.getNoteNumber());else if(m.isController())engine.controller(m.getChannel(),m.getControllerNumber(),m.getControllerValue());
 else if(m.isPitchWheel())engine.pitchWheel(m.getChannel(),m.getPitchWheelValue());}
void StingProcessor::processBlock(juce::AudioBuffer<float>& buffer,juce::MidiBuffer& messages){juce::ScopedNoDenormals noDenormals;buffer.clear();
 if(!license.allowsAudio()||updater.blocksUse()){keyboard.drain(messages);messages.clear();if(!audioBlocked){audioBlocked=true;engine.panic();clearHeld();}return;}  // demo over / licence revoked / mandatory update pending: silence, UI explains why
 audioBlocked=false;

 for(size_t i=0;i<sting::Count;++i)engine.values[i]=raw[i]->load();
 engine.synchronise();
 if(auto* ph=getPlayHead())if(auto pos=ph->getPosition())if(auto bpm=pos->getBpm())if(std::isfinite(*bpm)&&*bpm>0)tempo=*bpm;
 engine.bpm=tempo.load();if(panicRequested.exchange(false)){engine.panic();clearHeld();}
 keyboard.drain(messages);
 auto it=messages.cbegin();const auto end=messages.cend();float p=0,pl=0,pr=0;
 for(int n=0;n<buffer.getNumSamples();++n){while(it!=end&&(*it).samplePosition<=n){midi((*it).getMessage());++it;}
  const auto out=engine.next();if(buffer.getNumChannels()==1)buffer.setSample(0,n,(out[0]+out[1])*.5f);
  else{buffer.setSample(0,n,out[0]);buffer.setSample(1,n,out[1]);}
  pl=std::max(pl,std::abs(out[0]));pr=std::max(pr,std::abs(out[1]));p=std::max(pl,pr);if(++scopeDivider>=8){scopeDivider=0;scope[scopeWrite++%scope.size()].store((out[0]+out[1])*.5f,std::memory_order_relaxed);}
 }scopeHead.store(scopeWrite,std::memory_order_release);peak=std::max(p,peak.load()*.9f);peakL=std::max(pl,peakL.load()*.9f);peakR=std::max(pr,peakR.load()*.9f);activeVoices=engine.active();messages.clear();
}
bool StingProcessor::parameter(const juce::String& id,const juce::var& value){auto* p=state.getParameter(id);if(!p)return false;
 const auto action=value.toString();if(action=="begin"){p->beginChangeGesture();return true;}if(action=="end"){p->endChangeGesture();return true;}
 if(!value.isInt()&&!value.isInt64()&&!value.isDouble()&&!value.isBool())return false;
 const float f=(float)value;if(!std::isfinite(f))return false;p->setValueNotifyingHost(p->convertTo0to1(f));patch=-1;return true;
}
void StingProcessor::init(){keyboard.allNotesOff(0);panicRequested=true;for(size_t i=0;i<sting::Count;++i){auto* p=state.getParameter(sting::specs[i].id);p->beginChangeGesture();p->setValueNotifyingHost(p->getDefaultValue());p->endChangeGesture();}patch=0;}
void StingProcessor::preset(int index){init();auto set=[&](sting::Param id,float v){auto* p=state.getParameter(sting::specs[(size_t)id].id);p->beginChangeGesture();p->setValueNotifyingHost(p->convertTo0to1(v));p->endChangeGesture();};
 if(index>=8&&index<sting::factoryCount){const auto& imported=sting::newstylePresets[(size_t)index-8];for(size_t i=0;i<sting::Count;++i)set((sting::Param)i,imported[i]);patch=index;return;}
 using namespace sting;switch(index){case 1:set(Mix,.5f);set(Fine2,12);set(Filter,2);set(Cut,1700);set(Res,.4f);set(Env,3);set(FDecay,.17f);set(FSustain,.1f);set(Sustain,.6f);set(Release,.08f);set(Dist,1);set(Drive,14);set(Sub,.25f);break;
 case 2:set(Wave1,1);set(Wave2,1);set(Mix,.48f);set(Coarse2,12);set(Fine2,-8);set(Pw,.65f);set(Dual,1);set(Cut,6300);set(Res,.2f);set(Dist,1);set(Drive,10);set(Release,.2f);break;
 case 3:set(Wave1,2);set(Wave2,2);set(Coarse1,12);set(Mix,1);set(Fm,.32f);set(Cut,15000);set(Decay,.3f);set(Sustain,.1f);set(Release,.15f);set(Dist,1);set(Drive,7);break;
 case 4:set(Wave1,1);set(Coarse1,-12);set(Sub,.55f);set(SubWave,1);set(Filter,2);set(Cut,480);set(Res,.45f);set(Env,4);set(FDecay,.22f);set(FSustain,0);set(Mode,1);set(Glide,.04f);set(Dist,1);set(Drive,12);break;
 case 5:set(Mix,.5f);set(Coarse2,7);set(Ring,1);set(Cut,7500);set(Filter,4);set(Res,.25f);set(Dist,1);set(Drive,13);break;
 case 6:set(Mix,.4f);set(Dual,1);set(Fine2,9);set(Cut,1800);set(Env,2);set(FAttack,.8f);set(Attack,.65f);set(Release,1.8f);set(FRelease,1.8f);set(L1Dest,1);set(L1Amt,.16f);set(L1Rate,.35f);break;
 case 7:set(Wave1,1);set(Mix,.4f);set(L1Dest,2);set(L1Amt,.7f);set(L1Sync,1);set(L1Div,7);set(L2Dest,2);set(L2Wave,1);set(L2Amt,.75f);set(L2Sync,1);set(L2Div,9);set(Cut,8500);break;default:break;}patch=index;
}
void StingProcessor::getStateInformation(juce::MemoryBlock& b){auto tree=state.copyState();tree.setProperty("schema",2,nullptr);tree.setProperty("patch",patch.load(),nullptr);tree.setProperty("editorScale",editorScale.load(),nullptr);tree.setProperty("editorScaleSet",editorScaleSet.load(),nullptr);copyXmlToBinary(*tree.createXml(),b);}
void StingProcessor::setStateInformation(const void* data,int bytes){if(auto xml=getXmlFromBinary(data,bytes))if(xml->hasTagName(state.state.getType())){
 auto tree=juce::ValueTree::fromXml(*xml);auto obsolete=tree.getChildWithProperty("id","response");if(obsolete.isValid())tree.removeChild(obsolete,nullptr);for(size_t i=0;i<sting::Count;++i){auto child=tree.getChildWithProperty("id",sting::specs[i].id);const auto& s=sting::specs[i];
  if(!child.isValid()){child=juce::ValueTree("PARAM");child.setProperty("id",s.id,nullptr);tree.addChild(child,-1,nullptr);}const float v=(float)child.getProperty("value",s.def);child.setProperty("value",std::isfinite(v)?juce::jlimit(s.min,s.max,v):s.def,nullptr);}
 state.replaceState(tree);patch=juce::jlimit(-1,sting::factoryCount-1,(int)tree.getProperty("patch",-1));const double scale=(double)tree.getProperty("editorScale",.8);editorScale=std::isfinite(scale)?juce::jlimit(.7,1.5,scale):.8;editorScaleSet=(bool)tree.getProperty("editorScaleSet",false);panicRequested=true;}}
juce::var StingProcessor::snapshot(bool full)const{auto* obj=new juce::DynamicObject();
 for(size_t i=0;i<sting::Count;++i)obj->setProperty(sting::specs[i].id,raw[i]->load());
 if(full){obj->setProperty("schema",schemaForUI);obj->setProperty("license",license.info());}obj->setProperty("peak",peak.load());obj->setProperty("voices",activeVoices.load());obj->setProperty("tempo",tempo.load());obj->setProperty("patch",patch.load());
 obj->setProperty("peakL",peakL.load());obj->setProperty("peakR",peakR.load());obj->setProperty("midiActivity",(int)midiActivity.load());
 {juce::Array<juce::var> notes;for(int n=0;n<128;++n)if(midiHeld[(size_t)(n>>5)].load(std::memory_order_relaxed)&(1u<<(n&31)))notes.add(n);obj->setProperty("notes",notes);}
 juce::Array<juce::var> samples;const auto head=scopeHead.load(std::memory_order_acquire);for(size_t i=0;i<scope.size();++i)samples.add(scope[(head+i)%scope.size()].load(std::memory_order_relaxed));obj->setProperty("scope",samples);return obj;
}
namespace {
juce::File uiRuntimeFolder(){const auto overridePath=juce::SystemStats::getEnvironmentVariable("RADICAL_KRICKER_UI_DATA_DIR",{});if(overridePath.isNotEmpty())return juce::File(overridePath);const auto local=juce::SystemStats::getEnvironmentVariable("LOCALAPPDATA",juce::File::getSpecialLocation(juce::File::userApplicationDataDirectory).getFullPathName());return juce::File(local).getChildFile("Radical Records/Kricker/WebView");}
bool hasWebViewRuntime(const juce::File& loader){
 #if JUCE_WINDOWS
  auto library=LoadLibraryW(loader.getFullPathName().toWideCharPointer());if(!library)return false;
  using GetVersion=HRESULT(STDAPICALLTYPE*)(PCWSTR,LPWSTR*);auto getVersion=reinterpret_cast<GetVersion>(GetProcAddress(library,"GetAvailableCoreWebView2BrowserVersionString"));LPWSTR version=nullptr;const bool available=getVersion&&SUCCEEDED(getVersion(nullptr,&version))&&version!=nullptr;if(version)CoTaskMemFree(version);FreeLibrary(library);return available;
 #else
  return true;
 #endif
}
}
// The opening animation plays once per process (DAW or standalone run), not on every editor window.
static std::atomic<bool> introPlayed{false};
class StingBrowser final:public juce::WebBrowserComponent {
public:explicit StingBrowser(const Options& o):WebBrowserComponent(o){}
 std::function<void(const juce::String&)> loaded,failed;
 void pageFinishedLoading(const juce::String& url)override{if(loaded)loaded(url);}
 bool pageLoadHadNetworkError(const juce::String& error)override{if(failed)failed(error);return false;}
 bool pageAboutToLoad(const juce::String& url)override{return url.startsWith(getResourceProviderRoot())||url=="about:blank";}
};
class StingView final:public juce::Component,private juce::Timer {
 StingProcessor& p;std::unique_ptr<StingBrowser> web;std::unique_ptr<juce::FileChooser> chooser;
 std::unique_ptr<juce::PropertiesFile> preferences;bool ready=false;
 juce::Component::SafePointer<juce::AudioProcessorEditor> shell;
 int pageLoads=0,snapshotRequests=0,frames=0;float frameCut=0;juce::String pageToken,loadedURL,networkError,jsProbe;
 void notifyVisibility(){if(web)web->evaluateJavascript(juce::String("window.STING_VISIBILITY && window.STING_VISIBILITY(")+(isShowing()?"true":"false")+");");}
 double maximumScale()const{auto* display=juce::Desktop::getInstance().getDisplays().getDisplayForRect(getScreenBounds());if(!display)display=juce::Desktop::getInstance().getDisplays().getPrimaryDisplay();return display?juce::jlimit(.7,1.5,std::min((display->userArea.getWidth()-40)/1180.,(display->userArea.getHeight()-100)/820.)):1.;}
 void setScale(double scale){if(!std::isfinite(scale))return;scale=std::clamp(scale,.7,maximumScale());if(shell)shell->setSize(juce::roundToInt(1180*scale),juce::roundToInt(820*scale));else setSize(juce::roundToInt(1180*scale),juce::roundToInt(820*scale));}
 juce::var sizeState()const{auto* o=new juce::DynamicObject();o->setProperty("scale",getWidth()/1180.);o->setProperty("maximum",maximumScale());return o;}
 void commitSize(){if(!ready||!shell)return;const double scale=getWidth()/1180.;if(p.editorScaleSet.load()&&std::abs(p.editorScale.load()-scale)<.0001)return;p.editorScale=scale;p.editorScaleSet=true;preferences->setValue("editorScale",scale);preferences->saveIfNeeded();p.updateHostDisplay(juce::AudioProcessor::ChangeDetails{}.withNonParameterStateChanged(true));}
 void timerCallback()override{stopTimer();commitSize();}
 juce::var fileAction(const juce::Array<juce::var>& args){if(chooser)return false;const bool save=args.size()&&args[0].toString()=="save";
  chooser=std::make_unique<juce::FileChooser>(save?"Guardar preset Radical Kricker":"Cargar preset Radical Kricker",juce::File::getSpecialLocation(juce::File::userDocumentsDirectory).getChildFile("My Kricker.stingpreset"),"*.stingpreset");
  auto safe=juce::Component::SafePointer<StingView>(this);
  chooser->launchAsync(save?(juce::FileBrowserComponent::saveMode|juce::FileBrowserComponent::canSelectFiles|juce::FileBrowserComponent::warnAboutOverwriting):(juce::FileBrowserComponent::openMode|juce::FileBrowserComponent::canSelectFiles),[safe,save](const juce::FileChooser& f){if(!safe)return;auto file=f.getResult();if(file!=juce::File{}){
    if(save){juce::MemoryBlock b;safe->p.getStateInformation(b);if(!file.withFileExtension("stingpreset").replaceWithData(b.getData(),b.getSize()))juce::AlertWindow::showMessageBoxAsync(juce::AlertWindow::WarningIcon,"Preset","No se pudo guardar el preset.");}
    else{juce::MemoryBlock b;if(file.getSize()<1024*1024&&file.loadFileAsData(b)){  // a preset brings the sound, not the window size of whoever saved it (B11)
      const double scale=safe->p.editorScale.load();const bool scaleSet=safe->p.editorScaleSet.load();safe->p.setStateInformation(b.getData(),(int)b.getSize());safe->p.editorScale=scale;safe->p.editorScaleSet=scaleSet;}}}
   juce::MessageManager::callAsync([safe]{if(safe)safe->chooser.reset();});});return true;
 }
 juce::WebBrowserComponent::Options browserOptions;
 struct Health final:juce::Timer{std::function<void()> tick;void timerCallback()override{if(tick)tick();}} health;
 bool shownBefore=false,healthy=false,browserLoaded=false;int frameBase=0,blankMs=0,rebuilds=0,totalRebuilds=0;
 // Builds (or rebuilds) the WebView2 page. Used on first creation and by the blank-window watchdog.
 void createBrowser(){browserLoaded=false;web.reset();pageToken={};jsProbe={};networkError={};loadedURL={};
  web=std::make_unique<StingBrowser>(browserOptions);
  web->loaded=[this](const juce::String& url){loadedURL=url;if(!web)return;web->evaluateJavascript("JSON.stringify({href:location.href,ready:document.readyState,juce:!!window.__JUCE__,state:typeof window.STING_TEST,hidden:document.hidden,body:document.body.innerText.slice(0,200)})",[safe=juce::Component::SafePointer<StingView>(this)](auto result){if(safe)if(auto* value=result.getResult())safe->jsProbe=value->toString();});};
  web->failed=[this](const juce::String& error){networkError=error;};
  addAndMakeVisible(*web);web->setBounds(getLocalBounds());web->goToURL(juce::WebBrowserComponent::getResourceProviderRoot());}
 // Safety net: if a shown page paints no frame (dead or stuck browser), rebuild it (max 3 times).
 void healthTick(){
  if(!web||!shell||!isShowing()){shownBefore=false;healthy=false;blankMs=0;return;}
  if(!shownBefore){shownBefore=true;healthy=false;frameBase=frames;blankMs=0;return;}
  if(healthy)return;
  if(frames>frameBase){healthy=true;rebuilds=0;return;}
  // A page that is still loading gets time to finish, more on each retry (slow computers); one that is ready but
  // does not paint for 3 s (uiReady restarts the count) is broken; a browser without its native window never will.
  blankMs+=250;const int limit=nativeWindowDead()?0:browserLoaded?3000:15000*(rebuilds+1);
  if(blankMs<limit||rebuilds>=3)return;
  ++rebuilds;++totalRebuilds;createBrowser();frameBase=frames;blankMs=0;
 }
public:
 explicit StingView(StingProcessor& proc):p(proc){
  juce::PropertiesFile::Options pref;pref.applicationName="Sting";pref.folderName="Radical Records";pref.filenameSuffix=".settings";pref.osxLibrarySubFolder="Application Support";if(juce::SystemStats::getEnvironmentVariable("RADICAL_KRICKER_UI_DATA_DIR",{}).isNotEmpty()){uiRuntimeFolder().createDirectory();preferences=std::make_unique<juce::PropertiesFile>(uiRuntimeFolder().getChildFile("UI.settings"),pref);}else preferences=std::make_unique<juce::PropertiesFile>(pref);
  setScale(p.editorScaleSet.load()?p.editorScale.load():preferences->getDoubleValue("editorScale",.8));ready=true;
  auto options=juce::WebBrowserComponent::Options{};
  const auto support=uiRuntimeFolder();support.createDirectory();
  const auto loader=support.getChildFile("WebView2Loader.dll");if(!loader.existsAsFile())loader.replaceWithData(BinaryData::WebView2Loader_dll,BinaryData::WebView2Loader_dllSize);
  options=options.withBackend(juce::WebBrowserComponent::Options::Backend::webview2).withWinWebView2Options(juce::WebBrowserComponent::Options::WinWebView2{}.withDLLLocation(loader).withUserDataFolder(support.getChildFile("Profile")).withBackgroundColour(juce::Colour(0xff0b0709)).withStatusBarDisabled())
   .withNativeIntegrationEnabled().withKeepPageLoadedWhenBrowserIsHidden()
   .withNativeFunction("uiFrame",[this](const auto& a,auto done){++frames;if(a.size())frameCut=(float)a[0];done(true);})
   .withNativeFunction("uiReady",[this](const auto& a,auto done){++pageLoads;browserLoaded=true;blankMs=0;if(a.size())pageToken=a[0].toString();notifyVisibility();done(true);})
   .withNativeFunction("snapshot",[this](const auto&,auto done){if(!isShowing()){done(juce::var{});return;}++snapshotRequests;auto result=p.snapshot(false);result.getDynamicObject()->setProperty("editorSizing",sizeState());done(result);})
   .withNativeFunction("resize",[this](const auto& a,auto done){if(a.size()){const double requested=(double)a[0];setScale(requested<=0?std::min(.9,maximumScale()):requested);startTimer(180);}done(sizeState());})
   .withNativeFunction("parameter",[this](const auto& a,auto done){done(a.size()>=2&&p.parameter(a[0].toString(),a[1]));})
   .withNativeFunction("preset",[this](const auto& a,auto done){p.preset(a.size()?juce::jlimit(0,sting::factoryCount-1,(int)a[0]):0);done(p.snapshot(false));})
   .withNativeFunction("panic",[this](const auto&,auto done){p.keyboard.allNotesOff(0);p.panicRequested=true;done(true);})
   .withNativeFunction("note",[this](const auto& a,auto done){if(a.size()>=2){int note=juce::jlimit(0,127,(int)a[0]);if((bool)a[1])p.keyboard.noteOn(1,note,.8f);else p.keyboard.noteOff(1,note,0);}done(true);})
   .withNativeFunction("licenseInfo",[this](const auto&,auto done){done(p.license.info());})
   .withNativeFunction("licenseActivate",[this](const auto& a,auto done){if(a.size())p.license.requestActivate(a[0].toString());done(p.license.info());})
   .withNativeFunction("licenseStartDemo",[this](const auto&,auto done){p.license.requestStartDemo();done(p.license.info());})
   .withNativeFunction("licenseDeactivate",[this](const auto&,auto done){p.license.requestDeactivate();done(p.license.info());})
   .withNativeFunction("updateInfo",[this](const auto&,auto done){done(p.updater.info());})
   .withNativeFunction("updateInstall",[this](const auto&,auto done){p.updater.requestInstall();done(p.updater.info());})
   .withNativeFunction("updateSkip",[this](const auto&,auto done){p.updater.skipForSession();done(p.updater.info());})
   .withNativeFunction("updateCheck",[this](const auto&,auto done){p.updater.requestCheck();done(p.updater.info());})
   .withNativeFunction("licenseBuy",[](const auto&,auto done){kricker::LicenseManager::openBuyPage();done(true);})
   .withNativeFunction("file",[this](const auto& a,auto done){done(fileAction(a));})
   .withNativeFunction("introOnce",[](const auto&,auto done){done(!introPlayed.exchange(true));})
   .withResourceProvider([](const juce::String& path)->std::optional<juce::WebBrowserComponent::Resource>{
    const char* data=nullptr;int size=0;juce::String mime;
    if(path=="/"||path=="/index.html"){data=BinaryData::index_html;size=BinaryData::index_htmlSize;mime="text/html";}
    else if(path=="/style.css"){data=BinaryData::style_css;size=BinaryData::style_cssSize;mime="text/css";}
    else if(path=="/modern.css"){data=BinaryData::modern_css;size=BinaryData::modern_cssSize;mime="text/css";}
    else if(path=="/app.js"){data=BinaryData::app_js;size=BinaryData::app_jsSize;mime="text/javascript";}
    else if(path=="/theme.css"){data=BinaryData::theme_css;size=BinaryData::theme_cssSize;mime="text/css";}
    else if(path=="/logo_emblem.png"){data=BinaryData::logo_emblem_png;size=BinaryData::logo_emblem_pngSize;mime="image/png";}
    else if(path=="/logo_banner.png"){data=BinaryData::logo_banner_png;size=BinaryData::logo_banner_pngSize;mime="image/png";}
    else if(path=="/update.js"){data=BinaryData::update_js;size=BinaryData::update_jsSize;mime="text/javascript";}
    else if(path=="/i18n.js"){data=BinaryData::i18n_js;size=BinaryData::i18n_jsSize;mime="text/javascript";}
    else if(path=="/motion.js"){data=BinaryData::motion_js;size=BinaryData::motion_jsSize;mime="text/javascript";}
    else if(path=="/intro.js"){data=BinaryData::intro_js;size=BinaryData::intro_jsSize;mime="text/javascript";}
    else if(path=="/license.js"){data=BinaryData::license_js;size=BinaryData::license_jsSize;mime="text/javascript";}
    else if(path=="/schema.js"){data=BinaryData::schema_js;size=BinaryData::schema_jsSize;mime="text/javascript";}else return {};
    std::vector<std::byte> bytes((size_t)size);std::memcpy(bytes.data(),data,(size_t)size);return juce::WebBrowserComponent::Resource{std::move(bytes),mime};});
  browserOptions=options;health.tick=[this]{healthTick();};
  if(hasWebViewRuntime(loader))createBrowser();
 }
 ~StingView()override{health.stopTimer();stopTimer();chooser.reset();}
 void attachTo(juce::AudioProcessorEditor& editor){shell=&editor;shownBefore=false;healthy=false;blankMs=0;rebuilds=0;health.startTimer(250);}
 void detach(){health.stopTimer();stopTimer();commitSize();chooser.reset();p.keyboard.allNotesOff(0);shell=nullptr;setVisible(false);notifyVisibility();}
 void visibilityChanged()override{notifyVisibility();}
 // The WebView2 window belongs to a component inside the browser component, not to the browser itself.
 static void* nativeWindowOf(juce::Component& c){if(auto* handle=juce::AccessibilityHandler::getNativeChildForComponent(c))return handle;for(auto* child:c.getChildren())if(auto* handle=nativeWindowOf(*child))return handle;return nullptr;}
 bool nativeWindowDead()const{
  #if JUCE_WINDOWS
   if(web)if(auto* handle=nativeWindowOf(*web))return !IsWindow((HWND)handle);
  #endif
  return false;
 }
 // The browser normally outlives the editor window (see removed() in the VST3 wrapper and guardParent() in the
 // WebView2 component). Called once the view is parked: if the window died anyway, or was closed while the browser
 // was still being created in it, start again now in the hidden parking window instead of on the next open.
 void rebuildIfNativeWindowDied(){
  #if JUCE_WINDOWS
   if(web&&(nativeWindowDead()||(!browserLoaded&&nativeWindowOf(*web)==nullptr))){++totalRebuilds;createBrowser();}
  #endif
 }
 juce::var diagnostics(){auto* d=new juce::DynamicObject();d->setProperty("pageLoads",pageLoads);d->setProperty("rebuilds",totalRebuilds);d->setProperty("pageToken",pageToken);d->setProperty("snapshotRequests",snapshotRequests);d->setProperty("showing",isShowing());d->setProperty("frames",frames);d->setProperty("frameCut",frameCut);d->setProperty("url",loadedURL);d->setProperty("error",networkError);d->setProperty("probe",jsProbe);
 #if JUCE_WINDOWS
  int nativeWindows=0;bool parentMatches=true;auto* target=getTopLevelComponent()->getPeer();auto visit=[&](auto&& self,juce::Component& c)->void{if(auto* handle=juce::AccessibilityHandler::getNativeChildForComponent(c)){++nativeWindows;parentMatches&=target&&IsChild((HWND)target->getNativeHandle(),(HWND)handle)!=FALSE;}for(int i=0;i<c.getNumChildComponents();++i)self(self,*c.getChildComponent(i));};visit(visit,*this);d->setProperty("nativeWindows",nativeWindows);d->setProperty("parentMatches",nativeWindows>0&&parentMatches);
 #endif
 return d;}

 void resized()override{if(web)web->setBounds(getLocalBounds());if(ready)startTimer(180);}
 void paint(juce::Graphics& g)override{g.fillAll(juce::Colour(0xff0b0709));if(web&&browserLoaded)return;g.setColour(juce::Colours::white);g.drawFittedText(web?KRICKER_U8("RADICAL KRICKER — Abriendo interfaz…"):KRICKER_U8("RADICAL KRICKER — Se requiere Microsoft Edge WebView2 Runtime"),getLocalBounds().reduced(30),juce::Justification::centred,2);}
};
class StingUiSession {
public:
 juce::Component parking;
 std::unique_ptr<StingView> view;
 int opens=0;double lastAttachMs=0;
 explicit StingUiSession(StingProcessor& p){
  parking.setName("Kricker retained interface");parking.setBounds(0,0,1180,820);parking.addToDesktop(0);parking.setVisible(false);
  view=std::make_unique<StingView>(p);parking.addChildComponent(*view);
 }
 ~StingUiSession(){view.reset();parking.removeFromDesktop();}
 void attach(juce::AudioProcessorEditor& editor){const auto start=juce::Time::getMillisecondCounterHiRes();view->attachTo(editor);editor.setSize(view->getWidth(),view->getHeight());editor.addAndMakeVisible(*view);view->setBounds(editor.getLocalBounds());++opens;lastAttachMs=juce::Time::getMillisecondCounterHiRes()-start;}
 void detach(){view->detach();parking.addChildComponent(*view);view->rebuildIfNativeWindowDied();}
 juce::var diagnostics()const{auto result=view->diagnostics();result.getDynamicObject()->setProperty("opens",opens);result.getDynamicObject()->setProperty("attachMs",lastAttachMs);return result;}
};
class StingEditor final:public juce::AudioProcessorEditor {
 StingProcessor& p;
public:
 explicit StingEditor(StingProcessor& processor):AudioProcessorEditor(processor),p(processor){
  setResizable(true,true);setResizeLimits(826,574,1770,1230);getConstrainer()->setFixedAspectRatio(1180./820);
  if(!p.uiSession)p.uiSession=std::make_unique<StingUiSession>(p);p.uiSession->attach(*this);
 }
 ~StingEditor()override{if(p.uiSession)p.uiSession->detach();}
 void resized()override{if(p.uiSession&&p.uiSession->view->getParentComponent()==this)p.uiSession->view->setBounds(getLocalBounds());}
 void paint(juce::Graphics& g)override{g.fillAll(juce::Colour(0xff0b0709));}
};
StingProcessor::~StingProcessor(){
 if(uiSession){if(auto* mm=juce::MessageManager::getInstanceWithoutCreating();mm&&!mm->isThisTheMessageThread()){
  // WebView2 is an STA object: dispose it on its owning GUI thread before DLL unload.
  mm->callFunctionOnMessageThread([](void* session)->void*{delete static_cast<StingUiSession*>(session);return nullptr;},uiSession.release());
 }else uiSession.reset();}
}
juce::var StingProcessor::uiDiagnostics()const{return uiSession?uiSession->diagnostics():juce::var{};}
juce::AudioProcessorEditor* StingProcessor::createEditor(){return new StingEditor(*this);}
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter(){return new StingProcessor();}

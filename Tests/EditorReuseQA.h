#pragma once
#if JUCE_WINDOWS
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <vector>
#include <algorithm>
#include <iostream>
#include <thread>
inline int editorReuseQA(){
 if(juce::SystemStats::getEnvironmentVariable("RADICAL_KRICKER_UI_DATA_DIR",{}).isEmpty()){const auto runtime=juce::File(__FILE__).getParentDirectory().getParentDirectory().getChildFile("QA/WebViewRuntime");SetEnvironmentVariableW(L"RADICAL_KRICKER_UI_DATA_DIR",runtime.getFullPathName().toWideCharPointer());}
 int failures=0;auto check=[&](bool ok,const char* label){std::cout<<(ok?"PASS ":"FAIL ")<<label<<std::endl;if(!ok)++failures;};
 auto pump=[](int ms){const auto end=juce::Time::getMillisecondCounterHiRes()+ms;do{MSG message;while(PeekMessage(&message,nullptr,0,0,PM_REMOVE)){TranslateMessage(&message);DispatchMessage(&message);}juce::Thread::sleep(1);}while(juce::Time::getMillisecondCounterHiRes()<end);};
 auto wait=[&](auto predicate,int timeout){const auto end=juce::Time::getMillisecondCounterHiRes()+timeout;while(!predicate()&&juce::Time::getMillisecondCounterHiRes()<end)pump(10);return predicate();};
 auto show=[](StingProcessor& p){auto editor=std::unique_ptr<juce::AudioProcessorEditor>(p.createEditor());editor->setTopLeftPosition(-15000,-15000);editor->addToDesktop(juce::ComponentPeer::windowIsTemporary);editor->setVisible(true);return editor;};
 auto integer=[](const juce::var& v,const char* id){return (int)v.getProperty(id,0);};
 StingProcessor p;p.prepareToPlay(48000,128);
 const auto coldStart=juce::Time::getMillisecondCounterHiRes();auto editor=show(p);
 const bool initial=wait([&]{const auto d=p.uiDiagnostics();return integer(d,"pageLoads")>=1&&integer(d,"frames")>0&&(bool)d.getProperty("parentMatches",false);},90000);
 const double cold=juce::Time::getMillisecondCounterHiRes()-coldStart;check(initial,"Real WebView2 loads and paints into the first editor native window");
 if(!initial){std::cout<<juce::JSON::toString(p.uiDiagnostics()).toStdString()<<std::endl;editor.reset();return 1;}
 const int loads=integer(p.uiDiagnostics(),"pageLoads"),rebuilt=integer(p.uiDiagnostics(),"rebuilds");std::cout<<"FIRST LOAD "<<cold<<" ms, page loads "<<loads<<", rebuilds "<<rebuilt<<std::endl;
 check(loads==1&&(rebuilt==0||cold>15000),"A slow first load is not restarted by the watchdog");
 editor->setSize(1062,738);pump(200);const int retainedWidth=editor->getWidth(),retainedHeight=editor->getHeight();
 const auto token=p.uiDiagnostics().getProperty("pageToken",juce::var{}).toString();
 editor->setVisible(false);pump(200);const int hiddenRequests=integer(p.uiDiagnostics(),"snapshotRequests");pump(350);check(integer(p.uiDiagnostics(),"snapshotRequests")==hiddenRequests,"Hidden editor suspends snapshot polling");editor->setVisible(true);pump(150);
 std::vector<double> construction,resumption;bool retained=true,rebound=true,refreshed=true,sizeRetained=true;
 for(int cycle=0;cycle<10;++cycle){
  // Same order as the Windows VST3 wrapper (removed()): the native HWND dies first, the editor is deleted second.
  editor->removeFromDesktop();editor.reset();pump(50);auto d=p.uiDiagnostics();retained&=!(bool)d.getProperty("showing",true);const int oldFrames=integer(d,"frames");
  const float cutoff=900.f+cycle*37.f;p.parameter("cut",cutoff);const auto start=juce::Time::getMillisecondCounterHiRes();editor=show(p);construction.push_back(juce::Time::getMillisecondCounterHiRes()-start);
  const bool active=wait([&]{const auto now=p.uiDiagnostics();return integer(now,"frames")>oldFrames&&std::abs((float)now.getProperty("frameCut",0)-cutoff)<.1f&&(bool)now.getProperty("parentMatches",false);},30000);resumption.push_back(juce::Time::getMillisecondCounterHiRes()-start);
  sizeRetained&=std::abs(editor->getWidth()-retainedWidth)<=2&&std::abs(editor->getHeight()-retainedHeight)<=2;d=p.uiDiagnostics();rebound&=(bool)d.getProperty("parentMatches",false);refreshed&=active;
 }
 check(sizeRetained,"Reopening preserves chosen dimensions within two-pixel native DPI rounding");
 check(retained,"Ten closes with the HWND destroyed before the editor never leave the cached view showing");check(rebound,"Cached WebView native window follows each new editor peer");check(refreshed,"Reopened interface paints the current host parameters");
 {const auto d=p.uiDiagnostics();check(integer(d,"rebuilds")==rebuilt&&integer(d,"pageLoads")==loads&&d.getProperty("pageToken",juce::var{}).toString()==token,"The browser survives every close: same page, no rebuild");}
 // A host may destroy its own frame first; the editor window then dies as a child, without any call to the plug-in.
 editor->removeFromDesktop();editor.reset();pump(50);bool survived=true;double worst=0;
 for(int cycle=0;cycle<5;++cycle){
  auto* frame=CreateWindowExW(0,L"STATIC",L"Host frame",WS_OVERLAPPEDWINDOW|WS_VISIBLE,40,40,1100,800,nullptr,nullptr,GetModuleHandleW(nullptr),nullptr);
  const int oldFrames=integer(p.uiDiagnostics(),"frames");const auto start=juce::Time::getMillisecondCounterHiRes();
  editor.reset(p.createEditor());editor->addToDesktop(0,frame);editor->setVisible(true);
  survived&=wait([&]{const auto now=p.uiDiagnostics();return integer(now,"frames")>oldFrames&&(bool)now.getProperty("parentMatches",false);},30000);worst=std::max(worst,juce::Time::getMillisecondCounterHiRes()-start);
  DestroyWindow(frame);pump(30);editor.reset();pump(50);
 }
 {const auto d=p.uiDiagnostics();check(survived&&integer(d,"rebuilds")==rebuilt&&integer(d,"pageLoads")==loads,"The browser survives a host that destroys its frame first");std::cout<<"HOST FRAME FIRST slowest reopen "<<worst<<" ms; rebuilds "<<integer(d,"rebuilds")<<std::endl;}
 editor=show(p);pump(200);
 std::sort(construction.begin(),construction.end());std::sort(resumption.begin(),resumption.end());std::cout<<"OPENING cold-to-frame "<<cold<<" ms; warm construction median "<<construction[5]<<" ms; warm state/frame median "<<resumption[5]<<" ms; maximum "<<resumption.back()<<" ms"<<std::endl;
 check(construction[5]<cold,"Warm editor creation is faster than a cold WebView initialization");
 editor.reset();pump(100);const int parked=integer(p.uiDiagnostics(),"snapshotRequests");pump(350);check(integer(p.uiDiagnostics(),"snapshotRequests")==parked,"Destroyed host editor leaves cached view idle without polling");
 {auto second=std::make_unique<StingProcessor>();auto other=show(*second);check(wait([&]{return integer(second->uiDiagnostics(),"pageLoads")>=1&&integer(second->uiDiagnostics(),"frames")>0;},60000),"Second plugin instance initializes its independent page");check(second->uiDiagnostics().getProperty("pageToken",juce::var{}).toString()!=token,"Plugin instances do not share UI state or native callbacks");other.reset();std::atomic<bool> disposed{false};std::thread worker([&]{second.reset();disposed=true;});const bool deleted=wait([&]{return disposed.load();},6000);check(deleted,"Processor deletion from a worker disposes WebView on the owning GUI thread");if(deleted)worker.join();else{worker.detach();return 1;}}
 check(p.getLatencySamples()==0,"Editor caching keeps zero sample audio latency");
 std::cout<<(failures?"EDITOR REUSE FAILED":"ALL EDITOR REUSE TESTS PASSED")<<std::endl;return failures?1:0;
}
#else
#include <iostream>
// The editor close/reopen check drives a real WebView2 window: Windows only.
inline int editorReuseQA(){std::cout<<"SKIP editor reuse QA (Windows only)"<<std::endl;return 0;}
#endif

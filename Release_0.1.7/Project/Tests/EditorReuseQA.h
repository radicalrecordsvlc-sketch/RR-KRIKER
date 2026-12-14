#pragma once
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <vector>
#include <algorithm>
#include <iostream>
#include <thread>
inline int editorReuseQA(){
 const auto runtime=juce::File(__FILE__).getParentDirectory().getParentDirectory().getChildFile("QA/WebViewRuntime");SetEnvironmentVariableW(L"RADICAL_KRICKER_UI_DATA_DIR",runtime.getFullPathName().toWideCharPointer());
 int failures=0;auto check=[&](bool ok,const char* label){std::cout<<(ok?"PASS ":"FAIL ")<<label<<std::endl;if(!ok)++failures;};
 auto pump=[](int ms){const auto end=juce::Time::getMillisecondCounterHiRes()+ms;do{MSG message;while(PeekMessage(&message,nullptr,0,0,PM_REMOVE)){TranslateMessage(&message);DispatchMessage(&message);}juce::Thread::sleep(1);}while(juce::Time::getMillisecondCounterHiRes()<end);};
 auto wait=[&](auto predicate,int timeout){const auto end=juce::Time::getMillisecondCounterHiRes()+timeout;while(!predicate()&&juce::Time::getMillisecondCounterHiRes()<end)pump(10);return predicate();};
 auto show=[](StingProcessor& p){auto editor=std::unique_ptr<juce::AudioProcessorEditor>(p.createEditor());editor->setTopLeftPosition(-15000,-15000);editor->addToDesktop(juce::ComponentPeer::windowIsTemporary);editor->setVisible(true);return editor;};
 auto integer=[](const juce::var& v,const char* id){return (int)v.getProperty(id,0);};
 StingProcessor p;p.prepareToPlay(48000,128);
 const auto coldStart=juce::Time::getMillisecondCounterHiRes();auto editor=show(p);
 const bool initial=wait([&]{const auto d=p.uiDiagnostics();return integer(d,"pageLoads")==1&&integer(d,"frames")>0&&(bool)d.getProperty("parentMatches",false);},20000);
 const double cold=juce::Time::getMillisecondCounterHiRes()-coldStart;check(initial,"Real WebView2 loads and paints into the first editor native window");
 if(!initial){std::cout<<juce::JSON::toString(p.uiDiagnostics()).toStdString()<<std::endl;editor.reset();return 1;}
 editor->setSize(1062,738);pump(200);const int retainedWidth=editor->getWidth(),retainedHeight=editor->getHeight();
 const auto token=p.uiDiagnostics().getProperty("pageToken",juce::var{}).toString();
 editor->setVisible(false);pump(200);const int hiddenRequests=integer(p.uiDiagnostics(),"snapshotRequests");pump(350);check(integer(p.uiDiagnostics(),"snapshotRequests")==hiddenRequests,"Hidden editor suspends snapshot polling");editor->setVisible(true);pump(150);
 std::vector<double> construction,resumption;bool retained=true,rebound=true,refreshed=true,sizeRetained=true;
 for(int cycle=0;cycle<10;++cycle){
  std::cout<<"CYCLE "<<cycle<<" closing in FL order (HWND first, editor second)"<<std::endl;
  // Same order as the Windows VST3 wrapper (removed()): the native HWND dies first, the editor is deleted second.
  editor->removeFromDesktop();editor.reset();pump(50);auto d=p.uiDiagnostics();retained&=!(bool)d.getProperty("showing",true);const int oldFrames=integer(d,"frames");
  const float cutoff=900.f+cycle*37.f;p.parameter("cut",cutoff);const auto start=juce::Time::getMillisecondCounterHiRes();editor=show(p);construction.push_back(juce::Time::getMillisecondCounterHiRes()-start);
  const bool active=wait([&]{const auto now=p.uiDiagnostics();return integer(now,"frames")>oldFrames&&std::abs((float)now.getProperty("frameCut",0)-cutoff)<.1f&&(bool)now.getProperty("parentMatches",false);},25000);resumption.push_back(juce::Time::getMillisecondCounterHiRes()-start);
  sizeRetained&=std::abs(editor->getWidth()-retainedWidth)<=2&&std::abs(editor->getHeight()-retainedHeight)<=2;d=p.uiDiagnostics();rebound&=(bool)d.getProperty("parentMatches",false);refreshed&=active;std::cout<<"CYCLE "<<cycle<<(active?" repainted in ":" DID NOT repaint after ")<<resumption.back()<<" ms; "<<juce::JSON::toString(p.uiDiagnostics(),true).toStdString()<<std::endl;if(!active)break;
 }
 check(sizeRetained,"Reopening preserves chosen dimensions within two-pixel native DPI rounding");
 check(retained,"Ten FL-order closes (HWND destroyed before the editor) never leave the cached view hidden or detached");check(rebound,"Cached WebView native window follows each new editor peer");check(refreshed,"Reopened interface paints current host parameters within 30 s even if the cached WebView2 died (watchdog rebuild)");std::cout<<"WATCHDOG rebuilds during reopen cycles: "<<integer(p.uiDiagnostics(),"rebuilds")<<std::endl;
 std::sort(construction.begin(),construction.end());std::sort(resumption.begin(),resumption.end());const double constructionMedian=construction.empty()?0:construction[construction.size()/2];if(!resumption.empty())std::cout<<"OPENING cold-to-frame "<<cold<<" ms; warm construction median "<<constructionMedian<<" ms; warm state/frame median "<<resumption[resumption.size()/2]<<" ms; maximum "<<resumption.back()<<" ms"<<std::endl;
 check(!construction.empty()&&constructionMedian<cold,"Warm editor creation is faster than a cold WebView initialization");
 editor.reset();pump(100);const int parked=integer(p.uiDiagnostics(),"snapshotRequests");pump(350);check(integer(p.uiDiagnostics(),"snapshotRequests")==parked,"Destroyed host editor leaves cached view idle without polling");
 {auto second=std::make_unique<StingProcessor>();auto other=show(*second);check(wait([&]{return integer(second->uiDiagnostics(),"pageLoads")==1&&integer(second->uiDiagnostics(),"frames")>0;},20000),"Second plugin instance initializes its independent page");check(second->uiDiagnostics().getProperty("pageToken",juce::var{}).toString()!=token,"Plugin instances do not share UI state or native callbacks");other.reset();std::atomic<bool> disposed{false};std::thread worker([&]{second.reset();disposed=true;});const bool deleted=wait([&]{return disposed.load();},6000);check(deleted,"Processor deletion from a worker disposes WebView on the owning GUI thread");if(deleted)worker.join();else{worker.detach();return 1;}}
 check(p.getLatencySamples()==0,"Editor caching keeps zero sample audio latency");
 std::cout<<(failures?"EDITOR REUSE FAILED":"ALL EDITOR REUSE TESTS PASSED")<<std::endl;return failures?1:0;
}

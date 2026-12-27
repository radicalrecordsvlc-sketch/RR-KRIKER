// Opens and closes the real VST3 through a VST3 host window and times what the user sees: the milliseconds until
// the panel is really on the screen (screen capture, not a callback from the page). Windows only.
// Usage: StingWindowQA <RADICAL KRICKER.vst3> <folder for screenshots> [max reopen ms]
#include <juce_audio_processors/juce_audio_processors.h>
#include <iostream>
#if JUCE_WINDOWS
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
namespace {
double now(){return juce::Time::getMillisecondCounterHiRes();}
void pump(int ms){const auto end=now()+ms;do{MSG m;while(PeekMessage(&m,nullptr,0,0,PM_REMOVE)){TranslateMessage(&m);DispatchMessage(&m);}juce::Thread::sleep(1);}while(now()<end);}
juce::Image capture(HWND window){RECT r{};GetWindowRect(window,&r);const int w=r.right-r.left,h=r.bottom-r.top;juce::Image image(juce::Image::RGB,juce::jmax(1,w),juce::jmax(1,h),true);if(w<=0||h<=0)return image;
 auto screen=GetDC(nullptr),memory=CreateCompatibleDC(screen);BITMAPINFO info{};info.bmiHeader.biSize=sizeof(BITMAPINFOHEADER);info.bmiHeader.biWidth=w;info.bmiHeader.biHeight=-h;info.bmiHeader.biPlanes=1;info.bmiHeader.biBitCount=32;info.bmiHeader.biCompression=BI_RGB;void* bits=nullptr;
 auto bitmap=CreateDIBSection(memory,&info,DIB_RGB_COLORS,&bits,nullptr,0);auto old=SelectObject(memory,bitmap);BitBlt(memory,0,0,w,h,screen,r.left,r.top,SRCCOPY);GdiFlush();
 juce::Image::BitmapData out(image,juce::Image::BitmapData::writeOnly);auto* source=static_cast<const juce::uint8*>(bits);for(int y=0;y<h;++y)for(int x=0;x<w;++x){const auto* p=source+4*(y*w+x);out.setPixelColour(x,y,juce::Colour(p[2],p[1],p[0]));}
 SelectObject(memory,old);DeleteObject(bitmap);DeleteDC(memory);ReleaseDC(nullptr,screen);return image;}
// The finished panel is dark almost everywhere and has the white keys of the on-screen keyboard at the bottom. Both are
// required, so neither an empty dark window nor whatever is behind a window that has not been drawn yet counts.
bool panelVisible(const juce::Image& image){const int w=image.getWidth(),h=image.getHeight();if(w<400||h<300)return false;int bright=0,keys=0,dark=0,rest=0;
 for(int y=h*89/100;y<h*93/100;y+=2)for(int x=w/4;x<w*3/4;x+=3){++keys;if(image.getPixelAt(x,y).getPerceivedBrightness()>.7f)++bright;}
 for(int y=h/20;y<h*3/4;y+=5)for(int x=w/20;x<w*19/20;x+=5){++rest;if(image.getPixelAt(x,y).getPerceivedBrightness()<.3f)++dark;}
 return bright*100>keys*50&&dark*100>rest*75;}
// Small picture in the log, for machines whose files cannot be fetched.
void thumbnail(const juce::Image& image,const juce::String& name){const auto reduced=image.rescaled(354,246,juce::Graphics::highResamplingQuality);juce::MemoryOutputStream out;juce::JPEGImageFormat jpeg;jpeg.setQuality(.6f);jpeg.writeImageToStream(reduced,out);std::cout<<"IMAGE "<<name<<" "<<juce::Base64::toBase64(out.getData(),out.getDataSize())<<std::endl;}
void save(const juce::Image& image,const juce::File& file){file.deleteFile();juce::FileOutputStream out(file);juce::PNGImageFormat().writeImageToStream(image,out);}
struct Frame final:juce::Component{void paint(juce::Graphics& g)override{g.fillAll(juce::Colours::darkblue);}};
}
int main(int argc,char** argv){
 juce::ScopedJuceInitialiser_GUI gui;if(argc<3)return 2;const juce::File shots(juce::String::fromUTF8(argv[2]));shots.createDirectory();const double limit=argc>3?juce::String(argv[3]).getDoubleValue():0;
 juce::VST3PluginFormat format;juce::OwnedArray<juce::PluginDescription> types;format.findAllTypesForFile(types,juce::File(juce::String::fromUTF8(argv[1])).getFullPathName());if(types.isEmpty()){std::cout<<"FAIL plugin not found"<<std::endl;return 1;}
 juce::String error;auto plugin=format.createInstanceFromDescription(*types[0],48000,512,error);if(!plugin){std::cout<<"FAIL "<<error<<std::endl;return 1;}plugin->prepareToPlay(48000,512);
 const auto openOnce=[&](int cycle,int gap,double& closing){
  Frame frame;frame.setOpaque(true);const auto start=now();std::unique_ptr<juce::AudioProcessorEditor> editor(plugin->createEditorIfNeeded());if(!editor)return -1.;
  frame.setBounds(20,20,editor->getWidth(),editor->getHeight());frame.addToDesktop(0);frame.setAlwaysOnTop(true);frame.setVisible(true);frame.addAndMakeVisible(*editor);frame.setSize(editor->getWidth(),editor->getHeight());
  const auto created=now()-start;double shown=-1;juce::Image image=capture((HWND)frame.getWindowHandle());if(cycle<2)thumbnail(image,"start-"+juce::String(cycle));while(now()-start<40000){pump(5);image=capture((HWND)frame.getWindowHandle());if(panelVisible(image)){shown=now()-start;break;}}
  save(image,shots.getChildFile("open-"+juce::String(cycle)+".png"));if(cycle<2||cycle==8||shown<0)thumbnail(image,"open-"+juce::String(cycle));pump(400);const auto c=now();editor.reset();frame.removeFromDesktop();closing=now()-c;pump(gap);std::cout<<"cycle "<<cycle<<" (closed for "<<gap<<" ms after): window call "<<juce::roundToInt(created)<<" ms, panel on screen "<<juce::roundToInt(shown)<<" ms, close "<<juce::roundToInt(closing)<<" ms"<<std::endl;return shown;};
 double closing=0,worst=0,worstClose=0;bool ok=true;const double first=openOnce(0,1500,closing);ok&=first>=0;int cycle=1;
 for(int gap:{1500,1500,0,0,300,5000,0}){const double ms=openOnce(cycle++,gap,closing);ok&=ms>=0;worst=std::max(worst,ms);worstClose=std::max(worstClose,closing);}
 // closing during the first load must not leave a browser that never finishes
 {auto second=format.createInstanceFromDescription(*types[0],48000,512,error);std::swap(plugin,second);{Frame f;f.setBounds(20,20,900,700);f.addToDesktop(0);std::unique_ptr<juce::AudioProcessorEditor> e(plugin->createEditorIfNeeded());f.setVisible(true);f.addAndMakeVisible(*e);pump(60);e.reset();}
  const double ms=openOnce(cycle++,200,closing);std::cout<<(ms>=0?"PASS ":"FAIL ")<<"Reopening after closing in the middle of the first load ("<<juce::roundToInt(ms)<<" ms)"<<std::endl;ok&=ms>=0;std::swap(plugin,second);second.reset();}
 {auto third=format.createInstanceFromDescription(*types[0],48000,512,error);std::swap(plugin,third);const double ms=openOnce(cycle++,100,closing);std::cout<<"SECOND INSTANCE first open "<<juce::roundToInt(ms)<<" ms"<<std::endl;ok&=ms>=0;std::swap(plugin,third);}
 std::cout<<"WINDOW first open "<<juce::roundToInt(first)<<" ms; slowest reopen "<<juce::roundToInt(worst)<<" ms; slowest close "<<juce::roundToInt(worstClose)<<" ms"<<std::endl;
 if(limit>0&&worst>limit){std::cout<<"FAIL reopening takes longer than "<<limit<<" ms"<<std::endl;ok=false;}
 plugin.reset();std::cout<<(ok?"ALL WINDOW TESTS PASSED":"WINDOW TESTS FAILED")<<std::endl;return ok?0:1;
}
#else
int main(){std::cout<<"SKIP window QA (Windows only)"<<std::endl;return 0;}
#endif

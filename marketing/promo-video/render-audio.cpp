// Renders the promo soundtrack: the synth part is played by the real RADICAL KRICKER engine (Source/Engine.h)
// following build/timeline.txt; kick, hats and transition FX are small procedural sounds around it.
// Also writes build/meters.json (per video frame: peakL, peakR, voices, scope) so the UI shows the real signal.
#include "../../Source/Engine.h"
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>
#include <random>
#include <algorithm>
using namespace sting;
struct Ev{double t;char kind;int a;double b,c;std::string s;};
static const double SR=48000;
static void wav(const char* file,const std::vector<float>& L,const std::vector<float>& R){std::ofstream f(file,std::ios::binary);auto w16=[&](uint16_t v){f.put((char)v);f.put((char)(v>>8));};auto w32=[&](uint32_t v){w16((uint16_t)v);w16((uint16_t)(v>>16));};
 const uint32_t n=(uint32_t)L.size();f.write("RIFF",4);w32(36+n*4);f.write("WAVEfmt ",8);w32(16);w16(1);w16(2);w32(48000);w32(48000*4);w16(4);w16(16);f.write("data",4);w32(n*4);
 for(uint32_t i=0;i<n;i++){w16((uint16_t)(int16_t)std::lround(std::clamp(L[i],-1.f,1.f)*32767));w16((uint16_t)(int16_t)std::lround(std::clamp(R[i],-1.f,1.f)*32767));}}
int main(int argc,char** argv){
 const std::string dir=argc>1?argv[1]:"build";std::ifstream in(dir+"/timeline.txt");std::vector<Ev> ev;std::string line;double end=0;
 while(std::getline(in,line)){std::istringstream s(line);char k;s>>k;Ev e{};e.kind=k;s>>e.t;if(k=='V'||k=='W'){s>>e.a>>e.b;}else if(k=='N'||k=='M'){s>>e.a>>e.b>>e.c;}else if(k=='D'){s>>e.s>>e.b;}else if(k=='F'){s>>e.s>>e.b;}else if(k=='B'){s>>e.b;}else if(k=='E'){end=e.t;continue;}ev.push_back(e);}
 std::stable_sort(ev.begin(),ev.end(),[](const Ev& x,const Ev& y){return x.t<y.t;});
 // note offs as events
 std::vector<Ev> offs;for(auto& e:ev){if(e.kind=='N')offs.push_back({e.t+e.b,'O',e.a,0,0,""});if(e.kind=='M')offs.push_back({e.t+e.b,'Q',e.a,0,0,""});}ev.insert(ev.end(),offs.begin(),offs.end());
 std::stable_sort(ev.begin(),ev.end(),[](const Ev& x,const Ev& y){return x.t<y.t||(x.t==y.t&&(x.kind=='O'||x.kind=='Q')&&!(y.kind=='O'||y.kind=='Q'));});
 const size_t total=(size_t)(end*SR)+(size_t)SR*2;std::vector<float> sL(total),sR(total),bL(total),bR(total),dL(total),fxL(total),fxR(total);
 Engine e;e.bpm=161.5;Engine eb;eb.bpm=161.5;bool prepared=false,bprep=false;size_t k=0;
 for(size_t n=0;n<total;n++){const double t=n/SR;
  while(k<ev.size()&&ev[k].t<=t){auto& x=ev[k++];
   if(x.kind=='V'){e.values[(size_t)x.a]=(float)x.b;}
   else if(x.kind=='W'){eb.values[(size_t)x.a]=(float)x.b;}
   else if(x.kind=='M'){if(!bprep){eb.prepare(SR);bprep=true;}eb.noteOn(1,x.a,1);}
   else if(x.kind=='Q'){eb.noteOff(1,x.a);}
   else if(x.kind=='N'){if(!prepared){e.prepare(SR);prepared=true;}e.noteOn(1,x.a,(float)x.c);}
   else if(x.kind=='O'){e.noteOff(1,x.a);}
   else if(x.kind=='B'){e.pitchWheel(1,(int)std::lround(8192+x.b/2*8192));}}
  if(!prepared){e.prepare(SR);prepared=true;}
  if(!bprep){eb.prepare(SR);bprep=true;}
  auto o=e.next();sL[n]=o[0];sR[n]=o[1];auto ob=eb.next();bL[n]=ob[0];bR[n]=ob[1];}
 // meters for the UI (30 fps), from the synth part only — that is what the plugin's own meters show
 {std::ofstream m(dir+"/meters.json");m<<"[";const size_t step=(size_t)(SR/30);bool first=true;
  for(size_t f=0;f*step<(size_t)(end*SR);f++){const size_t c=f*step;float pl=0,pr=0;for(size_t i=c>=step?c-step:0;i<c;i++){pl=std::max(pl,std::fabs(sL[i]));pr=std::max(pr,std::fabs(sR[i]));}
   m<<(first?"":",")<<"["<<pl<<","<<pr<<",[";first=false;for(int i=0;i<256;i++){const size_t idx=c>=512?c-512+(size_t)i*2:0;m<<(i?",":"")<<(std::round(sL[idx]*1000)/1000);}m<<"]]";}
  m<<"]";}
 // drums
 std::mt19937 rng(7);std::uniform_real_distribution<float> U(-1,1);
 std::vector<float> duck(total,1.f);
 for(auto& x:ev){if(x.kind!='D')continue;const size_t s0=(size_t)(x.t*SR);const float vel=(float)x.b;
  if(x.s=="kick"){ // newstyle kick: click, fast pitch drop, hard-clipped tonal tail on A1
   double ph=0;for(size_t i=0;i<(size_t)(0.36*SR)&&s0+i<total;i++){const double tt=i/SR;const double f=55+480*std::exp(-tt*70);ph+=2*M_PI*f/SR;
    const double body=std::sin(ph)*(tt<0.012?1.0:std::exp(-(tt-0.012)*3.2)),drive=std::tanh(7.0*body)*.9;const double click=i<90?U(rng)*.5*(1-i/90.0):0;dL[s0+i]+=(float)((drive+click)*(tt>0.3?(0.36-tt)/0.06:1));}
   for(size_t i=0;i<(size_t)(0.2*SR)&&s0+i<total;i++){const double tt=i/SR;duck[s0+i]=std::min(duck[s0+i],(float)(0.35+0.65*std::min(1.0,tt/0.16)));}}
  else if(x.s=="hat"){float hp=0,prev=0;for(size_t i=0;i<(size_t)(0.09*SR)&&s0+i<total;i++){const float w=U(rng);hp=.85f*(hp+w-prev);prev=w;dL[s0+i]+=hp*.16f*(float)std::exp(-i/SR*38);}}
  else if(x.s=="snare"){float hp=0,prev=0;double ph=0;for(size_t i=0;i<(size_t)(0.12*SR)&&s0+i<total;i++){const double tt=i/SR;const float w=U(rng);hp=.6f*(hp+w-prev);prev=w;ph+=2*M_PI*190/SR;dL[s0+i]+=(float)((hp*.5+std::sin(ph)*.25*std::exp(-tt*30))*std::exp(-tt*22)*.55*vel);}}}
 // FX
 for(auto& x:ev){if(x.kind!='F')continue;const size_t s0=(size_t)(x.t*SR);
  if(x.s=="click"){for(size_t i=0;i<(size_t)(0.03*SR)&&s0+i<total;i++){const double tt=i/SR;const float v=(float)((std::sin(2*M_PI*1900*tt)*.5+U(rng)*.5)*std::exp(-tt*190))*.32f;fxL[s0+i]+=v;fxR[s0+i]+=v;}}
  else if(x.s=="whoosh"||x.s=="riser"){const double d=x.s=="riser"?x.b:0.55;float lo=0,bp=0;double pan=0;
   for(size_t i=0;i<(size_t)(d*SR)&&s0+i<total;i++){const double p=i/(d*SR);const double fc=x.s=="riser"?300*std::pow(30.0,p):600*std::pow(12.0,p);const float F=(float)(2*std::sin(M_PI*std::min(fc,9000.0)/SR));
    const float in=U(rng);lo+=F*bp;const float hi=in-lo-.35f*bp;bp+=F*hi;const double a=(x.s=="riser"?p*p:std::sin(M_PI*p))*(x.s=="riser"?.5:.6);pan=std::sin(M_PI*p*1.0);
    fxL[s0+i]+=(float)(bp*a*(1-.4*pan));fxR[s0+i]+=(float)(bp*a*(.6+.4*pan));}}
  else if(x.s=="impact"){double ph=0;for(size_t i=0;i<(size_t)(1.6*SR)&&s0+i<total;i++){const double tt=i/SR,f=38+90*std::exp(-tt*14);ph+=2*M_PI*f/SR;const float v=(float)(std::tanh(2*std::sin(ph))*std::exp(-tt*2.6)*.9+U(rng)*std::exp(-tt*7)*.35);fxL[s0+i]+=v;fxR[s0+i]+=v;}}}
 // mix: synth, drums (mono), FX; gentle soft clip; normalise to -1 dBFS
 float sp=0;for(size_t n=0;n<total;n++)sp=std::max(sp,std::fabs(sL[n]));const float SG=sp>0?.8f/sp:1;std::printf("synth raw peak %.2f\n",sp);
 std::vector<float> L(total),R(total);float peak=0;
 for(size_t n=0;n<total;n++){const float d=dL[n]*1.05f;const float sg=SG*.9f;L[n]=std::tanh(.6f*(sL[n]*sg+bL[n]*SG*.5f+d+fxL[n]*.6f));R[n]=std::tanh(.6f*(sR[n]*sg+bR[n]*SG*.5f+d+fxR[n]*.6f));peak=std::max(peak,std::max(std::fabs(L[n]),std::fabs(R[n])));}
 const float g=peak>0?.89f/peak:1;for(size_t n=0;n<total;n++){L[n]*=g;R[n]*=g;}
 const size_t keep=(size_t)(end*SR)+(size_t)(0.5*SR);L.resize(keep);R.resize(keep);
 for(size_t i=0;i<(size_t)(0.5*SR);i++){const float a=1-(float)i/(0.5f*SR);L[keep-1-((size_t)(0.5*SR)-1-i)]*=1;(void)a;}
 wav((dir+"/audio.wav").c_str(),L,R);wav((dir+"/synth.wav").c_str(),sL,sR);
 std::printf("rendered %.1f s, synth peak gain %.2f\n",keep/SR,g);}

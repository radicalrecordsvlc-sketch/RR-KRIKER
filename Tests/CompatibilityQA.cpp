#include "../Source/Engine.h"
#include "../Source/FactoryPresets.h"
// Frozen, attributed 0.1.1 source: a real regression reference, never shipped as DSP.
// The frozen baseline calls polyBlep unqualified (MSVC accepts that, GCC/Clang do not): provide it in its namespace.
namespace sting_old{inline double polyBlep(double t,double dt){return sting::polyBlep(t,dt);}}
#define sting sting_old
#include "Baseline_0_1_1/Engine.h"
#undef sting
#include <iostream>
#include <string>
#include <chrono>
#include <vector>
#include <algorithm>
int main(){int failures=0;bool ranges=true;for(size_t n=0;n<sting_old::Count;++n){const auto& a=sting::specs[n];const auto& b=sting_old::specs[n];ranges&=std::string(a.id)==b.id&&a.min==b.min&&a.max==b.max&&a.def==b.def&&a.step==b.step&&a.skew==b.skew&&std::string(a.choices)==b.choices;}std::cout<<(ranges?"PASS ":"FAIL ")<<"All 49 original parameter indices, IDs, ranges, defaults and normalized mappings unchanged\n";if(!ranges)++failures;
 for(int scenario=0;scenario<6;++scenario){sting::Engine current;sting_old::Engine previous;auto values=sting::defaults();
  if(scenario>=1&&scenario<=3)values=sting::newstylePresets[(size_t)scenario-1];
  if(scenario==4){values[sting::Dual]=1;values[sting::Mix]=.45f;values[sting::Fine2]=9;}
  if(scenario==5){values[sting::Mode]=1;values[sting::Glide]=0;}
  current.values=values;for(size_t n=0;n<sting_old::Count;++n)previous.values[n]=values[n];current.prepare(48000);previous.prepare(48000);bool identical=true;std::vector<std::array<float,2>> actual;
  for(int n=0;n<48000;++n){if(n==0){current.noteOn(1,60,1);previous.noteOn(1,60,1);}if(n==12000){current.noteOn(1,67,.7f);previous.noteOn(1,67,.7f);}if(n==24000){current.noteOff(1,60);previous.noteOff(1,60);}if(n==36000){current.noteOff(1,67);previous.noteOff(1,67);}
   actual.push_back(current.next());const auto b=previous.next();if(n>=16)for(size_t c=0;c<2;++c)identical&=actual[(size_t)n-16][c]==b[c];}
  std::cout<<(identical?"PASS ":"FAIL ")<<"Classic waveform and envelopes unchanged after removing old 16 sample delay: scenario "<<scenario<<'\n';if(!identical)++failures;
 }
 // In Classic, Optimized removes delay without altering the waveform or envelopes.
 for(int patch=0;patch<4;++patch){sting::Engine direct;sting_old::Engine previous;auto values=patch?sting::newstylePresets[(size_t)patch-1]:sting::defaults();values[sting::Quality]=0;direct.values=values;for(size_t n=0;n<sting_old::Count;++n)previous.values[n]=values[n];direct.prepare(48000);previous.prepare(48000);std::vector<std::array<float,2>> actual;bool identical=true;
  for(int n=0;n<24000;++n){if(n==0){direct.noteOn(1,60,1);previous.noteOn(1,60,1);}if(n==12000){direct.noteOff(1,60);previous.noteOff(1,60);}actual.push_back(direct.next());const auto old=previous.next();if(n>=16)for(size_t c=0;c<2;++c)identical&=actual[(size_t)n-16][c]==old[c];}
  std::cout<<(identical?"PASS ":"FAIL ")<<"Optimized Classic preserves waveform and envelope after removing 16 samples: patch "<<patch<<'\n';if(!identical)++failures;
 }
 // Timing is evidence for this machine, not a hard real-time guarantee.
 auto benchmark=[](bool legacy,int quality){std::vector<double> elapsed;volatile float sink=0;for(int trial=0;trial<3;++trial){const auto start=std::chrono::steady_clock::now();if(legacy){sting_old::Engine e;e.values[sting_old::Quality]=(float)quality;e.values[sting_old::Dual]=1;e.prepare(48000);for(int n=0;n<8;++n)e.noteOn(1,48+n*3,1);for(int n=0;n<16000;++n)sink=e.next()[0];}else{sting::Engine e;e.values[sting::Quality]=(float)quality;e.values[sting::Dual]=1;e.prepare(48000);for(int n=0;n<8;++n)e.noteOn(1,48+n*3,1);for(int n=0;n<16000;++n)sink=e.next()[0];}elapsed.push_back(std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-start).count());}std::sort(elapsed.begin(),elapsed.end());return elapsed[1];};
 for(int quality=0;quality<2;++quality){const double old=benchmark(true,quality),direct=benchmark(false,quality);std::cout<<"BENCH 8 notes + Dual, 16000 frames, median of 3: quality "<<quality<<", original "<<old<<" ms, Optimized "<<direct<<" ms\n";}
 return failures?1:0;
}

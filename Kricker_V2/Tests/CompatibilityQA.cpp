#include "../Source/Engine.h"
#include "../Source/FactoryPresets.h"
// Frozen, attributed 0.1.1 source: a real regression reference, never shipped as DSP.
#define sting sting_old
#include "Baseline_0_1_1/Engine.h"
#undef sting
#include <iostream>
#include <string>
int main(){int failures=0;bool ranges=true;for(size_t n=0;n<sting_old::Count;++n){const auto& a=sting::specs[n];const auto& b=sting_old::specs[n];ranges&=std::string(a.id)==b.id&&a.min==b.min&&a.max==b.max&&a.def==b.def&&a.step==b.step&&a.skew==b.skew&&std::string(a.choices)==b.choices;}std::cout<<(ranges?"PASS ":"FAIL ")<<"All 49 original parameter indices, IDs, ranges, defaults and normalized mappings unchanged\n";if(!ranges)++failures;
 for(int scenario=0;scenario<7;++scenario){sting::Engine current;sting_old::Engine previous;auto values=sting::defaults();
  if(scenario>=1&&scenario<=3)values=sting::newstylePresets[(size_t)scenario-1];
  if(scenario==4)values[sting::Quality]=1;
  if(scenario==5){values[sting::Dual]=1;values[sting::Mix]=.45f;values[sting::Fine2]=9;}
  if(scenario==6){values[sting::Mode]=1;values[sting::Glide]=0;}
  current.values=values;for(size_t n=0;n<sting_old::Count;++n)previous.values[n]=values[n];current.prepare(48000);previous.prepare(48000);bool identical=true;
  for(int n=0;n<48000;++n){if(n==0){current.noteOn(1,60,1);previous.noteOn(1,60,1);}if(n==12000){current.noteOn(1,67,.7f);previous.noteOn(1,67,.7f);}if(n==24000){current.noteOff(1,60);previous.noteOff(1,60);}if(n==36000){current.noteOff(1,67);previous.noteOff(1,67);}
   const auto a=current.next(),b=previous.next();for(size_t c=0;c<2;++c)identical&=a[c]==b[c];}
  std::cout<<(identical?"PASS ":"FAIL ")<<"0.1.1 bit-identical audio: "<<(scenario==0?"INIT":scenario<=3?"Newstyle "+std::to_string(scenario):scenario==4?"Clean 2x":scenario==5?"Dual polyphonic chord":"Mono with Glide zero")<<'\n';if(!identical)++failures;
 }
 return failures?1:0;
}

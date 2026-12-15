#pragma once
#include "Parameters.h"
#include <atomic>
#include <algorithm>
#include <cmath>
#include <cstdint>
namespace sting {
inline bool randomEligible(size_t p){return p==AmpHold||p==AmpCurve||(p>=L1Phase&&p<=L10Effect)||p==Wt1StudioBank||p==Wt2StudioBank||p==Fm1NoiseColorBank||p==Fm2NoiseColorBank||p<=FRelease||(p>=MotionOn&&p<=ExtraWave)||(p>=Step0&&p<=Step15)||(p>=Wt1&&p<=L2Step15)||p==Glide||p==Velocity||p==FilterCharacter||p==FilterInput||p==Fm1Noise||p==Fm2Noise||p==Wt1Bank||p==Wt2Bank||(p>=Fm1NoiseTone&&p<=Wt2Warp)||(p>=L1HiRes&&p<=Fm2NoisePitch)||(p>=L3Wave&&p<=L4Point63)||(p>=L5Wave&&p<=L10Point63);}
inline bool gestureParameter(size_t p){return p==AmpHold||p==AmpCurve||(p>=L1Phase&&p<=L10Effect)||(p>=Coarse1&&p<=Wave2&&p!=Wave1&&p!=Wave2)||(p>=L1Wave&&p<=FRelease)||(p>=MotionOn&&p<=MotionPhase)||(p>=Step0&&p<=Step15)||(p>=L1Custom&&p<=L2Step15)||p==ExtraTune||p==Glide||(p>=L1HiRes&&p<=L2Point63)||(p>=L3Wave&&p<=L4Point63)||(p>=L5Wave&&p<=L10Point63);}
struct RandomRule {float min=0,max=1,amount=1;bool enabled=false,locked=false;bool operator==(const RandomRule&)const=default;};
struct RandomPlan {
 std::array<RandomRule,Count> rules{};uint32_t seed=12345;float amount=.35f;bool keepGesture=true,explore=false;int autoMode=0,division=5;
 bool operator==(const RandomPlan&)const=default;
 RandomPlan(){for(size_t i=0;i<Count;++i){rules[i].min=specs[i].min;rules[i].max=specs[i].max;rules[i].enabled=i==Wave1||i==Wave2||i==Mix||i==Fm;}rules[Wave1].max=rules[Wave2].max=2;rules[Fm].max=.45f;rules[Fm1Amount].max=.3f;rules[Fm2Amount].max=.4f;rules[Res].max=.8f;}
};
inline uint32_t randomNext(uint32_t& seed){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return seed;}
inline Values randomVariation(const Values& base,const RandomPlan& plan,uint32_t seed){Values out=base;if(!seed)seed=0x6d2b79f5;
 for(size_t i=0;i<Count;++i){const auto& rule=plan.rules[i];if(!randomEligible(i)||!rule.enabled||rule.locked||(plan.keepGesture&&gestureParameter(i)))continue;
  const auto& spec=specs[i];const float min=std::clamp(rule.min,spec.min,spec.max),max=std::clamp(rule.max,min,spec.max),amount=std::clamp(plan.amount*rule.amount,0.f,1.f);if(amount<=0)continue;
  const double u=randomNext(seed)/4294967296.;float value=base[i];
  if(spec.choices[0]){if(u>=amount)continue;const int low=(int)std::ceil(min),high=(int)std::floor(max);if(high<low)continue;value=(float)(low+(int)(randomNext(seed)/4294967296.*(high-low+1)));}
  else {const double n=std::pow(std::clamp((base[i]-spec.min)/(spec.max-spec.min),0.f,1.f),spec.skew),target=plan.explore?u:n+(u*2-1)*amount*.5;const double position=plan.explore?n+(target-n)*amount:target;value=spec.min+(spec.max-spec.min)*(float)std::pow(std::clamp(position,0.,1.),1/spec.skew);value=std::round(value/spec.step)*spec.step;}
  out[i]=std::clamp(value,min,max);
 }return out;
}
// Message/host threads publish scalar atomics. The audio thread takes one bounded
// snapshot; an overlapping publication is deferred to the following block.
class RandomMailbox {
 std::array<std::atomic<float>,Count> low{},high{},depth{};
 std::array<std::atomic<unsigned int>,Count> flags{};
 std::atomic<uint64_t> revision{0};std::atomic<uint32_t> seed{12345};std::atomic<float> amount{.35f};std::atomic<int> options{1},mode{0},division{5};
public:
 RandomMailbox(){publish(RandomPlan{});}
 void publish(const RandomPlan& plan){revision.fetch_add(1,std::memory_order_acq_rel);for(size_t i=0;i<Count;++i){low[i].store(plan.rules[i].min);high[i].store(plan.rules[i].max);depth[i].store(plan.rules[i].amount);flags[i].store((plan.rules[i].enabled?1u:0u)|(plan.rules[i].locked?2u:0u));}seed.store(plan.seed);amount.store(plan.amount);options.store((plan.keepGesture?1:0)|(plan.explore?2:0));mode.store(plan.autoMode);division.store(plan.division);revision.fetch_add(1,std::memory_order_release);}
 bool consume(RandomPlan& plan,uint64_t& seen)const{const auto before=revision.load(std::memory_order_acquire);if((before&1)||before==seen)return false;RandomPlan candidate;
  for(size_t i=0;i<Count;++i){candidate.rules[i]={low[i].load(),high[i].load(),depth[i].load(),(flags[i].load()&1)!=0,(flags[i].load()&2)!=0};}candidate.seed=seed.load();candidate.amount=amount.load();const int bits=options.load();candidate.keepGesture=(bits&1)!=0;candidate.explore=(bits&2)!=0;candidate.autoMode=mode.load();candidate.division=division.load();if(revision.load(std::memory_order_acquire)!=before)return false;plan=candidate;seen=before;return true;
 }
};
class RandomRuntime {
 Values base=defaults(),previous=defaults(),targets=defaults();std::array<bool,Count> active{};
public:
 uint32_t generation=0;
 void reset(){active.fill(false);generation=0;}
 void setBase(const Values& v,Values& render){for(size_t i=0;i<Count;++i){if(v[i]!=previous[i])active[i]=false;previous[i]=v[i];base[i]=v[i];render[i]=active[i]?targets[i]:v[i];}}
 void trigger(const RandomPlan& plan,Values& render,uint32_t eventIndex){targets=randomVariation(base,plan,plan.seed+eventIndex*0x9e3779b9u);for(size_t i=0;i<Count;++i){active[i]=randomEligible(i)&&targets[i]!=base[i];render[i]=active[i]?targets[i]:base[i];}++generation;}
};
}

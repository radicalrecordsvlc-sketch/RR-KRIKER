#include "../Source/Engine.h"
#include <iostream>
#include <fstream>
#include <filesystem>
#include <vector>
#include <random>
#include <chrono>
using namespace sting;
int failed=0,passed=0;
void check(bool ok,const char* label){std::cout<<(ok?"PASS ":"FAIL ")<<label<<'\n';if(ok)++passed;else ++failed;}
std::vector<float> render(Values values,int count=24000,int note=69,double sr=48000){Engine e;e.values=values;e.prepare(sr);e.noteOn(1,note,1);std::vector<float> out;out.reserve((size_t)count);for(int i=0;i<count;++i)out.push_back(e.next()[0]);return out;}
double energy(const std::vector<float>& x,size_t start=1000){double v=0;for(size_t i=start;i<x.size();++i)v+=x[i]*x[i];return std::sqrt(v/std::max<size_t>(1,x.size()-start));}
double diff(const std::vector<float>& a,const std::vector<float>& b){double s=0;for(size_t i=0;i<std::min(a.size(),b.size());++i)s+=std::abs(a[i]-b[i]);return s/a.size();}
void wav(const std::filesystem::path& file,const std::vector<float>& x){std::ofstream f(file,std::ios::binary);auto w16=[&](uint16_t v){f.put((char)v);f.put((char)(v>>8));};auto w32=[&](uint32_t v){w16((uint16_t)v);w16((uint16_t)(v>>16));};f.write("RIFF",4);w32((uint32_t)(36+x.size()*2));f.write("WAVEfmt ",8);w32(16);w16(1);w16(1);w32(48000);w32(96000);w16(2);w16(16);f.write("data",4);w32((uint32_t)(x.size()*2));for(auto v:x)w16((uint16_t)(int16_t)(std::clamp(v,-1.f,1.f)*32767));}
int main(int argc,char** argv){
 auto init=defaults();check(init[Mix]==0&&init[Sub]==0&&init[Fm]==0&&init[Ring]==0&&init[Dist]==0&&init[L1Amt]==0&&init[L2Amt]==0,"INIT is one unmodulated saw, no sub or effects");
 const auto saw=render(init);check(energy(saw)>.08&&energy(saw)<.3,"INIT produces audible audio with headroom");
 {auto v=init;v[Wave1]=2;auto sine=render(v,48000);int crossings=0;for(size_t i=4801;i<sine.size();++i)if(sine[i-1]<0&&sine[i]>=0)++crossings;check(std::abs(crossings/.9-440)<2,"A4 sine tuning 440 Hz");v[Coarse1]=12;auto octave=render(v,48000);int up=0;for(size_t i=4801;i<octave.size();++i)if(octave[i-1]<0&&octave[i]>=0)++up;check(std::abs(up/.9-880)<2,"Coarse +12 is one octave");v[Coarse1]=0;v[Fine1]=100;auto fine=render(v,48000);int n=0;for(size_t i=4801;i<fine.size();++i)if(fine[i-1]<0&&fine[i]>=0)++n;check(std::abs(n/.9-440*ratio(1))<2,"Fine +100 cents is one semitone");}
 {auto a=init,b=init;a[Mix]=0;a[Wave2]=3;b[Mix]=0;b[Wave2]=2;b[Coarse2]=19;check(diff(render(a),render(b))<1e-8,"OSC2 cannot leak at mix zero");a=init;b=init;a[Mix]=1;b[Mix]=1;b[Wave1]=3;check(diff(render(a),render(b))<1e-8,"OSC1 cannot leak at mix one without FM");a=init;b=init;b[SubWave]=1;check(diff(render(a),render(b))<1e-8,"Muted OSC3 cannot leak");b[Sub]=.6f;check(diff(saw,render(b))>.02,"Optional sub oscillator adds signal");}
 {auto a=init,b=init;a[Wave1]=2;b=a;b[Pw]=.9f;check(diff(render(a),render(b))<1e-8,"PW does not change sine");a[Wave1]=1;b=a;b[Pw]=.9f;check(diff(render(a),render(b))>.05,"PW changes pulse waveform");}
 {auto a=init,b=init;a[Wave1]=2;a[Wave2]=2;a[Mix]=1;b=a;b[Fm]=.3f;check(diff(render(a),render(b))>.02,"OSC1 frequency-modulates OSC2");b=a;b[Ring]=1;b[Coarse1]=7;check(diff(render(a),render(b))>.02,"Ring modulation changes output");b=init;b[Dual]=1;check(diff(saw,render(b))>.005,"Dual detune changes output");b=init;b[Dist]=1;b[Drive]=24;check(diff(saw,render(b))>.05,"Distortion adds harmonics");}
 {auto a=init,b=init;a[Cut]=600;a[Filter]=2;b=a;b[Env]=5;b[FDecay]=.2f;b[FSustain]=0;check(diff(render(a),render(b))>.01,"Filter ADSR modulates cutoff");b=a;b[L1Dest]=1;b[L1Amt]=.8f;b[L1Rate]=6;check(diff(render(a),render(b))>.01,"LFO1 modulates filter");b=init;b[L2Dest]=2;b[L2Amt]=1;b[L2Rate]=7;check(diff(saw,render(b))>.01,"LFO2 modulates amplitude");}
 {Envelope env;env.on();for(int i=0;i<480;++i)env.next(.01f,.02f,.4f,48000);check(env.level>.99,"ADSR attack time 10 ms");for(int i=0;i<970;++i)env.next(.01f,.02f,.4f,48000);check(std::abs(env.level-.4)<.001,"ADSR decay reaches sustain");env.off(.1f,48000);for(int i=0;i<4810;++i)env.next(.01f,.02f,.4f,48000);check(env.stage==Envelope::Idle,"ADSR release ends and frees voice");}
 {Engine e;e.prepare(48000);e.noteOn(1,60,1);for(int i=0;i<1000;++i)e.next();e.controller(1,64,127);e.noteOff(1,60);for(int i=0;i<12000;++i)e.next();check(e.active()==1,"Sustain holds a released note");e.controller(1,64,0);for(int i=0;i<12000;++i)e.next();check(e.active()==0,"Sustain release stops note");for(int n=40;n<80;++n)e.noteOn(1,n,1);check(e.active()==16,"Voice stealing bounded at 16 voices");e.controller(1,120,0);check(e.active()==0,"CC120 silences all voices");}
 {Engine e;e.values[Mode]=1;e.values[Glide]=.05f;e.prepare(48000);e.noteOn(1,60,1);e.next();e.noteOn(1,67,1);e.noteOff(1,67);check(e.voices[0].note==60&&e.active()==1,"Mono returns to a still-held note");e.noteOff(1,60);for(int i=0;i<20000;++i)e.next();check(e.active()==0,"Mono releases without stuck notes");}
 {Engine e;e.values[L1Sync]=1;e.values[L1Div]=7;e.prepare(48000);e.bpm=120;check(std::abs(e.lfoRate(0)-4)<1e-9,"LFO 1/8 sync is 4 Hz at 120 BPM");e.bpm=180;check(std::abs(e.lfoRate(0)-6)<1e-9,"LFO sync follows tempo changes");}
 {bool timing=true;for(double sr:{44100.,48000.,96000.})for(int quality=0;quality<2;++quality){Engine e;e.values[Mode]=1;e.values[Glide]=.1f;e.values[Quality]=(float)quality;e.prepare(sr);e.noteOn(1,60,1);e.next();e.noteOn(1,72,1);
   for(int i=0;i<(int)(sr*.05);++i)e.next();timing&=std::abs(e.voices[0].pitch-66)<.001;
   for(int i=0;i<(int)(sr*.05)+1;++i)e.next();timing&=std::abs(e.voices[0].pitch-72)<.001;
   e.noteOff(1,72);for(int i=0;i<(int)(sr*.05);++i)e.next();timing&=std::abs(e.voices[0].pitch-66)<.001;
  }check(timing,"Glide reaches octave destination in 100 ms, both directions, 44.1/48/96 kHz and 1x/2x");}
 {Engine e;e.values[Mode]=1;e.values[Glide]=.1f;e.values[Release]=0;e.prepare(48000);e.noteOn(1,60,1);e.next();e.noteOff(1,60);for(int i=0;i<12000;++i)e.next();e.noteOn(1,72,1);e.next();check(e.voices[0].pitch>60&&e.voices[0].pitch<60.01,"Mono portamento remembers pitch across silence with zero release");
  e.panic();e.noteOn(1,72,1);e.next();check(e.voices[0].pitch==72,"First note after PANIC starts at correct pitch");}
 {Engine e;e.values[Mode]=1;e.values[Glide]=.1f;e.values[Legato]=1;e.values[L1Amt]=.1f;e.prepare(48000);e.noteOn(1,60,1);for(int i=0;i<18000;++i)e.next();const auto phase=e.voices[0].phase;const auto lfo=e.voices[0].lfo;const float env=e.voices[0].amp.level;const auto stage=e.voices[0].amp.stage;
  e.noteOn(1,72,1);check(e.voices[0].amp.stage==stage&&e.voices[0].amp.level==env&&e.voices[0].lfo==lfo&&e.voices[0].phase==phase,"Legato overlap preserves ADSRs, oscillator phase and LFO phase");e.next();check(e.voices[0].pitch>60&&e.voices[0].pitch<60.01,"Legato overlapping notes glide from current pitch");
  e.noteOff(1,60);e.noteOff(1,72);e.noteOn(1,67,1);const bool retriggered=e.voices[0].amp.stage==Envelope::A&&e.voices[0].filter.stage==Envelope::A;e.next();check(e.voices[0].pitch==67&&retriggered,"Legato detached notes retrigger at their own pitch");}
 {Engine e;e.values[Mode]=1;e.values[Glide]=.1f;e.prepare(48000);e.noteOn(1,60,1);e.next();e.noteOn(1,72,1);for(int i=0;i<2400;++i)e.next();const double midpoint=e.voices[0].pitch;e.noteOn(1,55,1);check(e.voices[0].pitch==midpoint,"New destination during glide starts from current audible pitch");e.next();check(e.voices[0].pitch<midpoint&&e.voices[0].pitch>55,"Interrupted glide reverses smoothly");}
 {Engine e;e.values[Mode]=1;e.values[Glide]=.1f;e.prepare(48000);e.noteOn(1,60,1);e.next();e.noteOn(2,67,1);e.noteOff(2,67);check(e.voices[0].channel==1&&e.voices[0].note==60&&e.voices[0].held,"Mono priority returns across MIDI channels without stuck notes");e.noteOff(1,60);for(int i=0;i<20000;++i)e.next();check(e.active()==0,"Cross-channel mono sequence releases all voices");}
 {Engine e;e.values[Mode]=1;e.prepare(48000);e.noteOn(1,60,1);e.noteOn(1,60,1);e.noteOff(1,60);check(e.voices[0].held,"Mono repeated overlapping pitch survives first note-off");e.noteOff(1,60);for(int i=0;i<20000;++i)e.next();check(e.active()==0,"Mono repeated pitch releases after final note-off");
  e.values[Mode]=0;e.synchronise();e.noteOn(1,60,1);e.noteOn(1,60,1);e.noteOff(1,60);int held=0;for(auto& v:e.voices)if(v.held)++held;check(held==1,"Poly repeated pitch releases only one matching voice per note-off");}
 {Engine e;e.values[Mode]=1;e.values[Glide]=0;e.values[Legato]=0;e.prepare(48000);e.noteOn(1,60,1);e.next();e.noteOn(1,72,1);e.next();check(e.voices[0].pitch==72,"Zero Glide preserves immediate pitch transitions");}
 {Engine e;e.values[Mode]=1;e.values[Legato]=1;e.values[Velocity]=1;e.prepare(48000);e.noteOn(1,60,1);for(int i=0;i<1000;++i)e.next();e.noteOn(1,72,.2f);const bool heldLevel=e.voices[0].velocity==1;e.next();check(heldLevel&&e.voices[0].velocity<1&&e.voices[0].velocity>.9f,"Legato velocity changes are smoothed to avoid a sudden gain jump");}
 {bool timing=true,cutFast=true;for(double sr:{44100.,48000.,96000.})for(int q=0;q<2;++q){
  Engine e;e.values[Quality]=(float)q;e.prepare(sr);e.noteOn(1,60,1);for(int n=0;n<(int)(sr*.1);++n)e.next();e.values[Cut]=100;for(int n=0;n<(int)(sr*.003);++n)e.next();cutFast&=e.smooth[Cut]<500;
  e.noteOff(1,60);for(int n=0;n<(int)(sr*.12)-2;++n)e.next();timing&=e.active()>0;for(int n=0;n<8;++n)e.next();timing&=e.active()==0&&e.latency()==0;
 }check(timing,"Global engine preserves 120 ms release and has zero fixed latency at all rates and qualities");check(cutFast,"Global cutoff smoothing reaches below 500 Hz within 3 ms after a 20 kHz to 100 Hz change");}
 bool stable=true;std::mt19937 rng(456);auto start=std::chrono::steady_clock::now();
 {// B3: stealing the 17th voice must not click (sine, so any step is the steal itself)
  Engine e;e.values[Mode]=0;e.values[Mix]=0;e.values[Wave1]=2;e.values[Volume]=-24;e.prepare(48000);for(int n=0;n<16;++n)e.noteOn(1,36+n,1);float prev=0,steady=0,worst=0;for(int i=0;i<4800;++i){const float v=e.next()[0];steady=std::max(steady,std::abs(v-prev));prev=v;}
  e.noteOn(1,52,1);for(int i=0;i<2400;++i){const float v=e.next()[0];worst=std::max(worst,std::abs(v-prev));prev=v;}
  check(worst<steady,"B3 voice steal does not click");check(e.active()<=16,"B3 ghost voices are not counted as voices");}
 {// B5: noise oscillator does not follow the note pitch
  Engine a,b;for(Engine* e:{&a,&b}){e->values[Wave1]=3;e->values[Mix]=0;e->prepare(48000);}a.noteOn(1,48,1);b.noteOn(1,84,1);double sa=0,sb=0;int za=0,zb=0;float pa=0,pb=0;for(int i=0;i<24000;++i){const float x=a.next()[0],y=b.next()[0];sa+=x*x;sb+=y*y;if(pa<0&&x>=0)++za;if(pb<0&&y>=0)++zb;pa=x;pb=y;}
  check(std::abs((double)za-zb)<std::max(200.,.25*std::max(za,zb))&&sa>0&&sb>0,"B5 noise has no pitch-dependent periodicity");}
 {// B2: Mode/Quality change keeps sounding voices
  Engine e;e.prepare(48000);e.noteOn(1,60,1);for(int i=0;i<2000;++i)e.next();e.values[Quality]=1;for(int i=0;i<10;++i)e.next();check(e.active()==1,"B2 Quality change keeps the voice");e.values[Mode]=1;for(int i=0;i<10;++i)e.next();check(e.active()>=1,"B2 Mode change keeps the voice");}
 for(double sr:{44100.,48000.,96000.})for(int quality=0;quality<2;++quality)for(int mode=0;mode<6;++mode){Engine e;e.values[Quality]=(float)quality;e.values[Filter]=(float)mode;e.values[Res]=1;e.values[Env]=8;e.values[Cut]=10000;e.values[Fm]=1;e.values[Sub]=1;e.values[Dual]=1;e.values[Dist]=1;e.values[Drive]=36;e.values[Mix]=1;e.prepare(sr);for(int i=0;i<4;++i)e.noteOn(1,24+i*24,1);for(int i=0;i<4096;++i){if(i%128==0)e.values[Cut]=20+(float)(rng()%19980);const auto out=e.next();for(auto v:out)stable&=std::isfinite(v)&&std::abs(v)<1.1f;}}
 check(stable,"Stress: all filters, both engines, 44.1/48/96 kHz, max modulation, finite output");
 {Engine e;e.values[Dual]=1;e.values[Dist]=1;e.values[Drive]=36;e.values[Volume]=0;e.prepare(48000);for(int i=0;i<8;++i)e.noteOn(1,40+i*3,1);float peak=0;int pinned=0;bool finite=true;
  for(int i=0;i<48000;++i){const auto out=e.next();for(auto v:out){finite&=std::isfinite(v);peak=std::max(peak,std::abs(v));pinned+=std::abs(v)>=1.f;}}
  check(finite&&peak<=1.f&&pinned==0,"B6: 8 notes + Dual + Drive 36 dB at 0 dB master saturate softly, never pinned at full scale");}
 {auto response=[](double f){Engine e;e.values[Quality]=1;e.prepare(48000);std::array<SVF,4> s{};double peak=0;for(int i=0;i<96000;++i){float y=(float)std::sin(2*pi*f*i/96000.);for(size_t j=0;j<4;++j)y=s[j].tick(y,e.decimatorG,Engine::decimatorK[j]).low;if(i>48000)peak=std::max(peak,(double)std::abs(y));}return 20*std::log10(peak);};
  check(response(16000)>-.5&&response(28000)<-25&&response(32000)<-45,"B7: Clean decimation filter flat to 16 kHz, -25 dB at 28 kHz and -45 dB at 32 kHz (would alias to 20/16 kHz)");}
 {Engine e;e.prepare(48000);e.noteOn(1,60,.5f);float peak=0;for(int i=0;i<4800;++i)for(auto v:e.next())peak=std::max(peak,std::abs(v));check(peak>0&&peak<.891f,"B6: normal levels stay below the limiter knee (untouched)");}
 std::cout<<"Stress duration "<<std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count()<<" s\n";
 if(argc>1){std::filesystem::create_directories(argv[1]);wav(std::filesystem::path(argv[1])/"INIT_SAW_A4.wav",saw);auto v=init;v[Wave1]=2;v[Wave2]=2;v[Mix]=1;v[Fm]=.3f;wav(std::filesystem::path(argv[1])/"FM_DEMO_A4.wav",render(v,48000));
  Engine demo;demo.values[Mode]=1;demo.values[Legato]=1;demo.values[Glide]=.12f;demo.prepare(48000);std::vector<float> audio;audio.reserve(48000);for(int n=0;n<48000;++n){if(n==0)demo.noteOn(1,60,1);if(n==14400)demo.noteOn(1,72,1);if(n==21600)demo.noteOff(1,60);if(n==28800)demo.noteOn(1,67,1);if(n==36000)demo.noteOff(1,72);if(n==40800)demo.noteOff(1,67);audio.push_back(demo.next()[0]);}wav(std::filesystem::path(argv[1])/"PORTAMENTO_DEMO_120ms.wav",audio);
 }
 std::cout<<passed<<" passed, "<<failed<<" failed\n";return failed?1:0;
}

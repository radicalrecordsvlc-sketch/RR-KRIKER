(function(root){'use strict';
 const allowed=id=>['ampHold','ampCurve','wt1StudioBank','wt2StudioBank','fm1NoiseColorBank','fm2NoiseColorBank','wt1ExtraBank','wt2ExtraBank','wt1Warp','wt2Warp','fm1NoisePitch','fm2NoisePitch','fm1NoiseTone','fm2NoiseTone','fm1NoiseBlend','fm2NoiseBlend','fm1NoiseGrain','fm2NoiseGrain','cut','res','env','track','filter','coarse1','fine1','wave1','coarse2','fine2','wave2','mix','sub','subWave','pw','fm','ring','dual','attack','decay','sustain','release','fAttack','fDecay','fSustain','fRelease','glide','velocity','extraLevel','extraTune','extraWave','wt1','wt1Pos','wt2','wt2Pos','wt1Bank','wt2Bank','fm1Source','fm1Amount','fm2Source','fm2Amount','fm1Noise','fm2Noise','filterCharacter','filterInput'].includes(id)||/^l(?:[1-9]|10)(Phase|Smooth|Rise|Delay|Direction|Effect)$/.test(id)||/^l[12](Wave|Dest|Sync|Reset|Amt|Rate|Div|Custom|Curve|HiRes|OneShot|Point(?:[0-9]|[1-5][0-9]|6[0-3])|Step(?:[0-9]|1[0-5]))$/.test(id)||/^l(?:[3-9]|10)(Wave|Sync|Reset|Amt|Rate|Div|Custom|Curve|HiRes|OneShot|Point(?:[0-9]|[1-5][0-9]|6[0-3]))$/.test(id)||/^motion(On|Div|Reset|Shape|Swing|Slew|Pitch|Filter|Amp|Quant|Phase)$/.test(id)||/^step(?:[0-9]|1[0-5])$/.test(id);
 const gesture=id=>['ampHold','ampCurve','coarse1','fine1','coarse2','fine2','extraTune','glide','attack','decay','sustain','release','fAttack','fDecay','fSustain','fRelease'].includes(id)||/^l(?:[1-9]|10)/.test(id)||/^motion/.test(id)||/^step/.test(id);
 function defaults(schema){const plan={seed:12345,amount:.35,keepGesture:false,mode:'newstyle',autoMode:0,division:5,targets:Object.fromEntries(schema.filter(s=>allowed(s.id)).map(s=>[s.id,{enabled:['wave1','wave2','mix','fm'].includes(s.id)||Object.hasOwn(newstyleTargets,s.id)||/^l1Step(?:[0-9]|1[0-5])$/.test(s.id),locked:false,min:s.min,max:s.max,amount:1}])),favorites:[]};for(const [id,max]of Object.entries({wave1:2,wave2:2,fm:.45,fm1Amount:.3,fm2Amount:.4,res:.8}))if(plan.targets[id])plan.targets[id].max=max;return plan}
 function sanitize(schema,input){const plan=defaults(schema),number=(v,f)=>Number.isFinite(+v)?+v:f;plan.seed=number(input?.seed,12345)>>>0;plan.amount=Math.max(0,Math.min(1,number(input?.amount,.35)));plan.keepGesture=input?.keepGesture===true;plan.mode=['variation','explore'].includes(input?.mode)?input.mode:'newstyle';plan.autoMode=Math.max(0,Math.min(2,Math.round(number(input?.autoMode,0))));plan.division=Math.max(0,Math.min(11,Math.round(number(input?.division,5))));
  for(const s of schema){if(!allowed(s.id))continue;const r=input?.targets?.[s.id];if(!r)continue;const min=Math.max(s.min,Math.min(s.max,number(r.min,s.min))),max=Math.max(min,Math.min(s.max,number(r.max,s.max)));plan.targets[s.id]={enabled:r.enabled===true,locked:r.locked===true,min,max,amount:Math.max(0,Math.min(1,number(r.amount,1)))}}
  if(Array.isArray(input?.favorites))plan.favorites=input.favorites.slice(0,8).map(f=>({name:String(f.name||'Variante').slice(0,32),values:Object.fromEntries(schema.filter(s=>allowed(s.id)&&Number.isFinite(f.values?.[s.id])).map(s=>[s.id,Math.max(s.min,Math.min(s.max,f.values[s.id]))]))}));return plan;
 }
 function variation(schema,base,input,seed){const plan=sanitize(schema,input),out={...base};let random=(seed??plan.seed)>>>0;if(!random)random=0x6d2b79f5;const next=()=>{random^=random<<13;random^=random>>>17;random^=random<<5;return (random>>>0)/4294967296};
  for(const s of schema){const r=plan.targets[s.id];if(!allowed(s.id)||!r?.enabled||r.locked||(plan.keepGesture&&gesture(s.id)))continue;const amount=plan.amount*r.amount;if(amount<=0)continue;const u=next();let v=base[s.id];if(s.choices){if(u>=amount)continue;const low=Math.ceil(r.min),high=Math.floor(r.max);if(high<low)continue;v=low+Math.floor(next()*(high-low+1))}else{const n=Math.pow(Math.max(0,Math.min(1,(v-s.min)/(s.max-s.min))),s.skew),position=plan.mode==='explore'?n+(u-n)*amount:n+(u*2-1)*amount*.5;v=s.min+(s.max-s.min)*Math.pow(Math.max(0,Math.min(1,position)),1/s.skew);v=Math.round(v/s.step)*s.step}out[s.id]=Math.max(r.min,Math.min(r.max,v));}return out;
 }
 
 // Each articulation stays within a narrow family of partials, FM and pitch.
 const articulations=[
  {name:'Rebote',div:7,pitch:5,bank:1,texture:1,morph:.27,fm:.13,cut:4050,mix:.22,second:-12,decay:.15,points:[0,.67,.95,.51,.06,-.34,-.42,-.19,.13,.33,.15,-.09,-.13,-.07,0,0]},
  {name:'Púa FM',div:8,pitch:7,bank:2,texture:7,morph:.52,fm:.20,cut:4700,mix:.16,second:12,decay:.12,points:[0,.33,.74,1,.81,.48,.19,0,-.17,-.41,-.49,-.33,-.18,-.07,0,0]},
  {name:'Silbido',div:5,pitch:10,bank:0,texture:3,morph:.44,fm:.09,cut:3550,mix:.09,second:7,decay:.28,points:[0,.38,.77,1,.93,.8,.55,.31,.05,-.16,-.32,-.36,-.28,-.15,-.04,0]},
  {name:'Repique',div:7,pitch:4,bank:2,texture:4,morph:.68,fm:.16,cut:5000,mix:.41,second:0,decay:.105,points:[0,.83,.47,-.15,-.54,-.31,.13,.64,.32,-.18,-.43,-.22,.19,.28,.09,0]},
  {name:'Cuchilla',div:9,pitch:9,bank:2,texture:6,morph:.81,fm:.19,cut:8250,mix:.31,second:-12,decay:.22,source:3,points:[0,.95,.88,.68,.38,.18,0,-.14,-.38,-.72,-.34,.04,.16,.12,.04,0]},
  {name:'Hueco',div:5,pitch:6,bank:0,texture:8,morph:.2,fm:.115,cut:2300,mix:.27,second:12,decay:.35,oneshot:1,points:[0,-.2,-.54,-.75,-.67,-.39,.07,.53,.9,.95,.66,.28,.03,-.12,-.07,0]},
  {name:'Bucle goma',div:4,pitch:8,bank:1,texture:2,morph:.62,fm:.15,cut:2750,mix:.33,second:0,decay:.24,points:[0,-.2,-.33,-.36,-.21,.06,.48,.84,1,.7,.2,-.26,-.43,-.29,-.1,0]},
  {name:'Sirena rota',div:6,pitch:11,bank:2,texture:5,morph:.31,fm:.16,cut:6100,mix:.24,second:7,decay:.32,points:[0,.53,.84,.68,.13,-.51,-.81,-.56,-.1,.42,.67,.48,.07,-.24,-.18,0]}
 ];
 const newstyleTargets={coarse1:0,coarse2:-12,fine2:0,wt1:1,wt1Bank:1,wt1ExtraBank:0,wt1StudioBank:1,wt1Pos:.4,wt1Warp:.08,
  wt2:1,wt2Bank:0,wt2ExtraBank:0,wt2StudioBank:0,wt2Pos:.25,mix:.22,cut:4000,res:.25,
  fm1Source:2,fm1Amount:.15,fm1NoiseColorBank:1,fm1NoisePitch:0,
  attack:.004,decay:.18,sustain:.7,release:.12,ampHold:0,ampCurve:0,
  l1Dest:0,l1Amt:.5,l1Div:7,l1Sync:1,l1Reset:1,l1Custom:1,l1HiRes:0,l1OneShot:0,l1Curve:2,
  l1Phase:0,l1Smooth:.12,l1Rise:0,l1Delay:0,l1Direction:0,l1Effect:0};
 function newstyle(schema,base,input,seed){
  const plan=sanitize(schema,input),profile=articulations[(seed>>>0)%articulations.length];
  const jitter=(((Math.imul(seed>>>0,2654435761)>>>16)/65535)*2-1)*plan.amount;
  const shade=plan.amount;
  const values={...newstyleTargets,coarse2:profile.second,fine2:3+jitter*10,
   wt1StudioBank:profile.bank,wt1Bank:shade>.65?2:1,wt1Pos:profile.morph+jitter*.17,wt1Warp:.10+jitter*.12,
   wt2Pos:.24+jitter*.28,wt2Bank:profile.second===0?2:0,mix:profile.mix+jitter*.09,
   fm1Source:profile.source||2,fm1NoiseColorBank:profile.texture,fm1Amount:profile.fm+jitter*.045,fm1NoisePitch:jitter*10,
   cut:profile.cut+jitter*850,res:.19+shade*.22,attack:.004+shade*.008,
   sustain:profile.oneshot?.53:.81-shade*.23,ampCurve:-.18-shade*.35,release:.095+shade*.12,
   decay:profile.decay+jitter*.06,l1Amt:(profile.pitch+jitter*1.1)/12,l1Div:profile.div,
   l1OneShot:profile.oneshot||0,l1Smooth:.12+shade*.22};
  profile.points.forEach((value,i)=>values['l1Step'+i]=value*(1+jitter*.11));
  const result={};
  if(plan.amount>0)for(const s of schema){
   if(!Object.hasOwn(values,s.id))continue;
   const rule=plan.targets[s.id];
   if(!rule?.enabled||rule.locked||rule.amount===0||(plan.keepGesture&&gesture(s.id)))continue;
   const low=Math.ceil(rule.min/s.step)*s.step,high=Math.floor(rule.max/s.step)*s.step;
   if(high<low)continue;
   const target=values[s.id],value=s.choices?target:base[s.id]+(target-base[s.id])*rule.amount;
   result[s.id]=Math.max(low,Math.min(high,Math.round(value/s.step)*s.step));
  }
  return {name:profile.name,values:result};
 }
 const api={allowed,gesture,defaults,sanitize,variation,newstyle,families:articulations.map(profile=>profile.name)};if(typeof module!=='undefined')module.exports=api;else root.SynthRandom=api;
})(typeof window==='undefined'?globalThis:window);

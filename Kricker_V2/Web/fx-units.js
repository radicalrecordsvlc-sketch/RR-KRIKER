'use strict';

// Each entry maps one bank's normalized, automatable parameter to the real
// quantity used by that algorithm. A null means that the band has no control.
const scaled=(min,max,unit='',places=0,style='linear')=>({
 unit,places,
 actual:v=>{
  if(style==='log')return min*(max/min)**v;
  if(style==='square')return min+(max-min)*v*v;
  if(style==='bipolarCube')return (2*v-1)**3*max;
  return min+(max-min)*v;
 },
 normalized:v=>{
  if(style==='log')return Math.log(Math.max(min,v)/min)/Math.log(max/min);
  if(style==='square')return Math.sqrt(Math.max(0,(v-min)/(max-min)));
  if(style==='bipolarCube')return (Math.cbrt(v/max)+1)/2;
  return (v-min)/(max-min);
 }
});
const choices=(...items)=>({items});
const logHz=(lo,hi)=>scaled(lo,hi,'Hz',0,'log');
const db=(lo,hi)=>scaled(lo,hi,'dB',1);
const hz=(lo,hi,digits=0)=>scaled(lo,hi,'Hz',digits);
const percent=(lo=0,hi=100)=>scaled(lo,hi,'%');
const ms=(lo,hi,precision=0)=>scaled(lo,hi,'ms',precision);
const seconds=(lo,hi)=>scaled(lo,hi,'s',2,'square');
const division=choices(...specs.delayDiv.choices.split('|'));
const output=db(-12,12);
const shape=choices('Soft','Clip','Fold');
const rangeChoices=(count,start,step,unit)=>choices(...Array.from({length:count},(_,i)=>(start+i*step)+' '+unit));
const controlsByFx={
 1:[logHz(20,2000),logHz(100,20000),db(0,24),scaled(.7071,10.7071,'Q',2),choices('LP','HP','BP','Notch'),choices('12 dB/oct','24 dB/oct'),scaled(-.25,.25,'oct',2),output],
 2:[division,percent(0,85),scaled(300,17300,'Hz',0,'square'),scaled(.5,1.5,'×',2),logHz(20,2000),percent(),db(0,24),output],
 3:[seconds(.2,20),percent(),percent(0,200),ms(0,200),logHz(20,2000),logHz(1000,20000),percent(),percent()],
 4:[db(0,36),scaled(200,18200,'Hz',0,'square'),shape,logHz(20,2000),logHz(1000,20000),scaled(-1,1,'',2),percent(),output],
 5:[hz(.03,7.03,2),ms(0,12,1),percent(0,85),ms(4,34,1),scaled(0,180,'°'),rangeChoices(4,1,1,'voices'),logHz(500,20000),output],
 6:[hz(.03,7.03,2),ms(0,4,2),percent(0,85),ms(.2,8.2,2),scaled(0,180,'°'),rangeChoices(4,1,1,'voices'),logHz(500,20000),output],
 7:[hz(.03,7.03,2),scaled(0,3,'oct',2),percent(0,85),logHz(80,6400),rangeChoices(6,2,2,'stages'),scaled(0,180,'°'),choices('Positive','Negative'),output],
 8:[rangeChoices(15,2,1,'bit'),scaled(200,48000,'Hz',0,'square'),scaled(1,8,'×',2),percent(),percent(0,50),logHz(20,2000),logHz(1000,20000),output],
 9:[scaled(-24,24,'st',1),ms(35,160),percent(0,65),scaled(-50,50,'ct',1),scaled(0,180,'°'),logHz(20,2000),logHz(1000,20000),output],
 10:[choices('Stutter','Tape stop','Reverse','Freeze'),division,percent(-100,100),ms(1,50,1),ms(1,100,1),division,scaled(0,360,'°'),logHz(250,20000)],
 11:[db(-36,-6),scaled(1,20,':1',1),ms(20,820),ms(.1,100.1,1),db(0,24),db(0,24),choices('Normal','Multiband'),percent()],
 12:[logHz(10,10000),scaled(0,180,'°'),scaled(1,9,'×',2),choices('Sine','Triangle','Square'),logHz(20,2000),logHz(1000,20000),percent(),output],
 13:[logHz(50,1500),db(-18,18),logHz(200,8000),db(-18,18),scaled(.2,8,'Q',2),logHz(1500,18000),db(-18,18),output],
 14:[scaled(-2000,2000,'Hz',0,'bipolarCube'),hz(-50,50,1),percent(0,75),choices('Up','Down','Opposed'),scaled(0,180,'°'),logHz(20,2000),logHz(1000,20000),output],
 15:[logHz(35,4000),seconds(.2,10),percent(),scaled(0,100,'ct'),percent(),db(0,24),percent(0,200),output],
 16:[db(0,36),db(0,36),db(0,36),logHz(60,600),logHz(800,8000),shape,scaled(250,18250,'Hz',0,'square'),output],
 17:[hz(.03,7.03,2),percent(0,200),logHz(40,4000),scaled(.5,1.5,'×',2),percent(),percent(),percent(),output],
 18:[percent(0,200),percent(-100,100),logHz(20,2000),logHz(1000,20000),percent(),logHz(35,700),choices('Normal','Invert L','Invert R','Invert Both'),output],
 19:[ms(8,193),scaled(600,19600,'Hz',0,'square'),percent(),ms(0,85,1),percent(),scaled(20,400,'Hz',0,'square'),percent(0,200),output],
 20:[logHz(40,6000),null,percent(0,200),percent(0,200)],
 21:[logHz(40,6000),logHz(200,18000),percent(0,200),percent(0,200),percent(0,200)],
 22:[null,null,percent(0,200),percent(0,200)]
};
const mixUnit=percent();
function fxUnit(type,index){return index===8?mixUnit:controlsByFx[type]?.[index];}
function formatFxValue(type,index,value){
 const spec=fxUnit(type,index);
 if(!spec)return '—';
 if(spec.items)return spec.items[Math.round(value*(spec.items.length-1))];
 const actual=spec.actual(value);
 return actual.toFixed(spec.places)+(spec.unit==='%'||spec.unit===':1'?spec.unit:spec.unit?' '+spec.unit:'');
}
function valueForExactFx(type,index,raw){
 const spec=fxUnit(type,index);
 if(!spec)return null;
 const input=raw.trim().toLowerCase().replace(',','.').replace('−','-');
 if(spec.items){
  const choice=spec.items.findIndex(item=>item.toLowerCase()===input);
  return choice<0?null:choice/(spec.items.length-1);
 }
 const parsed=input.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(k?hz|ms|s|db|st|ct|%|q|oct|°|×|:1)?$/);
 if(!parsed)return null;
 let amount=Number(parsed[1]);const unit=parsed[2];
 if(unit==='khz'&&spec.unit==='Hz')amount*=1000;
 else if(unit==='s'&&spec.unit==='ms')amount*=1000;
 else if(unit==='ms'&&spec.unit==='s')amount/=1000;
 else if(unit&&unit!==spec.unit.toLowerCase())return null;
 return clamp(spec.normalized(amount),0,1);
}
window.exactFxControl=id=>{
 const match=/^slot(\d+)(Mix|P([1-8]))$/.exec(id);
 if(!match)return null;
 const type=state['slot'+match[1]+'Type'],index=match[2]==='Mix'?8:+match[3]-1;
 const spec=fxUnit(type,index);if(!spec)return null;
 return {label:index===8?'MIX':index<3?fxTypes[type].labels[index]:fxExtraLabels[type][index-3],
  default:index===8?fxTypes[type].defaults[3]:index<3?fxTypes[type].defaults[index]:fxExtras[type][index-3],
  text:formatFxValue(type,index,state[id]),parse:raw=>valueForExactFx(type,index,raw),
  choiceCount:spec.items?.length||0};
};

'use strict';
// Original Radical Records vector badges. No third-party artwork.
const fxColors=['','#7ce9ce','#8bbdff','#bfa4ff','#ffad73','#6fe2e6','#8acaff','#e9a1f2','#ffd17a','#b79cff','#f99fbb','#a7e8a4','#80e0d1','#77caff','#b5a2ff','#ffcc77','#ff9977','#5ef6b9','#d5ed86','#b2a1ff','#5de4f2','#a5e777','#f98ccd'];
function fxBadge(type,index){const symbols={
 1:'<path d="M22 56H82Q98 56 105 40L125 20H158M32 22V61M53 22V61M137 22V61"/>',
 2:'<path d="M27 50L44 25 61 50Z M66 50L79 31 92 50Z M97 50L107 36 117 50Z M122 50L130 41 138 50Z"/>',
 3:'<path d="M31 55V31L88 15 149 31V55M31 31L89 50 149 31M89 50V65M52 39V54M126 39V54"/><circle cx="89" cy="30" r="5"/>',
 4:'<path d="M25 42H47L56 22 70 61 84 11 98 57 112 26 124 42H155"/>',
 5:'<ellipse cx="90" cy="38" rx="54" ry="25"/><path d="M35 39Q49 12 62 39T89 39 116 39 143 39M35 46Q49 19 62 46T89 46 116 46 143 46"/>',
 6:'<path d="M25 26Q55 65 88 30T155 28M25 52Q55 9 88 48T155 50"/>',
 7:'<path d="M22 24H46Q53 24 56 57Q59 24 66 24H84Q91 24 94 57Q97 24 104 24H122Q129 24 132 57Q135 24 142 24H159"/>',
 8:'<path d="M28 52H45V37H62V21H79V37H96V52H113V36H130V21H147V38"/>',
 9:'<path d="M25 56L54 27 68 42 100 14M79 14H100V35M81 63L111 34 125 49 154 20M133 20H154V41"/>',
 10:'<path d="M22 27H49V48H65V23H83M97 57V34H113V51H131V29H157M88 17L80 35 94 43 85 64"/>',
 11:'<path d="M38 57A52 45 0 0 1 142 57M90 53L121 27M52 38L58 43M67 24L71 32M90 18V28M113 25L108 32"/><circle cx="90" cy="53" r="5"/>',
 12:'<circle cx="73" cy="38" r="24"/><circle cx="107" cy="38" r="24"/><path d="M21 38H49M131 38H159M90 14V62"/>'};
 const color=fxColors[type],name=fxTypes[type].name,size=name.length>10?15:19;
 return '<svg viewBox="0 0 180 110" aria-hidden="true"><defs><linearGradient id="badge-'+index+'" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".2"/><stop offset="1" stop-color="#0a1720"/></linearGradient></defs><path d="M16 5H163L176 18V91L161 104H17L4 91V18Z" fill="url(#badge-'+index+')" stroke="'+color+'" stroke-opacity=".55"/><path d="M20 10H159L170 21V87L158 98H20L10 87V21Z" fill="none" stroke="'+color+'" stroke-opacity=".15"/><g fill="none" stroke="'+color+'" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">'+symbols[type]+'</g><path d="M26 70H154" stroke="'+color+'" stroke-opacity=".3"/><text x="90" y="91" fill="'+color+'" font-family="Arial, sans-serif" font-size="'+size+'" font-weight="800" font-style="italic" text-anchor="middle" letter-spacing="1">'+name+'</text></svg>';
}
function rackOrder(){const seen=new Set(),order=[];for(let p=0;p<8;p++){let index=Math.round(state['rackOrder'+p]);if(seen.has(index)||index<0||index>7)index=Array.from({length:8},(_,i)=>i).find(i=>!seen.has(i));seen.add(index);order.push(index)}return order}
function applyRackOrder(order){order.forEach((value,i)=>discrete('rackOrder'+i,value))}
function moveFxInstance(index,offset){const order=rackOrder(),position=order.indexOf(index),next=position+offset;if(next<0||next>7)return;saveRack();[order[position],order[next]]=[order[next],order[position]];applyRackOrder(order);render()}
window.placeNewFx=index=>{const occupied=rackOrder().filter(i=>i!==index&&state['slot'+i+'Type']>0),empty=rackOrder().filter(i=>i!==index&&!state['slot'+i+'Type']);applyRackOrder([...occupied,index,...empty])};
function drawFxStaticPreview(canvas,index,type){const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,p=[1,2,3].map(n=>state['slot'+index+'P'+n]);c.clearRect(0,0,w,h);c.fillStyle='#0b1620';c.fillRect(0,0,w,h);c.strokeStyle='#29445188';c.lineWidth=1;for(let i=1;i<8;i++){c.beginPath();c.moveTo(i*w/8,0);c.lineTo(i*w/8,h);c.stroke()}c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
 const paths=[5,9,14,17].includes(type)?2:1;for(let line=0;line<paths;line++){c.strokeStyle=line?'#dce7ed88':fxColors[type];c.lineWidth=3;c.beginPath();for(let x=0;x<w;x++){const t=x/w;let value=0;switch(type){case 1:value=(1/(1+Math.exp(-(t-p[0]*.4)*28)))/(1+Math.exp((t-(.2+p[1]*.8))*28))*1.6-.8;break;case 2:{const n=t*9,k=Math.floor(n);value=Math.exp(-(n-k)*11)*Math.pow(p[1]*.85,k)*Math.cos(n*21);break;}case 3:value=Math.sin(t*147)*Math.cos(t*237)*Math.exp(-t*(1+(1-p[0])*5));break;case 4:{const input=Math.sin(t*Math.PI*2)*(1+p[0]*12);value=p[2]<.333?Math.tanh(input):p[2]<.667?clamp(input,-1,1):Math.asin(Math.sin(input))*2/Math.PI;break;}case 5:value=Math.sin(t*Math.PI*4+(line?.5+p[1]*2:0))*.8;break;case 6:value=Math.pow(Math.abs(Math.sin(t*(14+p[1]*30))),.25)*1.5-.8;break;case 7:value=1-Math.pow(Math.cos(t*Math.PI*4),18)*1.7;break;case 8:{const levels=2**(2+Math.round(p[0]*5));value=Math.round(Math.sin(Math.floor(t*(8+p[1]*60))/(8+p[1]*60)*Math.PI*4)*levels)/levels;break;}case 9:value=Math.sin(t*Math.PI*4*(line?2**((p[0]-.5)*4):1))*.8;break;case 10:value=state['step'+Math.min(15,Math.floor(t*16))]*.8;break;case 11:{const input=t*2-1,threshold=.2+p[0]*.7;value=Math.sign(input)*Math.min(Math.abs(input),threshold+Math.max(0,Math.abs(input)-threshold)/(1+p[1]*19));break;}case 13:value=(p[1]-.5)*Math.exp(-t*9)*3+.27*Math.exp(-((t-.55)**2)*60);break;
 case 14:value=Math.sin(t*(line?45:32))*.7;break;
 case 15:value=Math.exp(-t*(3+p[1]*9))*Math.sin(t*94);break;
 case 16:{const band=Math.min(2,Math.floor(t*3));value=Math.sin(t*35)*(.25+.7*p[band]);break;}
 case 17:value=Math.sin(t*18+(line?.8:0))*(line?-.7:.7)*(1-t*.5);break;
 case 18:value=(2*t-1)*p[0]*1.3+(p[1]-.5)*.8;break;
 case 19:value=Math.sin(t*308)*Math.sin(t*143)*Math.exp(-t*(1+(1-p[2])*4));break;
 default:value=Math.sin(t*32)*Math.sin(t*11+p[0]*3)}const y=h/2-value*h*.4;x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}}

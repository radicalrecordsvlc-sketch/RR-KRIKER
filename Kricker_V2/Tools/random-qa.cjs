const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),R=require('../Web/synth-random.js');
const context={window:{}};vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../Web/schema.js'),'utf8'),context);const schema=JSON.parse(JSON.stringify(context.window.STING_SCHEMA)),base=Object.fromEntries(schema.map(s=>[s.id,s.def]));
const targets=Object.fromEntries(schema.map(s=>[s.id,{enabled:true,locked:false,min:s.min,max:s.max,amount:1}])),plan=R.sanitize(schema,{seed:12345,amount:1,keepGesture:false,mode:'explore',targets});
assert.ok(!Object.keys(plan.targets).some(id=>/^(slot|rackOrder|fx|delay|reverb|glitch|route|macro)/.test(id)));assert.ok(!plan.targets.dist&&!plan.targets.drive&&!plan.targets.tone&&!plan.targets.volume);
for(let seed=0;seed<500;seed++){const result=R.variation(schema,base,plan,seed);for(const s of schema){assert.ok(result[s.id]>=s.min&&result[s.id]<=s.max);if(!R.allowed(s.id))assert.equal(result[s.id],base[s.id])}}
assert.deepEqual(R.variation(schema,base,plan,75432),R.variation(schema,base,plan,75432));
const gesture={...plan,keepGesture:true};for(const s of schema)if(R.gesture(s.id))assert.equal(R.variation(schema,base,gesture,789)[s.id],base[s.id]);
plan.targets.cut={enabled:true,locked:false,min:400,max:2000,amount:1};for(let seed=1;seed<100;seed++){const result=R.variation(schema,base,plan,seed);assert.ok(result.cut>=400&&result.cut<=2000)}plan.targets.cut.locked=true;assert.equal(R.variation(schema,base,plan,123).cut,base.cut);
const goldenPlan=R.defaults(schema);goldenPlan.keepGesture=false;goldenPlan.amount=1;goldenPlan.mode='explore';goldenPlan.targets.cut.enabled=true;const golden=R.variation(schema,base,goldenPlan,12345);console.log('GOLDEN '+JSON.stringify(['cut','wave1','wave2','mix','fm'].map(id=>[id,golden[id]])));
console.log('PASS 500 seeds: all FX, rack order, routes, macros and output protected; deterministic seeds; gesture locks; per-control bounds.');

const creative=R.defaults(schema);
const first=R.newstyle(schema,base,creative,12345);
assert.equal(creative.mode,'newstyle');
assert.deepEqual(first,R.newstyle(schema,base,creative,12345));
assert.notDeepEqual(first,R.newstyle(schema,base,creative,12346));
assert.equal(first.values.fm1Source,2);
assert.equal(first.values.l1Custom,1);
assert.equal(first.values.l1Step0,first.values.l1Step15);
assert.ok(first.values.wt1StudioBank>0);
for(let seed=0;seed<128;seed++){
 const {values}=R.newstyle(schema,base,creative,seed);
 for(const [id,value] of Object.entries(values)){
  const s=schema.find(s=>s.id===id);
  assert.ok(R.allowed(id)&&value>=s.min&&value<=s.max);
 }
 assert.ok(values.fm1Amount<=.25);
 assert.ok(values.l1Amt<1);
}
creative.targets.fm1Source.locked=true;
creative.targets.wt1StudioBank.enabled=false;
const restricted=R.newstyle(schema,base,creative,12345);
assert.equal(restricted.values.fm1Source,undefined);
assert.equal(restricted.values.wt1StudioBank,undefined);
console.log('PASS 128 creative seeds: coordinated pitch, FM and wavetable; fixed gesture endpoints and user locks.');

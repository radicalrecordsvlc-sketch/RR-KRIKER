const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),header=fs.readFileSync(path.join(root,'Source/Parameters.h'),'utf8');
const re=/\{"([^"]+)","([^"]+)",([^,]+),([^,]+),([^,]+),([^,]+),([^,]+),"([^"]*)","([^"]*)"\}/g;
const schema=[...header.matchAll(re)].map(m=>({id:m[1],name:m[2],min:parseFloat(m[3]),max:parseFloat(m[4]),def:parseFloat(m[5]),step:parseFloat(m[6]),skew:parseFloat(m[7]),choices:m[8],unit:m[9]}));
if(schema.length!==1870)throw Error('Schema count changed: '+schema.length);
fs.writeFileSync(path.join(root,'Web/schema.js'),'// Generated from Source/Parameters.h. Run node Tools/generate-schema.cjs after changes.\nwindow.STING_SCHEMA='+JSON.stringify(schema)+';\n');
console.log('Generated '+schema.length+' parameters');

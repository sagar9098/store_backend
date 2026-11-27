import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { config, ROOT, production } from '../src/config/env.js';
import { run, verify, status } from '../src/migrations/runner.js';
import { User, Product, Setting } from '../src/models.js';
const uri=config.mongoUri||'mongodb://127.0.0.1:55443/noore?directConnection=true';
if(production||!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(uri))throw Error('This verification command only changes a local development database.');
try {
 await mongoose.connect(uri,{autoIndex:false,serverSelectionTimeoutMS:5000});
 const migrations=await run(mongoose.connection),validation=await verify(mongoose.connection);
 const admin=await User.findOne({email:config.adminEmail,role:'admin'}).lean();
 if(!admin)throw Error('No seeded admin found. Stop the API and run npm run seed first.');
 const login=await fetch('http://127.0.0.1:'+config.port+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json',Origin:config.clientUrl},body:JSON.stringify({email:config.adminEmail,password:config.adminPassword})});
 if(!login.ok)throw Error('The configured admin password did not sign in. Existing passwords are never reset by this verifier.');
 const cookie=login.headers.get('set-cookie')?.split(';')[0];
 const settingsResponse=await fetch('http://127.0.0.1:'+config.port+'/api/admin/settings',{headers:{Cookie:cookie}});
 if(!settingsResponse.ok)throw Error('Admin session cannot read protected store settings.');
 const settings=await settingsResponse.json(),site=(await Setting.findOne({key:'site'}).lean()).value;
 const readPaths=['dashboard','products','orders','customers','coupons','carriers','settings','categories','attributes','reviews','returns','inventory','audit','refunds','staff','reports','messages','subscribers','media'];
 const readChecks=[];
 for(const resource of readPaths){const response=await fetch('http://127.0.0.1:'+config.port+'/api/admin/'+resource,{headers:{Cookie:cookie},signal:AbortSignal.timeout(10000)});readChecks.push({path:'/api/admin/'+resource,status:response.status});if(!response.ok)throw Error('Admin API failed: '+resource+' ('+response.status+')');await response.arrayBuffer();}
 const products=await Product.find({brand:'trendythread'}).lean();
 const missingImages=products.flatMap(p=>p.images.filter(src=>src.startsWith('/assets/')&&!fs.existsSync(path.join(ROOT,src))));
 const report={scope:'Local development only',admin:{email:admin.email,role:admin.role,loginVerified:true,settingsAuthorized:true,readChecks},database:{connected:true,designProducts:products.length,totalProducts:await Product.countDocuments(),missingImages},design:{brand:site.brand,styleCategories:site.storefront?.styleCategories?.length||0,occasions:site.storefront?.occasions?.length||0},migrations:{applied:migrations.applied.map(m=>m.id),verified:validation.ok,issues:validation.issues,history:await status(mongoose.connection)},payments:{active:site.paymentProvider,codEnabled:site.codEnabled,configured:settings.integrations},providerTransactionsPerformed:false};
 fs.mkdirSync(path.join(ROOT,'docs'),{recursive:true});fs.writeFileSync(path.join(ROOT,'docs/LOCAL-VERIFICATION.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));if(!validation.ok||missingImages.length)process.exitCode=1;
}finally{await mongoose.disconnect()}

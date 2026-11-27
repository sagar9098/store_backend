import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import {connectDatabase,closeDatabase} from '../src/config/database.js';
import {ROOT,config} from '../src/config/env.js';
import {seedDatabase} from '../src/shared/seeds/treandythread.seed.js';
import {run,verify,HISTORY} from '../src/migrations/runner.js';
const slugs=['floral-pink-lehenga','royal-red-bridal-lehenga','designer-ivory-lehenga','lavender-party-wear','maroon-wedding-lehenga','peach-designer-lehenga','heritage-red-silk-lehenga','ivory-garden-lehenga'];
if(config.mongoUri&&!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(config.mongoUri))throw Error('Cleanup is restricted to the local development database.');
try {
 const connection=await connectDatabase({autoIndex:false}),db=connection.db;
 if(db.databaseName!=='noore')throw Error('Unexpected database name.');
 const old=await db.collection('products').find({slug:{$in:slugs},brand:{$ne:'TreandyThread'}}).toArray(),ids=old.map(p=>p._id);
 const orders=await db.collection('orders').find({'items.product':{$in:ids}}).toArray();
 if(orders.some(o=>!/^seed-[0-3]$/.test(o.requestId)||o.items.some(i=>!ids.some(id=>id.equals(i.product)))))throw Error('A merchant or mixed order references legacy products; cleanup stopped.');
 const history=await db.collection(HISTORY).find({}).toArray();
 const legacy=['001-catalog','002-settings','003-accounts-orders','004-indexes','005-treandythread','006-design-content'];
 if(history.some(h=>!legacy.includes(h._id)))throw Error('Migration history was already changed; inspect before repeating cleanup.');
 const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup={};
 for(const c of await db.listCollections().toArray())backup[c.name]=await db.collection(c.name).find({}).toArray();
 const backupFile=path.join(ROOT,'.local','before-legacy-cleanup-'+stamp+'.json');
 await fs.writeFile(backupFile,mongoose.mongo.BSON.EJSON.stringify(backup,null,2));
 const deleted={},orderIds=orders.map(o=>o._id),references=[...ids,...orderIds].map(String),orderNumbers=orders.map(o=>o.number).filter(Boolean);
 async function remove(collection,filter){deleted[collection]=(await db.collection(collection).deleteMany(filter)).deletedCount;}
 const refs={$or:[{product:{$in:ids}},{order:{$in:orderIds}}]};
 for(const c of ['reviews','inventorytransactions','returnrequests','refunds'])await remove(c,refs);
 await remove('auditlogs',{resourceId:{$in:references}});
 const escaped=[...references,...orderNumbers].map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 if(escaped.length)await remove('notifications',{$or:['link','body'].map(field=>({[field]:{$regex:escaped.join('|')}}))});
 const usersUpdated=(await db.collection('users').updateMany({},{$pull:{wishlist:{$in:ids},cart:{product:{$in:ids}}}})).modifiedCount;
 await remove('orders',{_id:{$in:orderIds}});
 await remove('products',{_id:{$in:ids}});
 await remove('media',{src:{$regex:'^/assets/images/(hq|layers)/'}});
 const remaining=await db.collection('products').find({}).toArray();
 const usedCategories=new Set(remaining.flatMap(p=>[p.category,p.subcategory]));
 await remove('categories',{name:{$in:['Bridal','Designer','Reception'].filter(n=>!usedCategories.has(n))}});
 const used={fabric:new Set(remaining.map(p=>p.fabric)),color:new Set(remaining.flatMap(p=>[p.color,...(p.variants||[]).map(v=>v.color)]))};
 const attributes=await db.collection('attributes').find({$or:[{kind:'fabric',name:{$in:['Silk','Net','Velvet']}},{kind:'color',name:{$in:['Lavender','Maroon']}}]}).toArray();
 await remove('attributes',{_id:{$in:attributes.filter(a=>!used[a.kind].has(a.name)).map(a=>a._id)}});
 // Replace only legacy default content and image references; preserve merchant settings.
 const site=await db.collection('settings').findOne({key:'site'});
 const defaults=JSON.parse(await fs.readFile(new URL('../src/shared/seeds/design-site.json',import.meta.url),'utf8'));
 const changes={};
 function visit(value,fallback,key){if(typeof value==='string'){if(/\/assets\/images\/(hq|layers)\//.test(value))changes[key]=typeof fallback==='string'&&fallback.startsWith('/assets/images/figma/')?fallback:'/assets/images/figma/listing-product-0.png';else if(/Noor[eé]|noore\.studio|lehenga/i.test(value))changes[key]=value.replace(/Noor[eé]/g,'TreandyThread').replace(/noore\.studio/g,'treandythread.local').replace(/lehengas/gi,'outfits').replace(/lehenga/gi,'outfit');}else if(value&&typeof value==='object')for(const [k,v] of Object.entries(value))visit(v,fallback?.[k],key+'.'+k);}
 if(site){visit(site.value,defaults,'value');if(Object.keys(changes).length)await db.collection('settings').updateOne({_id:site._id},{$set:changes});}
 await remove(HISTORY,{_id:{$in:legacy}});
 const seed=await seedDatabase({cloudinary:false}),migration=await run(connection),verification=await verify(connection);
 if(!verification.ok)throw Error(JSON.stringify(verification.issues));
 const report={completedAt:new Date().toISOString(),database:db.databaseName,backup:path.relative(ROOT,backupFile),deleted,usersUpdated,settingsFieldsUpdated:Object.keys(changes).length,productsRemaining:await db.collection('products').countDocuments(),ordersRemaining:await db.collection('orders').countDocuments(),adminRetained:!!await db.collection('users').findOne({email:config.adminEmail,role:'admin'}),migrations:migration.applied.map(m=>m.id),verified:verification.ok};
 await fs.writeFile(path.join(ROOT,'docs/LEGACY-CLEANUP.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
}finally{await closeDatabase();}

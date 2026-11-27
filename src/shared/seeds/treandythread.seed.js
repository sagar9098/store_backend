import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import {User,Product,Coupon,Carrier,Media} from '../../models.js';
import {config,production,ROOT} from '../../config/env.js';
import {seedDesign} from './design.catalog.js';
import {prepareSeedMedia,migrateSeedMedia} from './media.seed.js';
export async function seedDatabase({force=false,cloudinary=production}={}) {
 if(!config.adminPassword)throw Error('Set ADMIN_PASSWORD before provisioning the administrator.');
 const mediaUrls=cloudinary?await prepareSeedMedia():{};
 if(cloudinary)await migrateSeedMedia(mediaUrls);
 let admin=await User.findOne({email:config.adminEmail});
 if(!admin)admin=await User.create({name:'trendythread Admin',email:config.adminEmail,passwordHash:await bcrypt.hash(config.adminPassword,12),role:'admin'});
 if(!production&&!await User.exists({email:'sagar@example.com'}))await User.create({name:'Sagar Patel',email:'sagar@example.com',passwordHash:await bcrypt.hash('Sagar@1234',12),phone:'9876543210',role:'customer',addresses:[{name:'Sagar Patel',phone:'9876543210',line1:'123, Green Park, Andheri',line2:'',city:'Mumbai',state:'Maharashtra',pincode:'400053'}]});
 await seedDesign({db:mongoose.connection.db,update:(collection,filter,update,options)=>mongoose.connection.db.collection(collection).updateOne(filter,update,options)},{mediaUrls,force});
 await Coupon.updateOne({code:'WELCOME10'},{$setOnInsert:{code:'WELCOME10',percent:10,minimum:1000,maxDiscount:2500,active:true}},{upsert:true});
 for(const [name,fee,minDays,maxDays,trackingUrl] of [['Delhivery',79,3,5,'https://www.delhivery.com/track/package/{tracking}'],['India Post Speed Post',49,5,8,'https://www.indiapost.gov.in/'],['Blue Dart',149,2,4,'https://www.bluedart.com/tracking']])await Carrier.updateOne({name},{$setOnInsert:{name,enabled:true,fee,freeAbove:999,minDays,maxDays,cod:true,pincodePrefixes:[],trackingUrl}},{upsert:true});
 for(const product of await Product.find({brand:{$in:['TreandyThread','trendythread']}}))for(const src of product.images)await Media.updateOne({src},{$setOnInsert:{name:product.name,src,kind:'photo',alt:product.name}},{upsert:true});
 if(!production)fs.writeFileSync(path.join(ROOT,'.local/demo-credentials.json'),JSON.stringify({admin:{email:config.adminEmail,password:process.env.ADMIN_PASSWORD?'Use ADMIN_PASSWORD from your environment':config.adminPassword},customer:{email:'sagar@example.com',password:'Sagar@1234'}},null,2));
 return {products:await Product.countDocuments(),adminEmail:admin.email};
}

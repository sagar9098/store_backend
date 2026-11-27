import defaultSite from './design-site.json' with {type:'json'};
import {ensureCatalogMetadata} from '../../modules/operations/catalog.service.js';
import {missingPaths} from '../../migrations/helpers.js';
const names=['Floral Printed Anarkali Set','Printed Kurti Set','Chikankari Kurti','Floral Dupatta Set','Straight Kurti','Anarkali Set','Silk Kurti Set','Printed Palazzo Set','Festive Kurti Set','Embroidered Suit Set','Co-ord Ethnic Set','Organza Dupatta Set','Solid Co-ord Set','Embroidered Kurti','Wide Leg Pants','Embroidered Kurti Set'];
const prices=[2499,1899,1699,2299,1499,2699,1999,1499,2199,2899,1799,2499,1799,1599,1299,1799];
const photos=[...Array.from({length:12},(_,i)=>'listing-product-'+i),'home-arrival-1','home-arrival-2','home-arrival-3','bag-product-1'];
const ratings=[4.8,4.7,4.7,4.5,4.4,4.5,4.3,4.7,4.2,4.7,4.2,4.6,4.7,4.2,4.6,4.6];
const counts=[120,212,145,51,268,64,199,194,25,153,72,27,154,44,148,96];
const colors=['Pink','Black','Ivory','Blue','Pink','Peach','Green','Pink','Red','Brown','Green','Pink','Peach','Purple','Beige','Green'];
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-');
export const designSlugs=names.map(slug);
export async function seedDesign(ctx,{mediaUrls={},force=false}={}){let inserted=0;const asset=name=>mediaUrls['/assets/images/figma/'+name+'.png']||'/assets/images/figma/'+name+'.png';
 for(let i=0;i<names.length;i++){const variants=['XS','S','M','L','XL','XXL'].map(size=>({sku:`TT-${i+1}-${size}`,size,color:colors[i],stock:20}));const result=await ctx.update('products',{slug:slug(names[i])},{[force ? '$set' : '$setOnInsert']:{slug:slug(names[i]),name:names[i],brand:'TreandyThread',audience:'Women',subcategory:i<12?'Anarkali Sets':'Everyday Styles',price:prices[i],compareAt:prices[i]+1000,category:i===14?'Bottom Wear':i===12?'Western Wear':'Ethnic Wear',color:colors[i],colorHex:['#ecacc0','#252525','#eee3cf','#a5b9c6','#edb1c1','#e4bba1','#758771'][i%7],fabric:i%3?'Cotton':'Georgette',description:`Elegant ${names[i].toLowerCase()} with thoughtful detailing. Perfect for festive occasions, celebrations and everyday style.`,details:['Set includes the items shown in the product photograph','Comfortable fit with delicate embroidered detailing','Available in XS–XXL'],care:'Gentle dry clean recommended. Store away from direct sunlight.',images:i===0?[asset(photos[i]),...Array.from({length:6},(_,j)=>asset('product-thumb-'+j))]:[asset(photos[i])],offerType:'sale',rentalVersion:0,rating:ratings[i],reviewCount:counts[i],variants,active:true,featured:[0,12,13,14].includes(i),trending:i<6,returnEligible:true,displayOrder:i,badge:i===0?'Bestseller':'',__v:0,createdAt:new Date(Date.UTC(2026,0,1,0,0,i)),updatedAt:new Date()}},{upsert:true});inserted+=result.upsertedCount||0;}
 const categories=['Ethnic Wear','Western Wear','Bottom Wear','Party Wear','Accessories','New Arrivals'];
 for(const [i,name] of categories.entries())await ctx.update('categories',{slug:slug(name)},{$setOnInsert:{name,slug:slug(name),parent:null,audience:'Women',image:asset('home-category-'+i),description:name,active:true,sort:i,createdAt:new Date(),updatedAt:new Date()}},{upsert:true});
 const remap=value=>typeof value==='string'?(mediaUrls[value]||value):Array.isArray(value)?value.map(remap):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,remap(v)])):value;
 const defaults=remap(defaultSite);
 await ctx.update('settings',{key:'site'},force?{$set:{value:defaults}}:{$setOnInsert:{value:defaults}},{upsert:true});
 const saved=await ctx.db.collection('settings').findOne({key:'site'});
 for(const [key,value] of missingPaths(saved.value,defaults))await ctx.update('settings',{_id:saved._id,['value.'+key]:{$exists:false}},{$set:{['value.'+key]:value}});
 await ensureCatalogMetadata();
 return {inserted,brand:defaults.brand};
}

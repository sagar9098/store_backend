import defaults from '../defaults/home-content.json' with {type:'json'};
export async function plan(ctx) {
 const site=await ctx.db.collection('settings').findOne({key:'site'});
 const missing=Object.keys(defaults).filter(key=>site?.value?.storefront?.[key]===undefined);
 const issues=[];
 if(site?.value?.storefront!==undefined&&(typeof site.value.storefront!=='object'||site.value.storefront===null||Array.isArray(site.value.storefront)))issues.push('Storefront content must be an object.');
 for(const key of Object.keys(defaults))if(site?.value?.storefront?.[key]!==undefined&&!Array.isArray(site.value.storefront[key]))issues.push(key+' must be an array.');
 return {summary:{siteFound:!!site,missingSections:site?missing:[]},issues,warnings:[]};
}
export async function up(ctx) {
 const site=await ctx.db.collection('settings').findOne({key:'site'});if(!site)return {sectionsAdded:0};let sectionsAdded=0;
 for(const [key,value] of Object.entries(defaults)){const field='value.storefront.'+key;const result=await ctx.update('settings',{_id:site._id,[field]:{$exists:false}},{$set:{[field]:value}});sectionsAdded+=result.modifiedCount;}
 return {sectionsAdded};
}
export async function verify(ctx) {const r=await plan(ctx);if(r.summary.missingSections.length)r.issues.push('Managed Figma Home content is incomplete.');return r;}

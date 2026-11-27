import {seedDesign,designSlugs} from '../../shared/seeds/design.catalog.js';
import * as indexes from '../support/indexes.js';
export async function plan(ctx) {
 const report=await indexes.plan(ctx);
 for await(const product of ctx.db.collection('products').find({})) {
  if(!Number.isSafeInteger(product.price)||product.price<1)report.issues.push('Invalid product price: '+product._id);
  if(!Array.isArray(product.variants)||!product.variants.length)report.issues.push('Product needs variants: '+product._id);
  else for(const v of product.variants)if(!v.sku||!Number.isSafeInteger(v.stock)||v.stock<0)report.issues.push('Invalid SKU or stock: '+product._id);
 }
 report.summary.designProducts=await ctx.db.collection('products').countDocuments({slug:{$in:designSlugs}});
 return report;
}
export async function up(ctx) {const catalog=await seedDesign(ctx);return {...catalog,...await indexes.up(ctx)};}
export async function verify(ctx) {
 const report=await indexes.verify(ctx);
 const count=await ctx.db.collection('products').countDocuments({slug:{$in:designSlugs}});
 report.summary.designProducts=count;if(count!==designSlugs.length)report.issues.push('TreandyThread design catalog is incomplete.');
 if(!await ctx.db.collection('settings').findOne({key:'site'}))report.issues.push('Store settings are missing.');
 return report;
}

// Normalize the former store names once; subsequent Admin branding edits are preserved.
export const renameBrand = value => value
  .replace(/(?:TreandyThread[eé]?|Noor[eé]?)\s+Studio/gi, 'trendythread')
  .replace(/treandythread|noor[eé]?/gi, 'trendythread');

export async function plan() { return {summary: {}, issues: [], warnings: []}; }
export async function up(ctx) {
  let updated = 0;
  for (const [collection, fields] of [
    ['settings', ['value']], ['products', ['brand']], ['users', ['name']],
    ['orders', ['seller']], ['media', ['name', 'alt']],
  ]) {
    for await (const doc of ctx.db.collection(collection).find(collection === 'settings' ? {key: 'site'} : {})) {
      const changes = {};
      function visit(value, path) {
        if (typeof value === 'string') {
          // Asset paths and inline SVGs are stable identifiers, not display copy.
          if (value.startsWith('/assets/') || value.startsWith('<svg')) return;
          const next = renameBrand(value);
          if (next !== value) changes[path] = next;
        } else if (value && typeof value === 'object') {
          for (const [key, entry] of Object.entries(value)) visit(entry, path + '.' + key);
        }
      }
      for (const field of fields) visit(doc[field], field);
      if (Object.keys(changes).length) updated += (await ctx.update(collection, {_id: doc._id}, {$set: changes})).modifiedCount;
    }
  }
  const attributes = ctx.db.collection('attributes');
  for await (const attribute of attributes.find({kind: 'brand'})) {
    const name = renameBrand(attribute.name);
    if (name === attribute.name) continue;
    if (await attributes.findOne({kind: 'brand', name})) await attributes.deleteOne({_id: attribute._id});
    else await ctx.update('attributes', {_id: attribute._id}, {$set: {name}});
  }
  return {updated};
}
export const verify = plan;

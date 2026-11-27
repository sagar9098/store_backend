import * as storefront from './steps/001-treandythread.js';
import * as home from './steps/002-home-content.js';
import * as branding from './steps/003-trendythread-brand.js';
export const migrations = [
 {id:'001-treandythread',title:'TreandyThread design catalog, settings and indexes',file:'steps/001-treandythread.js',dependencies:['../shared/seeds/design.catalog.js','../shared/seeds/design-site.json','support/indexes.js','defaults/indexes.json','helpers.js'],...storefront},
 {id:'002-home-content',title:'Managed Home style and occasion cards',file:'steps/002-home-content.js',dependencies:['defaults/home-content.json'],...home},
 {id:'003-trendythread-brand',title:'Normalize store branding to trendythread',file:'steps/003-trendythread-brand.js',...branding}
];

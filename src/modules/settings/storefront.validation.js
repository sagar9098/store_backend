import { z } from 'zod';
import { image } from '../../shared/utils/validation.js';
const banner = z.object({title:z.string().max(100),subtitle:z.string().max(200),image,cta:z.string().max(60),to:z.string().regex(/^\/(?!\/)/)});
export const storefrontInput = z.object({
 catalogHero:image,catalogTitle:z.string().max(100),catalogSubtitle:z.string().max(200),
 editorials:z.array(banner).max(6),accessories:banner,campaigns:z.array(banner).max(6),
 styleCategories:z.array(banner).max(6).optional(),occasions:z.array(banner).max(12).optional()
});

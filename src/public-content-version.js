import { createHash } from 'node:crypto';
import illustrations from './news-illustrations.json' with { type: 'json' };

// News distribution must notice a reviewed image even if the articles are unchanged.
const artwork = createHash('sha256').update(JSON.stringify(illustrations)).digest('hex');
export const PUBLIC_CONTENT_VERSION = '2026-12-utan-hamburgermeny-v1-art-' + artwork;

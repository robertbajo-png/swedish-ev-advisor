import { approvedNewsImage, isPublishedArticle } from './news-presentation.js';
import { reviewedNewsPhoto } from './biljournal-images.js';
import editorialPhotos from './news-editorial-images.json' with { type: 'json' };
import topics from './news-topic-images.json' with { type: 'json' };
import localArt from './news-illustrations.json' with { type: 'json' };

const embedded = typeof document !== 'undefined' && document.getElementById('news-art');
const illustrations = embedded ? JSON.parse(embedded.textContent) : localArt;

export function topicNewsImage(article) {
  if (!isPublishedArticle(article)) return null;
  if (article.category === 'laddning') return topics.laddning;
  if (/\b(?:fabrik|karossproduktion|biltillverkning)/iu.test(article.title)) return topics.bilproduktion;
  return topics.elparkering;
}

export function editorialNewsImage(article, { allowTopic = true } = {}) {
  if (!isPublishedArticle(article)) return null;
  const art = illustrations[article.slug];
  if (art?.state === 'reviewed' && art.id === article.id && art.slug === article.slug &&
      art.title === article.title && art.intro === article.intro && art.published_at === article.published_at) return art;
  const approved = approvedNewsImage(article);
  if (approved) {
    const photo = reviewedNewsPhoto(approved);
    if ([photo.width, photo.height].every(size => Number.isSafeInteger(size) && size > 0)) return photo;
  }
  const photo = Object.hasOwn(editorialPhotos, article.slug) && editorialPhotos[article.slug];
  if (photo && photo.article_id === article.id) return reviewedNewsPhoto(photo);
  return allowTopic ? topicNewsImage(article) : null;
}

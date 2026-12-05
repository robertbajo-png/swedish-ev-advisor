import { approvedNewsImage, isPublishedArticle } from './news-presentation.js';
import { reviewedNewsPhoto } from './biljournal-images.js';
import editorialPhotos from './news-editorial-images.json' with { type: 'json' };
import topics from './news-topic-images.json' with { type: 'json' };

export function topicNewsImage(article) {
  if (!isPublishedArticle(article)) return null;
  if (article.category === 'laddning') return topics.laddning;
  if (/\b(?:fabrik|karossproduktion|biltillverkning)/iu.test(article.title)) return topics.bilproduktion;
  return topics.elparkering;
}

export function editorialNewsImage(article, { allowTopic = true } = {}) {
  if (!isPublishedArticle(article)) return null;
  const approved = approvedNewsImage(article);
  if (approved) {
    const photo = reviewedNewsPhoto(approved);
    if ([photo.width, photo.height].every(size => Number.isSafeInteger(size) && size > 0)) return photo;
  }
  const photo = Object.hasOwn(editorialPhotos, article.slug) && editorialPhotos[article.slug];
  if (photo && photo.article_id === article.id) return reviewedNewsPhoto(photo);
  return allowTopic ? topicNewsImage(article) : null;
}

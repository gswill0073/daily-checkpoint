import type { ReaderStory } from '../briefing/stories/reader-story';
import type { NewsPhoto } from './news-photo';
import type { NewsTopic } from './news-topic';

export interface NewsStory extends ReaderStory {
  id: string;
  topic: NewsTopic;
  tag: string;
  image?: NewsPhoto;
}

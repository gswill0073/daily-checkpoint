import type { SourceLink } from '../briefing/stories/source-link';
import type { NewsPhoto } from './news-photo';
import type { NewsTopic } from './news-topic';

export interface NewsStory extends SourceLink {
  id: string;
  topic: NewsTopic;
  tag: string;
  title: string;
  published: string;
  image?: NewsPhoto;
}

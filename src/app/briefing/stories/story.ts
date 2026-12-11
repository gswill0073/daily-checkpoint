import type { ReaderStory } from './reader-story';
import type { SourceLink } from './source-link';
import type { Topic } from './topic';

export interface Story extends ReaderStory {
  id: string;
  topic: Topic;
  tag: string;
  summary: string;
  why: string;
  related: (SourceLink | ReaderStory)[];
}

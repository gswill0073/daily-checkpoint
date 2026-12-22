import type { SourceLink } from './source-link';
import type { Topic } from './topic';

export interface Story extends SourceLink {
  id: string;
  topic: Topic;
  tag: string;
  title: string;
  published: string;
  summary: string;
  why: string;
  related: SourceLink[];
}

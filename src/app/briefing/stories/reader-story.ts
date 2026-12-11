import type { LicensedStoryContent } from './licensed-story-content';
import type { SourceLink } from './source-link';

export interface ReaderStory extends SourceLink {
  title: string;
  published: string;
  summary?: string;
  content?: LicensedStoryContent;
}

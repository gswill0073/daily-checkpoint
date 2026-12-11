import type { NewsStory } from './news-story';

export interface NewsFeed {
  stories: NewsStory[];
  unavailableSources: string[];
}

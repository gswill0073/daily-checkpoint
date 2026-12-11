import type { GameRelease } from '../releases/game-release';
import type { Story } from './stories/story';
import type { Topic } from './stories/topic';
import type { PodcastEpisode } from './today/podcast/podcast-episode';

export interface Briefing {
  edition: string;
  fetchedAt: string;
  stories: Record<Topic, Story[]>;
  releases: GameRelease[];
  podcast: PodcastEpisode | null;
  unavailableSources: string[];
}

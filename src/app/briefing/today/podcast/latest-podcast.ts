import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { publishedDate } from '../../../shared/dates';
import { Icon } from '../../../shared/icon/icon';
import type { PodcastEpisode } from './podcast-episode';

@Component({
  selector: 'dc-latest-podcast',
  imports: [Icon],
  templateUrl: './latest-podcast.html',
  styleUrl: './latest-podcast.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LatestPodcast {
  readonly podcast = input.required<PodcastEpisode>();

  protected readonly publishedDate = publishedDate;
}

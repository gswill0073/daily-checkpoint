import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NewsService } from '../../news/news.service';
import { Icon } from '../../shared/icon/icon';
import { BriefingService } from '../briefing.service';

@Component({
  selector: 'dc-story-search',
  imports: [Icon],
  templateUrl: './story-search.html',
  styleUrl: './story-search.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StorySearch {
  private readonly briefing = inject(BriefingService);
  private readonly news = inject(NewsService);
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');
  protected readonly query = signal('');
  protected readonly loading = computed(() => this.briefing.loading() || this.news.loadingNews());

  protected readonly matches = computed(() => {
    const words = this.query().trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const briefingStories = Object.values(this.briefing.data()?.stories ?? {}).flat();
    return [...briefingStories, ...this.news.stories()].filter(story => {
      const summary = 'summary' in story ? story.summary : '';
      const context = `${story.title} ${story.topic} ${story.tag} ${story.source} ${summary}`.toLowerCase();
      return words.every(word => context.includes(word));
    });
  });

  constructor() {
    afterNextRender(() => this.searchInput().nativeElement.focus());
  }
}

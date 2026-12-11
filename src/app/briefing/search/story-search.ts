import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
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
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');
  protected readonly query = signal('');
  protected readonly loading = this.briefing.loading;

  protected readonly matches = computed(() => {
    const words = this.query().trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return Object.values(this.briefing.data()?.stories ?? {}).flat().filter(story => {
      const context = `${story.title} ${story.tag} ${story.source} ${story.summary}`.toLowerCase();
      return words.every(word => context.includes(word));
    });
  });

  constructor() {
    afterNextRender(() => this.searchInput().nativeElement.focus());
  }
}

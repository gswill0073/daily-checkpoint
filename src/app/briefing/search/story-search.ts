import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NewsService } from '../../news/news.service';
import { Icon } from '../../shared/icon/icon';
import { BriefingService } from '../briefing.service';
import { ReadStory } from '../reader/read-story';

@Component({
  selector: 'dc-story-search',
  imports: [Icon, ReadStory],
  templateUrl: './story-search.html',
  styleUrl: './story-search.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StorySearch {
  private readonly briefing = inject(BriefingService);
  private readonly news = inject(NewsService);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('searchPanel');
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');
  private viewportTracking?: AbortController;
  protected readonly query = signal('');
  protected readonly loading = computed(() => this.briefing.loading() || this.news.loadingNews());

  protected readonly matches = computed(() => {
    const words = this.query().trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const briefingStories = Object.values(this.briefing.data()?.stories ?? {}).flat();
    return [...briefingStories, ...this.news.stories()].filter(story => {
      const context = `${story.title} ${story.topic} ${story.tag} ${story.source} ${story.summary ?? ''}`.toLowerCase();
      return words.every(word => context.includes(word));
    });
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.viewportTracking?.abort());
  }

  open(): void {
    const panel = this.panel().nativeElement;
    panel.hidden = false;

    const viewport = window.visualViewport;
    if (viewport) {
      const updateHeight = () => {
        const available = viewport.offsetTop + viewport.height - panel.getBoundingClientRect().top;
        panel.style.setProperty('--search-available-height', `${Math.max(0, available - 12)}px`);
      };
      this.viewportTracking = new AbortController();
      const options = { signal: this.viewportTracking.signal, passive: true };
      viewport.addEventListener('resize', updateHeight, options);
      viewport.addEventListener('scroll', updateHeight, options);
      updateHeight();
    }
    // Keep focus within the tap handler so iOS can open the keyboard.
    this.searchInput().nativeElement.focus({ preventScroll: true });
  }

  close(): void {
    this.viewportTracking?.abort();
    this.panel().nativeElement.hidden = true;
    this.query.set('');
  }
}

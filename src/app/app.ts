import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { BriefingService } from './briefing/briefing.service';
import { StorySearch } from './briefing/search/story-search';
import type { Topic } from './briefing/stories/topic';
import { Today } from './briefing/today/today';
import { ReleaseCalendar } from './releases/calendar/release-calendar';
import { Icon } from './shared/icon/icon';
import { PageIntro } from './shell/page-intro/page-intro';
import { SiteHeader } from './shell/site-header/site-header';
import type { SiteView } from './shell/site-view';

function currentView(): SiteView {
  const hash = location.hash.slice(1);
  return hash === 'this-week' || hash === 'upcoming' ? hash : 'today';
}

@Component({
  selector: 'dc-root',
  imports: [Icon, PageIntro, ReleaseCalendar, SiteHeader, StorySearch, Today],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:hashchange)': 'updateNavigation()',
    '(document:keydown.escape)': 'closeSearch()'
  }
})
export class App {
  protected readonly briefing = inject(BriefingService);
  protected readonly view = signal(currentView());
  protected readonly searchOpen = signal(false);
  protected readonly expandedTopics = signal<ReadonlySet<Topic>>(new Set());
  private readonly header = viewChild.required(SiteHeader);

  constructor() {
    void this.briefing.refresh();
  }

  protected updateNavigation(): void {
    const view = currentView();
    if (this.view() !== view) {
      this.view.set(view);
      window.scrollTo({ top: 0 });
    }
  }

  protected toggleSearch(): void {
    if (this.searchOpen()) {
      this.closeSearch();
    } else {
      this.searchOpen.set(true);
    }
  }

  protected closeSearch(): void {
    if (!this.searchOpen()) return;
    this.searchOpen.set(false);
    this.header().focusSearchToggle();
  }
}

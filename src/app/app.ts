import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { BriefingService } from './briefing/briefing.service';
import { ArticleReader } from './briefing/reader/article-reader';
import { ArticleReaderService } from './briefing/reader/article-reader.service';
import { StorySearch } from './briefing/search/story-search';
import type { Topic } from './briefing/stories/topic';
import { Today } from './briefing/today/today';
import { MovieWeekPage } from './movies/week/movie-week-page';
import { NewsSections } from './news/sections/news-sections';
import { NewsService } from './news/news.service';
import { ReleaseCalendar } from './releases/calendar/release-calendar';
import { pickTitleTheme } from './shared/briefing-theme/briefing-theme';
import { LoadingIndicator } from './shared/briefing-theme/loading-indicator/loading-indicator';
import { Icon } from './shared/icon/icon';
import { PressRipple } from './shared/press-ripple/press-ripple';
import { PageIntro } from './shell/page-intro/page-intro';
import { SiteHeader } from './shell/site-header/site-header';
import type { SiteView } from './shell/site-view';

function currentView(): SiteView {
  const hash = location.hash.slice(1);
  return hash === 'this-week' || hash === 'upcoming' || hash === 'movies-this-week' ? hash : 'today';
}

@Component({
  selector: 'dc-root',
  imports: [ArticleReader, Icon, LoadingIndicator, MovieWeekPage, NewsSections, PageIntro, ReleaseCalendar, SiteHeader, StorySearch, Today],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [PressRipple],
  host: {
    '(window:hashchange)': 'updateNavigation()',
    '(document:keydown.escape)': 'closeSearch()'
  }
})
export class App {
  protected readonly briefing = inject(BriefingService);
  protected readonly view = signal(currentView());
  protected readonly titleTheme = pickTitleTheme();
  protected readonly loadingTheme = signal(this.titleTheme);
  private readonly news = inject(NewsService);
  private readonly reader = inject(ArticleReaderService);
  private briefingStarted = false;
  protected readonly loading = computed(() => {
    if (this.view() === 'movies-this-week') return this.news.movieWeek.isLoading();
    return this.briefing.loading() || (this.view() === 'today' && this.news.loadingNews());
  });
  protected readonly searchOpen = signal(false);
  protected readonly expandedTopics = signal<ReadonlySet<Topic>>(new Set());
  private readonly header = viewChild.required(SiteHeader);
  private readonly search = viewChild.required(StorySearch);

  constructor() {
    this.loadView(this.view());
  }

  protected updateNavigation(): void {
    const view = currentView();
    if (this.view() !== view) {
      this.reader.close();
      this.dismissSearch();
      this.view.set(view);
      this.loadView(view);
      window.scrollTo({ top: 0 });
    }
  }

  protected selectNavigation(view: SiteView): void {
    this.dismissSearch();
    if (this.view() === view) window.scrollTo({ top: 0 });
  }

  protected toggleSearch(): void {
    if (this.searchOpen()) {
      this.closeSearch();
    } else {
      this.loadBriefing();
      this.news.loadNews();
      this.searchOpen.set(true);
      this.search().open();
    }
  }

  protected refresh(): void {
    this.loadingTheme.update(pickTitleTheme);
    const view = this.view();
    if (view === 'movies-this-week') {
      this.news.movieWeek.reload();
      return;
    }
    void this.briefing.refresh();
    if (view === 'today') this.news.reloadNews();
  }

  private loadView(view: SiteView): void {
    if (view === 'movies-this-week') {
      this.news.loadMovieWeek();
      return;
    }
    this.loadBriefing();
    if (view === 'today') this.news.loadNews();
  }

  private loadBriefing(): void {
    if (this.briefingStarted) return;
    this.briefingStarted = true;
    void this.briefing.refresh();
  }

  protected closeSearch(): void {
    if (!this.searchOpen()) return;
    this.dismissSearch();
    this.header().focusSearchToggle();
  }

  private dismissSearch(): void {
    if (!this.searchOpen()) return;
    this.search().close();
    this.searchOpen.set(false);
  }
}

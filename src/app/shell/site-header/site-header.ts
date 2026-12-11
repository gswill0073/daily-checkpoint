import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { Icon } from '../../shared/icon/icon';
import type { SiteView } from '../site-view';

@Component({
  selector: 'dc-site-header',
  imports: [Icon],
  templateUrl: './site-header.html',
  styleUrl: './site-header.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SiteHeader {
  readonly view = input.required<SiteView>();
  readonly searchOpen = input.required<boolean>();
  readonly loading = input.required<boolean>();
  readonly searchToggled = output<void>();
  readonly refreshRequested = output<void>();

  protected readonly navigation = [
    { key: 'today', text: 'Today' },
    { key: 'this-week', text: 'This Week' },
    { key: 'upcoming', text: 'Upcoming' },
    { key: 'movies-this-week', text: 'Movies This Week' }
  ] as const;

  private readonly searchToggle = viewChild.required<ElementRef<HTMLButtonElement>>('searchToggle');

  focusSearchToggle(): void {
    this.searchToggle().nativeElement.focus();
  }
}

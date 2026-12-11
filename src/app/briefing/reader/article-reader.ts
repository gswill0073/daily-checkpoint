import { afterRenderEffect, ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { publishedDate } from '../../shared/dates';
import { Icon } from '../../shared/icon/icon';
import { ArticleReaderService } from './article-reader.service';

@Component({
  selector: 'dc-article-reader',
  imports: [Icon],
  templateUrl: './article-reader.html',
  styleUrl: './article-reader.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ArticleReader {
  protected readonly reader = inject(ArticleReaderService);
  protected readonly publishedDate = publishedDate;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterRenderEffect({
      write: () => {
        const dialog = this.dialog().nativeElement;
        if (this.reader.story()) {
          if (!dialog.open) dialog.showModal();
        } else if (dialog.open) {
          dialog.close();
        }
      }
    });
  }

  protected cancel(event: Event): void {
    event.preventDefault();
    this.reader.close();
  }
}

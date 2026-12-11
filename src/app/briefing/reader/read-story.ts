import { Directive, ElementRef, inject, input } from '@angular/core';
import type { ReaderStory } from '../stories/reader-story';
import { ArticleReaderService } from './article-reader.service';

@Directive({
  selector: 'button[dcReadStory]',
  host: {
    'aria-haspopup': 'dialog',
    '(click)': 'open()'
  }
})
export class ReadStory {
  readonly story = input.required<ReaderStory>({ alias: 'dcReadStory' });
  private readonly button = inject<ElementRef<HTMLButtonElement>>(ElementRef);
  private readonly reader = inject(ArticleReaderService);

  protected open(): void {
    // Safari does not focus a button on tap. Give the dialog a place to return focus.
    this.button.nativeElement.focus({ preventScroll: true });
    this.reader.open(this.story());
  }
}

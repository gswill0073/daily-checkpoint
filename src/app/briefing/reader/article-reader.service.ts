import { Injectable, signal } from '@angular/core';
import type { ReaderStory } from '../stories/reader-story';

@Injectable({ providedIn: 'root' })
export class ArticleReaderService {
  private readonly selectedStory = signal<ReaderStory | null>(null);
  readonly story = this.selectedStory.asReadonly();

  open(story: ReaderStory): void {
    this.selectedStory.set(story);
  }

  close(): void {
    this.selectedStory.set(null);
  }
}

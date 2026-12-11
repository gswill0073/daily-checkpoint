import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { NewsPhoto } from '../news-photo';

@Component({
  selector: 'dc-story-photo',
  imports: [NgOptimizedImage],
  templateUrl: './story-photo.html',
  styleUrl: './story-photo.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StoryPhoto {
  readonly photo = input.required<NewsPhoto>();
  protected readonly failedUrl = signal('');
  protected readonly visible = computed(() => this.photo().url !== this.failedUrl());
}

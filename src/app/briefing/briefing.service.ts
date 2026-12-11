import { computed, Injectable, signal } from '@angular/core';
import { currentEdition } from '../shared/dates';
import type { Briefing } from './briefing';

@Injectable({ providedIn: 'root' })
export class BriefingService {
  private readonly currentBriefing = signal<Briefing | null>(null);
  private readonly isLoading = signal(true);
  private readonly loadError = signal('');

  readonly data = this.currentBriefing.asReadonly();
  readonly loading = this.isLoading.asReadonly();
  readonly error = this.loadError.asReadonly();
  readonly edition = computed(() => this.data()?.edition ?? currentEdition());

  async refresh(): Promise<void> {
    this.currentBriefing.set(null);
    this.isLoading.set(true);
    this.loadError.set('');
    try {
      const response = await fetch('api/briefing', { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
      if (!response.ok) throw Error('Briefing unavailable');
      this.currentBriefing.set(await response.json() as Briefing);
    } catch {
      this.loadError.set('The sources didn’t respond. Try loading the briefing again.');
    } finally {
      this.isLoading.set(false);
    }
  }
}

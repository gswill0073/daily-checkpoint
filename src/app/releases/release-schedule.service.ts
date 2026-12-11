import { computed, inject, Injectable, signal } from '@angular/core';
import { BriefingService } from '../briefing/briefing.service';
import { addDays, releaseRange, startOfWeek } from '../shared/dates';
import type { GameRelease } from './game-release';
import type { Metascore } from './metascore';

@Injectable({ providedIn: 'root' })
export class ReleaseScheduleService {
  private readonly briefing = inject(BriefingService);
  private readonly selectedPlatform = signal('PS5');
  private readonly allPlatforms = 'All platforms';

  readonly platform = this.selectedPlatform.asReadonly();
  readonly showAllPlatforms = computed(() => this.platform() === this.allPlatforms);
  readonly quickPlatforms: readonly string[] = ['PS5', 'Switch 2', 'PC', this.allPlatforms];
  readonly selectedOtherPlatform = computed(() => this.quickPlatforms.includes(this.platform()) ? '' : this.platform());
  readonly otherPlatforms = computed(() => {
    const available = (this.briefing.data()?.releases ?? []).flatMap(release => release.platforms);
    return [...new Set([...available, this.selectedOtherPlatform()])]
      .filter(name => name && !this.quickPlatforms.includes(name))
      .sort((a, b) => a.localeCompare(b));
  });

  readonly edition = this.briefing.edition;
  private readonly weekStart = computed(() => startOfWeek(this.edition()));
  private readonly weekEnd = computed(() => addDays(this.weekStart(), 6));
  private readonly upcomingStart = computed(() => addDays(this.weekEnd(), 1));
  private readonly upcomingEnd = computed(() => addDays(this.edition(), 30));

  readonly weekLabel = computed(() => releaseRange(this.weekStart(), this.weekEnd()));
  readonly upcomingLabel = computed(() => releaseRange(this.upcomingStart(), this.upcomingEnd()));
  readonly weeklyReleases = computed(() => this.releasesInRange(this.weekStart(), this.weekEnd()));
  readonly upcomingReleases = computed(() => this.releasesInRange(this.upcomingStart(), this.upcomingEnd()));

  selectPlatform(platform: string): void {
    this.selectedPlatform.set(platform);
  }

  metascoreFor(release: GameRelease): Metascore | undefined {
    const scores = release.metascores ?? [];
    const matchingRelease = scores.filter(score => !score.reference);
    const candidates = matchingRelease.length ? matchingRelease : scores;
    if (!this.showAllPlatforms()) {
      const score = candidates.find(rating => rating.platform === this.platform());
      if (score) return score;
    }

    for (const platform of this.quickPlatforms) {
      const score = candidates.find(rating => rating.platform === platform);
      if (score) return score;
    }
    return candidates.find(score => score.platform) ?? candidates[0];
  }

  private releasesInRange(start: string, end: string): GameRelease[] {
    const platform = this.platform();
    return (this.briefing.data()?.releases ?? []).filter(release =>
      release.date >= start && release.date <= end &&
      (platform === this.allPlatforms || release.platforms.includes(platform))
    );
  }
}

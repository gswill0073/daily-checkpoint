import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class HeadlineSectionState {
  private readonly openSections = signal<ReadonlySet<string>>(new Set(['gaming']));

  isOpen(topic: string): boolean {
    return this.openSections().has(topic);
  }

  toggle(topic: string): void {
    this.openSections.update(sections => {
      const next = new Set(sections);
      if (next.has(topic)) next.delete(topic);
      else next.add(topic);
      return next;
    });
  }
}

import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, inject } from '@angular/core';

const pressControls = 'button, a[href], summary, select';

@Directive({
  host: { '(click)': 'showRipple($event)' }
})
export class PressRipple {
  private readonly document = inject(DOCUMENT);
  private stopRipple?: () => void;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopRipple?.());
  }

  protected showRipple(event: MouseEvent): void {
    const view = this.document.defaultView;
    if (!view || view.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        event.button !== 0 || !(event.target instanceof Element)) return;

    const control = event.target.closest<HTMLElement>(pressControls);
    if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;

    const boxes = [...control.getClientRects()];
    const hit = event.detail > 0 ? boxes.findIndex(box =>
      event.clientX >= box.left && event.clientX <= box.right &&
      event.clientY >= box.top && event.clientY <= box.bottom
    ) : -1;
    const boxIndex = Math.max(hit, 0);
    const box = boxes[boxIndex];
    if (!box?.width || !box.height) return;

    const x = hit < 0 ? box.width / 2 : event.clientX - box.left;
    const y = hit < 0 ? box.height / 2 : event.clientY - box.top;
    const radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
    this.stopRipple?.();

    // An overlay also works on wrapped links and native selects without changing their layout.
    const frame = this.document.createElement('span');
    frame.className = 'press-ripple';
    frame.setAttribute('aria-hidden', 'true');
    const style = view.getComputedStyle(control);
    Object.assign(frame.style, {
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      borderRadius: style.borderRadius
    });
    frame.style.setProperty('--press-ripple-color', style.getPropertyValue('--press-ripple-color'));

    const wave = this.document.createElement('span');
    wave.className = 'press-ripple-wave';
    Object.assign(wave.style, {
      left: `${x - radius}px`,
      top: `${y - radius}px`,
      width: `${radius * 2}px`,
      height: `${radius * 2}px`
    });
    frame.append(wave);
    const surface = control.closest('dialog[open]') ?? this.document.body;
    surface.append(frame);
    const animation = wave.animate([
      { transform: 'scale(.07)', opacity: .28 },
      { transform: 'scale(.63)', opacity: .19, offset: .34 },
      { transform: 'scale(1)', opacity: 0 }
    ], { duration: 400, easing: 'cubic-bezier(.2, .55, .3, 1)' });

    const tracking = new AbortController();
    const stop = () => {
      if (this.stopRipple !== stop) return;
      this.stopRipple = undefined;
      tracking.abort();
      animation.cancel();
      frame.remove();
    };
    this.stopRipple = stop;

    // Keep waves on sticky controls when the content underneath scrolls.
    view.addEventListener('scroll', () => {
      const current = control.getClientRects()[boxIndex];
      if (!current || Math.abs(current.top - box.top) > .5 || Math.abs(current.left - box.left) > .5) stop();
    }, { capture: true, passive: true, signal: tracking.signal });
    view.addEventListener('resize', stop, { signal: tracking.signal });
    view.visualViewport?.addEventListener('resize', stop, { signal: tracking.signal });
    void animation.finished.then(stop, stop);
  }
}

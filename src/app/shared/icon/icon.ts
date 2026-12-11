import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'dc-icon',
  templateUrl: './icon.html',
  styleUrl: './icon.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Icon {
  readonly name = input.required<string>();
}

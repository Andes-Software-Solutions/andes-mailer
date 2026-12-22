import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { attachDropdown } from '@core/layout/attach-dropdown';

@Component({
  selector: 'app-group-actions',
  template: `
    <div class="dropdown">
      <button
        #toggle
        type="button"
        class="btn btn-ghost btn-icon"
        data-bs-toggle="dropdown"
        aria-expanded="false"
        aria-haspopup="menu"
        [attr.aria-label]="'More actions for ' + name()"
      >
        <i class="bi bi-three-dots-vertical" aria-hidden="true"></i>
      </button>
      <ul class="dropdown-menu dropdown-menu-end" role="menu">
        <li role="none">
          <button type="button" class="dropdown-item" role="menuitem" (click)="edit.emit()">
            <i class="bi bi-pencil" aria-hidden="true"></i> Edit group
          </button>
        </li>
        <li role="none">
          <button
            type="button"
            class="dropdown-item text-danger"
            role="menuitem"
            (click)="remove.emit()"
          >
            <i class="bi bi-trash3 text-danger" aria-hidden="true"></i> Delete
          </button>
        </li>
      </ul>
    </div>
  `,
})
export class GroupActions {
  readonly name = input.required<string>();
  readonly edit = output<void>();
  readonly remove = output<void>();
  private readonly _toggle = viewChild.required<ElementRef<HTMLButtonElement>>('toggle');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => attachDropdown(this._toggle().nativeElement, destroyRef));
  }
}

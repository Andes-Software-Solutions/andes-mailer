import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { attachDropdown } from '@core/layout/attach-dropdown';

export type TemplateAction = 'edit' | 'preview' | 'duplicate' | 'remove';

const ITEMS: Readonly<Record<TemplateAction, { readonly label: string; readonly icon: string }>> = {
  edit: { label: 'Edit', icon: 'pencil' },
  preview: { label: 'Preview', icon: 'eye' },
  duplicate: { label: 'Duplicate', icon: 'copy' },
  remove: { label: 'Delete', icon: 'trash3' },
};

/** The "more actions" menu of a template, in its list row and in the editor on phones. */
@Component({
  selector: 'app-template-actions',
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
        @for (item of items(); track item.action) {
          <li role="none">
            <button
              type="button"
              class="dropdown-item"
              role="menuitem"
              [class.text-danger]="item.action === 'remove'"
              (click)="chosen.emit(item.action)"
            >
              <i
                class="bi"
                [class]="'bi-' + item.icon"
                [class.text-danger]="item.action === 'remove'"
                aria-hidden="true"
              ></i>
              {{ item.label }}
            </button>
          </li>
        }
      </ul>
    </div>
  `,
})
export class TemplateActions {
  readonly name = input.required<string>();
  readonly actions = input.required<readonly TemplateAction[]>();
  readonly chosen = output<TemplateAction>();
  private readonly _toggle = viewChild.required<ElementRef<HTMLButtonElement>>('toggle');

  protected readonly items = computed(() =>
    this.actions().map((action) => ({ action, ...ITEMS[action] })),
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => attachDropdown(this._toggle().nativeElement, destroyRef));
  }
}

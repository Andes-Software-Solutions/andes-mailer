import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormValueControl } from '@angular/forms/signals';
import {
  EmailAutocomplete,
  EmailSuggester,
  EmailSuggestion,
} from '@shared/email-autocomplete/email-autocomplete';
import { isAddressList, parseAddresses } from '@shared/email-addresses/parse-addresses';
import { Observable } from 'rxjs';
import { RECIPIENTS_MAX } from './email-content';

/** Looks up the addresses of a suggested group, when the person picks it. */
export type GroupExpander = (groupId: string) => Observable<readonly string[]>;

/**
 * One recipient line of an email, as removable chips. People type or paste addresses, or pick a
 * person or a group; picking a group copies its addresses in. Binds with `[formField]`.
 */
@Component({
  selector: 'app-recipient-field',
  imports: [EmailAutocomplete],
  styleUrl: './recipient-field.scss',
  templateUrl: './recipient-field.html',
})
export class RecipientField implements FormValueControl<readonly string[]> {
  private readonly _destroyRef = inject(DestroyRef);
  private readonly _injector = inject(Injector);
  private readonly _field = viewChild(EmailAutocomplete);
  private readonly _list = viewChild<ElementRef<HTMLElement>>('list');

  readonly value = model<readonly string[]>([]);
  readonly readonly = input(false);
  readonly touch = output<void>();

  /** The header this line is, such as `Cc`; names its controls. */
  readonly label = input.required<string>();
  readonly inputId = input.required<string>();
  readonly placeholder = input('');
  /** Addresses on the email's other lines: nobody is addressed twice, and all lines share one limit. */
  readonly others = input<readonly string[]>([]);
  readonly suggest = input.required<EmailSuggester>();
  readonly expandGroup = input.required<GroupExpander>();

  protected readonly text = signal('');
  protected readonly feedback = signal('');
  /** The groups being looked up; a second one can be picked before the first has answered. */
  private readonly _expanding = signal<readonly { readonly label: string }[]>([]);
  protected readonly expanding = computed(() =>
    this._expanding()
      .map(({ label }) => label)
      .join(', '),
  );

  /** Whether something was typed or picked that is not a recipient yet. */
  readonly unfinished = computed(() => this.text().trim() !== '' || this.expanding() !== '');

  focus(options?: FocusOptions): void {
    this._field()?.focus(options);
  }

  /** Adds what was typed. What could not be added stays in the field to be corrected. */
  commit(): void {
    const typed = this.text().trim();

    if (typed && !this.readonly()) {
      const rejected = this.add(typed);

      // Left alone when nothing was taken, so a name still being looked up keeps its suggestions.
      if (rejected !== typed) {
        this._field()?.replaceText(rejected);
      }
    }
  }

  protected pick(suggestion: EmailSuggestion): void {
    if (!suggestion.group) {
      this._field()?.replaceText(this.add(suggestion.email));

      return;
    }

    // An object per pick, since the same group can be picked twice.
    const lookup = { label: suggestion.label };
    const done = () =>
      this._expanding.update((lookups) => lookups.filter((other) => other !== lookup));

    this._expanding.update((lookups) => [...lookups, lookup]);
    this.feedback.set('');
    this.expandGroup()(suggestion.group.id)
      .pipe(takeUntilDestroyed(this._destroyRef))
      .subscribe({
        next: (addresses) => {
          // Another group may have failed meanwhile, which has to stay readable.
          const earlier = this.feedback();

          done();
          this.add(addresses.join(','));
          this.feedback.update((message) => [earlier, message].filter(Boolean).join(' '));
        },
        error: () => {
          done();
          this.feedback.set(`We couldn't add ${suggestion.label}. Try again.`);
        },
      });
  }

  protected paste(event: ClipboardEvent): void {
    const pasted = event.clipboardData?.getData('text/plain');

    // A single address pastes as usual. A list is read here, before the input strips its line breaks.
    if (pasted && isAddressList(pasted) && !this.readonly()) {
      event.preventDefault();

      const rejected = this.add(pasted);
      const typed = this.text().trim();

      this._field()?.replaceText([typed, rejected].filter(Boolean).join(', '));
    }
  }

  protected onKey(event: KeyboardEvent): void {
    // Already handled when Enter picked a suggestion.
    if (event.key === 'Enter' && !event.defaultPrevented) {
      event.preventDefault();
      this.commit();
    } else if (event.key === 'Backspace' && !this.text() && !event.repeat && !this.readonly()) {
      this.value.update((addresses) => addresses.slice(0, -1));
    }
  }

  protected onBlur(): void {
    this.commit();
    this.touch.emit();
  }

  protected remove(address: string): void {
    this.value.update((addresses) => addresses.filter((item) => item !== address));
    // The button that had focus is gone.
    this.focus();
  }

  /** Adds the addresses in `text` and returns what could not be added. */
  private add(text: string): string {
    const current = this.value();
    const taken = [...current, ...this.others()];
    const { added, rejected, message } = parseAddresses(text, {
      taken,
      room: RECIPIENTS_MAX - taken.length,
      fullMessage: `An email can have up to ${RECIPIENTS_MAX} recipients.`,
    });

    if (added.length > 0) {
      this.value.set([...current, ...added]);
      // A long list scrolls, and what was just added is at its end.
      afterNextRender(
        () => {
          const list = this._list()?.nativeElement;

          if (list) {
            list.scrollTop = list.scrollHeight;
          }
        },
        { injector: this._injector },
      );
    }

    this.feedback.set(message);

    return rejected.join(', ');
  }
}

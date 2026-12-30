import {
  Component,
  Injector,
  Signal,
  WritableSignal,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  linkedSignal,
  viewChildren,
} from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { EmailSuggester } from '@shared/email-autocomplete/email-autocomplete';
import { RichTextEditor } from '@shared/rich-text/rich-text-editor';
import { EmailContent } from './email-content';
import { GroupExpander, RecipientField } from './recipient-field';

/**
 * The editing surface of an email: sender, recipients, subject, and message. A template and an
 * email differ only around it, so project what goes above the sender with `composerTop`; anything
 * else lands below the message. The parent owns the form and passes the field that holds the content.
 */
@Component({
  selector: 'app-email-composer',
  imports: [FormField, RecipientField, RichTextEditor],
  styleUrl: './email-composer.scss',
  templateUrl: './email-composer.html',
})
export class EmailComposer {
  readonly fields = input.required<FieldTree<EmailContent>>();
  readonly fromName = input.required<string>();
  readonly fromAddress = input('');
  readonly suggest = input.required<EmailSuggester>();
  readonly expandGroup = input.required<GroupExpander>();
  /** Shows the content instead of editing it. To pause editing while saving, make the field read-only. */
  readonly viewOnly = input(false, { transform: booleanAttribute });
  readonly toPlaceholder = input('');
  readonly bodyPlaceholder = input('');

  private readonly _injector = inject(Injector);
  private readonly _recipients = viewChildren(RecipientField);

  protected readonly content = computed(() => this.fields()().value());
  protected readonly ccOpen = this.openOnce(computed(() => this.content().cc.length > 0));
  protected readonly bccOpen = this.openOnce(computed(() => this.content().bcc.length > 0));

  /** Whether a recipient was typed or picked but is not in the content yet. */
  readonly unfinished = computed(() => this._recipients().some((field) => field.unfinished()));

  /** Takes recipients typed but not added yet; returns `false` if any still needs the person. */
  commitRecipients(): boolean {
    this._recipients().forEach((field) => field.commit());

    const unfinished = this._recipients().find((field) => field.unfinished());

    unfinished?.focus();

    return !unfinished;
  }

  protected openLine(line: 'Cc' | 'Bcc'): void {
    (line === 'Cc' ? this.ccOpen : this.bccOpen).set(true);
    // The button that had focus is gone once the line shows.
    afterNextRender(
      () =>
        this._recipients()
          .find((field) => field.label() === line)
          ?.focus(),
      { injector: this._injector },
    );
  }

  /** Stays open once opened, so removing the last address doesn't take the line away. */
  private openOnce(filled: Signal<boolean>): WritableSignal<boolean> {
    return linkedSignal<boolean, boolean>({
      source: filled,
      computation: (isFilled, previous) => isFilled || (previous?.value ?? false),
    });
  }
}

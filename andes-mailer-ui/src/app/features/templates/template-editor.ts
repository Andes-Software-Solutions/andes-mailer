import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormField,
  apply,
  form,
  maxLength,
  readonly,
  submit,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { EmailTemplate } from '@core/api/email-template.model';
import { problemMessage } from '@core/api/problem-message';
import { RecipientSuggestions } from '@core/api/recipient-suggestions';
import { ToastStore } from '@core/feedback/toast-store';
import { routePaths } from '@core/navigation/route-paths';
import { ConfirmDialog } from '@shared/dialog/confirm-dialog';
import { EmailSuggester } from '@shared/email-autocomplete/email-autocomplete';
import { AttachmentList } from '@shared/email-composer/attachment-list';
import { EmailComposer } from '@shared/email-composer/email-composer';
import {
  EmailContent,
  emailContentSchema,
  sameContent,
  toEmailContent,
  toRecipients,
} from '@shared/email-composer/email-content';
import { EmailPreviewDialog } from '@shared/email-composer/email-preview-dialog';
import { GroupExpander } from '@shared/email-composer/recipient-field';
import { UnsavedChanges } from '@shared/forms/unsaved-changes';
import { HasUnsavedChanges } from '@shared/forms/unsaved-changes-guard';
import { PHONE_QUERY, TABLET_DOWN_QUERY, mediaQuery } from '@shared/layout/media-query';
import { TemplateAction, TemplateActions } from './template-actions';
import { TemplateDetails } from './template-details';
import { TemplateEditorStore } from './template-editor-store';
import { TemplateLink } from './template-link';
import { readTemplateState, withTemplateState } from './template-state';

interface TemplateModel {
  readonly name: string;
  readonly content: EmailContent;
}

/** Mirrors the API's limit (`EmailTemplateLimits`). */
const NAME_MAX = 128;

function toModel(template: EmailTemplate | null): TemplateModel {
  return { name: template?.name ?? '', content: toEmailContent(template) };
}

/** Creates a template or edits one; without `ManageTeamTemplates` it only shows it. */
@Component({
  selector: 'app-template-editor',
  imports: [
    AttachmentList,
    ConfirmDialog,
    DatePipe,
    EmailComposer,
    EmailPreviewDialog,
    FormField,
    RouterLink,
    TemplateActions,
    TemplateDetails,
  ],
  providers: [TemplateEditorStore],
  styleUrl: './template-editor.scss',
  templateUrl: './template-editor.html',
  host: { class: 'd-flex flex-column gap-3' },
})
export class TemplateEditor implements HasUnsavedChanges {
  protected readonly store = inject(TemplateEditorStore);
  private readonly _router = inject(Router);
  private readonly _toasts = inject(ToastStore);
  private readonly _link = inject(TemplateLink);
  private readonly _unsaved = inject(UnsavedChanges);
  private readonly _destroyRef = inject(DestroyRef);
  private readonly _suggestions = inject(RecipientSuggestions);
  private readonly _composer = viewChild(EmailComposer);

  /** From the route; absent for a new template. */
  readonly id = input<string>();

  protected readonly listLink = `/${routePaths.templates}`;
  protected readonly phone = mediaQuery(PHONE_QUERY);
  protected readonly tablet = mediaQuery(TABLET_DOWN_QUERY);
  protected readonly teamName = this.store.team?.name ?? '';
  protected readonly suggest: EmailSuggester = (query) =>
    this._suggestions.suggest(this.store.team?.id ?? '', query);
  protected readonly expandGroup: GroupExpander = (groupId) =>
    this._suggestions.groupAddresses(this.store.team?.id ?? '', groupId);

  protected readonly previewing = signal(false);
  /** Closed by opening another template, so the question is never about the wrong one. */
  protected readonly deleting = linkedSignal({ source: this.id, computation: () => false });
  protected readonly deleteError = signal<string | null>(null);
  private readonly _createProblems = readTemplateState(this._router).attachProblems ?? [];
  /**
   * Files that failed right after the template was created on the previous page. The router reuses
   * this page for another template, which they have nothing to do with.
   */
  protected readonly attachProblems = linkedSignal<string | undefined, readonly string[]>({
    source: this.id,
    computation: (_, previous) => (previous ? [] : this._createProblems),
  });

  /** What was last loaded or saved; the form edits a copy and starts over when it changes. */
  private readonly _saved = computed(() => toModel(this.store.template()));
  protected readonly model = linkedSignal(() => this._saved());
  /** Whether to list what stops the template from being saved. */
  private readonly _attempted = linkedSignal({ source: this._saved, computation: () => false });
  protected readonly failure = linkedSignal({
    source: this._saved,
    computation: (): { readonly message: string; readonly stale: boolean } | null => null,
  });

  protected readonly form = form(this.model, (path) => {
    validate(path.name, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Name your template' },
    );
    maxLength(path.name, NAME_MAX, {
      message: `Shorten the name to ${NAME_MAX} characters or fewer`,
    });
    apply(path.content, emailContentSchema);
    validate(path.content.bodyHtml, ({ value }) =>
      value() ? null : { kind: 'required', message: 'Write a message' },
    );
    // Read-only rather than disabled while saving, so the field someone is in keeps focus.
    readonly(path, { when: () => !this.store.canManage() || this.store.busy() === 'saving' });
  });

  protected readonly problems = computed(() =>
    this._attempted() ? this.form().errorSummary() : [],
  );

  protected readonly dirty = computed(() => {
    const [model, saved] = [this.model(), this._saved()];

    return (
      model.name !== saved.name ||
      !sameContent(model.content, saved.content) ||
      (this._composer()?.unfinished() ?? false)
    );
  });

  protected readonly menu = computed<readonly TemplateAction[]>(() => [
    'preview',
    ...(this.store.template() && this.store.canDuplicate() ? (['duplicate'] as const) : []),
    ...(this.store.template() ? (['remove'] as const) : []),
  ]);

  constructor() {
    this.store.load(this.id);
    // Switching team leaves the page after the switch, too late for the route guard to ask.
    this._unsaved.track(this, this._destroyRef);

    // The template belongs to the team it was opened in. The shell leaves a page the new team
    // doesn't permit, so the list is only the way out when it does.
    effect(() => {
      if (!this.store.onTeam() && (this.id() || this.store.canManage())) {
        void this._router.navigateByUrl(this.listLink);
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return (
      this.store.onTeam() && !this.store.finished() && (this.dirty() || this.store.hasUnsentFiles())
    );
  }

  protected addFiles(files: readonly File[]): void {
    this.attachProblems.set([]);
    this.store.addFiles(files);
  }

  protected act(action: TemplateAction): void {
    switch (action) {
      case 'preview':
        this.previewing.set(true);
        break;
      case 'duplicate':
        void this.duplicate();
        break;
      case 'remove':
        this.deleteError.set(null);
        this.deleting.set(true);
        break;
    }
  }

  protected reload(): void {
    if (this._unsaved.confirmDiscard('Reload this template and discard them?')) {
      this.store.load(this.id());
    }
  }

  protected async save(): Promise<void> {
    // A recipient typed but not added yet is meant to be saved too.
    if (this.store.busy() || !this._composer()?.commitRecipients()) {
      return;
    }

    const id = this.id();

    this.failure.set(null);
    this._attempted.set(true);

    await submit(this.form, async () => {
      const { name, content } = this.model();
      const result = await this.store.save({
        name: name.trim(),
        subject: content.subject.trim(),
        bodyHtml: content.bodyHtml,
        recipients: toRecipients(content),
      });

      // The router reuses this page for another template, which the result is not about.
      if (this.id() !== id) {
        return undefined;
      }

      switch (result.kind) {
        case 'saved':
          this.form().reset();
          break;
        case 'created':
          await this.leaveNew(result.id, result.problems);
          break;
        case 'name-taken':
          return { kind: 'taken', message: result.message, fieldTree: this.form.name };
        case 'stale':
          this.failure.set({
            message: 'Someone else changed this template while you were editing.',
            stale: true,
          });
          break;
        case 'failed':
          this.failure.set({ message: result.message, stale: false });
          break;
      }

      return undefined;
    });
  }

  protected async confirmDelete(): Promise<void> {
    const id = this.id();

    this.deleteError.set(null);

    try {
      if (!(await this.store.remove()) || this.id() !== id) {
        return;
      }

      this.deleting.set(false);

      if (!this._destroyRef.destroyed) {
        await this._router.navigateByUrl(this.listLink);
      }
    } catch (error) {
      const message = problemMessage(error, "We couldn't delete the template.");

      if (this.id() === id) {
        this.deleteError.set(message);
      } else {
        this._toasts.show({ tone: 'error', message });
      }
    }
  }

  private async duplicate(): Promise<void> {
    const copyId = await this.store.duplicate();

    if (copyId) {
      this._toasts.show({
        message: 'Template duplicated',
        action: this._link.openAction(this.store.team, copyId),
      });
    }
  }

  /** Replaces the page in the history, so Back doesn't return to a blank new template. */
  private async leaveNew(id: string, problems: readonly string[]): Promise<void> {
    // The person may have left while the files were uploading.
    if (this._destroyRef.destroyed) {
      if (problems.length > 0) {
        this._toasts.show({
          tone: 'error',
          message: `Some files weren't attached to your new template. ${problems.join(' ')}`,
          action: this._link.openAction(this.store.team, id),
        });
      }

      return;
    }

    if (problems.length > 0) {
      await this._router.navigate([this.listLink, id], {
        replaceUrl: true,
        ...withTemplateState({ attachProblems: problems }),
      });
    } else {
      await this._router.navigateByUrl(this.listLink, {
        replaceUrl: true,
        ...withTemplateState({ createdId: id }),
      });
    }
  }
}

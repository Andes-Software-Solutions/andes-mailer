import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { EmailTemplateSort, EmailTemplateSummary } from '@core/api/email-template.model';
import { problemMessage } from '@core/api/problem-message';
import { ToastStore } from '@core/feedback/toast-store';
import { routePaths } from '@core/navigation/route-paths';
import { ConfirmDialog } from '@shared/dialog/confirm-dialog';
import { EmptyState } from '@shared/empty-state/empty-state';
import { PHONE_QUERY, TABLET_DOWN_QUERY, mediaQuery } from '@shared/layout/media-query';
import { TemplateAction, TemplateActions } from './template-actions';
import { TemplateLink } from './template-link';
import { readTemplateState } from './template-state';
import { TemplatesStore } from './templates-store';

/** The active team's templates: every member reads them, and team administrators change them. */
@Component({
  selector: 'app-templates',
  imports: [ConfirmDialog, DatePipe, EmptyState, RouterLink, TemplateActions],
  providers: [TemplatesStore],
  styleUrl: './templates.scss',
  templateUrl: './templates.html',
  host: { class: 'd-flex flex-column gap-4' },
})
export class Templates {
  protected readonly store = inject(TemplatesStore);
  private readonly _router = inject(Router);
  private readonly _toasts = inject(ToastStore);
  private readonly _link = inject(TemplateLink);

  protected readonly listLink = `/${routePaths.templates}`;
  protected readonly newLink = `/${routePaths.newTemplate}`;
  protected readonly phone = mediaQuery(PHONE_QUERY);
  protected readonly tablet = mediaQuery(TABLET_DOWN_QUERY);
  protected readonly actions = computed<readonly TemplateAction[]>(() =>
    this.store.canDuplicate() ? ['edit', 'duplicate', 'remove'] : ['edit', 'remove'],
  );

  /** The template whose details row is open, on tablets. */
  protected readonly expanded = signal<string | null>(null);
  protected readonly deleting = signal<EmailTemplateSummary | null>(null);
  protected readonly deleteError = signal<string | null>(null);

  constructor() {
    const { createdId } = readTemplateState(this._router);

    if (createdId) {
      this.store.pointOut(createdId);
    }
  }

  protected onSearch(event: Event): void {
    this.store.setSearch((event.target as HTMLInputElement).value);
  }

  protected onSort(event: Event): void {
    this.store.setSort((event.target as HTMLSelectElement).value as EmailTemplateSort);
  }

  protected toggleExpanded(template: EmailTemplateSummary): void {
    this.expanded.update((current) => (current === template.id ? null : template.id));
  }

  /** Who a template is addressed to, such as `ana@example.com, sales@example.com +3`. */
  protected recipients({ recipientPreview, recipientCount }: EmailTemplateSummary): string {
    const more = recipientCount - recipientPreview.length;

    return recipientPreview.join(', ') + (more > 0 ? ` +${more}` : '');
  }

  protected act(action: TemplateAction, template: EmailTemplateSummary): void {
    switch (action) {
      case 'duplicate':
        void this.duplicate(template);
        break;
      case 'remove':
        this.deleteError.set(null);
        this.deleting.set(template);
        break;
      default:
        void this._router.navigate([this.listLink, template.id]);
    }
  }

  protected async duplicate(template: EmailTemplateSummary): Promise<void> {
    const team = this.store.team();
    const copyId = await this.store.duplicate(template);

    if (copyId) {
      this._toasts.show({
        message: 'Template duplicated',
        action: this._link.openAction(team, copyId),
      });
    }
  }

  protected async confirmDelete(template: EmailTemplateSummary): Promise<void> {
    this.deleteError.set(null);

    try {
      await this.store.remove(template);
      this.deleting.set(null);
    } catch (error) {
      this.deleteError.set(problemMessage(error, "We couldn't delete the template."));
    }
  }
}

import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { ContactGroupSummary } from '@core/api/contact-group.model';
import { problemMessage } from '@core/api/problem-message';
import { ConfirmDialog } from '@shared/dialog/confirm-dialog';
import { EmptyState } from '@shared/empty-state/empty-state';
import { UnsavedChanges } from '@shared/forms/unsaved-changes';
import { HasUnsavedChanges } from '@shared/forms/unsaved-changes-guard';
import { PHONE_QUERY, TABLET_DOWN_QUERY, mediaQuery } from '@shared/layout/media-query';
import { EmailGroupsStore } from './email-groups-store';
import { GroupActions } from './group-actions';
import { GroupDialog } from './group-dialog';
import { GroupPeople } from './group-people';

/** The active team's email groups: every member reads them, and team administrators change them. */
@Component({
  selector: 'app-email-groups',
  imports: [ConfirmDialog, DatePipe, EmptyState, GroupActions, GroupDialog, GroupPeople],
  providers: [EmailGroupsStore],
  styleUrl: './email-groups.scss',
  templateUrl: './email-groups.html',
  host: { class: 'd-flex flex-column gap-4' },
})
export class EmailGroups implements HasUnsavedChanges {
  protected readonly store = inject(EmailGroupsStore);
  private readonly _dialog = viewChild(GroupDialog);

  protected readonly phone = mediaQuery(PHONE_QUERY);
  protected readonly tablet = mediaQuery(TABLET_DOWN_QUERY);

  /** The group whose details row is open, on tablets. */
  protected readonly expanded = signal<string | null>(null);
  protected readonly deleting = signal<ContactGroupSummary | null>(null);
  protected readonly deleteError = signal<string | null>(null);

  constructor() {
    // Switching team closes the dialog without navigating, so the route guard alone never asks.
    inject(UnsavedChanges).track(this, inject(DestroyRef));
  }

  hasUnsavedChanges(): boolean {
    return this._dialog()?.dirty() ?? false;
  }

  protected onSearch(event: Event): void {
    this.store.setSearch((event.target as HTMLInputElement).value);
  }

  protected toggleExpanded(group: ContactGroupSummary): void {
    this.expanded.update((current) => (current === group.id ? null : group.id));
  }

  protected askDelete(group: ContactGroupSummary): void {
    this.deleteError.set(null);
    this.deleting.set(group);
  }

  protected async confirmDelete(group: ContactGroupSummary): Promise<void> {
    this.deleteError.set(null);

    try {
      await this.store.remove(group);
      this.deleting.set(null);
    } catch (error) {
      this.deleteError.set(problemMessage(error, "We couldn't delete the group."));
    }
  }
}

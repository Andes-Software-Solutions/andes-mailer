import { DatePipe } from '@angular/common';
import {
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { FormField, form, maxLength, readonly, submit, validate } from '@angular/forms/signals';
import {
  ContactGroup,
  ContactGroupMember,
  ContactGroupSummary,
} from '@core/api/contact-group.model';
import { DirectoryApi } from '@core/api/directory-api';
import { problemMessage } from '@core/api/problem-message';
import { ModalDialog } from '@shared/dialog/modal-dialog';
import { isAddressList } from '@shared/email-addresses/parse-addresses';
import {
  EmailAutocomplete,
  EmailSuggester,
  EmailSuggestion,
} from '@shared/email-autocomplete/email-autocomplete';
import { initials } from '@shared/formatting/initials';
import { UnsavedChanges } from '@shared/forms/unsaved-changes';
import { EmailGroupsStore, GroupSelection } from './email-groups-store';
import {
  DESCRIPTION_MAX,
  MEMBERS_MAX,
  NAME_MAX,
  addAddresses,
  errorsByAddress,
} from './group-form';

interface GroupModel {
  name: string;
  description: string;
  members: readonly ContactGroupMember[];
}

/** Why the last save failed, until the group is loaded again. */
interface SaveProblem {
  readonly message: string;
  readonly stale: boolean;
  readonly memberErrors: ReadonlyMap<string, string>;
}

function toModel(group: ContactGroup | undefined): GroupModel {
  return {
    name: group?.name ?? '',
    description: group?.description ?? '',
    members: group?.members ?? [],
  };
}

function sameModel(a: GroupModel, b: GroupModel): boolean {
  return (
    a.name === b.name &&
    a.description === b.description &&
    a.members.length === b.members.length &&
    a.members.every((member, index) => member.address === b.members[index].address)
  );
}

/** Shows a group's people, and creates or edits a group for those who can manage them. */
@Component({
  selector: 'app-group-dialog',
  imports: [DatePipe, EmailAutocomplete, FormField, ModalDialog],
  templateUrl: './group-dialog.html',
})
export class GroupDialog {
  protected readonly store = inject(EmailGroupsStore);
  private readonly _directory = inject(DirectoryApi);
  private readonly _unsaved = inject(UnsavedChanges);
  private readonly _injector = inject(Injector);
  private readonly _addressField = viewChild(EmailAutocomplete);

  readonly selection = input.required<GroupSelection>();
  readonly remove = output<ContactGroupSummary>();

  protected readonly suggest: EmailSuggester = (query) => this._directory.suggestEmails(query);
  protected readonly initials = initials;
  protected readonly limit = MEMBERS_MAX;

  protected readonly creating = computed(() => this.selection().mode === 'new');
  protected readonly editing = computed(() => this.selection().mode !== 'view');
  protected readonly title = computed(() => {
    const selected = this.selection();

    if (selected.mode === 'new') {
      return 'New email group';
    }

    const name = this.store.group()?.name ?? selected.group.name;

    return selected.mode === 'edit' ? `Edit ${name}` : name;
  });

  /** What was last loaded; the form edits a copy and starts over when the group is loaded again. */
  private readonly _saved = computed(() => toModel(this.store.group()));
  protected readonly model = linkedSignal(() => this._saved());
  protected readonly address = linkedSignal({ source: this._saved, computation: () => '' });
  protected readonly feedback = linkedSignal({ source: this._saved, computation: () => '' });
  protected readonly failure = linkedSignal({
    source: this._saved,
    computation: (): SaveProblem | null => null,
  });

  protected readonly form = form(this.model, (path) => {
    validate(path.name, ({ value }) =>
      value().trim() ? null : { kind: 'required', message: 'Enter a group name.' },
    );
    maxLength(path.name, NAME_MAX, { message: `Use ${NAME_MAX} characters or fewer.` });
    maxLength(path.description, DESCRIPTION_MAX, {
      message: `Use ${DESCRIPTION_MAX} characters or fewer.`,
    });
    validate(path.members, ({ value }) =>
      value().length > 0 ? null : { kind: 'required', message: 'Add at least one person.' },
    );
    readonly(path, { when: () => this.store.saving() });
  });

  readonly dirty = computed(
    () =>
      this.editing() && (this.address().trim() !== '' || !sameModel(this.model(), this._saved())),
  );

  /** Adds what was typed. Anything that could not be added stays in the field to be corrected. */
  protected add(text: string): void {
    const rejected = this.accept(text);

    // Left alone when nothing was taken, so a name still being looked up keeps its suggestions.
    if (rejected !== text.trim()) {
      this._addressField()?.replaceText(rejected);
    }
  }

  protected pick(suggestion: EmailSuggestion): void {
    this._addressField()?.replaceText(this.accept(suggestion.email, suggestion.label));
  }

  protected paste(event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text/plain');

    // A single address pastes as usual. A list is read here, before the input strips its line breaks.
    if (text && isAddressList(text)) {
      event.preventDefault();
      const rejected = this.accept(text);

      if (rejected) {
        const typed = this.address().trim();

        this._addressField()?.replaceText(typed ? `${typed}, ${rejected}` : rejected);
      }
    }
  }

  protected enter(event: Event): void {
    // Already handled when Enter picked a suggestion.
    if (!event.defaultPrevented) {
      event.preventDefault();
      this.add(this.address());
    }
  }

  protected removeMember(address: string): void {
    this.model.update((model) => ({
      ...model,
      members: model.members.filter((member) => member.address !== address),
    }));
  }

  protected removeAll(): void {
    this.model.update((model) => ({ ...model, members: [] }));
  }

  protected edit(group: ContactGroupSummary): void {
    this.store.select({ mode: 'edit', group });
    // The button that had focus is gone once the form shows.
    afterNextRender(() => this.form.name().focusBoundControl(), { injector: this._injector });
  }

  protected dismiss(): void {
    if (this._unsaved.confirmDiscard('Close this group and discard them?')) {
      this.store.select(null);
    }
  }

  protected reload(): void {
    if (this._unsaved.confirmDiscard('Reload this group and discard them?')) {
      this.store.reloadGroup();
    }
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();

    // An address typed but not added yet is meant to be saved too.
    if (this.address().trim()) {
      this.add(this.address());
    }

    if (this.address().trim()) {
      this.form().markAsTouched();

      return;
    }

    await submit(this.form, async () => {
      const { name, description, members } = this.model();
      const group = this.store.group();
      const request = {
        name: name.trim(),
        description: description.trim() || null,
        members: members.map(({ address }) => ({ address })),
      };

      this.failure.set(null);

      const failure = await (group
        ? this.store.update(group, request)
        : this.store.create(request));

      if (failure) {
        this.failure.set({
          message: problemMessage(failure.error, "We couldn't save the group."),
          stale: failure.stale,
          memberErrors: errorsByAddress(failure.error, members),
        });
      }

      return undefined;
    });
  }

  /** Adds the addresses in `text` and returns what could not be added. */
  private accept(text: string, displayName: string | null = null): string {
    const result = addAddresses(this.model().members, text, displayName);

    this.model.update((model) => ({ ...model, members: result.members }));
    this.feedback.set(result.message);

    return result.rejected.join(', ');
  }
}

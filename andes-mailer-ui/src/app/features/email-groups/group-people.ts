import { Component, input } from '@angular/core';
import { ContactGroupSummary } from '@core/api/contact-group.model';
import { initials } from '@shared/formatting/initials';

/** The first members' initials, overlapping, and how many people the group holds. */
@Component({
  selector: 'app-group-people',
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.625rem;
      white-space: nowrap;
    }

    .avatar {
      box-shadow: 0 0 0 2px var(--am-surface);
    }

    .avatar + .avatar {
      margin-left: -0.25rem;
    }
  `,
  template: `
    <span class="d-inline-flex" aria-hidden="true">
      @for (name of group().memberPreview; track $index) {
        <span class="avatar avatar-person">{{ initials(name) }}</span>
      }
    </span>
    <span>{{ group().memberCount }} {{ group().memberCount === 1 ? 'person' : 'people' }}</span>
  `,
})
export class GroupPeople {
  readonly group = input.required<ContactGroupSummary>();

  protected readonly initials = initials;
}

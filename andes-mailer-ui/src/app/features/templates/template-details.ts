import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { EmailTemplate } from '@core/api/email-template.model';
import { EmailContent } from '@shared/email-composer/email-content';

/** Facts about a template, beside the editor: who made it, and what an email from it starts with. */
@Component({
  selector: 'app-template-details',
  imports: [DatePipe],
  styles: `
    dl {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 0.5rem 1rem;
      margin: 0 0 1.25rem;
      font-size: 0.875rem;
    }

    dt {
      font-weight: 400;
      color: var(--bs-secondary-color);
    }

    dd {
      margin: 0;
      text-align: end;
      overflow-wrap: anywhere;
    }
  `,
  template: `
    @let email = content();
    <h3 class="t-micro">About</h3>
    <dl>
      @if (template(); as saved) {
        <dt>Created by</dt>
        <dd>{{ saved.authorName }}</dd>
        <dt>Last edited</dt>
        <dd>
          {{ saved.dateModified | date: 'medium' }}
          <div>by {{ saved.lastEditedByName }}</div>
        </dd>
      }
      <dt>Shared with</dt>
      <dd>{{ teamName() }}</dd>
    </dl>
    <h3 class="t-micro">Saved with this template</h3>
    <dl class="mb-0">
      <dt>To</dt>
      <dd>{{ email.to.length || 'None' }}</dd>
      <dt>Cc</dt>
      <dd>{{ email.cc.length || 'None' }}</dd>
      <dt>Bcc</dt>
      <dd>{{ email.bcc.length || 'None' }}</dd>
      <dt>Attachments</dt>
      <dd>{{ fileCount() || 'None' }}</dd>
    </dl>
  `,
})
export class TemplateDetails {
  /** `null` while the template is new. */
  readonly template = input.required<EmailTemplate | null>();
  readonly content = input.required<EmailContent>();
  readonly fileCount = input.required<number>();
  readonly teamName = input.required<string>();
}

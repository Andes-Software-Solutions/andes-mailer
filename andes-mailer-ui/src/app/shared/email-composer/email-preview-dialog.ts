import { Component, input, output } from '@angular/core';
import { ModalDialog } from '@shared/dialog/modal-dialog';
import { RichTextEditor } from '@shared/rich-text/rich-text-editor';
import { EmailContent } from './email-content';

/** Shows an email the way a recipient gets it. */
@Component({
  selector: 'app-email-preview-dialog',
  imports: [ModalDialog, RichTextEditor],
  template: `
    @let email = content();
    <app-modal-dialog size="lg" labelledBy="preview-title" (dismissed)="dismissed.emit()">
      <div class="modal-header">
        <h2 id="preview-title" class="modal-title flex-grow-1 text-break">
          <span class="visually-hidden">Preview: </span>{{ email.subject || 'No subject' }}
        </h2>
        <button
          type="button"
          class="btn btn-ghost btn-icon btn-sm"
          aria-label="Close"
          (click)="dismissed.emit()"
        >
          <i class="bi bi-x-lg" aria-hidden="true"></i>
        </button>
      </div>
      <div class="modal-body pt-0">
        <dl class="small mb-3 text-break">
          <div>
            <dt class="d-inline">From:</dt>
            <dd class="d-inline">{{ fromName() }}</dd>
          </div>
          <div>
            <dt class="d-inline">To:</dt>
            <dd class="d-inline">{{ email.to.join(', ') || 'None' }}</dd>
          </div>
          @if (email.cc.length > 0) {
            <div>
              <dt class="d-inline">Cc:</dt>
              <dd class="d-inline">{{ email.cc.join(', ') }}</dd>
            </div>
          }
        </dl>
        <app-rich-text-editor
          class="border-top"
          label="Message"
          toolbar="none"
          [readonly]="true"
          [value]="email.bodyHtml"
        />
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" (click)="dismissed.emit()">Close</button>
      </div>
    </app-modal-dialog>
  `,
})
export class EmailPreviewDialog {
  readonly content = input.required<EmailContent>();
  readonly fromName = input.required<string>();
  readonly dismissed = output<void>();
}

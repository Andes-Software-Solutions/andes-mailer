import { EmailAttachment, EmailRecipient } from './email-content.model';

/** The API's `EmailTemplateSorts` enum, sent by name. */
export type EmailTemplateSort = 'Name' | 'LastEdited';

/** A template in `GET /api/teams/{teamId}/templates`. */
export interface EmailTemplateSummary {
  readonly id: string;
  readonly name: string;
  readonly subject: string;
  readonly recipientCount: number;
  /** The first few recipients' addresses. */
  readonly recipientPreview: readonly string[];
  readonly attachmentCount: number;
  readonly dateCreated: string;
  readonly dateModified: string;
  readonly lastEditedByName: string;
}

export interface EmailTemplate {
  readonly id: string;
  readonly authorId: string;
  readonly authorName: string;
  readonly name: string;
  readonly subject: string;
  /** Sanitized HTML. */
  readonly bodyHtml: string;
  readonly recipients: readonly EmailRecipient[];
  readonly attachments: readonly EmailAttachment[];
  readonly dateCreated: string;
  readonly dateModified: string;
  readonly lastEditedByName: string;
  /** The row version; send it back unchanged to update the template. */
  readonly version: string;
}

export interface CreateEmailTemplateRequest {
  readonly name: string;
  readonly subject: string;
  readonly bodyHtml: string;
  readonly recipients: readonly EmailRecipient[];
}

/** `PUT` replaces every field, so send them all. */
export interface UpdateEmailTemplateRequest extends CreateEmailTemplateRequest {
  readonly version: string;
}

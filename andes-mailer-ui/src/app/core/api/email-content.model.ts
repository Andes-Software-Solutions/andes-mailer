/** The header a recipient is addressed in; the API's `RecipientTypes` enum, sent by name. */
export type RecipientType = 'To' | 'Cc' | 'Bcc';

export interface EmailRecipient {
  /** In lowercase. */
  readonly address: string;
  readonly type: RecipientType;
}

/** The stages of an upload to storage; the API's `AttachmentStatuses` enum, sent by name. */
export type AttachmentStatus = 'Pending' | 'Uploading' | 'Uploaded' | 'Failed';

/** A document attached to an email or a template. */
export interface EmailAttachment {
  readonly id: string;
  readonly fileName: string;
  readonly documentType: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  /** Poll until it is `Uploaded` or `Failed`. */
  readonly status: AttachmentStatus;
  readonly failureReason: string | null;
  readonly dateCreated: string;
}

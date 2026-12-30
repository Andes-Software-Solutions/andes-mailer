import { maxLength, schema } from '@angular/forms/signals';
import { EmailRecipient, RecipientType } from '@core/api/email-content.model';

/** What the composer edits: the part of an email that a template has too. */
export interface EmailContent {
  readonly to: readonly string[];
  readonly cc: readonly string[];
  readonly bcc: readonly string[];
  readonly subject: string;
  readonly bodyHtml: string;
}

/** Mirrors the API's limits (`EmailLimits`). */
export const RECIPIENTS_MAX = 500;
const SUBJECT_MAX = 255;
const BODY_MAX = 1_000_000;

/** The rules every email shares; `apply` it to the content field of a form. */
export const emailContentSchema = schema<EmailContent>((path) => {
  maxLength(path.subject, SUBJECT_MAX, {
    message: `Shorten the subject to ${SUBJECT_MAX} characters or fewer`,
  });
  maxLength(path.bodyHtml, BODY_MAX, { message: 'Shorten the message' });
});

export function toEmailContent(
  email: {
    readonly subject: string;
    readonly bodyHtml: string;
    readonly recipients: readonly EmailRecipient[];
  } | null,
): EmailContent {
  const addressed = (type: RecipientType): readonly string[] =>
    email?.recipients.filter((item) => item.type === type).map(({ address }) => address) ?? [];

  return {
    to: addressed('To'),
    cc: addressed('Cc'),
    bcc: addressed('Bcc'),
    subject: email?.subject ?? '',
    bodyHtml: email?.bodyHtml ?? '',
  };
}

export function toRecipients({ to, cc, bcc }: EmailContent): readonly EmailRecipient[] {
  const typed = (addresses: readonly string[], type: RecipientType): readonly EmailRecipient[] =>
    addresses.map((address) => ({ address, type }));

  return [...typed(to, 'To'), ...typed(cc, 'Cc'), ...typed(bcc, 'Bcc')];
}

export function sameContent(a: EmailContent, b: EmailContent): boolean {
  const same = (x: readonly string[], y: readonly string[]): boolean =>
    x.length === y.length && x.every((address, index) => address === y[index]);

  return (
    a.subject === b.subject &&
    a.bodyHtml === b.bodyHtml &&
    same(a.to, b.to) &&
    same(a.cc, b.cc) &&
    same(a.bcc, b.bcc)
  );
}

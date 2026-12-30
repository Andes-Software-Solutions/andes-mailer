import { AttachmentStatus } from '@core/api/email-content.model';
import { formatBytes } from '@shared/formatting/format-bytes';

/** A file as the attachment list shows it, whether or not the server has it yet. */
export interface AttachmentItem {
  readonly id: string;
  readonly fileName: string;
  readonly sizeBytes: number;
  /** `Waiting`: picked, and uploaded once what it belongs to is saved. */
  readonly status: AttachmentStatus | 'Waiting';
  /** Why the upload failed. */
  readonly error: string | null;
  /** Whether it can be removed now; not while the request that sends it runs. */
  readonly removable: boolean;
}

/** Mirrors the API's `AttachmentUpload` limits: one file, and all of an email's files together. */
const FILE_MAX_BYTES = 25 * 1024 * 1024;
const TOTAL_MAX_BYTES = 25 * 1024 * 1024;

/** What the API accepts, by extension; it checks the content too. */
export const ATTACHMENT_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
];

export const ATTACHMENT_HINT = `PDF, Word, PowerPoint, or images, up to ${formatBytes(TOTAL_MAX_BYTES)} in total`;

export interface CheckedFiles {
  readonly accepted: readonly File[];
  /** One message for each file left out. */
  readonly problems: readonly string[];
}

export function extensionOf(fileName: string): string {
  return /\.[^.]+$/.exec(fileName)?.[0].toLowerCase() ?? '';
}

/** Sorts out the files the API would refuse, before any is sent. */
export function checkFiles(
  files: readonly File[],
  attached: readonly Pick<AttachmentItem, 'sizeBytes' | 'status'>[],
): CheckedFiles {
  const accepted: File[] = [];
  const problems: string[] = [];
  let total = attached
    .filter(({ status }) => status !== 'Failed')
    .reduce((sum, { sizeBytes }) => sum + sizeBytes, 0);

  for (const file of files) {
    if (!ATTACHMENT_EXTENSIONS.includes(extensionOf(file.name))) {
      problems.push(`${file.name}: this kind of file can't be attached.`);
    } else if (file.size === 0) {
      problems.push(`${file.name}: the file is empty.`);
    } else if (file.size > FILE_MAX_BYTES) {
      problems.push(`${file.name}: files can be up to ${formatBytes(FILE_MAX_BYTES)}.`);
    } else if (total + file.size > TOTAL_MAX_BYTES) {
      problems.push(`${file.name}: attachments can total up to ${formatBytes(TOTAL_MAX_BYTES)}.`);
    } else {
      total += file.size;
      accepted.push(file);
    }
  }

  return { accepted, problems };
}

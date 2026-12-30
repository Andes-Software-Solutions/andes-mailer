import { Component, booleanAttribute, computed, input, output, signal } from '@angular/core';
import { formatBytes } from '@shared/formatting/format-bytes';
import {
  ATTACHMENT_EXTENSIONS,
  ATTACHMENT_HINT,
  AttachmentItem,
  checkFiles,
  extensionOf,
} from './attachment-rules';

const ICONS: Readonly<Record<string, string>> = {
  '.pdf': 'filetype-pdf',
  '.docx': 'filetype-docx',
  '.pptx': 'filetype-pptx',
};

/**
 * An email's files, with a drop zone for more. It checks files before handing them over in `added`;
 * uploading and removing them is the parent's work.
 */
@Component({
  selector: 'app-attachment-list',
  styleUrl: './attachment-list.scss',
  templateUrl: './attachment-list.html',
})
export class AttachmentList {
  readonly items = input.required<readonly AttachmentItem[]>();
  readonly editable = input(false, { transform: booleanAttribute });
  readonly added = output<readonly File[]>();
  readonly removed = output<string>();

  protected readonly accept = ATTACHMENT_EXTENSIONS.join(',');
  protected readonly hint = ATTACHMENT_HINT;
  protected readonly formatBytes = formatBytes;
  protected readonly problems = signal<readonly string[]>([]);
  protected readonly dragging = signal(false);

  protected readonly summary = computed(() => {
    const items = this.items();
    const size = items.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0);

    return items.length > 0
      ? `${items.length} ${items.length === 1 ? 'file' : 'files'} · ${formatBytes(size)}`
      : '';
  });

  protected icon(fileName: string): string {
    return `bi-${ICONS[extensionOf(fileName)] ?? 'file-earmark-image'}`;
  }

  protected onPick(event: Event): void {
    const picker = event.target as HTMLInputElement;

    this.add([...(picker.files ?? [])]);
    // So picking the same file again still raises a change.
    picker.value = '';
  }

  protected onDrag(event: DragEvent): void {
    // Without this the browser opens the dropped file in place of the page.
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.add([...(event.dataTransfer?.files ?? [])]);
  }

  private add(files: readonly File[]): void {
    const { accepted, problems } = checkFiles(files, this.items());

    this.problems.set(problems);

    if (accepted.length > 0) {
      this.added.emit(accepted);
    }
  }
}

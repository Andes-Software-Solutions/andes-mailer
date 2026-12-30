import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { Editor } from '@tiptap/core';
import { TextAlign } from '@tiptap/extension-text-align';
import { StarterKit } from '@tiptap/starter-kit';
import { RichTextToolbar, ToolbarItem, toolbarGroups } from './rich-text-toolbar';

let nextId = 0;

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/**
 * An HTML editor for text that ends up in an email: a signature with the `basic` toolbar, or a whole
 * message with the `full` one. Binds with `[formField]` and holds the HTML as a string. The API
 * sanitizes it again, so this only shapes what can be typed.
 *
 * With `toolbar="none"` and `readonly` it shows stored HTML. Prefer that to `[innerHTML]`, whose
 * sanitizer drops text alignment.
 */
@Component({
  selector: 'app-rich-text-editor',
  styleUrl: './rich-text-editor.scss',
  templateUrl: './rich-text-editor.html',
  host: {
    '[class.is-disabled]': "toolbar() !== 'none' && !editable()",
    '[class.is-framed]': "toolbar() === 'basic'",
  },
})
export class RichTextEditor implements FormValueControl<string> {
  private readonly _surface = viewChild.required<ElementRef<HTMLElement>>('surface');
  private readonly _linkInput = viewChild<ElementRef<HTMLInputElement>>('linkInput');
  private readonly _host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly _injector = inject(Injector);
  private _editor: Editor | null = null;

  readonly value = model('');
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly invalid = input(false);
  readonly touched = input(false);
  /** The editor's accessible name; it has no visible `<label>` of its own. */
  readonly label = input.required<string>();
  readonly describedBy = input('');
  /** Decides what can be typed too, so it is read once, when the editor is created. */
  readonly toolbar = input<RichTextToolbar>('basic');
  /** Shown while the document is empty; line breaks are kept. */
  readonly placeholder = input('');
  readonly touch = output<void>();

  protected readonly linkFieldId = `rte-link-${++nextId}`;
  protected readonly groups = computed(() => toolbarGroups[this.toolbar()]);
  protected readonly editable = computed(() => !this.disabled() && !this.readonly());
  protected readonly active = signal<readonly string[]>([], { equal: sameIds });
  protected readonly unavailable = signal<readonly string[]>([], { equal: sameIds });

  protected readonly lastUsed = signal('');
  /** The one button Tab reaches; the arrow keys move between the others. */
  protected readonly tabStop = computed(() => {
    const usable = this.groups()
      .flat()
      .filter(({ id }) => !this.unavailable().includes(id));

    return (usable.find(({ id }) => id === this.lastUsed()) ?? usable[0])?.id;
  });
  protected readonly linkOpen = signal(false);
  protected readonly linkUrl = signal('');

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const full = this.toolbar() !== 'basic';
      const editor = new Editor({
        element: this._surface().nativeElement,
        content: this.value(),
        editable: this.editable(),
        extensions: [
          StarterKit.configure({
            // Every level the API keeps, though the toolbar offers three: one left out here would be
            // turned into a paragraph.
            heading: full && {},
            horizontalRule: full && {},
            strike: full && {},
            blockquote: full && {},
            code: full && {},
            codeBlock: full && {},
            // It would end a message whose last block is a heading or a list with a blank line, and
            // report that as an edit nobody made.
            trailingNode: !full && {},
            link: {
              openOnClick: false,
              autolink: true,
              protocols: ['mailto'],
              defaultProtocol: 'https',
            },
          }),
          ...(full ? [TextAlign.configure({ types: ['heading', 'paragraph'] })] : []),
        ],
        editorProps: {
          attributes: {
            ...(this.toolbar() === 'none'
              ? { role: 'group' }
              : { role: 'textbox', 'aria-multiline': 'true' }),
            'aria-label': this.label(),
            ...(this.describedBy() ? { 'aria-describedby': this.describedBy() } : {}),
            ...(this.placeholder() ? { 'aria-placeholder': this.placeholder() } : {}),
            class: full ? 'rte-doc rte-message' : 'rte-doc',
          },
        },
        onUpdate: ({ editor: current }) => this.value.set(current.isEmpty ? '' : current.getHTML()),
        onTransaction: ({ editor: current }) => this.syncToolbar(current),
        onBlur: ({ event }) => {
          // Going to the toolbar or the link box is still working on the text.
          const next = event.relatedTarget;

          if (!(next instanceof Node && this._host.nativeElement.contains(next))) {
            this.touch.emit();
          }
        },
      });

      this._editor = editor;
      this.syncToolbar(editor);
      destroyRef.onDestroy(() => editor.destroy());
    });

    // A value set from outside, such as Discard, replaces the document; the editor's own edits already match.
    effect(() => {
      const html = this.value();
      const editor = this._editor;

      if (editor && html !== (editor.isEmpty ? '' : editor.getHTML())) {
        editor.commands.setContent(html, { emitUpdate: false });
      }
    });

    // The signals are read before the editor exists too, so the effect tracks them from its first run.
    effect(() => {
      const editable = this.editable();

      // Without an update event: it would write TipTap's own spelling of the HTML into the form, which
      // then differs from what the API stored although nobody typed.
      this._editor?.setEditable(editable, false);
    });
  }

  focus(): void {
    this._editor?.commands.focus();
  }

  protected use(item: ToolbarItem): void {
    if (!item.run) {
      this.openLink();
    } else if (this._editor) {
      item.run(this._editor.chain().focus()).run();
    }
  }

  protected onToolbarKey(event: KeyboardEvent): void {
    const button = event.currentTarget as HTMLButtonElement;
    const toolbar = button.closest('[role="toolbar"]');
    const buttons = [
      ...(toolbar?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []),
    ];
    const index = buttons.indexOf(button);
    const targets: Readonly<Record<string, number>> = {
      ArrowLeft: index - 1,
      ArrowRight: (index + 1) % buttons.length,
      Home: 0,
      End: -1,
    };
    const target = targets[event.key];

    if (target !== undefined) {
      event.preventDefault();
      buttons.at(target)?.focus();
    }
  }

  protected openLink(): void {
    this.linkUrl.set(String(this._editor?.getAttributes('link')['href'] ?? ''));
    this.linkOpen.set(true);
    afterNextRender(() => this._linkInput()?.nativeElement.focus(), { injector: this._injector });
  }

  protected applyLink(): void {
    const href = this.linkUrl().trim();
    const chain = this._editor?.chain().focus().extendMarkRange('link');

    if (href) {
      chain?.setLink({ href }).run();
    } else {
      chain?.unsetLink().run();
    }

    this.linkOpen.set(false);
  }

  protected removeLink(): void {
    this._editor?.chain().focus().extendMarkRange('link').unsetLink().run();
    this.linkOpen.set(false);
  }

  protected cancelLink(): void {
    this.linkOpen.set(false);
    this._editor?.commands.focus();
  }

  protected onLinkInput(event: Event): void {
    this.linkUrl.set((event.target as HTMLInputElement).value);
  }

  private syncToolbar(editor: Editor): void {
    const items = this.groups().flat();

    this.active.set(items.filter((item) => item.active?.(editor)).map(({ id }) => id));
    this.unavailable.set(
      items.filter((item) => item.available && !item.available(editor)).map(({ id }) => id),
    );
  }
}

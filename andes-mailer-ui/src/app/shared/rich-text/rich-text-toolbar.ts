import { ChainedCommands, Editor } from '@tiptap/core';
// For its commands' types; the editor registers the extension.
import '@tiptap/extension-text-align';

/** `basic`: bold, italic, and links. `full`: everything an email body may hold. `none`: a viewer. */
export type RichTextToolbar = 'basic' | 'full' | 'none';

export interface ToolbarItem {
  readonly id: string;
  readonly label: string;
  /** A Bootstrap Icons name, without the `bi-` prefix. */
  readonly icon: string;
  /** `null` for the link button, which opens the address box instead. */
  readonly run: ((chain: ChainedCommands) => ChainedCommands) | null;
  /** Whether the selection already has the formatting; absent for one-off commands. */
  readonly active?: (editor: Editor) => boolean;
  /** Whether the command would do anything; absent when it always does. */
  readonly available?: (editor: Editor) => boolean;
}

function mark(
  id: string,
  label: string,
  icon: string,
  run: (chain: ChainedCommands) => ChainedCommands,
): ToolbarItem {
  return { id, label, icon, run, active: (editor) => editor.isActive(id) };
}

function heading(level: 1 | 2 | 3): ToolbarItem {
  return {
    id: `heading-${level}`,
    label: `Heading ${level}`,
    icon: `type-h${level}`,
    run: (chain) => chain.toggleHeading({ level }),
    active: (editor) => editor.isActive('heading', { level }),
  };
}

function align(alignment: string, label: string, icon: string): ToolbarItem {
  return {
    id: `align-${alignment}`,
    label,
    icon,
    run: (chain) => chain.toggleTextAlign(alignment),
    active: (editor) => editor.isActive({ textAlign: alignment }),
  };
}

const bold = mark('bold', 'Bold', 'type-bold', (chain) => chain.toggleBold());
const italic = mark('italic', 'Italic', 'type-italic', (chain) => chain.toggleItalic());
const link: ToolbarItem = {
  id: 'link',
  label: 'Insert link',
  icon: 'link-45deg',
  run: null,
  active: (editor) => editor.isActive('link'),
};

/** The buttons of each toolbar, in groups a divider separates. */
export const toolbarGroups: Readonly<Record<RichTextToolbar, readonly (readonly ToolbarItem[])[]>> =
  {
    none: [],
    basic: [[bold, italic, link]],
    full: [
      [
        {
          id: 'undo',
          label: 'Undo',
          icon: 'arrow-counterclockwise',
          run: (chain) => chain.undo(),
          available: (editor) => editor.can().undo(),
        },
        {
          id: 'redo',
          label: 'Redo',
          icon: 'arrow-clockwise',
          run: (chain) => chain.redo(),
          available: (editor) => editor.can().redo(),
        },
      ],
      [heading(1), heading(2), heading(3)],
      [
        bold,
        italic,
        mark('underline', 'Underline', 'type-underline', (chain) => chain.toggleUnderline()),
        mark('strike', 'Strikethrough', 'type-strikethrough', (chain) => chain.toggleStrike()),
      ],
      [
        mark('bulletList', 'Bulleted list', 'list-ul', (chain) => chain.toggleBulletList()),
        mark('orderedList', 'Numbered list', 'list-ol', (chain) => chain.toggleOrderedList()),
        {
          id: 'outdent',
          label: 'Decrease indent',
          icon: 'text-indent-right',
          run: (chain) => chain.liftListItem('listItem'),
          available: (editor) => editor.can().liftListItem('listItem'),
        },
        {
          id: 'indent',
          label: 'Increase indent',
          icon: 'text-indent-left',
          run: (chain) => chain.sinkListItem('listItem'),
          available: (editor) => editor.can().sinkListItem('listItem'),
        },
      ],
      [
        align('left', 'Align left', 'text-left'),
        align('center', 'Align center', 'text-center'),
        align('right', 'Align right', 'text-right'),
        align('justify', 'Justify', 'justify'),
      ],
      [
        link,
        {
          id: 'rule',
          label: 'Horizontal line',
          icon: 'hr',
          run: (chain) => chain.setHorizontalRule(),
        },
        {
          id: 'clear',
          label: 'Clear formatting',
          icon: 'eraser',
          run: (chain) => chain.unsetAllMarks().clearNodes().unsetTextAlign(),
        },
      ],
    ],
  };

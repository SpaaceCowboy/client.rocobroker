// Minimal TipTap Node for embedding YouTube / Aparat iframes inside the
// editor. Atom node — non-editable, draggable, treated as a single block.
// The server-side allowlist (backend/src/lib/sanitizeHtml.js) is the
// authoritative gate; this just lets the editor render embeds inline.
import { Node, mergeAttributes } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    iframe: {
      setIframe: (options: { src: string }) => ReturnType;
    };
  }
}

export const IframeNode = Node.create({
  name: 'iframe',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: { default: null },
      allowfullscreen: { default: true },
      frameborder: { default: '0' },
    };
  },

  parseHTML() {
    return [{ tag: 'iframe' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', { class: 'tiptap-iframe-wrapper' },
      ['iframe', mergeAttributes(HTMLAttributes, { class: 'tiptap-iframe' })],
    ];
  },

  addCommands() {
    return {
      setIframe:
        (options) =>
        ({ tr, dispatch }) => {
          const node = this.type.create(options);
          if (dispatch) tr.replaceSelectionWith(node);
          return true;
        },
    };
  },
});

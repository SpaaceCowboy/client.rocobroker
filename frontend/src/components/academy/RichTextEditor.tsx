'use client';

import { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import { api, API } from '@/lib/api';
import { IframeNode } from './IframeNode';
import { resolveVideoEmbedUrl } from './videoEmbed';

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
};

async function uploadEditorImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append('image', file);
  const data = await api('/api/posts/uploads/image', { method: 'POST', form: fd });
  if (!data?.url) throw new Error('آپلود ناموفق بود');
  // BL10 returns either a fully-qualified S3 URL or a relative /uploads/...
  return data.url.startsWith('http') ? data.url : `${API}${data.url}`;
}

function ToolbarButton({
  active, disabled, onClick, title, children,
}: {
  active?: boolean; disabled?: boolean; onClick: () => void;
  title: string; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={
        'h-8 min-w-8 px-2 rounded text-sm font-medium transition ' +
        'border border-transparent ' +
        (active
          ? 'bg-blue-600 text-white'
          : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700') +
        (disabled ? ' opacity-40 cursor-not-allowed' : '')
      }
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onPickImage = () => fileRef.current?.click();
  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadEditorImage(file);
      editor.chain().focus().setImage({ src: url, alt: file.name }).run();
    } catch (err: any) {
      alert(err?.message || 'آپلود تصویر ناموفق بود');
    } finally {
      setBusy(false);
    }
  };

  const onSetLink = () => {
    const prev = editor.getAttributes('link').href || '';
    const url = window.prompt('آدرس پیوند را وارد کنید (خالی = حذف)', prev);
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };

  const onAddVideo = () => {
    const raw = window.prompt('لینک ویدیوی یوتیوب یا آپارات را وارد کنید');
    if (!raw) return;
    const src = resolveVideoEmbedUrl(raw);
    if (!src) {
      alert('لینک معتبر نیست. فقط یوتیوب و آپارات پشتیبانی می‌شوند.');
      return;
    }
    editor.chain().focus().setIframe({ src }).run();
  };

  const heading = (level: 1 | 2 | 3) => () =>
    editor.chain().focus().toggleHeading({ level }).run();

  return (
    <div
      className="flex flex-wrap gap-1 border-b border-gray-200 dark:border-gray-700 p-2 bg-gray-50 dark:bg-gray-800/50 rounded-t"
      dir="rtl"
    >
      <ToolbarButton
        title="پاراگراف"
        active={editor.isActive('paragraph')}
        onClick={() => editor.chain().focus().setParagraph().run()}
      >P</ToolbarButton>
      <ToolbarButton title="عنوان ۱" active={editor.isActive('heading', { level: 1 })} onClick={heading(1)}>H1</ToolbarButton>
      <ToolbarButton title="عنوان ۲" active={editor.isActive('heading', { level: 2 })} onClick={heading(2)}>H2</ToolbarButton>
      <ToolbarButton title="عنوان ۳" active={editor.isActive('heading', { level: 3 })} onClick={heading(3)}>H3</ToolbarButton>

      <span className="w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <ToolbarButton title="پررنگ" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
        <span className="font-bold">B</span>
      </ToolbarButton>
      <ToolbarButton title="کج" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <span className="italic">I</span>
      </ToolbarButton>
      <ToolbarButton title="زیرخط" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <span className="underline">U</span>
      </ToolbarButton>
      <ToolbarButton title="خط زده" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <span className="line-through">S</span>
      </ToolbarButton>

      <span className="w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <ToolbarButton title="فهرست نشانه‌دار" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>•</ToolbarButton>
      <ToolbarButton title="فهرست شماره‌دار" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</ToolbarButton>
      <ToolbarButton title="نقل قول" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}>«»</ToolbarButton>
      <ToolbarButton title="کد بلوکی" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>{'<>'}</ToolbarButton>
      <ToolbarButton title="کد درون‌خطی" active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()}>{'`'}</ToolbarButton>
      <ToolbarButton title="خط افقی" onClick={() => editor.chain().focus().setHorizontalRule().run()}>—</ToolbarButton>

      <span className="w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <ToolbarButton title="چپ‌چین" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()}>L</ToolbarButton>
      <ToolbarButton title="وسط‌چین" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()}>C</ToolbarButton>
      <ToolbarButton title="راست‌چین" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()}>R</ToolbarButton>

      <span className="w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <ToolbarButton title="پیوند" active={editor.isActive('link')} onClick={onSetLink}>🔗</ToolbarButton>
      <ToolbarButton title="درج تصویر" disabled={busy} onClick={onPickImage}>
        {busy ? '…' : '🖼️'}
      </ToolbarButton>
      <ToolbarButton title="درج ویدیو (یوتیوب/آپارات)" onClick={onAddVideo}>▶️</ToolbarButton>

      <span className="w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <ToolbarButton title="بازگشت" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>↶</ToolbarButton>
      <ToolbarButton title="پیشروی" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>↷</ToolbarButton>

      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onFileChange} hidden />
    </div>
  );
}

export default function RichTextEditor({ value, onChange, placeholder, className }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({}),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
      }),
      Image.configure({ inline: false, allowBase64: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder: placeholder || 'متن خود را اینجا بنویسید…' }),
      IframeNode,
    ],
    content: value || '',
    immediatelyRender: false,
    editorProps: {
      attributes: {
        dir: 'rtl',
        class:
          'tiptap prose prose-sm dark:prose-invert max-w-none min-h-[280px] p-4 ' +
          'focus:outline-none rounded-b bg-white dark:bg-gray-900',
      },
      handleDrop(view, event) {
        const files = Array.from(event.dataTransfer?.files || []).filter((f) =>
          /^image\/(png|jpe?g|webp)$/.test(f.type),
        );
        if (files.length === 0) return false;
        event.preventDefault();
        (async () => {
          for (const file of files) {
            try {
              const url = await uploadEditorImage(file);
              const node = view.state.schema.nodes.image.create({ src: url, alt: file.name });
              view.dispatch(view.state.tr.replaceSelectionWith(node));
            } catch (err: any) {
              alert(err?.message || 'آپلود تصویر ناموفق بود');
            }
          }
        })();
        return true;
      },
    },
    onUpdate({ editor }) {
      onChange(editor.getHTML());
    },
  });

  // Keep editor content in sync if `value` is replaced from outside (e.g.
  // the parent loads an existing post).
  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== value) {
      editor.commands.setContent(value || '', false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editor]);

  if (!editor) {
    return (
      <div className={'border border-gray-200 dark:border-gray-700 rounded ' + (className || '')}>
        <div className="h-10 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 rounded-t" />
        <div className="min-h-[280px] p-4 text-sm text-gray-400">در حال بارگذاری ویرایشگر…</div>
      </div>
    );
  }

  return (
    <div className={'border border-gray-200 dark:border-gray-700 rounded ' + (className || '')}>
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}

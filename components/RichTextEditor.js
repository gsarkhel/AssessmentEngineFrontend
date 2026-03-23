'use client';

import React, { useEffect, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import FontFamily from './FontFamily';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';

import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Video from './Video';
import './ProjectStyle.css';
import TextAlign from '@tiptap/extension-text-align';

import {
  FaBold, FaItalic, FaUnderline, FaListUl, FaListOl,
  FaUndo, FaRedo, FaEraser, FaTable, FaImage, FaLink,
  FaFolder, FaFileVideo, FaRegSmile, FaAlignRight, FaAlignLeft,
  FaAlignCenter, FaAlignJustify
} from 'react-icons/fa';

const FontDropdown = ({ editor }) => {
  const fonts = ['Arial', 'Courier New', 'Georgia', 'Times New Roman', 'Verdana'];

  return (
    <select
      title="Select Font"
      onChange={(e) => {
        const font = e.target.value;
        if (font === '') {
          editor.chain().focus().unsetFontFamily().run();
        } else {
          editor.chain().focus().setFontFamily(font).run();
        }
      }}
      defaultValue=""
    >
      <option value="">Default Font</option>
      {fonts.map((font) => (
        <option key={font} value={font} style={{ fontFamily: font }}>
          {font}
        </option>
      ))}
    </select>
  );
};

const MenuBar = ({ editor, onToggleEmojiPicker }) => {
  if (!editor) return null;

  const insertImage = () => {
    const url = prompt('Enter image URL');
    if (url) {
      editor.chain().focus().setImage({ src: url }).run();
    }
  };



  const insertLink = () => {
    const previousUrl = editor.getAttributes('link').href;  // Get the existing link (if any)
    const url = prompt('Enter URL', previousUrl); // Prompt user for URL
  
    if (url === null) return; // If user cancels the prompt
    if (url === '') {
      // If empty URL, remove the link
      editor.chain().focus().unsetLink().run();
      return;
    }
  
    // If no text is selected, use the setLink method to insert the URL as a clickable link
    if (editor.state.selection.empty) {
      editor.chain().focus().insertContent(`<span>${url}</span>`).setLink({ href: url }).run();
    } else {
      // If text is selected, apply the link to the selected text
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    }
  };
  
  

  const insertTable = () => {
    const rows = parseInt(prompt('Enter number of rows', '3'), 10);
    const cols = parseInt(prompt('Enter number of columns', '3'), 10);
    if (!isNaN(rows) && !isNaN(cols) && rows > 0 && cols > 0) {
      editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
    } else {
      //alert('Invalid input for rows or columns');
    }
  };

  const insertVideo = () => {
    const url = prompt('Enter video URL');
    if (url) {
      editor.chain().focus().insertContent(`<video src="${url}" controls></video>`).run();
    }
  };

  return (
    <div style={{ marginBottom: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
      <button title="Undo" onClick={() => editor.chain().focus().undo().run()}><FaUndo /></button>
      <button title="Redo" onClick={() => editor.chain().focus().redo().run()}><FaRedo /></button>
      <FontDropdown editor={editor} />

      <button title="Bold" onClick={() => editor.chain().focus().toggleBold().run()}><FaBold /></button>
      <button title="Italic" onClick={() => editor.chain().focus().toggleItalic().run()}><FaItalic /></button>
      <button title="Underline" onClick={() => editor.chain().focus().toggleUnderline().run()}><FaUnderline /></button>

      <button title="Insert Link" onClick={insertLink}><FaLink /></button>
      <button title="Insert Image" onClick={insertImage}><FaImage /></button>
      <button title="Insert Table" onClick={insertTable}><FaTable /></button>
      <button title="Insert Video" onClick={insertVideo}><FaFileVideo /></button>

      <button title="Insert Emoji" onClick={onToggleEmojiPicker}><FaRegSmile /></button>

      <button title="Bullet List" onClick={() => editor.chain().focus().toggleBulletList().run()}><FaListUl /></button>
      <button title="Numbered List" onClick={() => editor.chain().focus().toggleOrderedList().run()}><FaListOl /></button>

      <button title="Align Left" onClick={() => editor.chain().focus().setTextAlign('left').run()}><FaAlignLeft /></button>
      <button title="Align Right" onClick={() => editor.chain().focus().setTextAlign('right').run()}><FaAlignRight /></button>
      <button title="Align Center" onClick={() => editor.chain().focus().setTextAlign('center').run()}><FaAlignCenter /></button>
      <button title="Justify" onClick={() => editor.chain().focus().setTextAlign('justify').run()}><FaAlignJustify /></button>

      <button title="Clear Formatting" onClick={() => editor.chain().focus().clearNodes().run()}><FaEraser /></button>
    </div>
  );
};

export default function RichTextEditor({onChanged }) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        bulletList: {
          keepMarks: true,
          keepAttributes: false,
        },
        orderedList: {
          keepMarks: true,
          keepAttributes: false,
        },
      }),
            Underline,
      FontFamily,
      Link.configure({ openOnClick: false }),
      Image,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Video,
      TextAlign.configure({
        types: ['heading', 'paragraph', 'listItem'], // <-- Add 'listItem' here
      }),    ],
    content: '<p>Start writing here...</p>',
  });

  const insertEmoji = (emoji) => {
    editor?.chain().focus().insertContent(emoji).run();
    setShowEmojiPicker(false);
  };

  const emojis = ["😊", "😂", "😍", "😎", "🥺", "😢", "😅", "😭", "🤔", "😜"];

  useEffect(() => {
    return () => {
      editor?.destroy();
    };
  }, [editor]);

  return (
    <div style={{ border: '1px solid #ccc', padding: '1rem', borderRadius: '8px', position: 'relative' }}  >
      <MenuBar editor={editor} onToggleEmojiPicker={() => setShowEmojiPicker(!showEmojiPicker)} />

      {showEmojiPicker && (
        <div
          style={{
            position: 'absolute',
            backgroundColor: 'white',
            border: '1px solid #ccc',
            padding: '10px',
            borderRadius: '8px',
            top: '60px',
            zIndex: 100,
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          {emojis.map((emoji, index) => (
            <span
              key={index}
              style={{ fontSize: '20px', cursor: 'pointer' }}
              onClick={() => insertEmoji(emoji)}
            >
              {emoji}
            </span>
          ))}
        </div>
      )}

      <EditorContent editor={editor}  className="editor-content" />

      <style jsx global>{`
        .ProseMirror table {
          border-collapse: collapse;
          width: 100%;
          margin-top: 10px;
        }
        .ProseMirror th,
        .ProseMirror td {
          border: 1px solid #ccc;
          padding: 8px;
          text-align: left;
        }
        .ProseMirror th {
          background-color: #f5f5f5;
        }
      `}</style>
    </div>
  );
}

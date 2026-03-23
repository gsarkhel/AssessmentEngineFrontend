'use client';

import React, { useEffect } from 'react';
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
import './ProjectStyle.css'; // adjust the path as needed


import {
  FaBold, FaItalic, FaUnderline, FaListUl, FaListOl,
  FaUndo, FaRedo, FaEraser, FaTable, FaImage, FaLink,
  FaFolder, FaFileVideo, FaRegSmile, FaAlignRight, FaAlignLeft,
  FaAlignCenter,
  FaAlignJustify
} from 'react-icons/fa';


const insertVideo = () => {
  const url = prompt('Enter video URL');
  if (url) {
    editor.chain().focus().insertContent(`<video src="${url}" controls></video>`).run();
  }
};
const insertEmoji = () => {
  const emoji = prompt('Enter emoji');
  if (emoji) {
    editor.chain().focus().insertContent(emoji).run();
  }
};


// Font dropdown component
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

// Menu bar component
const MenuBar = ({ editor }) => {
  if (!editor) return null;

  const insertImage = () => {
    const url = prompt('Enter image URL');
    if (url) {
      editor.chain().focus().setImage({ src: url }).run();
    }
  };

  const insertLink = () => {
    const url = prompt('Enter URL');
    if (url) {
      editor.chain().focus().setLink({ href: url }).run();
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

      {/* <button title="Insert Video (not implemented)" onClick={() => //alert('Video upload not implemented')}><FaFileVideo /></button> */}

      <button title="Insert Video" onClick={insertVideo}><FaFileVideo /></button>

      {/* <button title="Insert Smiley (not implemented)" onClick={() => //alert('Emoji insert not implemented')}><FaRegSmile /></button> */}

      <button title="Insert Emoji" onClick={insertEmoji}><FaRegSmile /></button>

      <button title="Folder (not implemented)" onClick={() => //alert('Folder selection not implemented')}><FaFolder /></button>

      <button title="Bullet List" onClick={() => editor.chain().focus().toggleBulletList().run()}><FaListUl /></button>
      <button title="Numbered List" onClick={() => editor.chain().focus().toggleOrderedList().run()}><FaListOl /></button>

   
      <button title="Align Left" onClick={() => editor.chain().focus().setTextAlign('left').run()}><FaAlignLeft /></button>
<button title="Align Right" onClick={() => editor.chain().focus().setTextAlign('right').run()}><FaAlignRight /></button>
<button title="Align Center" onClick={() => editor.chain().focus().setTextAlign('center').run()}><FaAlignCenter  /></button>
<button title="Justify" onClick={() => editor.chain().focus().setTextAlign('justify').run()}><FaAlignJustify /></button>

      <button title="Clear Formatting" onClick={() => editor.chain().focus().clearNodes().run()}><FaEraser /></button>
   
   
   
   
   
   
   
   
   
   
    </div>
  );
};

// Main editor component
export default function RichTextEditor() {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Disable table extensions from StarterKit to prevent conflicts
        table: false,
        tableRow: false,
        tableCell: false,
        tableHeader: false,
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


    ],
    content: '<p>Start writing here...</p>',
  });

  useEffect(() => {
    return () => {
      editor?.destroy();
    };
  }, [editor]);

  return (
    <div style={{ border: '1px solid #ccc', padding: '1rem', borderRadius: '8px' }}>
      <MenuBar editor={editor} />
      <EditorContent
  editor={editor}
  className="editor-content"
/>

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

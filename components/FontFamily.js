// extensions/FontFamily.js
import { Mark, mergeAttributes } from '@tiptap/core';

const FontFamily = Mark.create({
  name: 'fontFamily',

  addOptions() {
    return {
      types: ['textStyle'],
      fontFamilies: ['Arial', 'Courier New', 'Georgia', 'Times New Roman', 'Verdana'],
    };
  },

  addAttributes() {
    return {
      fontFamily: {
        default: null,
        parseHTML: element => ({
          fontFamily: element.style.fontFamily.replace(/['"]/g, ''),
        }),
        renderHTML: attributes => {
          if (!attributes.fontFamily) {
            return {};
          }
          return {
            style: `font-family: ${attributes.fontFamily}`,
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        style: 'font-family',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      setFontFamily:
        font => ({ commands }) => {
          return commands.setMark(this.name, { fontFamily: font });
        },
      unsetFontFamily:
        () => ({ commands }) => {
          return commands.unsetMark(this.name);
        },
    };
  },
});

export default FontFamily;

const fs = require('fs');
const pdf = require('pdf-parse');

/**
 * Parses a PDF file and returns an array of objects containing the page number and text.
 * @param {string} filePath 
 * @returns {Promise<Array<{pageNumber: number, text: string}>>}
 */
const parsePdfPages = async (filePath) => {
  const dataBuffer = fs.readFileSync(filePath);
  const pages = [];

  const options = {
    pagerender: function (pageData) {
      return pageData.getTextContent().then(function (textContent) {
        let lastY, text = '';
        for (let item of textContent.items) {
          if (lastY === item.transform[5] || !lastY) {
            text += item.str + ' ';
          } else {
            text += '\n' + item.str + ' ';
          }
          lastY = item.transform[5];
        }
        
        pages.push({
          pageNumber: pageData.pageIndex + 1,
          text: text.trim(),
        });
        
        return text;
      });
    },
  };

  // Run the pdf-parse library
  await pdf(dataBuffer, options);

  // Sort pages by page number since page render execution might not guarantee order
  pages.sort((a, b) => a.pageNumber - b.pageNumber);

  return pages;
};

module.exports = {
  parsePdfPages,
};

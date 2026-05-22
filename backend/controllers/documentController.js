const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Document = require('../models/Document');
const Chunk = require('../models/Chunk');
const { parsePdfPages } = require('../utils/pdfParser');
const { getEmbedding } = require('../utils/gemini');

// Setup multer upload directory
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});

const upload = multer({
  storage: storage,
  fileFilter: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.pdf') {
      return cb(new Error('Only PDF files are allowed'));
    }
    cb(null, true);
  },
}).single('file');

/**
 * Text chunking utility
 * Splits a string into smaller overlapping segments
 */
const chunkText = (text, size = 1800, overlap = 250) => {
  const chunks = [];
  let index = 0;
  
  if (text.length <= size) {
    return [text];
  }
  
  while (index < text.length) {
    const chunk = text.substring(index, index + size);
    chunks.push(chunk);
    index += (size - overlap);
  }
  return chunks;
};

// @desc    Upload a PDF document, parse, chunk, embed, and store
// @route   POST /api/documents/upload
// @access  Private
const uploadDocument = (req, res) => {
  upload(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    let documentRecord = null;

    try {
      // 1. Create document record in database with 'processing' status
      documentRecord = await Document.create({
        userId: req.user._id,
        name: req.file.originalname,
        size: req.file.size,
        status: 'processing',
      });

      // 2. Parse PDF pages
      const parsedPages = await parsePdfPages(req.file.path);
      
      if (parsedPages.length === 0) {
        throw new Error('PDF extracted text is empty');
      }

      // 3. Process each page: Chunk text and generate embeddings
      const chunkRecords = [];

      for (const page of parsedPages) {
        const textChunks = chunkText(page.text);
        
        for (let i = 0; i < textChunks.length; i++) {
          const textChunk = textChunks[i];
          if (!textChunk.trim()) continue;

          // Generate embedding using Gemini API
          const embedding = await getEmbedding(textChunk);

          chunkRecords.push({
            documentId: documentRecord._id,
            userId: req.user._id,
            text: textChunk,
            pageNumber: page.pageNumber,
            embedding: embedding,
          });
        }
      }

      // 4. Save chunks to MongoDB
      if (chunkRecords.length > 0) {
        await Chunk.insertMany(chunkRecords);
      }

      // 5. Update document status to 'processed'
      documentRecord.status = 'processed';
      await documentRecord.save();

      // 6. Delete file from local uploads (to save space, since we have it chunked and embedded in database)
      fs.unlinkSync(req.file.path);

      res.status(201).json(documentRecord);
    } catch (error) {
      console.error('Error during document ingestion:', error);
      
      // Clean up local file if it exists
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      // Update status to failed
      if (documentRecord) {
        documentRecord.status = 'failed';
        await documentRecord.save();
      }

      res.status(500).json({
        message: 'Document processing failed',
        error: error.message,
      });
    }
  });
};

// @desc    Get all documents for current user
// @route   GET /api/documents
// @access  Private
const getDocuments = async (req, res) => {
  try {
    const documents = await Document.find({ userId: req.user._id }).sort({ uploadDate: -1 });
    res.json(documents);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a document and its chunks
// @route   DELETE /api/documents/:id
// @access  Private
const deleteDocument = async (req, res) => {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    // Delete all chunks associated with the document
    await Chunk.deleteMany({ documentId: document._id });

    // Delete document record
    await document.deleteOne();

    res.json({ message: 'Document and processed chunks removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  uploadDocument,
  getDocuments,
  deleteDocument,
};

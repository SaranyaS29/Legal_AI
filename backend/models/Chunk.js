const mongoose = require('mongoose');

const ChunkSchema = new mongoose.Schema({
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    required: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  text: {
    type: String,
    required: true,
  },
  pageNumber: {
    type: Number,
    required: true,
  },
  embedding: {
    type: [Number],
    required: true,
  },
});

// Index to optimize querying chunks by document or user
ChunkSchema.index({ documentId: 1 });
ChunkSchema.index({ userId: 1 });

module.exports = mongoose.model('Chunk', ChunkSchema);

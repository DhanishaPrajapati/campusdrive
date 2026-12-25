const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    folderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      default: null,
      index: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220,
    },
    extension: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['document', 'spreadsheet', 'presentation', 'image', 'text', 'archive', 'other'],
      default: 'other',
      index: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 0,
    },
    // Total storage consumed by all stored versions of this file
    totalVersionBytes: {
      type: Number,
      required: true,
      min: 0,
    },
    storageProvider: {
      type: String,
      enum: ['cloudinary', 'local'],
      default: 'cloudinary',
    },
    storagePublicId: {
      type: String,
      required: true,
    },
    storageUrl: {
      type: String,
      required: true,
    },
    resourceType: {
      type: String,
      enum: ['image', 'raw', 'video'],
      default: 'raw',
    },
    currentVersion: {
      type: Number,
      default: 1,
      min: 1,
    },
    versionCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    description: {
      type: String,
      default: '',
      maxlength: 500,
      trim: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    isStarred: {
      type: Boolean,
      default: false,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lastModifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        // Never leak raw cloud publicId/url unnecessarily to untrusted contexts;
        // internal routes proxy securely. Expose boolean preview flags instead.
        delete ret.__v;
        delete ret.storagePublicId;
        delete ret.storageUrl;
        return ret;
      },
    },
  }
);

fileSchema.index({ organizationId: 1, isDeleted: 1, folderId: 1, createdAt: -1 });
fileSchema.index({ organizationId: 1, isDeleted: 1, displayName: 'text', tags: 'text' });
fileSchema.index({ organizationId: 1, extension: 1, isDeleted: 1 });

module.exports = mongoose.model('File', fileSchema);

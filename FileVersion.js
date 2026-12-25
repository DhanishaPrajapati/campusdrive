const mongoose = require('mongoose');

const fileVersionSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'File',
      required: true,
      index: true,
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    extension: {
      type: String,
      required: true,
      lowercase: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    sizeBytes: {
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
    checksum: {
      type: String,
      default: '',
    },
    changeNote: {
      type: String,
      default: 'Initial upload',
      maxlength: 300,
      trim: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    restoredFromVersion: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        delete ret.__v;
        delete ret.storagePublicId;
        delete ret.storageUrl;
        return ret;
      },
    },
  }
);

fileVersionSchema.index({ organizationId: 1, fileId: 1, versionNumber: -1 }, { unique: true });

module.exports = mongoose.model('FileVersion', fileVersionSchema);

const mongoose = require('mongoose');

const shareLinkSchema = new mongoose.Schema(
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
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    tokenPreview: {
      type: String,
      required: true,
    },
    label: {
      type: String,
      default: '',
      maxlength: 100,
      trim: true,
    },
    permission: {
      type: String,
      enum: ['view', 'download'],
      default: 'download',
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    maxDownloads: {
      type: Number,
      default: null,
      min: 1,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
    isRevoked: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        delete ret.tokenHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

shareLinkSchema.index({ organizationId: 1, isRevoked: 1, createdAt: -1 });

module.exports = mongoose.model('ShareLink', shareLinkSchema);

const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['club', 'department', 'committee', 'lab', 'other'],
      default: 'club',
    },
    description: {
      type: String,
      default: '',
      maxlength: 400,
      trim: true,
    },
    accentColor: {
      type: String,
      default: '#2563eb',
    },
    storageQuotaBytes: {
      type: Number,
      required: true,
      default: 100 * 1024 * 1024, // 100 MB default
      min: 1024 * 1024,
    },
    storageUsedBytes: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    maxFileSizeBytes: {
      type: Number,
      default: 25 * 1024 * 1024, // 25 MB per file
    },
    allowExternalSharing: {
      type: Boolean,
      default: true,
    },
    isPreset: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

organizationSchema.virtual('storageAvailableBytes').get(function () {
  return Math.max(0, this.storageQuotaBytes - this.storageUsedBytes);
});

organizationSchema.virtual('storageUsagePercent').get(function () {
  if (!this.storageQuotaBytes) return 0;
  return Math.min(100, Math.round((this.storageUsedBytes / this.storageQuotaBytes) * 1000) / 10);
});

module.exports = mongoose.model('Organization', organizationSchema);

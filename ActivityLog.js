const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: [
        'USER_REGISTERED',
        'USER_LOGIN',
        'USER_ROLE_UPDATED',
        'USER_REMOVED',
        'ORG_SETTINGS_UPDATED',
        'FOLDER_CREATED',
        'FOLDER_RENAMED',
        'FOLDER_DELETED',
        'FILE_UPLOADED',
        'FILE_DOWNLOADED',
        'FILE_PREVIEWED',
        'FILE_RENAMED',
        'FILE_MOVED',
        'FILE_STARRED',
        'FILE_TRASHED',
        'FILE_RESTORED',
        'FILE_DELETED_PERMANENT',
        'VERSION_UPLOADED',
        'VERSION_DOWNLOADED',
        'VERSION_RESTORED',
        'SHARE_CREATED',
        'SHARE_REVOKED',
        'SHARE_ACCESSED',
      ],
      required: true,
      index: true,
    },
    targetType: {
      type: String,
      enum: ['file', 'folder', 'version', 'share', 'user', 'organization'],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    targetName: {
      type: String,
      default: '',
      maxlength: 220,
    },
    details: {
      type: String,
      default: '',
      maxlength: 300,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

activityLogSchema.index({ organizationId: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);

const mongoose = require('mongoose');

const folderSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Folder name is required'],
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      default: null,
      index: true,
    },
    color: {
      type: String,
      default: '#3b82f6',
    },
    description: {
      type: String,
      default: '',
      maxlength: 200,
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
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

folderSchema.index({ organizationId: 1, parentId: 1, name: 1, isDeleted: 1 });

module.exports = mongoose.model('Folder', folderSchema);

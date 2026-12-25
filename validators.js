const { z } = require('zod');

const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid identifier format');

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(100),
    organizationId: objectIdSchema.optional(),
    newOrganizationName: z.string().trim().min(3).max(80).optional(),
    newOrganizationCategory: z.enum(['club', 'department', 'committee', 'lab', 'other']).optional(),
    designation: z.string().trim().max(80).optional().default(''),
    rollNumber: z.string().trim().max(30).optional().default(''),
  })
  .refine(
    (data) => Boolean(data.organizationId || data.newOrganizationName),
    { message: 'Please select an organization or create a new one.', path: ['organizationId'] }
  );

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  designation: z.string().trim().max(80).optional(),
  rollNumber: z.string().trim().max(30).optional(),
  bio: z.string().trim().max(300).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100),
});

const folderCreateSchema = z.object({
  name: z.string().trim().min(1, 'Folder name is required').max(80),
  parentId: objectIdSchema.nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  description: z.string().trim().max(200).optional().default(''),
});

const folderUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  description: z.string().trim().max(200).optional(),
});

const fileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(200).optional(),
  folderId: objectIdSchema.nullable().optional(),
  description: z.string().trim().max(500).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  isStarred: z.boolean().optional(),
});

const shareCreateSchema = z.object({
  label: z.string().trim().max(100).optional().default(''),
  permission: z.enum(['view', 'download']).default('download'),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
  maxDownloads: z.number().int().min(1).max(10000).nullable().optional(),
});

const orgUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(400).optional(),
  storageQuotaMB: z.number().int().min(10).max(50000).optional(),
  maxFileSizeMB: z.number().int().min(1).max(100).optional(),
  allowExternalSharing: z.boolean().optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const roleUpdateSchema = z.object({
  role: z.enum(['admin', 'member', 'viewer']),
});

module.exports = {
  objectIdSchema,
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  folderCreateSchema,
  folderUpdateSchema,
  fileUpdateSchema,
  shareCreateSchema,
  orgUpdateSchema,
  roleUpdateSchema,
};

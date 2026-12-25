const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Configure local-dev storage & defaults BEFORE loading env/app
process.env.NODE_ENV = process.env.NODE_ENV || 'development';
process.env.PORT = process.env.PORT || '5000';
process.env.STORAGE_PROVIDER = process.env.STORAGE_PROVIDER || 'local';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'campusdrive_local_dev_secret_key_change_in_production_2026';
process.env.CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const LOCAL_DB_DIR = path.resolve(__dirname, '../.local-mongo');
const SEED_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'AbesVault@2026';

// Minimal valid PDF generator for realistic starter documents
function makeMinimalPdf(title, lines = []) {
  const safeText = (str) => String(str).replace(/([()\\])/g, '\\$1');
  const textOps = [
    'BT',
    '/F1 18 Tf',
    '50 760 Td',
    `(${safeText(title)}) Tj`,
    '/F1 11 Tf',
    '0 -28 Td',
    ...lines.flatMap((line) => [`(${safeText(line)}) Tj`, '0 -18 Td']),
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    `5 0 obj\n<< /Length ${Buffer.byteLength(textOps, 'utf8')} >>\nstream\n${textOps}\nendstream\nendobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

async function seedLocalDemoData() {
  const Organization = require('./models/Organization');
  const User = require('./models/User');
  const Folder = require('./models/Folder');
  const File = require('./models/File');
  const FileVersion = require('./models/FileVersion');
  const ActivityLog = require('./models/ActivityLog');
  const { ensurePresetOrganizations } = require('./utils/seed');
  const { pickAvatarColor, sha256 } = require('./utils/formatters');
  const { uploadBuffer } = require('./services/storageService');
  const { reserveQuota } = require('./services/quotaService');

  await ensurePresetOrganizations();

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    console.log(`[DevRunner] Existing local data detected (${existingUsers} users). Skipping sample seed.`);
    return;
  }

  console.log('[DevRunner] Seeding demo organizations, users, folders, and versioned sample files...');
  const passwordHash = await User.hashPassword(SEED_PASSWORD);

  const accounts = [
    {
      orgSlug: 'abes-coding-club',
      name: 'Aarav Sharma',
      email: 'admin@codingclub.abes.ac.in',
      role: 'admin',
      designation: 'Club President',
      rollNumber: '2200320100014',
      folders: ['Hackathons 2026', 'Workshop Slides', 'CP Problem Sets'],
    },
    {
      orgSlug: 'abes-coding-club',
      name: 'Diya Verma',
      email: 'member@codingclub.abes.ac.in',
      role: 'member',
      designation: 'Technical Lead',
      rollNumber: '2200320100052',
      folders: [],
    },
    {
      orgSlug: 'abes-coding-club',
      name: 'Kabir Joshi',
      email: 'viewer@codingclub.abes.ac.in',
      role: 'viewer',
      designation: 'First-Year Observer',
      rollNumber: '2500320100109',
      folders: [],
    },
    {
      orgSlug: 'ai-ml-department',
      name: 'Dr. Priya Nair',
      email: 'hod@aiml.abes.ac.in',
      role: 'admin',
      designation: 'Head of Department',
      rollNumber: 'FAC-AIML-01',
      folders: ['Research Papers', 'Lab Manuals', 'Semester Syllabi'],
    },
    {
      orgSlug: 'robotics-club',
      name: 'Rohan Gupta',
      email: 'lead@robotics.abes.ac.in',
      role: 'admin',
      designation: 'Robotics Captain',
      rollNumber: '2200320100118',
      folders: ['CAD & Schematics', 'Budget Sheets'],
    },
    {
      orgSlug: 'cultural-committee',
      name: 'Ananya Mehta',
      email: 'convener@cultural.abes.ac.in',
      role: 'admin',
      designation: 'Cultural Convener',
      rollNumber: '2300320100044',
      folders: ['Generoso 2026', 'Sponsorship Decks'],
    },
    {
      orgSlug: 'computer-science-department',
      name: 'Prof. Vivek Tiwari',
      email: 'hod@cse.abes.ac.in',
      role: 'admin',
      designation: 'Department Coordinator',
      rollNumber: 'FAC-CSE-04',
      folders: ['Notices & Circulars', 'NBA Documents', 'Faculty Presentations'],
    },
  ];

  const userMap = new Map();
  const folderMap = new Map();

  for (const acc of accounts) {
    const org = await Organization.findOne({ slug: acc.orgSlug });
    if (!org) continue;

    const user = await User.create({
      organizationId: org._id,
      name: acc.name,
      email: acc.email,
      passwordHash,
      role: acc.role,
      designation: acc.designation,
      rollNumber: acc.rollNumber,
      avatarColor: pickAvatarColor(acc.email),
    });
    userMap.set(acc.email, { user, org });

    for (const folderName of acc.folders) {
      const folder = await Folder.create({
        organizationId: org._id,
        name: folderName,
        color: org.accentColor,
        createdBy: user._id,
      });
      folderMap.set(`${acc.orgSlug}:${folderName}`, folder);
    }
  }

  // Helper to seed a real file (and optional v2 revision)
  async function createSampleFile({
    email,
    folderKey,
    filename,
    ext,
    mimeType,
    category,
    buffer,
    v2Buffer,
    v2Note,
    v2Email,
    tags = [],
    description = '',
    isStarred = false,
    daysAgo = 0,
  }) {
    const owner = userMap.get(email);
    if (!owner) return;
    const folder = folderKey ? folderMap.get(folderKey) : null;
    const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

    await reserveQuota(owner.org._id, buffer.length);
    const asset1 = await uploadBuffer({
      buffer,
      organizationId: owner.org._id,
      extension: ext,
      resourceType: 'raw',
      originalName: filename,
    });

    const fileDoc = await File.create({
      organizationId: owner.org._id,
      folderId: folder ? folder._id : null,
      originalName: filename,
      displayName: filename,
      extension: ext,
      mimeType,
      category,
      sizeBytes: buffer.length,
      totalVersionBytes: buffer.length,
      storageProvider: asset1.storageProvider,
      storagePublicId: asset1.storagePublicId,
      storageUrl: asset1.storageUrl,
      resourceType: asset1.resourceType,
      currentVersion: 1,
      versionCount: 1,
      description,
      tags,
      isStarred,
      uploadedBy: owner.user._id,
      lastModifiedBy: owner.user._id,
      downloadCount: Math.floor(Math.random() * 14) + 2,
      createdAt,
      updatedAt: createdAt,
    });

    await FileVersion.create({
      organizationId: owner.org._id,
      fileId: fileDoc._id,
      versionNumber: 1,
      originalName: filename,
      extension: ext,
      mimeType,
      sizeBytes: buffer.length,
      storageProvider: asset1.storageProvider,
      storagePublicId: asset1.storagePublicId,
      storageUrl: asset1.storageUrl,
      resourceType: asset1.resourceType,
      checksum: sha256(buffer),
      changeNote: 'Initial upload',
      uploadedBy: owner.user._id,
      createdAt,
      updatedAt: createdAt,
    });

    await ActivityLog.create({
      organizationId: owner.org._id,
      actorId: owner.user._id,
      action: 'FILE_UPLOADED',
      targetType: 'file',
      targetId: fileDoc._id,
      targetName: filename,
      details: `Uploaded ${filename}`,
      createdAt,
      updatedAt: createdAt,
    });

    if (v2Buffer) {
      const editor = userMap.get(v2Email || email) || owner;
      const v2Date = new Date(Date.now() - Math.max(0, daysAgo - 1) * 24 * 60 * 60 * 1000);
      await reserveQuota(owner.org._id, v2Buffer.length);
      const asset2 = await uploadBuffer({
        buffer: v2Buffer,
        organizationId: owner.org._id,
        extension: ext,
        resourceType: 'raw',
        originalName: filename,
      });

      await FileVersion.create({
        organizationId: owner.org._id,
        fileId: fileDoc._id,
        versionNumber: 2,
        originalName: filename,
        extension: ext,
        mimeType,
        sizeBytes: v2Buffer.length,
        storageProvider: asset2.storageProvider,
        storagePublicId: asset2.storagePublicId,
        storageUrl: asset2.storageUrl,
        resourceType: asset2.resourceType,
        checksum: sha256(v2Buffer),
        changeNote: v2Note || 'Updated draft',
        uploadedBy: editor.user._id,
        createdAt: v2Date,
        updatedAt: v2Date,
      });

      fileDoc.currentVersion = 2;
      fileDoc.versionCount = 2;
      fileDoc.sizeBytes = v2Buffer.length;
      fileDoc.totalVersionBytes = buffer.length + v2Buffer.length;
      fileDoc.storagePublicId = asset2.storagePublicId;
      fileDoc.storageUrl = asset2.storageUrl;
      fileDoc.lastModifiedBy = editor.user._id;
      fileDoc.updatedAt = v2Date;
      await fileDoc.save();

      await ActivityLog.create({
        organizationId: owner.org._id,
        actorId: editor.user._id,
        action: 'VERSION_UPLOADED',
        targetType: 'version',
        targetId: fileDoc._id,
        targetName: filename,
        details: `Uploaded v2 — ${v2Note || 'Updated draft'}`,
        createdAt: v2Date,
        updatedAt: v2Date,
      });
    }
  }

  // ABES Coding Club sample files
  await createSampleFile({
    email: 'admin@codingclub.abes.ac.in',
    folderKey: null,
    filename: 'ABES_Hackathon_2026_Rulebook.pdf',
    ext: 'pdf',
    mimeType: 'application/pdf',
    category: 'document',
    buffer: makeMinimalPdf('ABES Hackathon 2026 — Rulebook (v1 Draft)', [
      'Organization: ABES Coding Club',
      '1. Teams may have 2 to 4 registered students.',
      '2. Duration: 24 hours on-campus sprint.',
      '3. Original code written during the event only.',
    ]),
    v2Buffer: makeMinimalPdf('ABES Hackathon 2026 — Rulebook (v2 Final)', [
      'Organization: ABES Coding Club (Approved)',
      '1. Teams may have 2 to 4 registered students (cross-branch allowed).',
      '2. Duration: 30 hours on-campus sprint + mentorship rounds.',
      '3. Judging: Innovation 30%, Tech Depth 30%, UX 20%, Pitch 20%.',
      '4. Submit final deck & GitHub repo to CampusDrive before 10:00 AM.',
    ]),
    v2Note: 'Added judging rubric and extended sprint duration to 30h',
    v2Email: 'member@codingclub.abes.ac.in',
    tags: ['hackathon', '2026', 'official'],
    description: 'Official rulebook and judging criteria for the annual ABES Hackathon.',
    isStarred: true,
    daysAgo: 4,
  });

  await createSampleFile({
    email: 'member@codingclub.abes.ac.in',
    folderKey: null,
    filename: 'Weekly_DSA_Roadmap.txt',
    ext: 'txt',
    mimeType: 'text/plain; charset=utf-8',
    category: 'text',
    buffer: Buffer.from(
      [
        'ABES Coding Club — Semester DSA Roadmap',
        '=======================================',
        'Week 1: Arrays, Two Pointers, Sliding Window',
        'Week 2: Hashing, Prefix Sums, Binary Search',
        'Week 3: Linked Lists, Stacks & Monotonic Queues',
        'Week 4: Trees, BST, Lowest Common Ancestor',
        'Week 5: Graphs (BFS/DFS, Dijkstra, Union-Find)',
        'Week 6: Dynamic Programming Patterns',
        '',
        'Practice contests every Saturday at 8:00 PM IST.',
      ].join('\n'),
      'utf8'
    ),
    tags: ['dsa', 'roadmap', 'cp'],
    description: 'Weekly competitive programming and interview prep plan.',
    isStarred: true,
    daysAgo: 2,
  });

  await createSampleFile({
    email: 'admin@codingclub.abes.ac.in',
    folderKey: 'abes-coding-club:Hackathons 2026',
    filename: 'Sponsor_Outreach_Checklist.txt',
    ext: 'txt',
    mimeType: 'text/plain; charset=utf-8',
    category: 'text',
    buffer: Buffer.from(
      'Sponsor Outreach Checklist\n- Finalize pitch deck\n- Confirm venue capacity (Auditorium + Labs)\n- Send MoU drafts\n- Collect prize pool confirmations\n',
      'utf8'
    ),
    tags: ['sponsors', 'planning'],
    daysAgo: 6,
  });

  await createSampleFile({
    email: 'member@codingclub.abes.ac.in',
    folderKey: 'abes-coding-club:Workshop Slides',
    filename: 'Git_and_GitHub_Session_Notes.pdf',
    ext: 'pdf',
    mimeType: 'application/pdf',
    category: 'document',
    buffer: makeMinimalPdf('Git & GitHub Workshop — Quick Reference', [
      'git init / git clone <repo>',
      'git checkout -b feature/my-branch',
      'git add . && git commit -m "feat: concise message"',
      'git push -u origin feature/my-branch',
      'Open a Pull Request and request peer review.',
    ]),
    tags: ['git', 'workshop'],
    daysAgo: 9,
  });

  // Separate tenant file (AI/ML Department) to verify isolation!
  await createSampleFile({
    email: 'hod@aiml.abes.ac.in',
    folderKey: null,
    filename: 'AIML_Department_Confidential_Budget.pdf',
    ext: 'pdf',
    mimeType: 'application/pdf',
    category: 'document',
    buffer: makeMinimalPdf('AI/ML Department — GPU Lab Budget (Confidential)', [
      'Authorized Tenant: AI/ML Department ONLY',
      'If a user from another organization can read this, multi-tenancy failed.',
      'Allocation: 2x Workstation GPUs + Dataset Storage.',
    ]),
    tags: ['confidential', 'budget'],
    isStarred: true,
    daysAgo: 1,
  });

  console.log('[DevRunner] Seed complete! Demo password:', SEED_PASSWORD);
}

async function startLocal() {
  fs.mkdirSync(LOCAL_DB_DIR, { recursive: true });
  console.log('[DevRunner] Starting real local MongoDB daemon...');

  const mongod = await MongoMemoryServer.create({
    instance: {
      dbName: 'campusdrive',
      dbPath: LOCAL_DB_DIR,
      storageEngine: 'wiredTiger',
      launchTimeout: 60000,
    },
  });

  process.env.MONGODB_URI = mongod.getUri('campusdrive');
  console.log(`[DevRunner] Local MongoDB ready at ${process.env.MONGODB_URI}`);

  const connectDB = require('./config/db');
  const app = require('./app');
  const { env } = require('./config/env');

  await connectDB();
  await seedLocalDemoData();

  const server = app.listen(env.port, () => {
    console.log(
      `[API] CampusDrive running at http://localhost:${env.port} (Storage: ${env.storageProvider})`
    );
  });

  const shutdown = async () => {
    console.log('\n[DevRunner] Stopping API and local MongoDB...');
    server.close();
    await mongod.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startLocal().catch((err) => {
  console.error('[DevRunner] Failed to start:', err);
  process.exit(1);
});

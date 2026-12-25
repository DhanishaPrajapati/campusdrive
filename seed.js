const Organization = require('../models/Organization');
const User = require('../models/User');
const Folder = require('../models/Folder');
const { env } = require('../config/env');
const { pickAvatarColor } = require('./formatters');

const PRESET_ORGANIZATIONS = [
  {
    name: 'ABES Coding Club',
    slug: 'abes-coding-club',
    category: 'club',
    description: 'Hackathon kits, competitive programming sheets, workshop decks, and project archives.',
    accentColor: '#2563eb',
    storageQuotaBytes: env.defaultOrgQuotaBytes,
    isPreset: true,
  },
  {
    name: 'AI/ML Department',
    slug: 'ai-ml-department',
    category: 'department',
    description: 'Research papers, lab manuals, model benchmarks, and curriculum resources.',
    accentColor: '#4f46e5',
    storageQuotaBytes: env.defaultOrgQuotaBytes,
    isPreset: true,
  },
  {
    name: 'Robotics Club',
    slug: 'robotics-club',
    category: 'club',
    description: 'Bot schematics, competition rulebooks, firmware backups, and BOM spreadsheets.',
    accentColor: '#0284c7',
    storageQuotaBytes: env.defaultOrgQuotaBytes,
    isPreset: true,
  },
  {
    name: 'Cultural Committee',
    slug: 'cultural-committee',
    category: 'committee',
    description: 'Event posters, sponsorship proposals, stage schedules, and festival media kits.',
    accentColor: '#7c3aed',
    storageQuotaBytes: env.defaultOrgQuotaBytes,
    isPreset: true,
  },
  {
    name: 'Computer Science Department',
    slug: 'computer-science-department',
    category: 'department',
    description: 'Syllabi, accreditation records, lecture slides, and departmental notices.',
    accentColor: '#0d9488',
    storageQuotaBytes: env.defaultOrgQuotaBytes,
    isPreset: true,
  },
];

async function ensurePresetOrganizations() {
  for (const org of PRESET_ORGANIZATIONS) {
    await Organization.updateOne(
      { slug: org.slug },
      { $setOnInsert: org },
      { upsert: true }
    );
  }
}

async function runSeed() {
  const connectDB = require('../config/db');
  await connectDB();
  await ensurePresetOrganizations();

  const passwordHash = await User.hashPassword(env.seedDemoPassword);

  const demoAccounts = [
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

  for (const acc of demoAccounts) {
    const org = await Organization.findOne({ slug: acc.orgSlug });
    if (!org) continue;

    let user = await User.findOne({ email: acc.email });
    if (!user) {
      user = await User.create({
        organizationId: org._id,
        name: acc.name,
        email: acc.email,
        passwordHash,
        role: acc.role,
        designation: acc.designation,
        rollNumber: acc.rollNumber,
        avatarColor: pickAvatarColor(acc.email),
      });
      console.log(`[Seed] Created user: ${acc.email} (${org.name})`);
    }

    for (const folderName of acc.folders) {
      const exists = await Folder.exists({
        organizationId: org._id,
        name: folderName,
        parentId: null,
        isDeleted: false,
      });
      if (!exists) {
        await Folder.create({
          organizationId: org._id,
          name: folderName,
          parentId: null,
          color: org.accentColor,
          createdBy: user._id,
        });
      }
    }
  }

  console.log('[Seed] Completed successfully.');
  process.exit(0);
}

if (require.main === module) {
  runSeed().catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  });
}

module.exports = { PRESET_ORGANIZATIONS, ensurePresetOrganizations };

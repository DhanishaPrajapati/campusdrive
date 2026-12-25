# CampusDrive – ABES Campus File Vault

A full-stack, **multi-tenant SaaS document management platform** built for **ABES Engineering College** clubs, committees, and academic departments. Organizations can securely upload, organize, preview, version, audit, and share files with strict tenant isolation and real-time storage quotas.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router v7, Axios, Lucide React, Recharts
- **Backend:** Node.js, Express.js, Mongoose, JWT, bcryptjs, Multer, Zod, Helmet, Express Rate Limit
- **Database:** MongoDB Atlas (free tier M0 compatible)
- **File Storage:** Cloudinary (free tier compatible, with optional `STORAGE_PROVIDER=local` offline dev mode)
- **Deployment:** Vercel (frontend) + Render (backend) + MongoDB Atlas (database)

---

## Key Features

1. **Strict Multi-Tenant Architecture**
   - Every user belongs to an organization (`ABES Coding Club`, `AI/ML Department`, `Robotics Club`, `Cultural Committee`, `Computer Science Department`, or a newly created org).
   - **Zero-trust tenant scoping:** The backend **never** trusts `organizationId` or `tenantId` from request bodies, queries, or headers. Every protected request derives `req.tenantId` from the authenticated user's MongoDB record after verifying the JWT, and every query filters by `organizationId: req.tenantId`.
   - Cross-tenant file/folder ID manipulation returns `404` without leaking existence.
   - Cloud storage keys are isolated per tenant (`campusdrive/org_<id>/...`).

2. **Authentication & RBAC**
   - Register (join existing organization or create a new one), login, logout, profile management, and password change.
   - `bcryptjs` password hashing (12 salt rounds) + signed JWT tokens.
   - Roles: **Admin** (full control + quota & team management), **Member** (upload/version/organize/share/delete), **Viewer** (preview & download only).

3. **File Management & Server Validation**
   - Supports **PDF, DOCX, XLSX, PPTX, JPG, PNG, TXT, ZIP**.
   - Validates extension, MIME type, per-file size limit, and **file magic bytes** on the server.
   - Authenticated backend proxy streaming for downloads and inline previews (PDF iframe, images, TXT viewer) with proper `Content-Disposition` headers.
   - Nested folders, color coding, breadcrumbs, tags, starring, search, type filter, sort (date/name/size), grid/list views, and recoverable Trash.

4. **Atomic Storage Quota Management**
   - Default **100 MB** per organization (admin-configurable in **Team & Quota**).
   - Uses atomic MongoDB `$expr` conditional updates so concurrent uploads cannot exceed quota.
   - Tracks total, used, available storage, and percentage; automatically reclaims space across all stored versions upon permanent deletion.

5. **File Version Management**
   - Upload new versions of any document with optional change notes.
   - View full version timeline (version number, upload timestamp, author, size, SHA-256 checksum).
   - Download any historical version.
   - Non-destructively **restore** any previous version as the new active version (without duplicating physical storage or wasting quota).

6. **Controlled External Sharing**
   - Generate cryptographically random share links (only SHA-256 hash stored in DB).
   - Configure **View Only** or **View & Download**, expiration (1–90 days or never), and optional max download caps.
   - One-click revocation and automatic revocation when a file is moved to Trash.

7. **Analytics Dashboard & Audit Log**
   - KPI summary cards, 14-day upload trend chart, storage breakdown donut chart, recent files, and recent activity feed.
   - Filterable immutable audit log tracking uploads, downloads, versions, shares, folders, and admin actions.

---

## Project Structure

```
campusdrive/
├── backend/
│   ├── render.yaml
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── server.js
│       ├── app.js
│       ├── config/          # env, db, cloudinary
│       ├── models/          # Organization, User, Folder, File, FileVersion, ShareLink, ActivityLog
│       ├── middleware/      # auth (zero-trust tenant), rbac, upload (magic bytes), rateLimiter, errorHandler
│       ├── services/        # storageService, quotaService, activityService
│       ├── controllers/     # auth, org, folder, file, version, share, dashboard
│       ├── routes/          # Express route modules
│       └── utils/           # fileTypes, formatters, validators, seed
└── frontend/
    ├── vercel.json
    ├── .env.example
    ├── package.json
    └── src/
        ├── api/client.js
        ├── context/         # AuthContext, ToastContext
        ├── components/      # layout, common, files modals
        ├── pages/           # Landing, Login, Register, Dashboard, Files, Shared, Trash, Team, Activity, Profile, PublicShare
        └── utils/format.js
```

---

## Local Development Setup

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` with your credentials:
- `MONGODB_URI`: MongoDB Atlas connection string
- `JWT_SECRET`: random 32+ character string
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: from your free Cloudinary dashboard
- *(Optional offline testing only)*: set `STORAGE_PROVIDER=local` to store files on disk inside `backend/uploads/`.

Start the API server:

```bash
npm run dev
```

On startup, the server automatically creates the 5 preset ABES organizations in MongoDB.

*(Optional)* Seed sample demo accounts & folders across all 5 organizations:

```bash
npm run seed
```

Default seeded password (overridable via `SEED_DEMO_PASSWORD` in `.env`): `AbesVault@2026`
- `admin@codingclub.abes.ac.in` (ABES Coding Club – Admin)
- `member@codingclub.abes.ac.in` (ABES Coding Club – Member)
- `hod@aiml.abes.ac.in` (AI/ML Department – Admin)
- `lead@robotics.abes.ac.in` (Robotics Club – Admin)
- `convener@cultural.abes.ac.in` (Cultural Committee – Admin)
- `hod@cse.abes.ac.in` (Computer Science Department – Admin)

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to `http://localhost:5000` during development.

---

## Free-Tier Deployment Guide

### Step 1: MongoDB Atlas
1. Create a free **M0** cluster at MongoDB Atlas.
2. Add a database user and copy the SRV connection string (`mongodb+srv://...`).
3. Under **Network Access**, allow Render's outbound IPs (or `0.0.0.0/0` for testing).

### Step 2: Cloudinary
1. Sign up for a free Cloudinary account.
2. Copy **Cloud Name**, **API Key**, and **API Secret** from the dashboard.

### Step 3: Backend on Render
1. Push this repo to GitHub.
2. In Render, create a **New Blueprint** (uses `backend/render.yaml`) or a **New Web Service**:
   - Root Directory: `backend`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
3. Set environment variables: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `STORAGE_PROVIDER=cloudinary`.

### Step 4: Frontend on Vercel
1. Import the GitHub repo in Vercel.
2. Set **Root Directory** to `frontend`.
3. Add environment variable: `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
4. Deploy (`frontend/vercel.json` handles React Router SPA rewrites automatically).
5. Copy your Vercel URL back into Render's `CLIENT_URL` environment variable for CORS.

---

## API Overview

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/health` | Public | Health & storage check |
| GET | `/api/auth/organizations` | Public | Active organizations for signup |
| POST | `/api/auth/register` | Public | Register user (join or create org) |
| POST | `/api/auth/login` | Public | Login & receive JWT |
| GET | `/api/auth/me` | Auth | Current user & org snapshot |
| PATCH | `/api/auth/profile` | Auth | Update profile |
| POST | `/api/auth/change-password` | Auth | Change password |
| GET | `/api/dashboard` | Auth | KPIs, charts, recent files, activity |
| GET | `/api/dashboard/activity` | Auth | Full tenant audit log |
| GET/PATCH | `/api/org` | Auth / Admin | Org details & quota settings |
| GET/PATCH/DELETE | `/api/org/members` | Auth / Admin | Member list, role update, removal |
| GET/POST/PATCH/DELETE | `/api/folders` | Auth / Write | Nested folder management |
| GET | `/api/files` | Auth | Search, filter, sort, list files |
| POST | `/api/files/upload` | Write | Upload with quota & magic-byte check |
| GET/PATCH/DELETE | `/api/files/:id` | Auth / Write | Details, rename/move/star, trash |
| GET | `/api/files/:id/download` | Auth | Authenticated file stream |
| GET | `/api/files/:id/preview` | Auth | Authenticated inline preview |
| POST | `/api/files/:id/restore` | Write | Restore file from Trash |
| DELETE | `/api/files/:id/permanent` | Write | Erase file + versions & reclaim quota |
| GET/POST | `/api/files/:id/versions` | Auth / Write | Version history & upload new version |
| GET | `/api/files/:id/versions/:vId/download` | Auth | Download previous version |
| POST | `/api/files/:id/versions/:vId/restore` | Write | Restore previous version as head |
| GET/POST/DELETE | `/api/shares` | Auth / Write | Manage expiring share links |
| GET | `/api/shares/public/:token` | Public | Token-verified shared file page |
| GET | `/api/shares/public/:token/download` | Public | Token-verified download |
| GET | `/api/shares/public/:token/preview` | Public | Token-verified preview |

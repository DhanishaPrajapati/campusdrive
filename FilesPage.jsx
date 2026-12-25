import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Folder,
  FolderPlus,
  UploadCloud,
  Search,
  LayoutGrid,
  List,
  ChevronRight,
  Home,
  Star,
  Download,
  Eye,
  History,
  Share2,
  PencilLine,
  Trash2,
  ArrowUpDown,
  Filter,
} from 'lucide-react';
import { api, downloadAuthenticatedFile, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { FileTypeBadge, FileTypeIcon } from '../components/common/FileTypeIcon';
import { EmptyState } from '../components/common/EmptyState';
import { SkeletonRow } from '../components/common/LoadingSkeleton';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { UploadModal } from '../components/files/UploadModal';
import { NewFolderModal } from '../components/files/NewFolderModal';
import { FilePreviewModal } from '../components/files/FilePreviewModal';
import { VersionHistoryModal } from '../components/files/VersionHistoryModal';
import { ShareModal } from '../components/files/ShareModal';
import { RenameMoveModal } from '../components/files/RenameMoveModal';
import { formatBytes, formatDate, getInitials } from '../utils/format';

const TYPE_FILTERS = [
  { value: 'all', label: 'All types' },
  { value: 'pdf', label: 'PDF' },
  { value: 'docx', label: 'DOCX' },
  { value: 'xlsx', label: 'XLSX' },
  { value: 'pptx', label: 'PPTX' },
  { value: 'image', label: 'Images' },
  { value: 'txt', label: 'TXT' },
  { value: 'zip', label: 'ZIP' },
];

export function FilesPage({ starredOnly = false }) {
  const { canWrite } = useAuth();
  const { uploadRefreshSignal } = useOutletContext() || {};
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'grid'

  // Modals state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [folderModalState, setFolderModalState] = useState({ open: false, folder: null });
  const [previewFile, setPreviewFile] = useState(null);
  const [versionFile, setVersionFile] = useState(null);
  const [shareFile, setShareFile] = useState(null);
  const [editFile, setEditFile] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'file'|'folder', item }
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const q = searchParams.get('search') || '';
    if (q !== search) setSearch(q);
  }, [searchParams]);

  const loadContents = useCallback(async () => {
    setLoading(true);
    try {
      const fileParams = {
        sortBy,
        sortOrder,
        limit: 100,
      };
      if (starredOnly) {
        fileParams.starred = 'true';
      } else {
        fileParams.folderId = currentFolderId || 'root';
      }
      if (search.trim()) fileParams.search = search.trim();
      if (typeFilter !== 'all') fileParams.type = typeFilter;

      const requests = [api.get('/files', { params: fileParams })];
      if (!starredOnly && !search.trim() && typeFilter === 'all') {
        requests.push(
          api.get('/folders', { params: { parentId: currentFolderId || undefined } })
        );
      }

      const [filesRes, foldersRes] = await Promise.all(requests);
      setFiles(filesRes.data.files || []);
      if (foldersRes) {
        setFolders(foldersRes.data.folders || []);
        setBreadcrumbs(foldersRes.data.breadcrumbs || []);
      } else {
        setFolders([]);
        if (starredOnly) setBreadcrumbs([]);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load files.'));
    } finally {
      setLoading(false);
    }
  }, [currentFolderId, search, typeFilter, sortBy, sortOrder, starredOnly]);

  useEffect(() => {
    const timer = setTimeout(loadContents, 180);
    return () => clearTimeout(timer);
  }, [loadContents, uploadRefreshSignal]);

  const handleToggleStar = async (file) => {
    try {
      const { data } = await api.patch(`/files/${file._id}`, { isStarred: !file.isStarred });
      setFiles((prev) =>
        starredOnly && !data.file.isStarred
          ? prev.filter((f) => f._id !== file._id)
          : prev.map((f) => (f._id === file._id ? data.file : f))
      );
      toast.success(data.file.isStarred ? 'Added to Starred.' : 'Removed from Starred.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'folder') {
        await api.delete(`/folders/${deleteTarget.item._id}`);
        toast.success(`Deleted folder "${deleteTarget.item.name}".`);
      } else {
        await api.delete(`/files/${deleteTarget.item._id}`);
        toast.success(`Moved "${deleteTarget.item.displayName}" to Trash.`);
      }
      setDeleteTarget(null);
      loadContents();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleSortToggle = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'name' ? 'asc' : 'desc');
    }
  };

  const clearSearch = () => {
    setSearch('');
    setTypeFilter('all');
    if (searchParams.get('search')) {
      setSearchParams({});
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {starredOnly ? 'Starred Files' : 'My Vault'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {starredOnly
              ? 'Quick access to your organization’s pinned documents.'
              : 'Organize folders, upload documents, manage versions, and share securely.'}
          </p>
        </div>

        {canWrite && !starredOnly && (
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setFolderModalState({ open: true, folder: null })}
              className="btn-secondary"
            >
              <FolderPlus className="h-4 w-4" />
              New Folder
            </button>
            <button onClick={() => setUploadOpen(true)} className="btn-primary">
              <UploadCloud className="h-4 w-4" />
              Upload File
            </button>
          </div>
        )}
      </div>

      {/* Breadcrumbs */}
      {!starredOnly && !search.trim() && typeFilter === 'all' && (
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          <button
            onClick={() => setCurrentFolderId(null)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
              !currentFolderId
                ? 'bg-brand-50 text-brand-700'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
            }`}
          >
            <Home className="h-4 w-4" />
            Root Vault
          </button>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb._id}>
              <ChevronRight className="h-4 w-4 text-slate-300" />
              <button
                onClick={() => setCurrentFolderId(crumb._id)}
                className={`rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                  idx === breadcrumbs.length - 1
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                }`}
              >
                {crumb.name}
              </button>
            </React.Fragment>
          ))}
        </nav>
      )}

      {/* Toolbar: Search, Filter, Sort, View Toggle */}
      <div className="card flex flex-wrap items-center gap-3 p-3.5">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter files by name or tag..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
            >
              {TYPE_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => handleSortToggle(sortBy === 'createdAt' ? 'name' : 'createdAt')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            {sortBy === 'name' ? 'Name' : sortBy === 'size' ? 'Size' : 'Date'} ·{' '}
            {sortOrder === 'asc' ? 'Asc' : 'Desc'}
          </button>

          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              onClick={() => setViewMode('list')}
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === 'list' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
              }`}
              title="List view"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === 'grid' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
              }`}
              title="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>

          {(search || typeFilter !== 'all') && (
            <button onClick={clearSearch} className="text-xs font-medium text-brand-600 hover:text-brand-700">
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Folders Section */}
      {!starredOnly && folders.length > 0 && (
        <div>
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Folders ({folders.length})
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {folders.map((folder) => (
              <div
                key={folder._id}
                className="card group flex items-center justify-between gap-3 p-3.5 transition-all hover:border-brand-200 hover:shadow-soft"
              >
                <button
                  onClick={() => setCurrentFolderId(folder._id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${folder.color || '#2563eb'}18` }}
                  >
                    <Folder
                      className="h-5 w-5"
                      style={{ color: folder.color || '#2563eb', fill: `${folder.color || '#2563eb'}28` }}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                      {folder.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {folder.fileCount} file{folder.fileCount === 1 ? '' : 's'}
                      {folder.subfolderCount > 0 ? ` · ${folder.subfolderCount} sub` : ''}
                    </p>
                  </div>
                </button>

                {canWrite && (
                  <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      onClick={() => setFolderModalState({ open: true, folder })}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Edit folder"
                    >
                      <PencilLine className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget({ type: 'folder', item: folder })}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete folder"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Files Section */}
      <div>
        {!loading && files.length > 0 && (
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Files ({files.length})
          </p>
        )}

        {loading ? (
          <div className="card overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        ) : files.length === 0 ? (
          folders.length === 0 || search || typeFilter !== 'all' || starredOnly ? (
            <EmptyState
              icon={starredOnly ? Star : UploadCloud}
              title={
                starredOnly
                  ? 'No starred files yet'
                  : search || typeFilter !== 'all'
                  ? 'No matching files found'
                  : 'This folder is empty'
              }
              description={
                starredOnly
                  ? 'Click the star icon on any document to pin it here for fast access.'
                  : search || typeFilter !== 'all'
                  ? 'Try adjusting your search query or file type filter.'
                  : 'Upload PDF, DOCX, XLSX, PPTX, JPG, PNG, TXT, or ZIP files to get started.'
              }
              action={
                canWrite && !starredOnly && !search && typeFilter === 'all' ? (
                  <button onClick={() => setUploadOpen(true)} className="btn-primary">
                    <UploadCloud className="h-4 w-4" />
                    Upload First File
                  </button>
                ) : null
              }
            />
          ) : null
        ) : viewMode === 'grid' ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {files.map((file) => (
              <div
                key={file._id}
                className="card group flex flex-col justify-between p-4 transition-all hover:border-brand-200 hover:shadow-soft"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <FileTypeIcon extension={file.extension} size="md" />
                    <div className="flex items-center gap-1">
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        v{file.currentVersion}
                      </span>
                      {canWrite && (
                        <button
                          onClick={() => handleToggleStar(file)}
                          className={`rounded-md p-1 transition-colors ${
                            file.isStarred
                              ? 'text-amber-500'
                              : 'text-slate-300 hover:text-amber-500'
                          }`}
                          title={file.isStarred ? 'Unstar' : 'Star'}
                        >
                          <Star className={`h-4 w-4 ${file.isStarred ? 'fill-amber-400' : ''}`} />
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => setPreviewFile(file)}
                    className="mt-3 block w-full truncate text-left text-sm font-semibold text-slate-900 hover:text-brand-600"
                    title={file.displayName}
                  >
                    {file.displayName}
                  </button>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatBytes(file.sizeBytes)} · {formatDate(file.updatedAt)}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-slate-400">
                    By {file.uploadedBy?.name || 'Member'}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => setPreviewFile(file)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                      title="Preview"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() =>
                        downloadAuthenticatedFile(`/files/${file._id}/download`, file.displayName)
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Download"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setVersionFile(file)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                      title="Version History"
                    >
                      <History className="h-4 w-4" />
                    </button>
                    {canWrite && (
                      <button
                        onClick={() => setShareFile(file)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600"
                        title="Share"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {canWrite && (
                    <button
                      onClick={() => setDeleteTarget({ type: 'file', item: file })}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Move to Trash"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">
                      <button onClick={() => handleSortToggle('name')} className="inline-flex items-center gap-1 hover:text-slate-800">
                        File Name
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Version</th>
                    <th className="px-4 py-3">
                      <button onClick={() => handleSortToggle('size')} className="inline-flex items-center gap-1 hover:text-slate-800">
                        Size
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Uploaded By</th>
                    <th className="px-4 py-3">
                      <button onClick={() => handleSortToggle('createdAt')} className="inline-flex items-center gap-1 hover:text-slate-800">
                        Updated
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {files.map((file) => (
                    <tr key={file._id} className="group transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <FileTypeIcon extension={file.extension} size="sm" />
                          <div className="min-w-0">
                            <button
                              onClick={() => setPreviewFile(file)}
                              className="block max-w-[260px] truncate text-left font-semibold text-slate-900 hover:text-brand-600"
                            >
                              {file.displayName}
                            </button>
                            {file.tags?.length > 0 && (
                              <div className="mt-0.5 flex flex-wrap gap-1">
                                {file.tags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <FileTypeBadge extension={file.extension} />
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          onClick={() => setVersionFile(file)}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                        >
                          <History className="h-3 w-3" />
                          v{file.currentVersion}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                        {formatBytes(file.sizeBytes)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: file.uploadedBy?.avatarColor || '#2563eb' }}
                          >
                            {getInitials(file.uploadedBy?.name || 'U')}
                          </span>
                          <span className="max-w-[120px] truncate text-xs text-slate-600">
                            {file.uploadedBy?.name || 'Member'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {formatDate(file.updatedAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-0.5">
                          {canWrite && (
                            <button
                              onClick={() => handleToggleStar(file)}
                              className={`rounded-lg p-1.5 ${
                                file.isStarred
                                  ? 'text-amber-500'
                                  : 'text-slate-300 hover:text-amber-500'
                              }`}
                              title={file.isStarred ? 'Unstar' : 'Star'}
                            >
                              <Star className={`h-4 w-4 ${file.isStarred ? 'fill-amber-400' : ''}`} />
                            </button>
                          )}
                          <button
                            onClick={() => setPreviewFile(file)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                            title="Preview"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() =>
                              downloadAuthenticatedFile(
                                `/files/${file._id}/download`,
                                file.displayName
                              )
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="Download"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setVersionFile(file)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                            title="Versions"
                          >
                            <History className="h-4 w-4" />
                          </button>
                          {canWrite && (
                            <>
                              <button
                                onClick={() => setShareFile(file)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600"
                                title="Share"
                              >
                                <Share2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => setEditFile(file)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                title="Rename / Move"
                              >
                                <PencilLine className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget({ type: 'file', item: file })}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                title="Move to Trash"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        initialFolderId={currentFolderId}
        onUploaded={loadContents}
      />

      <NewFolderModal
        open={folderModalState.open}
        folder={folderModalState.folder}
        parentId={currentFolderId}
        onClose={() => setFolderModalState({ open: false, folder: null })}
        onSaved={loadContents}
      />

      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />

      <VersionHistoryModal
        file={versionFile}
        onClose={() => setVersionFile(null)}
        onUpdated={() => loadContents()}
      />

      <ShareModal file={shareFile} onClose={() => setShareFile(null)} />

      <RenameMoveModal
        file={editFile}
        onClose={() => setEditFile(null)}
        onSaved={loadContents}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        danger
        title={deleteTarget?.type === 'folder' ? 'Delete Folder?' : 'Move File to Trash?'}
        message={
          deleteTarget?.type === 'folder'
            ? `"${deleteTarget.item.name}" and its subfolders will be removed. All files inside will be moved safely to Trash.`
            : `"${deleteTarget?.item?.displayName}" will be moved to Trash and active share links will be revoked. You can restore it or permanently delete it later.`
        }
        confirmLabel={deleteTarget?.type === 'folder' ? 'Delete Folder' : 'Move to Trash'}
      />
    </div>
  );
}

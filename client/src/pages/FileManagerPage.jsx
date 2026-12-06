import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Folder as FolderIcon,
  FolderPlus,
  Upload,
  Share2,
  MoreVertical,
  Search,
  ArrowUpDown,
  LayoutGrid,
  List,
  RefreshCw,
  CheckSquare,
  Square,
  Download,
  Eye,
  Trash2,
  Pencil,
  ChevronRight,
  Lock,
  Globe,
  FolderInput,
  Archive,
} from 'lucide-react';
import { api, buildFileUrl, buildFolderZipUrl } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatBytes, formatDate } from '../utils/format.js';
import FileTypeIcon from '../components/Common/FileTypeIcon.jsx';
import ShareModal from '../components/Modals/ShareModal.jsx';
import PreviewModal from '../components/Modals/PreviewModal.jsx';
import ConfirmModal from '../components/Modals/ConfirmModal.jsx';

export default function FileManagerPage() {
  const { shortId: routeShortId } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const uploadInputRef = useRef(null);

  const activeShortId = routeShortId || user?.rootFolderShortId;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('list');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Modals & popovers
  const [shareTarget, setShareTarget] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [moveTarget, setMoveTarget] = useState(null);
  const [moveDestination, setMoveDestination] = useState('');
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);

  const fetchFolder = useCallback(
    async ({ silent = false } = {}) => {
      if (!activeShortId) return;
      if (!silent) setLoading(true);
      setError('');
      try {
        const res = await api.get(`/folders/${activeShortId}`);
        setData(res.data);
        if (!silent) setSelectedIds(new Set());
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to load folder');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [activeShortId]
  );

  useEffect(() => {
    if (!authLoading && activeShortId) {
      fetchFolder();
    }
  }, [authLoading, activeShortId, fetchFolder]);

  /**
   * Updates folder/file state in-place when edited via ShareModal so the modal never blinks or unmounts.
   */
  const handleShareUpdated = (type, updatedItem) => {
    setShareTarget({ type, item: updatedItem });
    setData((prev) => {
      if (!prev) return prev;
      if (type === 'folder') {
        if (prev.folder.id === updatedItem.id) {
          return { ...prev, folder: updatedItem };
        }
        return {
          ...prev,
          subfolders: prev.subfolders.map((sub) =>
            sub.id === updatedItem.id ? updatedItem : sub
          ),
        };
      }
      return {
        ...prev,
        files: prev.files.map((f) => (f.id === updatedItem.id ? updatedItem : f)),
      };
    });
  };

  const handleUpload = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || !activeShortId) return;
    setUploading(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));
      formData.append('folderShortId', activeShortId);
      await api.post('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        },
      });
      await fetchFolder({ silent: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      await api.post('/folders', {
        name: newFolderName.trim(),
        parentShortId: activeShortId,
      });
      setNewFolderName('');
      setNewFolderOpen(false);
      await fetchFolder({ silent: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create folder');
    }
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    try {
      if (renameTarget.type === 'folder') {
        await api.patch(`/folders/${renameTarget.item.id}`, { name: renameValue.trim() });
      } else {
        await api.patch(`/files/${renameTarget.item.id}`, { name: renameValue.trim() });
      }
      setRenameTarget(null);
      await fetchFolder({ silent: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Rename failed');
    }
  };

  const handleMoveSubmit = async (e) => {
    e.preventDefault();
    if (!moveTarget || !moveDestination.trim()) return;
    try {
      if (moveTarget.type === 'file') {
        await api.patch(`/files/${moveTarget.item.id}`, {
          targetFolderShortId: moveDestination.trim(),
        });
      } else {
        await api.patch(`/folders/${moveTarget.item.id}`, {
          parentShortId: moveDestination.trim(),
        });
      }
      setMoveTarget(null);
      setMoveDestination('');
      await fetchFolder({ silent: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Move failed');
    }
  };

  const executeConfirmedDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      if (confirmDelete.kind === 'single') {
        const endpoint =
          confirmDelete.type === 'folder'
            ? `/folders/${confirmDelete.item.id}`
            : `/files/${confirmDelete.item.id}`;
        await api.delete(endpoint);
        const shouldRedirect = Boolean(confirmDelete.redirectAfter);
        setConfirmDelete(null);
        if (shouldRedirect) {
          navigate('/myfiles');
          return;
        }
        await fetchFolder({ silent: true });
      } else if (confirmDelete.kind === 'bulk' && data) {
        const folderIds = data.subfolders.filter((f) => selectedIds.has(f.id)).map((f) => f.id);
        const fileIds = data.files.filter((f) => selectedIds.has(f.id)).map((f) => f.id);
        await Promise.all([
          ...folderIds.map((id) => api.delete(`/folders/${id}`)),
          ...fileIds.map((id) => api.delete(`/files/${id}`)),
        ]);
        setSelectedIds(new Set());
        setConfirmDelete(null);
        await fetchFolder({ silent: true });
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Delete failed');
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredSubfolders = useMemo(() => {
    const list = (data?.subfolders || []).filter((f) =>
      f.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return [...list].sort((a, b) =>
      sortBy === 'name'
        ? a.name.localeCompare(b.name)
        : new Date(b.createdAt) - new Date(a.createdAt)
    );
  }, [data, searchQuery, sortBy]);

  const filteredFiles = useMemo(() => {
    const list = (data?.files || []).filter((f) =>
      f.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'size') return b.size - a.size;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [data, searchQuery, sortBy]);

  const allVisibleIds = [
    ...filteredSubfolders.map((f) => f.id),
    ...filteredFiles.map((f) => f.id),
  ];

  const allSelected =
    allVisibleIds.length > 0 && allVisibleIds.every((id) => selectedIds.has(id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(allVisibleIds));
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-blue-500" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl bg-[#202c48] border border-rose-500/30 p-8 text-center">
        <p className="text-sm text-rose-300">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/myfiles')}
          className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Root Folder
        </button>
      </div>
    );
  }

  const folder = data?.folder;
  const totalItems = (data?.subfolders?.length || 0) + (data?.files?.length || 0);

  return (
    <div className="space-y-4">
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => handleUpload(e.target.files)}
      />

      {data?.breadcrumbs?.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          {data.breadcrumbs.map((crumb, idx) => (
            <div key={crumb.id} className="flex items-center gap-1.5">
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-500" />}
              <Link
                to={crumb.isRoot ? '/myfiles' : `/myfiles/${crumb.shortId}`}
                className={`hover:text-white transition-colors ${
                  idx === data.breadcrumbs.length - 1 ? 'text-white font-medium' : ''
                }`}
              >
                {crumb.name}
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Folder Header Card */}
      <div className="rounded-2xl bg-[#202c48] border border-slate-400/15 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400">
              <FolderIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white">{folder?.name}</h2>
                {folder?.hasPassword && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                    <Lock className="w-3 h-3" /> Protected
                  </span>
                )}
                {folder?.isPublic && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                    <Globe className="w-3 h-3" /> Public
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span>{formatDate(folder?.createdAt)}</span>
                <span>·</span>
                <span>
                  {totalItems} item{totalItems === 1 ? '' : 's'}
                </span>
                {folder?.isRoot && (
                  <span className="rounded bg-[#162036] px-2 py-0.5 text-[11px] text-slate-300 border border-slate-400/15">
                    root folder
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            {data?.files?.length > 0 && (
              <a
                href={buildFolderZipUrl(folder.shortId)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
              >
                <Archive className="w-3.5 h-3.5 text-slate-300" />
                Download ZIP
              </a>
            )}
            <button
              type="button"
              onClick={() => setShareTarget({ type: 'folder', item: folder })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-blue-400/40"
            >
              <Share2 className="w-3.5 h-3.5 text-blue-400" />
              Share
            </button>

            {!folder?.isRoot && (
              <>
                <button
                  type="button"
                  onClick={() => setHeaderMenuOpen((v) => !v)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white"
                  aria-label="Folder menu"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
                {headerMenuOpen && (
                  <div className="absolute right-0 top-11 z-30 w-44 rounded-xl bg-[#162036] border border-slate-400/20 p-1.5 shadow-2xl">
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        setRenameTarget({ type: 'folder', item: folder });
                        setRenameValue(folder.name);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-200 hover:bg-white/5"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Rename folder
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        setConfirmDelete({
                          kind: 'single',
                          type: 'folder',
                          item: folder,
                          redirectAfter: true,
                        });
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete folder
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#202c48] border border-slate-400/15 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={toggleSelectAll}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Select all items"
          >
            {allSelected ? (
              <CheckSquare className="w-4 h-4 text-blue-400" />
            ) : (
              <Square className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            disabled={uploading}
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? `Uploading ${uploadProgress}%` : 'Upload'}
          </button>

          <button
            type="button"
            onClick={() => setNewFolderOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#162036] border border-slate-400/20 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/5"
          >
            <FolderPlus className="w-3.5 h-3.5 text-slate-300" />
            New folder
          </button>

          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={() => setConfirmDelete({ kind: 'bulk', count: selectedIds.size })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/25"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete ({selectedIds.size})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="w-36 sm:w-44 rounded-lg bg-[#162036] border border-slate-400/20 pl-8 pr-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-[#162036] border border-slate-400/20 px-2 py-1 text-xs text-slate-300">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort items"
              className="bg-transparent text-xs text-slate-200 focus:outline-none"
            >
              <option value="newest" className="bg-[#162036]">Newest</option>
              <option value="name" className="bg-[#162036]">Name</option>
              <option value="size" className="bg-[#162036]">Size</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Toggle view mode"
          >
            {viewMode === 'list' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => fetchFolder({ silent: true })}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Refresh folder"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Folder Content Area */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleUpload(e.dataTransfer.files);
        }}
        className={`rounded-2xl border p-4 min-h-[300px] transition-colors ${
          isDragging
            ? 'border-blue-400 bg-blue-600/10'
            : 'border-slate-400/15 bg-[#1a243d]'
        }`}
      >
        {filteredSubfolders.length === 0 && filteredFiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#202c48] border border-slate-400/15 text-slate-400">
              <FolderIcon className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-white">This folder is empty</p>
            <p className="mt-1 text-xs text-slate-400">
              Upload files or create a subfolder to get started.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload files
              </button>
              <button
                type="button"
                onClick={() => setNewFolderOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#202c48] border border-slate-400/20 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                New folder
              </button>
            </div>
          </div>
        ) : viewMode === 'list' ? (
          <div className="divide-y divide-slate-400/10">
            {filteredSubfolders.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 px-2 rounded-lg hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleSelect(sub.id)}
                    className="text-slate-400 hover:text-white"
                  >
                    {selectedIds.has(sub.id) ? (
                      <CheckSquare className="w-4 h-4 text-blue-400" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                  <Link
                    to={`/myfiles/${sub.shortId}`}
                    className="flex items-center gap-3 min-w-0 flex-1"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                      <FolderIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-white">{sub.name}</p>
                        {sub.isPublic && (
                          <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                            Public
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Folder · {formatDate(sub.createdAt)}
                        {sub.hasPassword ? ' · Password protected' : ''}
                      </p>
                    </div>
                  </Link>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShareTarget({ type: 'folder', item: sub })}
                    title="Share & QR Code"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-blue-400"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenameTarget({ type: 'folder', item: sub });
                      setRenameValue(sub.name);
                    }}
                    title="Rename"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ kind: 'single', type: 'folder', item: sub })}
                    title="Delete"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {filteredFiles.map((file) => (
              <div
                key={file.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 px-2 rounded-lg hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleSelect(file.id)}
                    className="text-slate-400 hover:text-white"
                  >
                    {selectedIds.has(file.id) ? (
                      <CheckSquare className="w-4 h-4 text-blue-400" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTarget(file)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#202c48] border border-slate-400/15">
                      <FileTypeIcon mimeType={file.mimeType} fileName={file.name} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-white">{file.name}</p>
                        {file.isPublic && (
                          <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                            Public
                          </span>
                        )}
                        {file.hasPassword && (
                          <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                            Protected
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {formatBytes(file.size)} · {file.downloads} download
                        {file.downloads === 1 ? '' : 's'} · {formatDate(file.createdAt)}
                      </p>
                    </div>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShareTarget({ type: 'file', item: file })}
                    title="Share & QR Code"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-blue-400"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTarget(file)}
                    title="Preview"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <a
                    href={buildFileUrl(file.id, 'download')}
                    title="Download"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-blue-400"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setRenameTarget({ type: 'file', item: file });
                      setRenameValue(file.name);
                    }}
                    title="Rename"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoveTarget({ type: 'file', item: file });
                      setMoveDestination(user?.rootFolderShortId || '');
                    }}
                    title="Move to folder"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <FolderInput className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ kind: 'single', type: 'file', item: file })}
                    title="Delete"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSubfolders.map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl bg-[#202c48] border border-slate-400/15 p-4 flex flex-col justify-between gap-3"
              >
                <Link to={`/myfiles/${sub.shortId}`} className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                    <FolderIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{sub.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {sub.isPublic ? 'Public Folder' : 'Private Folder'}
                    </p>
                  </div>
                </Link>
                <div className="flex items-center justify-end gap-1 border-t border-slate-400/10 pt-2">
                  <button
                    type="button"
                    onClick={() => setShareTarget({ type: 'folder', item: sub })}
                    title="Share & QR Code"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-blue-400"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ kind: 'single', type: 'folder', item: sub })}
                    title="Delete"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {filteredFiles.map((file) => (
              <div
                key={file.id}
                className="rounded-xl bg-[#202c48] border border-slate-400/15 p-4 flex flex-col justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => setPreviewTarget(file)}
                  className="flex items-center gap-3 text-left"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#162036] border border-slate-400/15">
                    <FileTypeIcon mimeType={file.mimeType} fileName={file.name} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{file.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {formatBytes(file.size)} · {file.isPublic ? 'Public' : 'Private'}
                    </p>
                  </div>
                </button>
                <div className="flex items-center justify-end gap-1 border-t border-slate-400/10 pt-2">
                  <button
                    type="button"
                    onClick={() => setShareTarget({ type: 'file', item: file })}
                    title="Share & QR Code"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-blue-400"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTarget(file)}
                    title="Preview"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-white"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <a
                    href={buildFileUrl(file.id, 'download')}
                    title="Download"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-blue-400"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ kind: 'single', type: 'file', item: file })}
                    title="Delete"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New Folder Dialog */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleCreateFolder}
            className="w-full max-w-sm rounded-2xl bg-[#202c48] border border-slate-400/20 p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-white">Create New Folder</h3>
            <input
              type="text"
              autoFocus
              required
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name"
              className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Dialog */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="w-full max-w-sm rounded-2xl bg-[#202c48] border border-slate-400/20 p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-white">
              Rename {renameTarget.type === 'folder' ? 'Folder' : 'File'}
            </h3>
            <input
              type="text"
              autoFocus
              required
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move File Dialog */}
      {moveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleMoveSubmit}
            className="w-full max-w-sm rounded-2xl bg-[#202c48] border border-slate-400/20 p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-white">Move File to Folder</h3>
            <p className="text-xs text-slate-400">
              Select a subfolder or enter a folder ID (e.g., your root folder{' '}
              <code className="text-blue-300">{user?.rootFolderShortId}</code>).
            </p>
            <select
              value={moveDestination}
              onChange={(e) => setMoveDestination(e.target.value)}
              className="w-full rounded-lg bg-[#162036] border border-slate-400/20 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
            >
              {user?.rootFolderShortId && (
                <option value={user.rootFolderShortId}>root ({user.rootFolderShortId})</option>
              )}
              {(data?.subfolders || []).map((sub) => (
                <option key={sub.id} value={sub.shortId}>
                  {sub.name} ({sub.shortId})
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Move
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Share Modal (Folders & Files, zero blink) */}
      {shareTarget && (
        <ShareModal
          target={shareTarget}
          onClose={() => setShareTarget(null)}
          onUpdated={handleShareUpdated}
        />
      )}

      {/* Preview Modal */}
      {previewTarget && (
        <PreviewModal file={previewTarget} onClose={() => setPreviewTarget(null)} />
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(confirmDelete)}
        title={
          confirmDelete?.kind === 'bulk'
            ? `Delete ${confirmDelete.count} selected item${confirmDelete.count === 1 ? '' : 's'}?`
            : `Delete ${confirmDelete?.type === 'folder' ? 'Folder' : 'File'}?`
        }
        message={
          confirmDelete?.kind === 'bulk'
            ? 'All selected files and folders (including any files inside them) will be permanently deleted.'
            : confirmDelete?.type === 'folder'
            ? `"${confirmDelete?.item?.name}" and all files inside it will be permanently deleted.`
            : `"${confirmDelete?.item?.name}" will be permanently deleted.`
        }
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeConfirmedDelete}
      />
    </div>
  );
}

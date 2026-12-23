import { useState, useEffect } from 'react';
import api from '../../services/api';

export default function AdminCategories({ onStatsChange }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // New category state
  const [newName, setNewName] = useState('');
  const [newIsActive, setNewIsActive] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // Rename / Edit state
  const [editingCategory, setEditingCategory] = useState(null);
  const [editName, setEditName] = useState('');
  const [updating, setUpdating] = useState(false);

  // Filtering & search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Deactivate/toggle action state
  const [togglingId, setTogglingId] = useState(null);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      setError(null);
      // Fetch all categories including inactive
      const res = await api.get('/admin/categories?all=true');
      const data = res.data.categories || res.data || [];
      setCategories(data);
      if (onStatsChange) {
        onStatsChange();
      }
    } catch (err) {
      console.error('Fetch categories error:', err);
      setError(err.response?.data?.message || 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newName.trim()) {
      setError('Category name cannot be empty');
      return;
    }

    try {
      setCreating(true);
      setError(null);
      const res = await api.post('/admin/categories', {
        name: newName.trim(),
        isActive: newIsActive,
      });

      setSuccessMsg(`Category "${res.data.category?.name || newName}" created successfully!`);
      setNewName('');
      setNewIsActive(true);
      setShowAddModal(false);
      fetchCategories();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      console.error('Create category error:', err);
      setError(err.response?.data?.message || 'Failed to create category');
    } finally {
      setCreating(false);
    }
  };

  const handleStartRename = (category) => {
    setEditingCategory(category);
    setEditName(category.name);
    setError(null);
  };

  const handleSaveRename = async (e) => {
    e.preventDefault();
    if (!editName.trim()) {
      setError('Category name cannot be empty');
      return;
    }

    try {
      setUpdating(true);
      setError(null);
      await api.patch(`/admin/categories/${editingCategory._id}`, {
        name: editName.trim(),
      });

      setSuccessMsg(`Category renamed to "${editName.trim()}" successfully!`);
      setEditingCategory(null);
      fetchCategories();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      console.error('Rename category error:', err);
      setError(err.response?.data?.message || 'Failed to rename category');
    } finally {
      setUpdating(false);
    }
  };

  const handleToggleStatus = async (category) => {
    try {
      setTogglingId(category._id);
      setError(null);
      const nextStatus = !category.isActive;
      await api.patch(`/admin/categories/${category._id}/status`, {
        isActive: nextStatus,
      });

      setSuccessMsg(
        `Category "${category.name}" has been ${nextStatus ? 'reactivated' : 'deactivated'}!`
      );
      fetchCategories();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      console.error('Toggle status error:', err);
      setError(err.response?.data?.message || 'Failed to update category status');
    } finally {
      setTogglingId(null);
    }
  };

  // Filter categories
  const filteredCategories = categories.filter((cat) => {
    const matchesSearch = cat.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'active'
        ? cat.isActive
        : !cat.isActive;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner / Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-base-100 p-5 rounded-2xl border border-base-300 shadow-sm">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <span>Category Management</span>
            <span className="badge badge-primary badge-sm font-semibold">
              {categories.length} Total
            </span>
          </h2>
          <p className="text-xs text-base-content/70 mt-1">
            Create new event categories, rename existing ones, or toggle their active availability across the platform.
          </p>
        </div>
        <button
          onClick={() => {
            setShowAddModal(true);
            setError(null);
          }}
          className="btn btn-primary btn-sm flex items-center gap-1.5 self-start sm:self-center"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Add Category</span>
        </button>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="alert alert-success shadow-sm py-2 px-4 text-xs font-medium text-white flex items-center justify-between animate-in fade-in">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)} className="btn btn-ghost btn-xs text-white">✕</button>
        </div>
      )}

      {error && (
        <div className="alert alert-error shadow-sm py-2 px-4 text-xs font-medium text-white flex items-center justify-between animate-in fade-in">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="btn btn-ghost btn-xs text-white">✕</button>
        </div>
      )}

      {/* Filters & Search Row */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder="Search categories by name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input input-sm input-bordered w-full pl-9"
          />
          <svg
            className="w-4 h-4 absolute left-3 top-2.5 text-base-content/50"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-base-content/70 hidden sm:inline">Status:</span>
          <div className="join">
            <button
              onClick={() => setStatusFilter('all')}
              className={`join-item btn btn-xs ${statusFilter === 'all' ? 'btn-active btn-neutral' : 'btn-ghost'}`}
            >
              All ({categories.length})
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`join-item btn btn-xs ${statusFilter === 'active' ? 'btn-active btn-neutral' : 'btn-ghost'}`}
            >
              Active ({categories.filter((c) => c.isActive).length})
            </button>
            <button
              onClick={() => setStatusFilter('inactive')}
              className={`join-item btn btn-xs ${statusFilter === 'inactive' ? 'btn-active btn-neutral' : 'btn-ghost'}`}
            >
              Inactive ({categories.filter((c) => !c.isActive).length})
            </button>
          </div>
        </div>
      </div>

      {/* Categories Table / List */}
      <div className="card bg-base-100 border border-base-300 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <span className="loading loading-spinner loading-md text-primary"></span>
            <p className="text-xs text-base-content/60 mt-2">Loading categories...</p>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mx-auto text-base-content/40">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
            </div>
            <h3 className="font-semibold text-sm">No categories found</h3>
            <p className="text-xs text-base-content/60 max-w-sm mx-auto">
              {searchQuery || statusFilter !== 'all'
                ? 'Try adjusting your search query or status filter.'
                : 'No categories exist in the database yet. Click "Add Category" above to create one.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-zebra table-sm w-full">
              <thead>
                <tr className="bg-base-200/60 text-xs">
                  <th>Category Name</th>
                  <th>Availability</th>
                  <th>Created Date</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCategories.map((category) => (
                  <tr key={category._id} className="hover">
                    <td className="font-semibold text-sm">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-primary/40"></span>
                        <span>{category.name}</span>
                      </div>
                    </td>
                    <td>
                      {category.isActive ? (
                        <span className="badge badge-success text-white badge-xs gap-1 font-medium">
                          Active
                        </span>
                      ) : (
                        <span className="badge badge-ghost text-base-content/60 badge-xs gap-1 font-medium">
                          Deactivated
                        </span>
                      )}
                    </td>
                    <td className="text-xs text-base-content/70">
                      {category.createdAt
                        ? new Date(category.createdAt).toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Rename Button */}
                        <button
                          onClick={() => handleStartRename(category)}
                          className="btn btn-ghost btn-xs border border-base-300 font-medium hover:border-primary"
                          title="Rename category"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                          <span>Rename</span>
                        </button>

                        {/* Deactivate / Reactivate Toggle Button */}
                        <button
                          onClick={() => handleToggleStatus(category)}
                          disabled={togglingId === category._id}
                          className={`btn btn-xs font-medium ${
                            category.isActive
                              ? 'btn-outline btn-warning hover:btn-warning'
                              : 'btn-outline btn-success hover:btn-success'
                          }`}
                        >
                          {togglingId === category._id ? (
                            <span className="loading loading-spinner loading-xs"></span>
                          ) : category.isActive ? (
                            'Deactivate'
                          ) : (
                            'Reactivate'
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Category Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card bg-base-100 border border-base-300 shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-150">
            <div className="card-body p-6">
              <div className="flex items-center justify-between border-b border-base-300 pb-3">
                <h3 className="font-bold text-lg">Add New Category</h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn btn-ghost btn-circle btn-xs"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateCategory} className="space-y-4 mt-2">
                <div className="form-control">
                  <label className="label">
                    <span className="label-text font-medium text-xs">Category Name</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Technology, Music Festival, Business"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="input input-sm input-bordered w-full"
                    autoFocus
                  />
                  <label className="label">
                    <span className="label-text-alt text-base-content/60 text-[11px]">
                      Must be unique across all categories.
                    </span>
                  </label>
                </div>

                <div className="form-control bg-base-200/50 p-3 rounded-lg border border-base-300/60">
                  <label className="cursor-pointer flex items-center justify-between">
                    <div>
                      <span className="label-text font-semibold text-xs">Active by Default</span>
                      <p className="text-[11px] text-base-content/60">
                        Allow organizers to immediately assign this category to events.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={newIsActive}
                      onChange={(e) => setNewIsActive(e.target.checked)}
                      className="checkbox checkbox-primary checkbox-sm"
                    />
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-base-300">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="btn btn-ghost btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating || !newName.trim()}
                    className="btn btn-primary btn-sm"
                  >
                    {creating ? <span className="loading loading-spinner loading-xs"></span> : 'Create Category'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Rename Category Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="card bg-base-100 border border-base-300 shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-150">
            <div className="card-body p-6">
              <div className="flex items-center justify-between border-b border-base-300 pb-3">
                <h3 className="font-bold text-lg">Rename Category</h3>
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="btn btn-ghost btn-circle btn-xs"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveRename} className="space-y-4 mt-2">
                <div className="form-control">
                  <label className="label">
                    <span className="label-text font-medium text-xs">Category Name</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="input input-sm input-bordered w-full font-semibold"
                    autoFocus
                  />
                  <label className="label">
                    <span className="label-text-alt text-base-content/60 text-[11px]">
                      Renaming applies platform-wide to all associated events and organizers.
                    </span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-base-300">
                  <button
                    type="button"
                    onClick={() => setEditingCategory(null)}
                    className="btn btn-ghost btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updating || !editName.trim()}
                    className="btn btn-primary btn-sm"
                  >
                    {updating ? <span className="loading loading-spinner loading-xs"></span> : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


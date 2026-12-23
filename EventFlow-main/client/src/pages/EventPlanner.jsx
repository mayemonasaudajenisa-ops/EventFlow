import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { toImageUrl, coverSrc } from '../utils/media';

const EVENT_TYPES = ['Wedding', 'Birthday', 'Corporate', 'Other'];
const EXPENSE_CATEGORIES = ['Venue', 'Catering', 'Decoration', 'Photography', 'Transportation', 'Entertainment', 'Other'];
const TASK_CATEGORIES = ['Venue', 'Catering', 'Decoration', 'Photography', 'Entertainment', 'Transportation', 'Admin', 'Other'];

const defaultPlanForm = { title: '', eventDate: '', eventType: 'Wedding', guestCount: '', totalBudget: '' };
const defaultExpenseForm = { category: 'Venue', description: '', amount: '', paid: false, paymentDate: '', notes: '' };
const defaultTaskForm = { task: '', category: 'Admin', dueDate: '' };

export default function EventPlanner() {
  const { user } = useAuth();

  // Plans list
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState('');

  // Selected plan detail
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Create/edit modal
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planForm, setPlanForm] = useState(defaultPlanForm);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planSaving, setPlanSaving] = useState(false);
  const [planError, setPlanError] = useState('');
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [removeCoverImage, setRemoveCoverImage] = useState(false);

  // Expense form
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expenseForm, setExpenseForm] = useState(defaultExpenseForm);
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [removeReceipt, setRemoveReceipt] = useState(false);
  const [addedExpenseBanner, setAddedExpenseBanner] = useState(null);
  const [downloadingVoucherId, setDownloadingVoucherId] = useState(null);
  const [voucherError, setVoucherError] = useState('');

  // Task form
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskForm, setTaskForm] = useState(defaultTaskForm);
  const [taskSaving, setTaskSaving] = useState(false);

  // ───── Fetch Plans ─────
  const fetchPlans = async () => {
    setPlansLoading(true);
    setPlansError('');
    try {
      const res = await api.get('/planner');
      setPlans(res.data.data || []);
    } catch (err) {
      setPlansError(err.response?.data?.message || 'Failed to load plans');
    } finally {
      setPlansLoading(false);
    }
  };

  useEffect(() => { fetchPlans(); }, []);

  // ───── Fetch Single Plan Detail ─────
  const fetchPlanDetail = async (id) => {
    setDetailLoading(true);
    try {
      const res = await api.get(`/planner/${id}`);
      setSelectedPlan(res.data.data);
    } catch {
      // keep existing
    } finally {
      setDetailLoading(false);
    }
  };

  // ───── Create / Edit Plan ─────
  const openCreateModal = () => {
    setEditingPlan(null);
    setPlanForm(defaultPlanForm);
    setCoverFile(null);
    setCoverPreview('');
    setRemoveCoverImage(false);
    setPlanError('');
    setShowPlanModal(true);
  };

  const openEditModal = (plan) => {
    setEditingPlan(plan);
    setPlanForm({
      title: plan.title,
      eventDate: plan.eventDate ? plan.eventDate.substring(0, 10) : '',
      eventType: plan.eventType,
      guestCount: plan.guestCount,
      totalBudget: plan.totalBudget,
    });
    setCoverFile(null);
    setCoverPreview(plan.coverImage ? toImageUrl(plan.coverImage) : '');
    setRemoveCoverImage(false);
    setPlanError('');
    setShowPlanModal(true);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    setPlanSaving(true);
    setPlanError('');
    try {
      const fd = new FormData();
      fd.append('title', planForm.title);
      if (planForm.eventDate) fd.append('eventDate', planForm.eventDate);
      fd.append('eventType', planForm.eventType);
      fd.append('guestCount', planForm.guestCount || 0);
      fd.append('totalBudget', planForm.totalBudget || 0);
      if (coverFile) fd.append('coverImage', coverFile);
      if (removeCoverImage) fd.append('removeCoverImage', 'true');

      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      if (editingPlan) {
        const res = await api.put(`/planner/${editingPlan._id}`, fd, config);
        setPlans(plans.map(p => p._id === editingPlan._id ? res.data.data : p));
        if (selectedPlan?._id === editingPlan._id) setSelectedPlan(res.data.data);
      } else {
        const res = await api.post('/planner', fd, config);
        setPlans([res.data.data, ...plans]);
      }
      setShowPlanModal(false);
    } catch (err) {
      setPlanError(err.response?.data?.message || 'Failed to save plan');
    } finally {
      setPlanSaving(false);
    }
  };

  const handleDeletePlan = async (id) => {
    if (!confirm('Delete this plan? This cannot be undone.')) return;
    try {
      await api.delete(`/planner/${id}`);
      setPlans(plans.filter(p => p._id !== id));
      if (selectedPlan?._id === id) setSelectedPlan(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete plan');
    }
  };

  const applyUpdatedPlan = async (res, planId) => {
    if (res?.data?.data?._id && Array.isArray(res.data.data.checklist)) {
      setSelectedPlan(res.data.data);
      setPlans(prev => prev.map(p => p._id === res.data.data._id ? res.data.data : p));
      return;
    }
    const fresh = await api.get(`/planner/${planId}`);
    if (fresh.data?.data) {
      setSelectedPlan(fresh.data.data);
      setPlans(prev => prev.map(p => p._id === fresh.data.data._id ? fresh.data.data : p));
    }
  };

  // ───── Expenses ─────
  const handleSaveExpense = async (e) => {
    e.preventDefault();
    setExpenseSaving(true);
    const isNewExpense = !editingExpense;
    try {
      const fd = new FormData();
      fd.append('category', expenseForm.category);
      fd.append('description', expenseForm.description);
      fd.append('amount', expenseForm.amount || 0);
      fd.append('paid', String(Boolean(expenseForm.paid)));
      if (expenseForm.paymentDate) fd.append('paymentDate', expenseForm.paymentDate);
      if (expenseForm.notes !== undefined) fd.append('notes', expenseForm.notes);
      if (receiptFile) fd.append('receipt', receiptFile);
      if (removeReceipt) fd.append('removeReceipt', 'true');

      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      let res;
      if (editingExpense) {
        res = await api.put(`/planner/${selectedPlan._id}/expenses/${editingExpense._id}`, fd, config);
      } else {
        res = await api.post(`/planner/${selectedPlan._id}/expenses`, fd, config);
      }
      await applyUpdatedPlan(res, selectedPlan._id);
      if (isNewExpense) {
        const updatedExpenses = res?.data?.data?.expenses || [];
        const newest = updatedExpenses[updatedExpenses.length - 1];
        if (newest?._id) {
          setAddedExpenseBanner({ expId: newest._id, category: newest.category || expenseForm.category });
        }
      }
      setExpenseForm(defaultExpenseForm);
      setEditingExpense(null);
      setReceiptFile(null);
      setReceiptPreview('');
      setRemoveReceipt(false);
      setShowExpenseForm(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save expense');
    } finally {
      setExpenseSaving(false);
    }
  };

  const handleRemoveUploadedCover = async (plan) => {
    if (!plan?._id || !plan?.coverImage) return;
    try {
      const fd = new FormData();
      fd.append('removeCoverImage', 'true');
      const res = await api.put(`/planner/${plan._id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.data) {
        setSelectedPlan(res.data.data);
        setPlans(prev => prev.map(p => p._id === res.data.data._id ? res.data.data : p));
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove cover image');
    }
  };

  const downloadVoucher = async (planId, expId) => {
    setVoucherError('');
    setDownloadingVoucherId(expId);
    try {
      const res = await api.get(`/planner/${planId}/expenses/${expId}/voucher`, { responseType: 'blob' });
      const voucherNumber = `EV-${String(expId).slice(-6).toUpperCase()}`;
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `voucher-${voucherNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setVoucherError(err.response?.data?.message || 'Failed to download expense voucher PDF');
    } finally {
      setDownloadingVoucherId(null);
    }
  };

  const handleDeleteExpense = async (expId) => {
    try {
      const res = await api.delete(`/planner/${selectedPlan._id}/expenses/${expId}`);
      await applyUpdatedPlan(res, selectedPlan._id);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete expense');
    }
  };

  // ───── Checklist ─────
  const handleSaveTask = async (e) => {
    e.preventDefault();
    setTaskSaving(true);
    try {
      const res = await api.post(`/planner/${selectedPlan._id}/checklist`, taskForm);
      await applyUpdatedPlan(res, selectedPlan._id);
      setTaskForm(defaultTaskForm);
      setShowTaskForm(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add task');
    } finally {
      setTaskSaving(false);
    }
  };

  const handleToggleTask = async (itemId, isCompleted) => {
    try {
      const res = await api.put(`/planner/${selectedPlan._id}/checklist/${itemId}`, { isCompleted: !isCompleted });
      await applyUpdatedPlan(res, selectedPlan._id);
    } catch { /* ignore */ }
  };

  const handleDeleteTask = async (itemId) => {
    try {
      const res = await api.delete(`/planner/${selectedPlan._id}/checklist/${itemId}`);
      await applyUpdatedPlan(res, selectedPlan._id);
    } catch { /* ignore */ }
  };

  // ───── Computed stats ─────
  const totalExpenses = (plan) => (plan?.expenses || []).filter(Boolean).reduce((s, e) => s + Number(e?.amount || 0), 0);
  const totalPaidExpenses = (plan) => (plan?.expenses || []).filter(e => e && e.paid).reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalUnpaidExpenses = (plan) => (plan?.expenses || []).filter(e => e && !e.paid).reduce((s, e) => s + Number(e.amount || 0), 0);
  const spentPercent = (plan) => plan?.totalBudget > 0 ? Math.min(100, Math.round((totalExpenses(plan) / plan.totalBudget) * 100)) : 0;
  const tasksTotal = (plan) => (plan?.checklist || []).filter(Boolean).length;
  const tasksDone = (plan) => (plan?.checklist || []).filter(t => Boolean(t?.isCompleted)).length;
  const completionPct = (plan) => tasksTotal(plan) > 0 ? Math.round((tasksDone(plan) / tasksTotal(plan)) * 100) : 0;
  const currentUserId = String(user?._id || user?.id || '');
  const isAdmin = user?.role === 'admin';
  const isBookingLinked = (plan) => Boolean(plan?.booking);
  const isReadOnlyPlan = (plan) =>
    isBookingLinked(plan) && !isAdmin && String(plan?.organizer?._id || plan?.organizer || '') !== currentUserId;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Event Planner</h1>
          <p className="text-base-content/60 text-sm mt-1">Manage your event budgets, expenses and checklists</p>
        </div>
        <button className="btn btn-primary" onClick={openCreateModal}>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New Plan
        </button>
      </div>

      {/* Error */}
      {plansError && <div className="alert alert-error"><span>{plansError}</span></div>}

      {/* Loading */}
      {plansLoading ? (
        <div className="flex justify-center py-16"><span className="loading loading-spinner loading-lg text-primary" /></div>
      ) : plans.length === 0 ? (
        <div className="card bg-base-100 border border-base-300 shadow-sm">
          <div className="card-body items-center text-center py-16">
            <div className="text-5xl mb-4">📋</div>
            <h2 className="card-title">No Plans Yet</h2>
            <p className="text-base-content/60">Create your first event plan to get started.</p>
            <button className="btn btn-primary mt-4" onClick={openCreateModal}>Create Plan</button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {plans.map(plan => (
            <div key={plan._id} className={`card bg-base-100 border shadow-sm cursor-pointer transition hover:shadow-md overflow-hidden ${selectedPlan?._id === plan._id ? 'border-primary' : 'border-base-300'}`}
              onClick={() => { setAddedExpenseBanner(null); setVoucherError(''); setSelectedPlan(plan); fetchPlanDetail(plan._id); }}>
              <figure className="h-32 w-full">
                <img src={coverSrc(plan)} alt={plan.title} className="w-full h-full object-cover" />
              </figure>
              <div className="card-body">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="card-title text-base">{plan.title}</h2>
                    <div className="flex flex-wrap gap-1 mt-1">
                      <span className="badge badge-outline badge-sm">{plan.eventType}</span>
                      {isBookingLinked(plan) && (
                        <span className={`badge badge-sm ${isReadOnlyPlan(plan) ? 'badge-info' : 'badge-secondary'}`}>
                          {isReadOnlyPlan(plan) ? 'Shared (Read-Only)' : 'Booked Event'}
                        </span>
                      )}
                    </div>
                  </div>
                  {!isReadOnlyPlan(plan) && (
                    <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                      <button className="btn btn-ghost btn-xs" onClick={() => openEditModal(plan)} title="Edit">✏️</button>
                      <button className="btn btn-ghost btn-xs text-error" onClick={() => handleDeletePlan(plan._id)} title="Delete">🗑️</button>
                    </div>
                  )}
                </div>
                <div className="text-sm text-base-content/60 space-y-1 mt-2">
                  <div>📅 {plan.eventDate ? new Date(plan.eventDate).toLocaleDateString() : '—'}</div>
                  <div>👥 {plan.guestCount || 0} guests</div>
                  <div>💰 Budget: ৳{Number(plan.totalBudget || 0).toLocaleString()}</div>
                </div>
                <div className="mt-3">
                  <div className="flex justify-between text-xs mb-1">
                    <span>Budget used</span>
                    <span>{spentPercent(plan)}%</span>
                  </div>
                  <progress className={`progress w-full ${spentPercent(plan) >= 90 ? 'progress-error' : spentPercent(plan) >= 70 ? 'progress-warning' : 'progress-primary'}`}
                    value={spentPercent(plan)} max="100" />
                  <div className="text-xs text-base-content/50 mt-1">৳{totalExpenses(plan).toLocaleString()} / ৳{Number(plan.totalBudget || 0).toLocaleString()}</div>
                </div>
                <div className="flex gap-2 mt-2">
                  <span className="badge badge-sm badge-ghost">{tasksDone(plan)}/{tasksTotal(plan)} tasks</span>
                  {completionPct(plan) === 100 && <span className="badge badge-sm badge-success">Complete!</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Plan Detail View */}
      {selectedPlan && (
        <div className="card bg-base-100 border border-base-300 shadow-sm overflow-hidden">
          <figure className="relative h-44 w-full">
            <img src={coverSrc(selectedPlan)} alt={selectedPlan.title} className="w-full h-full object-cover" />
            <div className="absolute top-3 left-3 flex items-center gap-2">
              {!selectedPlan.coverImage && (
                <span className="badge badge-neutral badge-sm opacity-90">Auto cover</span>
              )}
              {isReadOnlyPlan(selectedPlan) && (
                <span className="badge badge-info badge-sm">Shared Booking Plan (Read-Only)</span>
              )}
            </div>
            {!isReadOnlyPlan(selectedPlan) && (
              <div className="absolute top-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  className="btn btn-xs bg-base-100/90 hover:bg-base-100"
                  onClick={() => openEditModal(selectedPlan)}
                >
                  {selectedPlan.coverImage ? 'Change cover' : 'Add cover'}
                </button>
                {selectedPlan.coverImage && (
                  <button
                    type="button"
                    className="btn btn-xs btn-error text-white"
                    onClick={() => handleRemoveUploadedCover(selectedPlan)}
                  >
                    Remove
                  </button>
                )}
              </div>
            )}
          </figure>
          <div className="card-body">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-xl font-bold flex items-center gap-2">
                {selectedPlan.title}
                <span className="badge badge-primary">{selectedPlan.eventType}</span>
              </h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedPlan(null)}>✕ Close</button>
            </div>

            {detailLoading ? (
              <div className="flex justify-center py-8"><span className="loading loading-spinner loading-md text-primary" /></div>
            ) : (
              <div className="mt-4 space-y-8">
                {/* Summary Stats */}
                <div className="stats stats-vertical sm:stats-horizontal w-full shadow border border-base-300">
                  <div className="stat">
                    <div className="stat-title">Total Expenses</div>
                    <div className="stat-value text-lg text-error">৳{totalExpenses(selectedPlan).toLocaleString()}</div>
                    <div className="stat-desc">Paid: ৳{totalPaidExpenses(selectedPlan).toLocaleString()} · Unpaid: ৳{totalUnpaidExpenses(selectedPlan).toLocaleString()}</div>
                  </div>
                  <div className="stat">
                    <div className="stat-title">Remaining Budget</div>
                    <div className={`stat-value text-lg ${(selectedPlan.totalBudget - totalExpenses(selectedPlan)) < 0 ? 'text-error' : 'text-success'}`}>
                      ৳{(Number(selectedPlan.totalBudget || 0) - totalExpenses(selectedPlan)).toLocaleString()}
                    </div>
                  </div>
                  <div className="stat">
                    <div className="stat-title">Tasks Done</div>
                    <div className="stat-value text-lg">{tasksDone(selectedPlan)}/{tasksTotal(selectedPlan)}</div>
                    <div className="stat-desc">{completionPct(selectedPlan)}% complete</div>
                  </div>
                </div>

                {/* Booking Payment Summary (kept strictly separate from event expenses) */}
                {selectedPlan.booking && typeof selectedPlan.booking === 'object' && (
                  <div className="card bg-base-200 border border-base-300 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <h3 className="font-bold text-sm">💳 Booking Payment Summary</h3>
                      <span className="badge badge-sm badge-outline">Separate from event expenses</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                      <div className="bg-base-100 rounded-lg p-3 border border-base-300">
                        <div className="text-xs text-base-content/60">Total Booking Amount</div>
                        <div className="font-bold text-base">৳{Number(selectedPlan.booking.totalAmount || 0).toLocaleString()}</div>
                        <div className="text-xs mt-1"><span className="badge badge-xs badge-primary">{selectedPlan.booking.status || 'Confirmed'}</span></div>
                      </div>
                      <div className="bg-base-100 rounded-lg p-3 border border-base-300">
                        <div className="text-xs text-base-content/60">30% Advance Payment</div>
                        <div className="font-bold text-base">৳{Number(selectedPlan.booking.advanceAmount || 0).toLocaleString()}</div>
                        <div className="text-xs mt-1">
                          <span className={`badge badge-xs ${selectedPlan.booking.payment?.paymentStatus === 'Advance Paid' || selectedPlan.booking.payment?.paymentStatus === 'Fully Paid' ? 'badge-success' : 'badge-warning'}`}>
                            {selectedPlan.booking.payment?.paymentStatus === 'Advance Paid' || selectedPlan.booking.payment?.paymentStatus === 'Fully Paid' ? 'Paid' : 'Unpaid'}
                          </span>
                        </div>
                      </div>
                      <div className="bg-base-100 rounded-lg p-3 border border-base-300">
                        <div className="text-xs text-base-content/60">Remaining 70% Payment</div>
                        <div className="font-bold text-base">৳{Number(selectedPlan.booking.remainingAmount || 0).toLocaleString()}</div>
                        <div className="text-xs mt-1">
                          <span className={`badge badge-xs ${selectedPlan.booking.payment?.paymentStatus === 'Fully Paid' ? 'badge-success' : 'badge-warning'}`}>
                            {selectedPlan.booking.payment?.paymentStatus === 'Fully Paid' ? 'Paid' : 'Pending'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Over-budget warning */}
                {Number(selectedPlan.totalBudget || 0) > 0 && totalExpenses(selectedPlan) > Number(selectedPlan.totalBudget || 0) && (
                  <div className="alert alert-error text-sm py-2">
                    <span>
                      ⚠️ Over budget by <strong>৳{(totalExpenses(selectedPlan) - Number(selectedPlan.totalBudget || 0)).toLocaleString()}</strong>. Review your expenses or adjust the plan budget.
                    </span>
                  </div>
                )}

                {/* Budget Tracker */}
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-bold">💰 Budget Tracker</h3>
                    {!isReadOnlyPlan(selectedPlan) && (
                      <button className="btn btn-sm btn-primary" onClick={() => { setShowExpenseForm(true); setEditingExpense(null); setExpenseForm(defaultExpenseForm); setReceiptFile(null); setReceiptPreview(''); setRemoveReceipt(false); }}>+ Add Expense</button>
                    )}
                  </div>

                  {addedExpenseBanner && (
                    <div className="alert alert-success mb-3 py-2 text-sm flex items-center justify-between">
                      <span>Expense added: <strong>{addedExpenseBanner.category}</strong></span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="btn btn-xs bg-base-100 text-base-content"
                          disabled={downloadingVoucherId === addedExpenseBanner.expId}
                          onClick={() => downloadVoucher(selectedPlan._id, addedExpenseBanner.expId)}
                        >
                          {downloadingVoucherId === addedExpenseBanner.expId ? (
                            <span className="loading loading-spinner loading-xs" />
                          ) : (
                            'Download voucher'
                          )}
                        </button>
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => setAddedExpenseBanner(null)}>✕</button>
                      </div>
                    </div>
                  )}

                  {voucherError && (
                    <div className="alert alert-error mb-3 py-2 text-sm flex items-center justify-between">
                      <span>{voucherError}</span>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setVoucherError('')}>✕</button>
                    </div>
                  )}

                  <div className="mb-4">
                    <div className="flex justify-between text-sm mb-1">
                      <span>Spent: ৳{totalExpenses(selectedPlan).toLocaleString()}</span>
                      <span>Budget: ৳{Number(selectedPlan.totalBudget || 0).toLocaleString()}</span>
                    </div>
                    <progress className={`progress w-full h-4 ${spentPercent(selectedPlan) >= 90 ? 'progress-error' : spentPercent(selectedPlan) >= 70 ? 'progress-warning' : 'progress-success'}`}
                      value={spentPercent(selectedPlan)} max="100" />
                  </div>

                  {/* Add Expense Form */}
                  {showExpenseForm && (
                    <form onSubmit={handleSaveExpense} className="card bg-base-200 border border-base-300 p-4 mb-4 space-y-3">
                      <h4 className="font-semibold">{editingExpense ? 'Edit' : 'Add'} Expense</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="form-control">
                          <label className="label"><span className="label-text">Category</span></label>
                          <select className="select select-bordered select-sm" value={expenseForm.category}
                            onChange={e => setExpenseForm({ ...expenseForm, category: e.target.value })}>
                            {EXPENSE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                          </select>
                        </div>
                        <div className="form-control">
                          <label className="label"><span className="label-text">Amount (৳)</span></label>
                          <input type="number" min="0" className="input input-bordered input-sm" placeholder="0"
                            value={expenseForm.amount} onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })} required />
                        </div>
                        <div className="form-control sm:col-span-2">
                          <label className="label"><span className="label-text">Description</span></label>
                          <input type="text" className="input input-bordered input-sm" placeholder="e.g. Hall booking deposit"
                            value={expenseForm.description} onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })} required />
                        </div>
                        <div className="form-control">
                          <label className="label cursor-pointer gap-2 justify-start">
                            <input type="checkbox" className="checkbox checkbox-sm checkbox-primary"
                              checked={expenseForm.paid} onChange={e => setExpenseForm({ ...expenseForm, paid: e.target.checked })} />
                            <span className="label-text">Paid</span>
                          </label>
                        </div>
                        <div className="form-control">
                          <label className="label"><span className="label-text">Payment Date (optional)</span></label>
                          <input type="date" className="input input-bordered input-sm"
                            value={expenseForm.paymentDate || ''}
                            onChange={e => setExpenseForm({ ...expenseForm, paymentDate: e.target.value })} />
                        </div>
                        <div className="form-control sm:col-span-2">
                          <label className="label"><span className="label-text">Notes (optional)</span></label>
                          <input type="text" className="input input-bordered input-sm" placeholder="Optional payment or vendor note"
                            value={expenseForm.notes || ''}
                            onChange={e => setExpenseForm({ ...expenseForm, notes: e.target.value })} />
                        </div>
                        <div className="form-control sm:col-span-2">
                          <label className="label"><span className="label-text">Receipt Image (JPG/PNG/WebP, max 5MB)</span></label>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="file-input file-input-bordered file-input-sm w-full"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setReceiptFile(file);
                              setReceiptPreview(URL.createObjectURL(file));
                              setRemoveReceipt(false);
                            }}
                          />
                          {receiptPreview && (
                            <div className="mt-2 flex items-center gap-3">
                              <img src={receiptPreview} alt="Receipt preview" className="w-16 h-16 object-cover rounded border border-base-300" />
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs text-error"
                                onClick={() => { setReceiptFile(null); setReceiptPreview(''); setRemoveReceipt(true); }}
                              >
                                Remove receipt
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" className="btn btn-primary btn-sm" disabled={expenseSaving}>
                          {expenseSaving ? <span className="loading loading-spinner loading-xs" /> : 'Save'}
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setShowExpenseForm(false); setEditingExpense(null); setReceiptFile(null); setReceiptPreview(''); setRemoveReceipt(false); }}>Cancel</button>
                      </div>
                    </form>
                  )}

                  {/* Expense Table */}
                  {(selectedPlan.expenses || []).length === 0 ? (
                    <p className="text-base-content/50 text-sm text-center py-4">No expenses recorded yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="table table-sm w-full">
                        <thead>
                          <tr>
                            <th>Category</th>
                            <th>Description</th>
                            <th>Amount (৳)</th>
                            <th>Paid</th>
                            <th>Payment Date</th>
                            <th>Receipt</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(selectedPlan?.expenses || []).filter(Boolean).map(exp => (
                            <tr key={exp._id} className="hover">
                              <td><span className="badge badge-outline badge-sm">{exp.category}</span></td>
                              <td>
                                <div>{exp.description}</div>
                                {exp.notes && <div className="text-xs text-base-content/50">{exp.notes}</div>}
                              </td>
                              <td className="font-mono">৳{Number(exp.amount || 0).toLocaleString()}</td>
                              <td>{exp.paid ? <span className="badge badge-success badge-sm">Paid</span> : <span className="badge badge-warning badge-sm">Unpaid</span>}</td>
                              <td className="text-xs text-base-content/70">{exp.paymentDate ? new Date(exp.paymentDate).toLocaleDateString() : '—'}</td>
                              <td>
                                {exp.receiptUrl ? (
                                  <a href={toImageUrl(exp.receiptUrl)} target="_blank" rel="noreferrer" title="View receipt">
                                    <img src={toImageUrl(exp.receiptUrl)} alt="Receipt" className="w-9 h-9 object-cover rounded border border-base-300 hover:opacity-80" />
                                  </a>
                                ) : (
                                  <span className="text-xs text-base-content/40">—</span>
                                )}
                              </td>
                              <td>
                                <div className="flex gap-1">
                                  <button
                                    className="btn btn-ghost btn-xs"
                                    title="Download voucher (PDF)"
                                    disabled={downloadingVoucherId === exp._id}
                                    onClick={() => downloadVoucher(selectedPlan._id, exp._id)}
                                  >
                                    {downloadingVoucherId === exp._id ? <span className="loading loading-spinner loading-xs" /> : '🧾'}
                                  </button>
                                  {!isReadOnlyPlan(selectedPlan) && (
                                    <>
                                      <button className="btn btn-ghost btn-xs" onClick={() => { setEditingExpense(exp); setExpenseForm({ category: exp.category, description: exp.description, amount: exp.amount, paid: exp.paid, paymentDate: exp.paymentDate ? String(exp.paymentDate).slice(0, 10) : '', notes: exp.notes || '' }); setReceiptFile(null); setReceiptPreview(exp.receiptUrl ? toImageUrl(exp.receiptUrl) : ''); setRemoveReceipt(false); setShowExpenseForm(true); }}>✏️</button>
                                      <button className="btn btn-ghost btn-xs text-error" onClick={() => handleDeleteExpense(exp._id)}>🗑️</button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Checklist */}
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      ✅ Checklist
                      <span className={`badge badge-sm ${completionPct(selectedPlan) === 100 ? 'badge-success' : 'badge-primary'}`}>
                        {completionPct(selectedPlan)}%
                      </span>
                    </h3>
                    {!isReadOnlyPlan(selectedPlan) && (
                      <button className="btn btn-sm btn-primary" onClick={() => setShowTaskForm(true)}>+ Add Task</button>
                    )}
                  </div>

                  {/* Add Task Form */}
                  {showTaskForm && (
                    <form onSubmit={handleSaveTask} className="card bg-base-200 border border-base-300 p-4 mb-4 space-y-3">
                      <h4 className="font-semibold">Add Task</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="form-control sm:col-span-1">
                          <label className="label"><span className="label-text">Task Name</span></label>
                          <input type="text" className="input input-bordered input-sm" placeholder="e.g. Book caterer"
                            value={taskForm.task} onChange={e => setTaskForm({ ...taskForm, task: e.target.value })} required />
                        </div>
                        <div className="form-control">
                          <label className="label"><span className="label-text">Category</span></label>
                          <select className="select select-bordered select-sm" value={taskForm.category}
                            onChange={e => setTaskForm({ ...taskForm, category: e.target.value })}>
                            {TASK_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                          </select>
                        </div>
                        <div className="form-control">
                          <label className="label"><span className="label-text">Due Date</span></label>
                          <input type="date" className="input input-bordered input-sm"
                            value={taskForm.dueDate} onChange={e => setTaskForm({ ...taskForm, dueDate: e.target.value })} />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" className="btn btn-primary btn-sm" disabled={taskSaving}>
                          {taskSaving ? <span className="loading loading-spinner loading-xs" /> : 'Add Task'}
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowTaskForm(false)}>Cancel</button>
                      </div>
                    </form>
                  )}

                  {(selectedPlan.checklist || []).length === 0 ? (
                    <p className="text-base-content/50 text-sm text-center py-4">No tasks added yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {(selectedPlan?.checklist || []).filter(Boolean).map(item => (
                        <li key={item._id} className={`flex items-center gap-3 p-3 rounded-xl border ${item?.isCompleted ? 'bg-success/10 border-success/30' : 'bg-base-200 border-base-300'}`}>
                          <input type="checkbox" className="checkbox checkbox-sm checkbox-success"
                            disabled={isReadOnlyPlan(selectedPlan)}
                            checked={Boolean(item?.isCompleted)} onChange={() => handleToggleTask(item._id, Boolean(item?.isCompleted))} />
                          <div className="flex-1 min-w-0">
                            <span className={`text-sm font-medium ${item?.isCompleted ? 'line-through text-base-content/40' : ''}`}>{item.task}</span>
                            <div className="flex gap-2 mt-0.5">
                              <span className="badge badge-xs badge-outline">{item.category}</span>
                              {item.dueDate && <span className="text-xs text-base-content/50">Due: {new Date(item.dueDate).toLocaleDateString()}</span>}
                            </div>
                          </div>
                          {!isReadOnlyPlan(selectedPlan) && (
                            <button className="btn btn-ghost btn-xs text-error" onClick={() => handleDeleteTask(item._id)}>🗑️</button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Plan Modal */}
      {showPlanModal && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="font-bold text-lg mb-4">{editingPlan ? 'Edit Plan' : 'Create New Plan'}</h3>
            <form onSubmit={handleSavePlan} className="space-y-4">
              <div className="form-control">
                <label className="label"><span className="label-text">Plan Title</span></label>
                <input type="text" className="input input-bordered" placeholder="e.g. Sarah's Wedding"
                  value={planForm.title} onChange={e => setPlanForm({ ...planForm, title: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="form-control">
                  <label className="label"><span className="label-text">Event Date</span></label>
                  <input type="date" className="input input-bordered"
                    value={planForm.eventDate} onChange={e => setPlanForm({ ...planForm, eventDate: e.target.value })} />
                </div>
                <div className="form-control">
                  <label className="label"><span className="label-text">Event Type</span></label>
                  <select className="select select-bordered" value={planForm.eventType}
                    onChange={e => setPlanForm({ ...planForm, eventType: e.target.value })}>
                    {EVENT_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-control">
                  <label className="label"><span className="label-text">Guest Count</span></label>
                  <input type="number" min="0" className="input input-bordered" placeholder="0"
                    value={planForm.guestCount} onChange={e => setPlanForm({ ...planForm, guestCount: e.target.value })} />
                </div>
                <div className="form-control">
                  <label className="label"><span className="label-text">Total Budget (৳)</span></label>
                  <input type="number" min="0" className="input input-bordered" placeholder="0"
                    value={planForm.totalBudget} onChange={e => setPlanForm({ ...planForm, totalBudget: e.target.value })} required />
                </div>
              </div>
              <div className="form-control">
                <label className="label"><span className="label-text">Cover Image (JPG/PNG/WebP, max 5MB)</span></label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="file-input file-input-bordered file-input-sm w-full"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setCoverFile(file);
                    setCoverPreview(URL.createObjectURL(file));
                    setRemoveCoverImage(false);
                  }}
                />
                <p className="text-xs text-base-content/50 mt-1">A themed cover is used automatically if no image is chosen.</p>
                {coverPreview && (
                  <div className="mt-2 flex items-center gap-3">
                    <img src={coverPreview} alt="Cover preview" className="w-24 h-14 object-cover rounded border border-base-300" />
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs text-error"
                      onClick={() => { setCoverFile(null); setCoverPreview(''); setRemoveCoverImage(true); }}
                    >
                      Remove cover
                    </button>
                  </div>
                )}
              </div>
              {planError && <div className="alert alert-error text-sm"><span>{planError}</span></div>}
              <div className="modal-action">
                <button type="button" className="btn btn-ghost" onClick={() => setShowPlanModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={planSaving}>
                  {planSaving ? <span className="loading loading-spinner loading-sm" /> : (editingPlan ? 'Save Changes' : 'Create Plan')}
                </button>
              </div>
            </form>
          </div>
          <div className="modal-backdrop" onClick={() => setShowPlanModal(false)} />
        </div>
      )}
    </div>
  );
}

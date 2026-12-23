import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const EVENT_TYPES = ['Wedding', 'Birthday', 'Corporate', 'Graduation', 'Anniversary', 'Other'];
const PRIORITY_CATEGORIES = ['Venue', 'Catering', 'Decoration', 'Photography', 'Entertainment', 'Logistics'];

const defaultForm = { eventType: 'Wedding', guestCount: '', budget: '', city: '', date: '' };

export default function AIBudgetPlanner() {
  const { user } = useAuth();
  const [form, setForm] = useState(defaultForm);
  const [topPriority, setTopPriority] = useState('');
  const [priorityDescription, setPriorityDescription] = useState('');
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [applyingBudget, setApplyingBudget] = useState(false);
  const [savingNewPlan, setSavingNewPlan] = useState(false);
  const [planActionMsg, setPlanActionMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.get('/planner')
      .then((res) => setPlans(res.data?.data || []))
      .catch(() => {});
  }, []);

  const selectedPlan = plans.find((p) => p._id === selectedPlanId) || null;
  const currentUserId = String(user?._id || user?.id || '');
  const isAdmin = user?.role === 'admin';
  const canApplyToSelectedPlan = selectedPlan
    ? !selectedPlan.booking || isAdmin || String(selectedPlan.organizer?._id || selectedPlan.organizer || '') === currentUserId
    : false;

  const handlePlanSelect = (planId) => {
    setSelectedPlanId(planId);
    setPlanActionMsg('');
    const plan = plans.find((p) => p._id === planId);
    if (!plan) return;
    setForm((prev) => ({
      ...prev,
      eventType: EVENT_TYPES.includes(plan.eventType) ? plan.eventType : 'Other',
      guestCount: plan.guestCount || prev.guestCount,
      budget: plan.totalBudget || prev.budget,
      city: plan.venue || prev.city,
      date: plan.eventDate ? String(plan.eventDate).slice(0, 10) : '',
    }));
  };

  const generateBudget = async () => {
    setLoading(true);
    setError('');
    setPlanActionMsg('');
    setResult(null);
    try {
      const res = await api.post('/ai/budget-plan', {
        eventType: form.eventType,
        guestCount: Number(form.guestCount),
        budget: Number(form.budget),
        city: form.city,
        topPriority,
        priorityDescription,
        ...(selectedPlanId ? { planId: selectedPlanId } : {}),
      });
      setResult(res.data.data || res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate budget plan. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await generateBudget();
  };

  const handleApplyBudget = async () => {
    if (!selectedPlan || !canApplyToSelectedPlan) return;
    setApplyingBudget(true);
    setPlanActionMsg('');
    try {
      const fd = new FormData();
      fd.append('totalBudget', String(Number(result?.totalEstimated || form.budget || 0)));
      await api.put(`/planner/${selectedPlan._id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPlanActionMsg(`Updated official budget for "${selectedPlan.title}" without modifying existing expenses.`);
    } catch (err) {
      setPlanActionMsg(err.response?.data?.message || 'Failed to update plan budget');
    } finally {
      setApplyingBudget(false);
    }
  };

  const handleSaveAsNewPlan = async () => {
    setSavingNewPlan(true);
    setPlanActionMsg('');
    try {
      const fd = new FormData();
      fd.append('title', `${form.eventType} in ${form.city || 'Dhaka'}`);
      fd.append('eventType', form.eventType);
      fd.append('guestCount', String(Number(form.guestCount) || 0));
      fd.append('totalBudget', String(Number(form.budget || result?.totalEstimated || 0)));
      fd.append('venue', form.city || '');
      if (form.date) fd.append('eventDate', form.date);
      const res = await api.post('/planner', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const created = res.data?.data;
      if (created?._id) {
        setPlans((prev) => [created, ...prev]);
        setSelectedPlanId(created._id);
      }
      setPlanActionMsg('Saved new event plan to Event Planner!');
    } catch (err) {
      setPlanActionMsg(err.response?.data?.message || 'Failed to save new plan');
    } finally {
      setSavingNewPlan(false);
    }
  };

  const totalBudget = Number(form.budget) || 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 badge badge-primary badge-outline text-sm px-4 py-3">
          <span>🤖</span> Powered by Gemini AI
        </div>
        <h1 className="text-3xl font-extrabold">AI Budget Planner</h1>
        <p className="text-base-content/60">Get a smart budget breakdown for your event in seconds</p>
      </div>

      {/* Form Card */}
      <div className="card bg-base-100 border border-base-300 shadow-sm">
        <div className="card-body">
          <h2 className="card-title text-lg mb-2">Event Details</h2>
          {plans.length > 0 && (
            <div className="form-control mb-3">
              <label className="label">
                <span className="label-text font-medium">Select Existing Confirmed Event / Plan (Optional)</span>
              </label>
              <select
                className="select select-bordered select-sm"
                value={selectedPlanId}
                onChange={(e) => handlePlanSelect(e.target.value)}
              >
                <option value="">-- New Event / Standalone Estimate --</option>
                {plans.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} {p.booking ? '(Confirmed Booking)' : '(Personal Plan)'}
                  </option>
                ))}
              </select>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="form-control">
                <label className="label"><span className="label-text font-medium">Event Type</span></label>
                <select className="select select-bordered" value={form.eventType}
                  onChange={e => setForm({ ...form, eventType: e.target.value })}>
                  {EVENT_TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="form-control">
                <label className="label"><span className="label-text font-medium">City</span></label>
                <input type="text" className="input input-bordered" placeholder="e.g. Dhaka, Chittagong"
                  value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} required />
              </div>
              <div className="form-control">
                <label className="label"><span className="label-text font-medium">Guest Count</span></label>
                <input type="number" min="1" className="input input-bordered" placeholder="e.g. 200"
                  value={form.guestCount} onChange={e => setForm({ ...form, guestCount: e.target.value })} required />
              </div>
              <div className="form-control">
                <label className="label"><span className="label-text font-medium">Total Budget (৳)</span></label>
                <input type="number" min="0" className="input input-bordered" placeholder="e.g. 500000"
                  value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })} required />
              </div>
              <div className="form-control">
                <label className="label"><span className="label-text font-medium">Event Date (Optional)</span></label>
                <input type="date" className="input input-bordered"
                  value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
              </div>
              <div className="form-control">
                <label className="label"><span className="label-text font-medium">Top Priority Category (Optional)</span></label>
                <select className="select select-bordered" value={topPriority} onChange={(e) => setTopPriority(e.target.value)}>
                  <option value="">-- Balanced --</option>
                  {PRIORITY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Free-text Priority Description */}
            <div className="form-control">
              <label className="label"><span className="label-text font-medium">Describe your priorities</span></label>
              <textarea
                className="textarea textarea-bordered"
                rows={2}
                placeholder='e.g. "Catering is my first priority, I want to spend more there and keep decoration simple."'
                value={priorityDescription}
                onChange={(e) => setPriorityDescription(e.target.value)}
              />
            </div>

            {error && <div className="alert alert-error"><span>{error}</span></div>}

            <div className="flex justify-end">
              <button type="submit" className="btn btn-primary gap-2 min-w-[180px]" disabled={loading}>
                {loading ? (
                  <><span className="loading loading-spinner loading-sm" /> Generating Plan...</>
                ) : (
                  <><span>✨</span> Generate Budget Plan</>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="card bg-base-100 border border-base-300 shadow-sm">
          <div className="card-body items-center py-16 text-center">
            <span className="loading loading-dots loading-lg text-primary" />
            <p className="text-base-content/60 mt-4">Analyzing your event parameters and generating an optimized budget plan for Bangladesh...</p>
          </div>
        </div>
      )}

      {/* Results */}
      {result && !loading && (
        <div className="space-y-6">
          {/* Summary banner */}
          <div className="alert bg-primary text-primary-content shadow flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-2xl">🎉</span>
              <div>
                <p className="font-bold text-lg">{form.eventType} in {form.city}</p>
                <p className="text-sm opacity-80">
                  {form.guestCount} guests · Budget: ৳{totalBudget.toLocaleString()} · 
                  Est. Total: ৳{Number(result.totalEstimated || 0).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline bg-base-100/20 text-primary-content border-primary-content/40"
                disabled={loading}
                onClick={generateBudget}
              >
                🔄 Regenerate
              </button>
              {selectedPlan ? (
                canApplyToSelectedPlan ? (
                  <button
                    type="button"
                    className="btn btn-sm bg-base-100 text-base-content"
                    disabled={applyingBudget}
                    onClick={handleApplyBudget}
                  >
                    {applyingBudget ? <span className="loading loading-spinner loading-xs" /> : 'Apply Budget to Plan'}
                  </button>
                ) : (
                  <span className="badge badge-neutral badge-sm">Read-only (Only assigned organizer can update saved EventPlan)</span>
                )
              ) : (
                <button
                  type="button"
                  className="btn btn-sm bg-base-100 text-base-content"
                  disabled={savingNewPlan}
                  onClick={handleSaveAsNewPlan}
                >
                  {savingNewPlan ? <span className="loading loading-spinner loading-xs" /> : 'Save as New Event Plan'}
                </button>
              )}
            </div>
          </div>
          {planActionMsg && <div className="alert alert-info text-sm"><span>{planActionMsg}</span></div>}

          {/* Cost Breakdown */}
          {result.costBreakdown && result.costBreakdown.length > 0 && (
            <div className="card bg-base-100 border border-base-300 shadow-sm">
              <div className="card-body">
                <h2 className="card-title">📊 Cost Breakdown</h2>

                {/* Bar Chart */}
                <div className="space-y-3 mt-2">
                  {result.costBreakdown.map((item, i) => (
                    <div key={i}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium">{item.category}</span>
                        <span className="text-base-content/70">৳{Number(item.estimatedCost || 0).toLocaleString()} ({item.percentage || 0}%)</span>
                      </div>
                      <div className="w-full bg-base-300 rounded-full h-4 overflow-hidden">
                        <div
                          className="h-4 rounded-full transition-all duration-700"
                          style={{
                            width: `${Math.min(100, Number(item.percentage || 0))}%`,
                            backgroundColor: `hsl(${(i * 47) % 360}, 65%, 55%)`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Table */}
                <div className="overflow-x-auto mt-6">
                  <table className="table table-zebra w-full">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Estimated Cost (৳)</th>
                        <th>% of Budget</th>
                        <th>Tips</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.costBreakdown.map((item, i) => (
                        <tr key={i}>
                          <td>
                            <span className="font-medium">{item.category}</span>
                          </td>
                          <td className="font-mono font-semibold">৳{Number(item.estimatedCost || 0).toLocaleString()}</td>
                          <td>
                            <div className="flex items-center gap-2">
                              <span className="badge badge-sm badge-outline">{item.percentage || 0}%</span>
                            </div>
                          </td>
                          <td className="text-sm text-base-content/70 max-w-xs">{item.tips || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold">
                        <td>Total Estimated</td>
                        <td className="font-mono text-primary">৳{Number(result.totalEstimated || 0).toLocaleString()}</td>
                        <td>100%</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Budget vs Estimate indicator */}
                <div className={`alert mt-4 ${Number(result.totalEstimated) > totalBudget ? 'alert-warning' : 'alert-success'}`}>
                  <span>
                    {Number(result.totalEstimated) > totalBudget
                      ? `⚠️ Estimated cost exceeds budget by ৳${(Number(result.totalEstimated) - totalBudget).toLocaleString()}`
                      : `✅ Estimated cost is within budget — you save ৳${(totalBudget - Number(result.totalEstimated)).toLocaleString()}`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Suggestions */}
          {result.suggestions && (Array.isArray(result.suggestions) ? result.suggestions.length > 0 : Boolean(result.suggestions)) && (
            <div className="card bg-base-100 border border-base-300 shadow-sm">
              <div className="card-body">
                <h2 className="card-title">💡 AI Suggestions</h2>
                <div className="prose prose-sm max-w-none mt-2">
                  {Array.isArray(result.suggestions) ? (
                    <ul className="list-disc pl-5 space-y-1 text-base-content/80">
                      {result.suggestions.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-base-content/80 whitespace-pre-line">{result.suggestions}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Matching Organizers */}
          {result.matchingOrganizers && result.matchingOrganizers.length > 0 && (
            <div className="card bg-base-100 border border-base-300 shadow-sm">
              <div className="card-body">
                <h2 className="card-title">🏢 Matching Organizers</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
                  {result.matchingOrganizers.map((org, i) => (
                    <div key={i} className="card bg-base-200 border border-base-300">
                      <div className="card-body p-4">
                        <div className="flex items-center gap-3">
                          <div className="avatar placeholder">
                            <div className="bg-primary text-primary-content rounded-full w-10">
                              <span className="text-sm font-bold">{(org.name || 'O').charAt(0)}</span>
                            </div>
                          </div>
                          <div>
                            <p className="font-semibold">{org.name || `Organizer ${i + 1}`}</p>
                            {org.specialty && <p className="text-xs text-base-content/60">{org.specialty}</p>}
                          </div>
                        </div>
                        {org.estimatedCost && (
                          <p className="text-sm mt-2">Est. Cost: <span className="font-mono font-semibold text-primary">৳{Number(org.estimatedCost).toLocaleString()}</span></p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import api from '../services/api';

const RSVP_STATUSES = ['all', 'pending', 'attending', 'declined', 'maybe'];
const RSVP_BADGE = {
  pending: 'badge-warning',
  attending: 'badge-success',
  declined: 'badge-error',
  maybe: 'badge-info',
};

const defaultGuestForm = { name: '', email: '', phone: '', plusOne: false, dietaryRestrictions: '', notes: '' };

export default function GuestList() {
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [guests, setGuests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [plansLoading, setPlansLoading] = useState(true);
  const [error, setError] = useState('');

  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedGuests, setSelectedGuests] = useState([]);
  const [inviting, setInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState('');
  const [inviteTone, setInviteTone] = useState('success');
  const [emailStatus, setEmailStatus] = useState(null);
  const [shareBusyId, setShareBusyId] = useState('');
  const [copiedGuestId, setCopiedGuestId] = useState('');

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [guestForm, setGuestForm] = useState(defaultGuestForm);
  const [editingGuest, setEditingGuest] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // ───── Fetch plans ─────
  useEffect(() => {
    const fetchPlans = async () => {
      setPlansLoading(true);
      try {
        const res = await api.get('/planner');
        const data = res.data.data || [];
        setPlans(data);
        if (data.length > 0) setSelectedPlanId(data[0]._id);
      } catch {
        setError('Failed to load plans');
      } finally {
        setPlansLoading(false);
      }
    };
    fetchPlans();
    api.get('/guests/email-status')
      .then((res) => setEmailStatus(res.data?.data || null))
      .catch(() => {});
  }, []);

  // ───── Fetch guests when plan changes ─────
  useEffect(() => {
    if (!selectedPlanId) return;
    const fetchGuests = async () => {
      setLoading(true);
      setError('');
      setSelectedGuests([]);
      try {
        const res = await api.get(`/guests/${selectedPlanId}`);
        setGuests(res.data.data?.guests || []);
      } catch (err) {
        setGuests([]);
        if (err.response?.status !== 404) setError(err.response?.data?.message || 'Failed to load guests');
      } finally {
        setLoading(false);
      }
    };
    fetchGuests();
  }, [selectedPlanId]);

  // ───── Save guest ─────
  const handleSaveGuest = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editingGuest) {
        const res = await api.put(`/guests/${selectedPlanId}/${editingGuest._id}`, guestForm);
        const saved = res.data?.data;
        if (saved?._id) {
          setGuests((prev) => prev.map((g) => (g._id === saved._id ? saved : g)));
        } else {
          const refreshed = await api.get(`/guests/${selectedPlanId}`);
          setGuests(refreshed.data.data?.guests || []);
        }
      } else {
        const res = await api.post(`/guests/${selectedPlanId}`, guestForm);
        const updated = res.data.data?.guests || [];
        setGuests(updated);
      }
      setShowModal(false);
      setGuestForm(defaultGuestForm);
      setEditingGuest(null);
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save guest');
    } finally {
      setSaving(false);
    }
  };

  const openAddModal = () => {
    setEditingGuest(null);
    setGuestForm(defaultGuestForm);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (guest) => {
    setEditingGuest(guest);
    setGuestForm({
      name: guest.name || '',
      email: guest.email || '',
      phone: guest.phone || '',
      plusOne: guest.plusOne || false,
      dietaryRestrictions: guest.dietaryRestrictions || '',
      notes: guest.notes || '',
    });
    setFormError('');
    setShowModal(true);
  };

  // ───── Delete guest ─────
  const handleDeleteGuest = async (guestId) => {
    if (!confirm('Remove this guest?')) return;
    try {
      const res = await api.delete(`/guests/${selectedPlanId}/${guestId}`);
      setGuests(res.data.data?.guests || guests.filter(g => g._id !== guestId));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove guest');
    }
  };

  // ───── Send email invitations ─────
  const handleSendInvites = async () => {
    if (selectedGuests.length === 0) return;
    setInviting(true);
    setInviteMsg('');
    try {
      const res = await api.post(`/guests/${selectedPlanId}/invite`, {
        guestIds: selectedGuests,
      });
      const summary = res.data?.summary;
      if (summary && summary.failed > 0 && summary.sent > 0) {
        setInviteTone('warning');
      } else if (summary && summary.sent === 0 && summary.skipped > 0) {
        setInviteTone('warning');
      } else {
        setInviteTone('success');
      }
      setInviteMsg(res.data?.message || `Invitations sent to ${selectedGuests.length} guest(s)!`);
      setSelectedGuests([]);
      // Refresh guests
      const updated = await api.get(`/guests/${selectedPlanId}`);
      setGuests(updated.data.data?.guests || []);
    } catch (err) {
      setInviteTone('error');
      setInviteMsg(err.response?.data?.message || 'Failed to send invitations');
    } finally {
      setInviting(false);
    }
  };

  // ───── Copy RSVP link ─────
  const handleCopyInviteLink = async (guest) => {
    setShareBusyId(`${guest._id}:copy`);
    try {
      const res = await api.get(`/guests/${selectedPlanId}/${guest._id}/invite-link`);
      const rsvpLink = res.data?.data?.rsvpLink;
      if (!rsvpLink) throw new Error('Could not generate RSVP link');
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(rsvpLink);
      } else {
        const ta = document.createElement('textarea');
        ta.value = rsvpLink;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedGuestId(guest._id);
      setInviteTone('success');
      setInviteMsg(`Copied RSVP link for ${guest.name}: ${rsvpLink}`);
      setTimeout(() => setCopiedGuestId((prev) => (prev === guest._id ? '' : prev)), 2500);
    } catch (err) {
      setInviteTone('error');
      setInviteMsg(err.response?.data?.message || err.message || 'Failed to copy RSVP link');
    } finally {
      setShareBusyId('');
    }
  };

  // ───── Selection ─────
  const toggleSelect = (id) => {
    setSelectedGuests(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const toggleSelectAll = () => {
    const visible = filteredGuests.map(g => g._id);
    if (visible.every(id => selectedGuests.includes(id))) {
      setSelectedGuests(prev => prev.filter(id => !visible.includes(id)));
    } else {
      setSelectedGuests(prev => [...new Set([...prev, ...visible])]);
    }
  };

  // ───── Filter ─────
  const filteredGuests = filterStatus === 'all' ? guests : guests.filter(g => g.rsvpStatus === filterStatus);

  // ───── Stats ─────
  const stats = {
    total: guests.length,
    attending: guests.filter(g => g.rsvpStatus === 'attending').length,
    declined: guests.filter(g => g.rsvpStatus === 'declined').length,
    pending: guests.filter(g => g.rsvpStatus === 'pending').length,
    maybe: guests.filter(g => g.rsvpStatus === 'maybe').length,
  };

  const selectedPlan = plans.find(p => p._id === selectedPlanId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Guest List</h1>
          <p className="text-base-content/60 text-sm mt-1">Manage RSVP invitations and track your guests</p>
        </div>
        <button className="btn btn-primary" onClick={openAddModal} disabled={!selectedPlanId}>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add Guest
        </button>
      </div>

      {/* Plan Selector */}
      <div className="card bg-base-100 border border-base-300 shadow-sm">
        <div className="card-body py-4">
          <div className="form-control max-w-md">
            <label className="label"><span className="label-text font-medium">Select Event Plan</span></label>
            {plansLoading ? (
              <span className="loading loading-spinner loading-sm text-primary" />
            ) : plans.length === 0 ? (
              <div className="alert alert-warning text-sm"><span>No plans found. Create a plan in Event Planner first.</span></div>
            ) : (
              <select className="select select-bordered" value={selectedPlanId}
                onChange={e => { setSelectedPlanId(e.target.value); setFilterStatus('all'); }}>
                {plans.map(p => (
                  <option key={p._id} value={p._id}>{p.title} — {p.eventType} {p.eventDate ? `(${new Date(p.eventDate).toLocaleDateString()})` : ''}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error"><span>{error}</span></div>}
      {emailStatus?.provider === 'brevo' && (
        <div className="alert alert-success text-sm py-2">
          <span>
            Email API: <strong>Brevo ({emailStatus.from})</strong> — ready to send invitations to any email address.
          </span>
        </div>
      )}
      {emailStatus?.provider === 'resend' && (
        <div className="alert alert-info text-sm">
          <span>
            Email API: <strong>Resend Sandbox</strong> (restricted to your verified owner address). To email <strong>any Gmail address</strong>, add <code>BREVO_API_KEY</code> and <code>BREVO_SENDER_EMAIL</code> (or <code>SMTP_USER</code> / <code>SMTP_PASS</code>) in <code>server/.env</code>.
          </span>
        </div>
      )}
      {emailStatus?.provider === 'smtp' && (
        <div className="alert alert-success text-sm py-2">
          <span>
            Email mode: <strong>SMTP ({emailStatus.from})</strong> — ready to send invitations to any email address.
          </span>
        </div>
      )}
      {inviteMsg && (
        <div
          className={`alert ${
            inviteTone === 'error'
              ? 'alert-error'
              : inviteTone === 'warning'
                ? 'alert-warning'
                : 'alert-success'
          }`}
        >
          <span>{inviteMsg}</span>
        </div>
      )}

      {selectedPlanId && (
        <>
          {/* Stats */}
          <div className="stats stats-vertical sm:stats-horizontal w-full shadow border border-base-300 bg-base-100">
            <div className="stat">
              <div className="stat-title">Total Guests</div>
              <div className="stat-value text-lg">{stats.total}</div>
            </div>
            <div className="stat">
              <div className="stat-title">Attending</div>
              <div className="stat-value text-lg text-success">{stats.attending}</div>
            </div>
            <div className="stat">
              <div className="stat-title">Pending</div>
              <div className="stat-value text-lg text-warning">{stats.pending}</div>
            </div>
            <div className="stat">
              <div className="stat-title">Declined</div>
              <div className="stat-value text-lg text-error">{stats.declined}</div>
            </div>
            <div className="stat">
              <div className="stat-title">Maybe</div>
              <div className="stat-value text-lg text-info">{stats.maybe}</div>
            </div>
          </div>

          {/* Filter Tabs + Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="tabs tabs-boxed">
              {RSVP_STATUSES.map(status => (
                <button key={status} className={`tab capitalize ${filterStatus === status ? 'tab-active' : ''}`}
                  onClick={() => setFilterStatus(status)}>
                  {status} {status !== 'all' && <span className="ml-1 badge badge-sm">{guests.filter(g => status === 'all' || g.rsvpStatus === status).length}</span>}
                </button>
              ))}
            </div>
            {selectedGuests.length > 0 && (
              <button className="btn btn-sm btn-secondary gap-2" onClick={handleSendInvites} disabled={inviting}>
                {inviting ? <span className="loading loading-spinner loading-xs" /> : '📧'}
                Send RSVP Invitations ({selectedGuests.length})
              </button>
            )}
          </div>

          {/* Guest Table */}
          {loading ? (
            <div className="flex justify-center py-16"><span className="loading loading-spinner loading-lg text-primary" /></div>
          ) : filteredGuests.length === 0 ? (
            <div className="card bg-base-100 border border-base-300 shadow-sm">
              <div className="card-body items-center text-center py-12">
                <div className="text-5xl mb-3">👥</div>
                <h2 className="card-title">
                  {guests.length === 0 ? 'No Guests Yet' : `No ${filterStatus} guests`}
                </h2>
                {guests.length === 0 && <button className="btn btn-primary mt-2" onClick={openAddModal}>Add First Guest</button>}
              </div>
            </div>
          ) : (
            <div className="card bg-base-100 border border-base-300 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="table table-zebra w-full">
                  <thead>
                    <tr>
                      <th>
                        <input type="checkbox" className="checkbox checkbox-sm"
                          checked={filteredGuests.length > 0 && filteredGuests.every(g => selectedGuests.includes(g._id))}
                          onChange={toggleSelectAll} />
                      </th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>RSVP Status</th>
                      <th>+1</th>
                      <th>Dietary</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGuests.map(guest => (
                      <tr key={guest._id} className="hover">
                        <td>
                          <input type="checkbox" className="checkbox checkbox-sm"
                            checked={selectedGuests.includes(guest._id)}
                            onChange={() => toggleSelect(guest._id)} />
                        </td>
                        <td className="font-medium">{guest.name}</td>
                        <td className="text-sm text-base-content/70">{guest.email || '—'}</td>
                        <td className="text-sm text-base-content/70">{guest.phone || '—'}</td>
                        <td>
                          <span className={`badge badge-sm capitalize ${RSVP_BADGE[guest.rsvpStatus] || 'badge-ghost'}`}>
                            {guest.rsvpStatus || 'pending'}
                          </span>
                        </td>
                        <td>{guest.plusOne ? '✅' : '—'}</td>
                        <td className="text-sm text-base-content/60 max-w-[100px] truncate">{guest.dietaryRestrictions || '—'}</td>
                        <td>
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              className="btn btn-outline btn-xs"
                              onClick={() => handleCopyInviteLink(guest)}
                              disabled={shareBusyId === `${guest._id}:copy`}
                              title="Copy RSVP Link"
                            >
                              {copiedGuestId === guest._id ? 'Copied!' : 'Copy Link'}
                            </button>
                            <button className="btn btn-ghost btn-xs" onClick={() => openEditModal(guest)} title="Edit">✏️</button>
                            <button className="btn btn-ghost btn-xs text-error" onClick={() => handleDeleteGuest(guest._id)} title="Delete">🗑️</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add / Edit Guest Modal */}
      {showModal && (
        <div className="modal modal-open">
          <div className="modal-box max-w-lg">
            <h3 className="font-bold text-lg mb-4">{editingGuest ? 'Edit Guest' : 'Add Guest'}</h3>
            <form onSubmit={handleSaveGuest} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="form-control col-span-2">
                  <label className="label"><span className="label-text">Full Name</span></label>
                  <input type="text" className="input input-bordered" placeholder="e.g. Rahim Uddin"
                    value={guestForm.name} onChange={e => setGuestForm({ ...guestForm, name: e.target.value })} required />
                </div>
                <div className="form-control">
                  <label className="label"><span className="label-text">Email</span></label>
                  <input type="email" className="input input-bordered" placeholder="email@example.com"
                    value={guestForm.email} onChange={e => setGuestForm({ ...guestForm, email: e.target.value })} />
                </div>
                <div className="form-control">
                  <label className="label"><span className="label-text">Phone</span></label>
                  <input type="tel" className="input input-bordered" placeholder="+880..."
                    value={guestForm.phone} onChange={e => setGuestForm({ ...guestForm, phone: e.target.value })} />
                </div>
                <div className="form-control col-span-2">
                  <label className="label"><span className="label-text">Dietary Restrictions</span></label>
                  <input type="text" className="input input-bordered" placeholder="e.g. Vegetarian, Halal"
                    value={guestForm.dietaryRestrictions} onChange={e => setGuestForm({ ...guestForm, dietaryRestrictions: e.target.value })} />
                </div>
                <div className="form-control col-span-2">
                  <label className="label"><span className="label-text">Notes</span></label>
                  <textarea className="textarea textarea-bordered" rows={2} placeholder="Any special notes..."
                    value={guestForm.notes} onChange={e => setGuestForm({ ...guestForm, notes: e.target.value })} />
                </div>
                <div className="form-control">
                  <label className="label cursor-pointer gap-2 justify-start">
                    <input type="checkbox" className="checkbox checkbox-sm checkbox-primary"
                      checked={guestForm.plusOne} onChange={e => setGuestForm({ ...guestForm, plusOne: e.target.checked })} />
                    <span className="label-text">Plus One (+1)</span>
                  </label>
                </div>
              </div>
              {formError && <div className="alert alert-error text-sm"><span>{formError}</span></div>}
              <div className="modal-action">
                <button type="button" className="btn btn-ghost" onClick={() => { setShowModal(false); setEditingGuest(null); }}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <span className="loading loading-spinner loading-sm" /> : (editingGuest ? 'Save Changes' : 'Add Guest')}
                </button>
              </div>
            </form>
          </div>
          <div className="modal-backdrop" onClick={() => { setShowModal(false); setEditingGuest(null); }} />
        </div>
      )}
    </div>
  );
}

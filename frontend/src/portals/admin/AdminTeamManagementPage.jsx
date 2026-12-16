import React, { useState, useEffect, useCallback } from 'react';
import {
  UserPlus,
  Users,
  ShieldCheck,
  Search,
  Filter,
  CheckCircle2,
  X,
  RefreshCw,
  Mail,
  Phone,
  User,
  Sparkles,
  Lock,
  Trash2,
  AlertTriangle,
  Briefcase
} from 'lucide-react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { MetricCard } from '../../components/common/MetricCard';
import { getTeamMembers, createTeamMember, deleteTeamMember } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { validateEmail, validatePhone, validateRequired, validatePassword } from '../../utils/validators';

export const AdminTeamManagementPage = () => {
  const { user: currentUser } = useAuth();
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'SALES_REPRESENTATIVE',
    password: ''
  });
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch Team Members
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getTeamMembers();
      if (data.success && data.users) {
        setTeamMembers(data.users);
      }
    } catch (err) {
      console.error('Failed to load team members:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Auto-generate random secure password
  const handleGeneratePassword = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
    let pass = 'EN#';
    for (let i = 0; i < 7; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormData((prev) => ({ ...prev, password: pass }));
  };

  // Submit new team member
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPhone = formData.phone.trim();

    const errors = {};
    const nameErr = validateRequired(trimmedName, 'Full Name');
    if (nameErr) errors.name = nameErr;
    const emailErr = validateEmail(trimmedEmail, { required: true });
    if (emailErr) errors.email = emailErr;
    const phoneErr = validatePhone(trimmedPhone, { required: false });
    if (phoneErr) errors.phone = phoneErr;
    const passErr = validatePassword(formData.password, { required: true, minLength: 6, label: 'Initial password' });
    if (passErr) errors.password = passErr;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(Object.values(errors)[0]);
      return;
    }
    setFieldErrors({});

    try {
      setIsSubmitting(true);
      const cleanPayload = { ...formData, name: trimmedName, email: trimmedEmail, phone: trimmedPhone };
      const res = await createTeamMember(cleanPayload);

      if (res.success) {
        // Add to local state list immediately
        setTeamMembers((prev) => [
          {
            id: res.user?.id || String(Date.now()),
            name: formData.name,
            email: formData.email,
            phone: formData.phone,
            role: formData.role,
            createdAt: new Date().toISOString()
          },
          ...prev
        ]);

        // Reset form & close add modal
        setFormData({
          name: '',
          email: '',
          phone: '',
          role: 'SALES_REPRESENTATIVE',
          password: ''
        });
        setIsAddModalOpen(false);
      }
    } catch (err) {
      setFormError(err.message || 'Failed to create team member. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm delete team member
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deletePassword !== 'Re@lTy54!') {
      setDeleteError('Incorrect Admin Security Password. Deletion denied.');
      return;
    }

    const deletedMember = deleteTarget;

    try {
      setIsDeleting(true);
      setDeleteError('');
      await deleteTeamMember(deletedMember.id);

      const remainingLocal = teamMembers.filter((m) => m.id !== deletedMember.id);
      setTeamMembers(remainingLocal);
      setDeleteTarget(null);
      setDeletePassword('');

      // Clear search if it matched the deleted member or leaves no remaining results
      const trimmedSearch = search.trim().toLowerCase();
      if (trimmedSearch) {
        const matchedDeleted =
          deletedMember.name?.toLowerCase().includes(trimmedSearch) ||
          deletedMember.email?.toLowerCase().includes(trimmedSearch) ||
          deletedMember.phone?.includes(trimmedSearch);
        const anyRemainingMatches = remainingLocal.some(
          (m) =>
            m.name?.toLowerCase().includes(trimmedSearch) ||
            m.email?.toLowerCase().includes(trimmedSearch) ||
            m.phone?.includes(trimmedSearch),
        );
        if (matchedDeleted || !anyRemainingMatches) {
          setSearch('');
        }
      }

      // Re-sync roster with the database
      await fetchUsers();
    } catch (err) {
      console.error('Failed to delete team member:', err);
      setDeleteError(err.response?.data?.message || err.message || 'Failed to delete team member.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtered members list
  const filteredMembers = teamMembers.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase()) ||
      (m.phone && m.phone.includes(search));

    const matchesRole = roleFilter === 'ALL' || m.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  // Metrics
  const totalCount = teamMembers.length;
  const adminCount = teamMembers.filter((m) => m.role === 'ADMIN').length;
  const managerCount = teamMembers.filter((m) => m.role === 'MANAGER').length;
  const salesCount = teamMembers.filter((m) => m.role === 'SALES_REPRESENTATIVE').length;

  return (
    <PortalLayout
      title="Team Member Management"
      breadcrumb="Admin Portal / Team Management"
    >
      <div className="space-y-8 select-none">
        {/* Banner Header — Matched to Sidebar Theme */}
        <div className="bg-crm-sidebar text-white rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-crm-sidebarBorder">
          <div className="z-10">
            <div className="flex items-center space-x-2 text-blue-400 text-xs font-bold uppercase tracking-wider mb-1">
              <UserPlus className="w-4 h-4 text-blue-400" />
              <span>User Administration & Onboarding</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">Team Member Directory</h1>
            <p className="text-slate-300 text-xs md:text-sm mt-1 max-w-2xl font-medium">
              Register new Admins, Managers, and Sales Representatives, or manage existing team member accounts.
            </p>
          </div>
          <div className="z-10 shrink-0">
            <button
              onClick={() => {
                handleGeneratePassword();
                setIsAddModalOpen(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg hover:shadow-blue-500/20 active:scale-95 transition-all flex items-center space-x-2 border border-blue-400/30"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Add Team Member</span>
            </button>
          </div>
        </div>

        {/* 4 Metric Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="TOTAL TEAM MEMBERS"
            value={totalCount}
            change="Active User"
            trend="up"
            subtext="Registered Portal Users"
            icon={Users}
            variant="purple"
          />
          <MetricCard
            title="ADMINISTRATORS"
            value={adminCount}
            change="Full Control"
            trend="up"
            subtext="System Access Role"
            icon={ShieldCheck}
            variant="indigo"
          />
          <MetricCard
            title="MANAGERS"
            value={managerCount}
            change="Pipeline Supervisors"
            trend="up"
            subtext="Lead Distribution Role"
            icon={Briefcase}
            variant="blue"
          />
          <MetricCard
            title="SALES REPRESENTATIVES"
            value={salesCount}
            change="Frontline Sales"
            trend="up"
            subtext="Client Conversion Role"
            icon={CheckCircle2}
            variant="emerald"
          />
        </div>

        {/* Controls Bar: Search & Role Filter */}
        <div className="bg-white rounded-2xl p-4 border border-crm-border shadow-card flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="search"
              id="team-directory-search"
              name="team-directory-search"
              autoComplete="off"
              data-lpignore="true"
              data-form-type="other"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, phone..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 text-xs text-slate-800 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:bg-white transition-all font-medium"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Role Filter */}
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
            <div className="flex items-center space-x-2 text-xs text-slate-500 font-semibold">
              <Filter className="w-4 h-4 text-blue-600" />
              <span>Role Filter:</span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-xs text-slate-800 rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="ALL">All Roles</option>
                <option value="ADMIN">Admin</option>
                <option value="MANAGER">Manager</option>
                <option value="SALES_REPRESENTATIVE">Sales Representative</option>
              </select>
            </div>
          </div>
        </div>

        {/* Team Roster Table */}
        <div className="bg-white rounded-2xl border border-crm-border shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-crm-heading text-base tracking-tight">Active User Directory</h3>
                <p className="text-[11px] font-medium text-slate-400">All registered system users and accounts management</p>
              </div>
            </div>
            <span className="px-3 py-1 text-xs font-bold bg-slate-100 text-slate-700 rounded-full border border-slate-200">
              Showing {filteredMembers.length} of {totalCount} Accounts
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-crm-sidebar text-slate-200 border-b border-slate-800">
                  <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider">Member Name</th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider">Role</th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider">Contact Phone</th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider">Account Status</th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider">Created Date</th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium">
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-12 text-slate-400 font-semibold">
                      No team members found matching your search.
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map((m) => {
                    const isSelf =
                      (currentUser?.id && m.id === currentUser.id) ||
                      (currentUser?.email && m.email?.toLowerCase() === currentUser.email?.toLowerCase());

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-5 py-4 font-bold text-crm-heading whitespace-nowrap">
                          <div className="flex flex-col">
                            <div className="flex items-center space-x-1.5">
                              <span className="text-slate-900 font-bold text-sm">{m.name}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 text-[9px] font-extrabold bg-blue-100 text-blue-800 rounded border border-blue-200">
                                  YOU
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-normal text-slate-400">{m.email}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                            m.role === 'ADMIN'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : m.role === 'MANAGER'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}>
                            {m.role === 'ADMIN' ? 'Administrator' : m.role === 'MANAGER' ? 'Manager' : 'Sales Representative'}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-slate-600 font-mono whitespace-nowrap">
                          {m.phone || 'N/A'}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                            Active Member
                          </span>
                        </td>
                        <td className="px-4 py-4 text-slate-500 whitespace-nowrap">
                          {m.createdAt ? new Date(m.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Jan 15, 2026'}
                        </td>
                        <td className="px-4 py-4 text-right whitespace-nowrap">
                          {isSelf ? (
                            <span
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 bg-slate-100 border border-slate-200 cursor-not-allowed inline-flex items-center space-x-1"
                              title="You cannot delete your own logged-in account"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                              <span>Current User</span>
                            </span>
                          ) : (
                            <button
                              onClick={() => setDeleteTarget(m)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 hover:text-rose-800 border border-rose-200 transition-all inline-flex items-center space-x-1 shadow-2xs cursor-pointer"
                              title="Delete Team Member"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add Team Member Modal */}
        {isAddModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-200">
              {/* Close Button */}
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Modal Header */}
              <div className="flex items-center space-x-3 mb-5 pb-3 border-b border-slate-100">
                <div className="p-3 rounded-2xl bg-blue-100 text-blue-600 border border-blue-200">
                  <UserPlus className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Add Team Member</h2>
                  <p className="text-xs text-slate-500 font-medium">Create initial account credentials</p>
                </div>
              </div>

              {/* Form Error Alert */}
              {formError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center space-x-2">
                  <X className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} noValidate autoComplete="off" className="space-y-4">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <input
                      type="text"
                      name="new-member-name"
                      autoComplete="off"
                      required
                      value={formData.name}
                      onChange={(e) => {
                        setFormData({ ...formData, name: e.target.value });
                        setFieldErrors((prev) => ({ ...prev, name: '' }));
                      }}
                      placeholder="e.g. Kamran Shah"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 text-xs text-slate-800 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:bg-white font-medium"
                    />
                  </div>
                  {fieldErrors.name && <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.name}</p>}
                </div>

                {/* Email / Username */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email / Username *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <input
                      type="email"
                      name="new-member-email"
                      autoComplete="off"
                      required
                      value={formData.email}
                      onChange={(e) => {
                        setFormData({ ...formData, email: e.target.value });
                        setFieldErrors((prev) => ({ ...prev, email: '' }));
                      }}
                      placeholder="kamran@evernest.com"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 text-xs text-slate-800 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:bg-white font-medium"
                    />
                  </div>
                  {fieldErrors.email && <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.email}</p>}
                </div>

                {/* Phone Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => {
                        setFormData({ ...formData, phone: e.target.value });
                        setFieldErrors((prev) => ({ ...prev, phone: '' }));
                      }}
                      placeholder="+92 300 1234567"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 text-xs text-slate-800 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:bg-white font-medium"
                    />
                  </div>
                  {fieldErrors.phone && <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.phone}</p>}
                </div>

                {/* Role Dropdown */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Assign Role *</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 text-xs text-slate-800 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:bg-white font-semibold cursor-pointer"
                  >
                    <option value="SALES_REPRESENTATIVE">Sales Representative</option>
                    <option value="MANAGER">Manager</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </div>

                {/* Temporary Password & Generator */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">Initial Password *</label>
                    <button
                      type="button"
                      onClick={handleGeneratePassword}
                      className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center space-x-1"
                    >
                      <Sparkles className="w-3 h-3 text-amber-500 fill-amber-500" />
                      <span>Auto-Generate</span>
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                    <input
                      type="text"
                      name="new-member-initial-password"
                      autoComplete="new-password"
                      required
                      value={formData.password}
                      onChange={(e) => {
                        setFormData({ ...formData, password: e.target.value });
                        setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      placeholder="Enter temporary password"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 text-xs text-slate-800 font-mono rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:bg-white font-bold"
                    />
                  </div>
                  {fieldErrors.password && <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.password}</p>}
                </div>

                {/* Form Buttons */}
                <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-blue-500/20 active:scale-95 transition-all flex items-center space-x-1.5"
                  >
                    {isSubmitting ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        <span>Create Account</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-200">
              <button
                onClick={() => { setDeleteTarget(null); setDeletePassword(''); setDeleteError(''); }}
                className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center space-x-3 mb-4 pb-3 border-b border-slate-100">
                <div className="p-3 rounded-2xl bg-rose-100 text-rose-600 border border-rose-200">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Delete Team Member?</h2>
                  <p className="text-xs text-slate-500 font-medium">This action will remove user access</p>
                </div>
              </div>

              <div className="bg-rose-50/70 rounded-xl p-4 border border-rose-200/80 mb-4">
                <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                  Are you sure you want to delete <strong className="text-slate-900 font-extrabold">{deleteTarget.name}</strong> (<span className="text-rose-700 font-mono text-[11px]">{deleteTarget.email}</span>)?
                </p>
                <p className="text-[11px] text-slate-500 mt-2 font-medium">
                  This will permanently revoke their CRM portal access.
                </p>
              </div>

              <div className="mb-5">
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Admin Security Password:
                </label>
                <input
                  type="password"
                  name="admin-delete-security-code"
                  autoComplete="new-password"
                  value={deletePassword}
                  onChange={(e) => { setDeletePassword(e.target.value); setDeleteError(''); }}
                  placeholder="Enter deletion password..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                />
              </div>

              {deleteError && (
                <div className="mb-4 p-2 bg-red-50 text-red-600 text-xs rounded-lg border border-red-200 font-medium">
                  {deleteError}
                </div>
              )}

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => { setDeleteTarget(null); setDeletePassword(''); setDeleteError(''); }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-rose-600/20 active:scale-95 transition-all flex items-center space-x-1.5 cursor-pointer"
                >
                  {isDeleting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>Delete Account</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};

import React, { useState } from 'react';
import { 
  X, 
  UserPlus, 
  User, 
  Phone, 
  Mail, 
  Building2, 
  Calendar, 
  Layers, 
  Loader2, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';
import { createLead } from '../../services/leadService';
import { validateEmail, validatePhone, validateRequired } from '../../utils/validators';

export const AddLeadModal = ({ isOpen, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    property: '',
    budget: '',
    desiredPropertySize: '',
    purpose: '',
    holdingPeriod: '',
    source: 'Manual Entry',
    leadDate: new Date().toISOString().split('T')[0],
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmedName = formData.name.trim();
    const trimmedPhone = formData.phone.trim();
    const trimmedEmail = formData.email.trim();

    const errors = {};
    const nameErr = validateRequired(trimmedName, 'Lead Name');
    if (nameErr) errors.name = nameErr;

    if (!trimmedPhone && !trimmedEmail) {
      errors.phone = 'Provide a phone number or email address.';
      errors.email = 'Provide an email address or phone number.';
    } else {
      const phoneErr = validatePhone(trimmedPhone, { required: false });
      if (phoneErr) errors.phone = phoneErr;
      const emailErr = validateEmail(trimmedEmail, { required: false });
      if (emailErr) errors.email = emailErr;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMsg(Object.values(errors)[0]);
      return;
    }
    setFieldErrors({});

    try {
      setLoading(true);
      const res = await createLead({
        ...formData,
        name: trimmedName,
        phone: trimmedPhone,
        email: trimmedEmail,
      });

      if (res.success) {
        setSuccessMsg('New real estate lead created successfully!');
        setTimeout(() => {
          if (onSuccess) onSuccess();
          resetForm();
          onClose();
        }, 800);
      } else {
        setErrorMsg(res.message || 'Failed to create lead.');
      }
    } catch (err) {
      console.error('Error creating lead:', err);
      setErrorMsg(err.response?.data?.message || 'Server error creating lead.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      email: '',
      property: '',
      budget: '',
      desiredPropertySize: '',
      purpose: '',
      holdingPeriod: '',
      source: 'Manual Entry',
      leadDate: new Date().toISOString().split('T')[0],
    });
    setErrorMsg('');
    setSuccessMsg('');
  };

  return (
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-2xl w-full border border-crm-border shadow-modal overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[88vh] my-auto relative">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-crm-border flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-600">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-crm-heading text-lg">Add New Real Estate Lead</h3>
              <p className="text-xs text-crm-muted">Enter prospect details manually into the CRM</p>
            </div>
          </div>
          <button
            onClick={() => { resetForm(); onClose(); }}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} noValidate className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center space-x-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center space-x-2 text-xs text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Name */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Lead Full Name *</label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Tariq Mehmood"
                  className="w-full bg-slate-50 text-xs text-crm-heading placeholder-slate-400 pl-9 pr-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
                />
              </div>
              {fieldErrors.name && <p className="text-xs text-rose-600 font-medium">{fieldErrors.name}</p>}
            </div>

            {/* Phone */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Phone Number</label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="e.g. +92 300 1234567"
                  className="w-full bg-slate-50 text-xs text-crm-heading placeholder-slate-400 pl-9 pr-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
                />
              </div>
              {fieldErrors.phone && <p className="text-xs text-rose-600 font-medium">{fieldErrors.phone}</p>}
            </div>

            {/* Email */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="e.g. client@example.com"
                  className="w-full bg-slate-50 text-xs text-crm-heading placeholder-slate-400 pl-9 pr-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
                />
              </div>
              {fieldErrors.email && <p className="text-xs text-rose-600 font-medium">{fieldErrors.email}</p>}
            </div>

            {/* Property / Project */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Property / Project Title</label>
              <div className="relative">
                <Building2 className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  name="property"
                  value={formData.property}
                  onChange={handleChange}
                  placeholder="e.g. EverNest Heights Tower A"
                  className="w-full bg-slate-50 text-xs text-crm-heading placeholder-slate-400 pl-9 pr-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
                />
              </div>
            </div>

            {/* Budget */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Budget (PKR)</label>
              <input
                type="number"
                name="budget"
                value={formData.budget}
                onChange={handleChange}
                placeholder="e.g. 35000000"
                className="w-full bg-slate-50 text-xs text-crm-heading placeholder-slate-400 px-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
              />
            </div>

            {/* Desired Property Size */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Desired Property Size</label>
              <div className="relative">
                <Layers className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  name="desiredPropertySize"
                  value={formData.desiredPropertySize}
                  onChange={handleChange}
                  placeholder="e.g. 2,400 sq ft / 4 Bed Villa"
                  className="w-full bg-slate-50 text-xs text-crm-heading placeholder-slate-400 pl-9 pr-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
                />
              </div>
            </div>

            {/* Purpose */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Purpose</label>
              <input
                type="text"
                name="purpose"
                value={formData.purpose}
                onChange={handleChange}
                placeholder="e.g. Investment, Own Use, Rental"
                className="w-full bg-slate-50 text-xs text-crm-heading placeholder-slate-400 px-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
              />
            </div>

            {/* Holding Period */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Holding Period</label>
              <input
                type="text"
                name="holdingPeriod"
                value={formData.holdingPeriod}
                onChange={handleChange}
                placeholder="e.g. 3-5 Years, 1 Year, Permanent"
                className="w-full bg-slate-50 text-xs text-crm-heading placeholder-slate-400 px-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
              />
            </div>

            {/* Source */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Lead Source</label>
              <input
                type="text"
                name="source"
                value={formData.source}
                onChange={handleChange}
                placeholder="e.g. Walk-in, Direct Referral"
                className="w-full bg-slate-50 text-xs text-crm-heading placeholder-slate-400 px-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
              />
            </div>

            {/* Lead Date */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-crm-heading">Lead Date</label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="date"
                  name="leadDate"
                  value={formData.leadDate}
                  onChange={handleChange}
                  className="w-full bg-slate-50 text-xs text-crm-heading pl-9 pr-3 py-2 rounded-lg border border-crm-border focus:outline-none focus:border-crm-accent"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-crm-border flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={() => { resetForm(); onClose(); }}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-crm-accent hover:bg-crm-accentHover flex items-center space-x-2 transition-all shadow-sm cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Lead...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Save Lead</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

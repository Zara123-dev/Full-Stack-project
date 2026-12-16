import React, { useState } from 'react';
import {
  Mail,
  X,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  ArrowRight
} from 'lucide-react';
import api from '../../services/api';
import { validateEmail } from '../../utils/validators';

export const ForgotPasswordModal = ({ isOpen, onClose, initialEmail = '' }) => {
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successResult, setSuccessResult] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessResult(null);

    const trimmedEmail = (email || '').trim();
    const emailErr = validateEmail(trimmedEmail, { required: true });
    if (emailErr) {
      setErrorMessage(emailErr);
      return;
    }
    setEmail(trimmedEmail);

    try {
      setLoading(true);
      const response = await api.post('/auth/forgot-password', {
        email: trimmedEmail
      });

      if (response.data.success) {
        setSuccessResult({
          message: response.data.message || 'Password reset link sent to your email.',
          devLink: response.data.devLink
        });
      } else {
        setErrorMessage(response.data.message || 'Unable to process password reset.');
      }
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message || 'Failed to send reset link. Please check your email and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setErrorMessage('');
    setSuccessResult(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn select-none">
      <div className="relative w-full max-w-md bg-[#0B0F19] text-white rounded-2xl border border-slate-800 shadow-2xl p-6 sm:p-7 overflow-hidden">
        
        {/* Close Button */}
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          title="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center space-x-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 shadow-inner">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">Forgot Password?</h3>
            <p className="text-xs text-slate-400">Recover your EverNest CRM account</p>
          </div>
        </div>

        {/* Success View */}
        {successResult ? (
          <div className="space-y-4 py-2 animate-fadeIn">
            <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-200 text-xs leading-relaxed flex items-start space-x-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-300">Password Reset Link Sent!</p>
                <p className="text-slate-300 mt-1">
                  We've sent a secure single-use link to <strong className="text-white">{email}</strong>. Please check your inbox (and spam folder) within the next 30 minutes.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer mt-2"
            >
              Done & Return to Sign In
            </button>
          </div>
        ) : (
          /* Form View */
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <p className="text-xs text-slate-400 leading-relaxed">
              Enter your registered CRM email address below and we'll send you an encrypted authorization link to reset your password.
            </p>

            {/* Error Message */}
            {errorMessage && (
              <div className="p-3 bg-rose-950/40 border border-rose-500/30 rounded-xl flex items-center space-x-2 text-xs text-rose-300 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Email Field */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full text-xs pl-10 pr-4 py-3 rounded-xl border border-slate-700 bg-[#161F33] text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                />
              </div>
            </div>

            {/* Submit Action */}
            <div className="pt-2 flex items-center space-x-3">
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="w-1/3 py-3 px-3 bg-slate-800/80 hover:bg-slate-800 text-slate-300 text-xs font-bold rounded-xl transition-all cursor-pointer text-center"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-2/3 py-3 px-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2 cursor-pointer active:scale-98"
              >
                {loading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Sending Link...</span>
                  </>
                ) : (
                  <>
                    <span>Send Reset Link</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};

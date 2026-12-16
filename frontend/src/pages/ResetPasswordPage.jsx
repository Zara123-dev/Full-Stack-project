import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  KeyRound,
  ShieldCheck,
  Building2
} from 'lucide-react';
import api from '../services/api';

export const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  const [verifying, setVerifying] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [userInfo, setUserInfo] = useState(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [success, setSuccess] = useState(false);

  // Verify the token when component mounts
  useEffect(() => {
    if (!token) {
      setVerifying(false);
      setTokenValid(false);
      setTokenError('No reset token was found in the link. Please request a new password reset link.');
      return;
    }

    const verifyToken = async () => {
      try {
        setVerifying(true);
        const response = await api.get(`/auth/verify-reset-token/${token}`);
        if (response.data.success) {
          setTokenValid(true);
          setUserInfo(response.data.user);
        } else {
          setTokenValid(false);
          setTokenError(response.data.message || 'This reset link is invalid or has expired.');
        }
      } catch (err) {
        setTokenValid(false);
        setTokenError(
          err.response?.data?.message || 'Password reset link is invalid or has expired. Please request a new one.'
        );
      } finally {
        setVerifying(false);
      }
    };

    verifyToken();
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter both passwords.');
      return;
    }

    try {
      setSubmitting(true);
      const response = await api.post('/auth/reset-password', {
        token,
        password
      });

      if (response.data.success) {
        setSuccess(true);
      } else {
        setErrorMessage(response.data.message || 'Failed to reset password.');
      }
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message || 'Failed to reset password. The link might have expired.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans select-none relative bg-cover bg-center bg-no-repeat"
      style={{
        minHeight: '100vh',
        backgroundImage: "url('/login-bg.png')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >
      {/* Background Overlay */}
      <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs"></div>

      {/* Main Floating Card Container */}
      <div className="w-full max-w-md rounded-[24px] overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.65)] border border-slate-800/80 bg-[#0B0F19] relative z-10 p-6 sm:p-8 text-white transition-all">
        
        {/* Brand Header */}
        <div className="flex items-center space-x-3 mb-6 pb-5 border-b border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-white p-1 border border-white/20 shadow-md flex items-center justify-center shrink-0 overflow-hidden">
            <img src="/logo.png" alt="EverNest Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold tracking-wider uppercase text-white">EverNest Realty</h1>
            <p className="text-[11px] text-slate-400 font-medium">CRM Secure Authentication</p>
          </div>
        </div>

        {/* 1. Loading State */}
        {verifying && (
          <div className="text-center py-12 space-y-4">
            <div className="w-10 h-10 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-sm font-bold text-slate-200">Verifying secure reset authorization...</p>
            <p className="text-xs text-slate-400">Validating single-use authorization token</p>
          </div>
        )}

        {/* 2. Token Invalid or Expired State */}
        {!verifying && !tokenValid && (
          <div className="text-center py-6 space-y-5 animate-fadeIn">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto shadow-inner">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Link Expired or Invalid</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed max-w-sm mx-auto">
                {tokenError}
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/login?forgot=true')}
                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer flex items-center justify-center space-x-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>Request a New Reset Link</span>
              </button>
            </div>
            <div>
              <Link
                to="/login"
                className="inline-flex items-center space-x-1.5 text-xs text-slate-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          </div>
        )}

        {/* 3. Success State */}
        {!verifying && tokenValid && success && (
          <div className="text-center py-6 space-y-5 animate-fadeIn">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Password Reset Complete!</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed max-w-sm mx-auto">
                Your password has been securely updated. You can now log into your EverNest CRM account with your new credentials.
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer flex items-center justify-center space-x-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Proceed to Sign In</span>
              </button>
            </div>
          </div>
        )}

        {/* 4. Reset Password Form */}
        {!verifying && tokenValid && !success && (
          <div className="space-y-5 animate-fadeIn">
            <div>
              <span className="text-[10px] font-extrabold tracking-widest uppercase text-blue-400">
                SECURE CREDENTIAL UPDATE
              </span>
              <h2 className="text-xl font-black tracking-tight text-white mt-0.5">
                Set New Password
              </h2>
              {userInfo && (
                <p className="text-xs text-slate-400 mt-1 flex items-center space-x-1">
                  <span>Resetting for:</span>
                  <strong className="text-slate-200">{userInfo.email}</strong>
                </p>
              )}
            </div>

            {errorMessage && (
              <div className="p-3 bg-rose-950/40 border border-rose-500/30 rounded-xl flex items-center space-x-2 text-xs text-rose-300 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* New Password */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  New Password <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter at least 6 characters"
                    className="w-full text-xs pl-10 pr-10 py-3 rounded-xl border border-slate-700 bg-[#161F33] text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm New Password */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Confirm New Password <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full text-xs pl-10 pr-10 py-3 rounded-xl border border-slate-700 bg-[#161F33] text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3.5 top-3.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Password Match Indicator */}
              {password && confirmPassword && (
                <div className="text-[11px] flex items-center space-x-1.5 pt-0.5">
                  {password === confirmPassword ? (
                    <span className="text-emerald-400 flex items-center space-x-1 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Passwords match</span>
                    </span>
                  ) : (
                    <span className="text-rose-400 flex items-center space-x-1 font-bold">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Passwords do not match</span>
                    </span>
                  )}
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-4 bg-blue-600 hover:bg-blue-500 active:scale-98 text-white text-xs sm:text-sm font-bold rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2 cursor-pointer mt-4"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Reset Password</span>
                  </>
                )}
              </button>
            </form>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="inline-flex items-center space-x-1.5 text-xs text-slate-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Login</span>
              </Link>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

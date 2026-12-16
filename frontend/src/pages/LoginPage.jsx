import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Shield,
  ShieldCheck,
  ArrowRight,
  UserCheck,
  Crown,
  ChevronDown,
  AlertCircle,
  Loader2,
  Users,
  Activity,
  KeyRound,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ForgotPasswordModal } from '../components/auth/ForgotPasswordModal';
import { validateEmail, validateRequired } from '../utils/validators';

export const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const { user, isAuthenticated, loginUser, logout } = useAuth();

  // Role Selection State: Mandatory selection ('ADMIN' or 'SALES_REPRESENTATIVE')
  const [selectedRole, setSelectedRole] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(
    searchParams.get('forgot') === 'true'
  );

  useEffect(() => {
    // Only auto-redirect if already logged in on initial mount
    const savedToken = localStorage.getItem('evernest_token');
    const savedUser = localStorage.getItem('evernest_user');
    if (savedToken && savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        if (parsed?.role === 'ADMIN') navigate('/admin', { replace: true });
        else if (parsed?.role === 'MANAGER') navigate('/manager', { replace: true });
        else if (parsed?.role) navigate('/sales', { replace: true });
      } catch (e) { }
    }
  }, [navigate]);

  const isAdmin = selectedRole === 'ADMIN';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const trimmedEmail = email.trim();
    const errors = {};
    if (!selectedRole) {
      errors.role = 'Please select an account role before signing in.';
    }
    const emailErr = validateEmail(trimmedEmail, { required: true });
    if (emailErr) errors.email = emailErr;
    const passErr = validateRequired(password, 'Password');
    if (passErr) errors.password = passErr;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage(errors.role || errors.email || errors.password);
      return;
    }
    setFieldErrors({});
    setEmail(trimmedEmail);

    try {
      setLoading(true);
      const res = await loginUser(trimmedEmail, password, selectedRole);

      if (res.success && res.user) {
        const userRole = res.user.role;

        if (userRole !== selectedRole) {
          if (logout) logout();
          setErrorMessage('Role mismatch: selected role does not match your account role.');
          return;
        }

        if (userRole === 'ADMIN') {
          navigate('/admin');
        } else {
          navigate('/sales');
        }
      } else {
        setErrorMessage(res.message || 'Invalid email address or password.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setErrorMessage('Authentication server error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    /* OUTER FULL-SCREEN PAGE BACKGROUND */
    <div
      className="login-page min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-10 font-sans select-none overflow-x-hidden relative bg-cover bg-center bg-no-repeat transition-colors duration-500"
      style={{
        minHeight: '100vh',
        backgroundImage: "url('/login-bg.png')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >
      {/* Dynamic Background Overlay */}
      <div className={`absolute inset-0 transition-opacity duration-500 ${isAdmin ? 'bg-slate-950/75 backdrop-blur-xs' : 'bg-slate-950/40'}`}></div>

      {/* CENTERED FLOATING LOGIN BOX CONTAINER */}
      <div
        className={`w-full max-w-5xl rounded-[28px] overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.65)] border transition-all duration-500 flex flex-col md:flex-row relative z-10 my-auto ${isAdmin
          ? 'border-purple-500/30 bg-[#0B0F19]'
          : 'border-slate-800/80 bg-[#081028]'
          }`}
      >
        {/* LEFT PANEL - Visual Visual Banner */}
        <div
          className="md:w-1/2 min-h-[380px] md:min-h-[620px] p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden text-white bg-cover bg-center bg-no-repeat transition-all duration-500"
          style={{
            backgroundImage: "url('/login-bg.png')",
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
          }}
        >
          {/* Overlay Gradient depending on selected role */}
          <div
            className={`absolute inset-0 transition-all duration-500 pointer-events-none ${isAdmin
              ? 'bg-gradient-to-t from-[#090C15]/95 via-[#131728]/80 to-purple-950/50'
              : 'bg-gradient-to-t from-[#040A1A]/90 via-[#0A142E]/70 to-blue-950/30'
              }`}
          ></div>

          {/* Left Panel Header */}
          <div className="z-10 relative">
            <div className="flex items-center space-x-2.5 mb-3">
              <div className="w-9 h-9 rounded-xl bg-white p-1 border border-white/20 shadow-md flex items-center justify-center shrink-0 overflow-hidden">
                <img src="/logo.png" alt="Growth Desk Logo" className="w-full h-full object-contain" />
              </div>
              <span className="text-sm font-extrabold tracking-wider uppercase text-white">Growth Desk</span>
            </div>

            <div className="mt-6">
              <span className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-widest border mb-3 ${isAdmin
                ? 'bg-purple-900/60 border-purple-500/40 text-purple-200'
                : 'bg-blue-900/60 border-blue-500/40 text-blue-200'
                }`}>
                {isAdmin ? (
                  <>
                    <Crown className="w-3 h-3 text-amber-400" />
                    <span>Executive Oversight</span>
                  </>
                ) : (
                  <>
                    <Users className="w-3 h-3 text-blue-400" />
                    <span>Sales Operations</span>
                  </>
                )}
              </span>
              <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-white leading-tight">
                {isAdmin ? 'System Control & Administration' : 'Empowering Real Estate Professionals'}
              </h1>
              <p className="text-xs lg:text-sm text-slate-300 mt-2 font-medium leading-relaxed max-w-md">
                {isAdmin
                  ? 'Manage team structures, monitor task allocations, analyze global revenue metrics, and maintain operational compliance.'
                  : 'Track your assigned client leads, execute daily follow-ups, arrange site visits, and close property deals seamlessly.'}
              </p>
            </div>
          </div>

          {/* Left Panel Highlights */}
          <div className="z-10 relative space-y-2.5 mt-8 md:mt-0">
            {isAdmin ? (
              <>
                <div className="flex items-center space-x-3 p-3 rounded-xl bg-slate-900/70 border border-purple-500/20 backdrop-blur-md">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-white">Full Security Oversight</h4>
                    <p className="text-[10px] text-slate-400">Manage credentials & deletion authorizations</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-3 rounded-xl bg-slate-900/70 border border-purple-500/20 backdrop-blur-md">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-xs shrink-0">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-white">Team Performance Analytics</h4>
                    <p className="text-[10px] text-slate-400">Track company-wide conversions & deal flow</p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center space-x-3 p-3 rounded-xl bg-slate-900/70 border border-blue-500/20 backdrop-blur-md">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-xs shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-white">Personalized Workflows</h4>
                    <p className="text-[10px] text-slate-400">View tasks & reminders assigned by management</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-3 rounded-xl bg-slate-900/70 border border-blue-500/20 backdrop-blur-md">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-white">Fast Client Conversion</h4>
                    <p className="text-[10px] text-slate-400">Qualify sales leads & schedule property tours</p>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* RIGHT PANEL - Dynamic Form Container */}
        <div
          className={`md:w-1/2 p-8 lg:p-12 flex flex-col justify-between items-center relative overflow-hidden transition-all duration-500 ${isAdmin
            ? 'bg-gradient-to-br from-[#0B0F19] via-[#111827] to-[#1E1B4B] text-white'
            : 'bg-gradient-to-tr from-[#EBF3FF] via-[#F4F8FF] to-[#E6F0FF] text-slate-900'
            }`}
        >
          {/* Glowing Ambient Orbs */}
          {isAdmin ? (
            <>
              <div className="absolute -top-24 -right-24 w-80 h-80 bg-purple-600/20 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-amber-500/15 rounded-full blur-3xl pointer-events-none"></div>
            </>
          ) : (
            <>
              <div className="absolute -top-24 -right-24 w-80 h-80 bg-blue-300/30 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-indigo-200/40 rounded-full blur-3xl pointer-events-none"></div>
            </>
          )}

          {/* Top Security Access Badge */}
          <div className="w-full flex items-center justify-between mb-4 z-10">
            {/* Role Indicator Pill */}
            <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${isAdmin
              ? 'bg-amber-400/10 border-amber-400/40 text-amber-300'
              : 'bg-blue-600/10 border-blue-300/60 text-blue-700'
              }`}>
              {isAdmin ? <Crown className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
              <span>{isAdmin ? 'Admin Control' : 'Sales Representative'}</span>
            </div>

            <div className={`flex items-center space-x-2 text-[11px] px-3.5 py-1.5 rounded-full border shadow-xs backdrop-blur-md ${isAdmin
              ? 'bg-slate-900/80 border-purple-500/40 text-slate-300'
              : 'bg-white/70 border-blue-100/80 text-slate-600'
              }`}>
              <Shield className={`w-3.5 h-3.5 ${isAdmin ? 'text-amber-400' : 'text-blue-600'}`} />
              <span className="font-bold">Protected Session</span>
            </div>
          </div>

          {/* Main Form Container */}
          <div className="w-full max-w-md my-auto space-y-5 z-10">

            {/* ROLE SELECTOR DROPDOWN */}
            <div className="w-full">
              <label className={`block text-[11px] font-black uppercase tracking-wider mb-1.5 ${isAdmin ? 'text-purple-300' : 'text-slate-600'}`}>
                Select Account Role:
              </label>
              <div className="relative">
                <div className={`absolute left-3.5 top-3 pointer-events-none ${isAdmin ? 'text-amber-400' : 'text-blue-600'}`}>
                  {isAdmin ? <Crown className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                </div>
                <select
                  value={selectedRole}
                  required
                  onChange={(e) => {
                    setSelectedRole(e.target.value);
                    setErrorMessage('');
                    setInfoMessage('');
                    setFieldErrors((prev) => ({ ...prev, role: '' }));
                  }}
                  className={`w-full appearance-none pl-10 pr-10 py-3 text-xs sm:text-sm font-extrabold rounded-xl border focus:outline-none transition-all cursor-pointer shadow-xs ${isAdmin
                    ? 'bg-[#161F33] text-white border-purple-500/50 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30'
                    : 'bg-white text-slate-900 border-blue-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
                    }`}
                >
                  <option value="" disabled className="text-slate-400 bg-white font-medium">
                    Select Account Role...
                  </option>
                  <option value="ADMIN" className="text-slate-900 bg-white font-bold">
                    Administrator Portal (ADMIN)
                  </option>
                  <option value="SALES_REPRESENTATIVE" className="text-slate-900 bg-white font-bold">
                    Sales Representative Portal (SALES_REPRESENTATIVE)
                  </option>
                </select>
                <ChevronDown className={`w-4 h-4 absolute right-3.5 top-3.5 pointer-events-none ${isAdmin ? 'text-purple-300' : 'text-slate-400'}`} />
              </div>
              {fieldErrors.role && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{fieldErrors.role}</p>
              )}
            </div>

            {/* Header Titles */}
            <div>
              <span className={`text-[11px] font-extrabold tracking-widest uppercase ${isAdmin ? 'text-amber-400' : 'text-blue-600'}`}>
                {isAdmin ? 'HIGH SECURITY LOG IN' : 'SALES REPRESENTATIVE ACCESS'}
              </span>
              <h2 className={`text-2xl sm:text-3xl font-black tracking-tight mt-0.5 mb-1 ${isAdmin ? 'text-white' : 'text-slate-900'}`}>
                {isAdmin ? 'Sign in to Admin Portal' : 'Sign in to Sales Portal'}
              </h2>
              <p className={`text-xs sm:text-sm font-normal leading-relaxed ${isAdmin ? 'text-slate-400' : 'text-slate-500'}`}>
                {isAdmin
                  ? 'Enter administrator credentials to access system parameters & controls.'
                  : 'Enter your credentials to access your daily tasks, leads, and clients.'}
              </p>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center space-x-2 text-xs text-rose-700 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Info Message */}
            {infoMessage && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center space-x-2 text-xs text-blue-700 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-blue-600" />
                <span>{infoMessage}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {/* Email Field */}
              <div>
                <div className="relative">
                  <Mail className={`w-4 h-4 absolute left-4 top-3.5 ${isAdmin ? 'text-purple-300' : 'text-slate-400'}`} />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }}
                    placeholder={isAdmin ? 'Administrator email address' : 'Sales Representative email'}
                    className={`w-full text-xs sm:text-sm pl-11 pr-4 py-3 rounded-xl border focus:outline-none transition-all font-medium shadow-xs ${isAdmin
                      ? 'bg-[#161F33] text-white placeholder-slate-400 border-purple-500/30 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20'
                      : 'bg-white text-slate-900 placeholder-slate-400 border-slate-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
                      }`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-rose-500 font-medium">{fieldErrors.email}</p>
                )}
              </div>

              {/* Password Field */}
              <div>
                <div className="relative">
                  <Lock className={`w-4 h-4 absolute left-4 top-3.5 ${isAdmin ? 'text-purple-300' : 'text-slate-400'}`} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, password: '' }));
                    }}
                    placeholder="Password"
                    className={`w-full text-xs sm:text-sm pl-11 pr-11 py-3 rounded-xl border focus:outline-none transition-all font-medium shadow-xs ${isAdmin
                      ? 'bg-[#161F33] text-white placeholder-slate-400 border-purple-500/30 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20'
                      : 'bg-white text-slate-900 placeholder-slate-400 border-slate-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
                      }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute right-4 top-3.5 transition-colors ${isAdmin ? 'text-purple-300 hover:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-rose-500 font-medium">{fieldErrors.password}</p>
                )}
              </div>

              {/* Remember Me & Forgot Password Row */}
              <div className="flex items-center justify-between text-xs font-medium pt-1">
                <label className={`flex items-center space-x-2 cursor-pointer ${isAdmin ? 'text-slate-300' : 'text-slate-600'}`}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className={`w-4 h-4 rounded border-slate-300 ${isAdmin ? 'text-purple-600 focus:ring-purple-500' : 'text-blue-600 focus:ring-blue-500'}`}
                  />
                  <span>Remember me</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsForgotPasswordOpen(true)}
                  className={`text-xs font-bold hover:underline transition-colors cursor-pointer ${isAdmin ? 'text-purple-400 hover:text-purple-300' : 'text-blue-600 hover:text-blue-700'}`}
                >
                  Forgot Password?
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className={`w-full py-3.5 px-4 text-xs sm:text-sm font-bold rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2 cursor-pointer mt-3 active:scale-98 ${isAdmin
                  ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-purple-600/30'
                  : 'bg-[#2563EB] hover:bg-blue-700 active:bg-blue-800 text-white shadow-blue-500/20'
                  }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    {isAdmin ? <ShieldCheck className="w-4 h-4 text-amber-400" /> : <ArrowRight className="w-4 h-4" />}
                    <span>{isAdmin ? 'Sign In as Administrator' : 'Sign In as Sales Rep'}</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer Copyright */}
          <div className={`text-[11px] font-medium z-10 ${isAdmin ? 'text-slate-500' : 'text-slate-400'}`}>
            © 2026 Growth Desk • {isAdmin ? 'Admin Portal Mode' : 'Sales Representative Mode'}
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <ForgotPasswordModal
        isOpen={isForgotPasswordOpen}
        onClose={() => setIsForgotPasswordOpen(false)}
        initialEmail={email}
      />
    </div>
  );
};

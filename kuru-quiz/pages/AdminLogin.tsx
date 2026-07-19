
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getStats } from '../src/lib/api.ts';
import { login, signup } from '../src/lib/auth.ts';
import { LogIn, ArrowLeft, AlertCircle, Crown, Users, FileQuestion, Cat, UserKey, UserPlus, BookOpen, ShieldCheck, MailWarning, KeyRound, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AdminLoginProps {
  onLogin: (role: string) => void;
}

const AdminLogin: React.FC<AdminLoginProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [showReadme, setShowReadme] = useState(false);
  const [totalUsers, setTotalUsers] = useState<number | string>('...');
  const [activeQuizzes, setActiveQuizzes] = useState<number | string>('...');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const stats = await getStats();
        setTotalUsers(stats.totalUsers || 0);
        setActiveQuizzes(stats.activeQuizzes || 0);
      } catch (err) {
        console.error("Failed to fetch stats:", err);
        setTotalUsers('?');
        setActiveQuizzes('?');
      }
    };

    fetchStats();
  }, []);

  const performAuth = async (u: string, p: string) => {
    setLoading(true);
    setError('');

    const loginEmail = u.includes('@') ? u : `${u}@kuruquiz.com`;
    const loginPassword = p;

    try {
      if (authMode === 'signup') {
        if (loginPassword.length < 8) {
          setError('Password minimal 8 karakter.');
          return;
        }
        if (loginPassword !== confirmPassword) {
          setError('Konfirmasi password tidak sama.');
          return;
        }
      }

      const user = authMode === 'signup'
        ? await signup({ name: displayName.trim(), username: loginEmail, password: loginPassword })
        : await login(loginEmail, loginPassword);
      onLogin(user.role);
      navigate('/admin');
    } catch (err: any) {
      console.error("Auth Error:", err.message);
      if (err.code === 'INVALID_CREDENTIALS' || err.message.includes('INVALID_CREDENTIALS')) {
        setError('Username atau Password salah.');
      } else if (err.code === 'EMAIL_ALREADY_REGISTERED' || err.message.includes('EMAIL_ALREADY_REGISTERED')) {
        setError('Email sudah terdaftar. Silakan Sign In.');
      } else {
        setError(`Error: ${err.message || 'Backend tidak dapat dihubungi.'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    performAuth(username, password);
  };

  const switchMode = (mode: 'signin' | 'signup') => {
    setAuthMode(mode);
    setError('');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-[#E2E6F0] to-[#CBD2E3] flex items-center justify-center p-6 font-sans animate-in fade-in zoom-in-95 duration-500">
      <AnimatePresence>
        {showReadme && (
          <motion.div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="readme-title"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-lg rounded-[24px] bg-white p-6 shadow-2xl border border-white/70 relative"
            >
              <button
                type="button"
                onClick={() => setShowReadme(false)}
                className="absolute right-4 top-4 w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors"
                aria-label="Tutup README"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="pr-10">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#1D1A5B]/10 px-3 py-1 mb-4">
                  <BookOpen className="w-4 h-4 text-[#1D1A5B]" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#1D1A5B]">README Singkat</span>
                </div>
                <h3 id="readme-title" className="text-2xl font-black text-[#1D1A5B] tracking-tight mb-2">
                  Informasi Kuru Quiz
                </h3>
                <p className="text-sm text-slate-600 font-medium mb-5">
                  Catatan penggunaan dan keamanan akun host.
                </p>
              </div>

              <div className="grid gap-3 text-sm leading-relaxed text-slate-700">
                <div className="flex gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-3">
                  <FileQuestion className="w-5 h-5 shrink-0 text-[#1D1A5B] mt-0.5" />
                  <span>Game quiz interaktif ini terinspirasi dari pengalaman bermain seperti Kahoot, tetapi bukan produk resmi dan tidak berafiliasi dengan Kahoot.</span>
                </div>
                <div className="flex gap-3 rounded-2xl bg-emerald-50 border border-emerald-100 p-3">
                  <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
                  <span>Password disimpan sebagai hash bcrypt satu arah dengan cost factor 12, bukan plain text dan bukan enkripsi yang bisa didekripsi.</span>
                </div>
                <div className="flex gap-3 rounded-2xl bg-yellow-50 border border-yellow-100 p-3">
                  <MailWarning className="w-5 h-5 shrink-0 text-yellow-600 mt-0.5" />
                  <span>Gunakan email/username khusus untuk kuis ini. Tidak disarankan memakai email pribadi atau email kerja yang valid.</span>
                </div>
                <div className="flex gap-3 rounded-2xl bg-red-50 border border-red-100 p-3">
                  <KeyRound className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
                  <span>Fitur forgot password belum tersedia. Jika lupa password, reset perlu dilakukan oleh admin/operator database.</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-[1200px] w-full flex flex-col-reverse lg:grid lg:grid-cols-[1.4fr_1fr] gap-6">
        
        {/* LEFT PANEL (HERO CARD) */}
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="relative rounded-[28px] p-8 lg:p-10 flex flex-col justify-between min-h-[420px] bg-[linear-gradient(135deg,#8B1E2D_0%,#2A2A72_45%,#0A2662_100%)] before:absolute before:inset-0 before:bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.2),transparent_40%)] before:rounded-[28px] overflow-hidden"
        >
          {/* Content must be relative z-10 to appear above the before pseudo-element */}
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-bold tracking-widest uppercase text-white/80">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
              SYSTEM ONLINE
            </div>
            
            <div className="mt-6 space-y-4">
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight drop-shadow-md text-white leading-[1.2]">
                Kuru Host Panel
              </h1>
              <p className="text-sm sm:text-base font-medium leading-relaxed text-white/80 max-w-[420px]">
                Welcome to the control center. Authentication is required to access session tracking, quiz control, and settings.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowReadme(true)}
              className="mt-8 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-black uppercase tracking-widest text-white/90 backdrop-blur-xl transition-all hover:bg-white/18 hover:text-white w-max"
            >
              <BookOpen className="w-4 h-4" />
              Buka README
            </button>
          </div>

          <div className="relative z-10 flex flex-wrap gap-6 mt-10">
            <div className="flex items-center gap-2.5 bg-transparent">
              <Users className="w-4 h-4 text-white/80" />
              <span className="text-sm font-medium text-white/90 tracking-wide">Total Users: {totalUsers}</span>
            </div>
            <div className="flex items-center gap-2.5 bg-transparent">
              <FileQuestion className="w-4 h-4 text-white/80" />
              <span className="text-sm font-medium text-white/90 tracking-wide">Active Quizzes: {activeQuizzes}</span>
            </div>
          </div>

          {/* Floating Icon */}
          <motion.div 
            animate={{ y: [0, -6, 0] }}
            transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
            className="absolute top-8 right-8 w-16 h-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center backdrop-blur-xl z-10 hidden sm:flex shadow-xl"
          >
            <Cat className="text-white w-8 h-8" />
            <div className="absolute -top-2 -right-2 bg-yellow-400 rounded-full p-1 shadow-lg">
              <Crown className="w-3 h-3 text-yellow-900" strokeWidth={3} />
            </div>
          </motion.div>
        </motion.div>

        {/* RIGHT PANEL (LOGIN CARD) */}
        <div className="flex items-center justify-center">
          <div className="w-full bg-[#E2E6F0] rounded-[28px] p-8 shadow-[0_20px_60px_rgba(0,0,0,0.08)] border border-white/50 backdrop-blur-2xl relative overflow-hidden">
            {/* Overlay gradient putih */}
            <div className="absolute inset-0 bg-gradient-to-b from-white/60 to-transparent pointer-events-none" />
            
            <button 
              onClick={() => navigate('/')}
              className="absolute top-6 left-6 z-10 group flex items-center text-gray-500 hover:text-gray-700 transition-all text-[11px] font-semibold tracking-wider"
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-1 group-hover:-translate-x-1 transition-transform" />
              BACK
            </button>

            <div className="relative z-10 flex flex-col items-center mt-4">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="inline-flex p-4 bg-gradient-to-br from-[#800F19] via-[#1D1A5B] to-[#0A2662] border border-white/20 rounded-3xl mb-4 shadow-[0_8px_32px_rgba(0,0,0,0.2)]"
              >
                <UserKey className="h-10 w-10 text-white drop-shadow-md" />
              </motion.div>
              <h2 className="text-2xl font-bold tracking-wide text-[#1D1A5B] text-center uppercase">
                {authMode === 'signin' ? 'Host Login' : 'Create Host Account'}
              </h2>
              <p className="text-sm font-medium text-slate-600 text-center mt-2">
                {authMode === 'signin' ? 'Enter your credentials to continue' : 'Create an instructor account to host quizzes'}
              </p>
            </div>

            <div className="relative z-10 mt-6 grid grid-cols-2 gap-1 rounded-2xl bg-white/40 p-1 border border-white/60 overflow-hidden">
              <motion.div
                layout
                className={`absolute top-1 bottom-1 w-[calc(50%-0.25rem)] rounded-xl bg-white shadow-sm ${authMode === 'signup' ? 'left-[calc(50%+0.125rem)]' : 'left-1'}`}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`relative z-10 h-10 rounded-xl text-xs font-extrabold uppercase tracking-widest transition-colors ${authMode === 'signin' ? 'text-[#1D1A5B]' : 'text-slate-500 hover:text-[#1D1A5B]'}`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`relative z-10 h-10 rounded-xl text-xs font-extrabold uppercase tracking-widest transition-colors ${authMode === 'signup' ? 'text-[#1D1A5B]' : 'text-slate-500 hover:text-[#1D1A5B]'}`}
              >
                Sign Up
              </button>
            </div>

            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, height: 0, y: -10 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -10 }}
                  className="relative z-10 bg-red-50 border border-red-100 text-red-600 p-4 rounded-xl text-xs mt-6 font-medium flex items-start shadow-sm"
                >
                  <AlertCircle className="h-4 w-4 mr-2 shrink-0 mt-0.5" />
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <form className="relative z-10 mt-6" onSubmit={handleLogin}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={authMode}
                  initial={{ opacity: 0, x: authMode === 'signup' ? 24 : -24, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: authMode === 'signup' ? -24 : 24, filter: 'blur(4px)' }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-4"
                >
                  {authMode === 'signup' && (
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-slate-500 tracking-widest uppercase">Display Name</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        className="w-full h-11 px-4 rounded-xl bg-white/40 border border-white/60 shadow-sm backdrop-blur-sm text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-white focus:bg-white/60 transition-all"
                        placeholder="Nama host"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold text-slate-500 tracking-widest uppercase">Username / Email</label>
                    <input
                      type="text"
                      required
                      className="w-full h-11 px-4 rounded-xl bg-white/40 border border-white/60 shadow-sm backdrop-blur-sm text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-white focus:bg-white/60 transition-all"
                      placeholder={authMode === 'signup' ? 'email@company.com' : 'Enter your username or email'}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold text-slate-500 tracking-widest uppercase">Password</label>
                    <input
                      type="password"
                      required
                      minLength={authMode === 'signup' ? 8 : undefined}
                      className="w-full h-11 px-4 rounded-xl bg-white/40 border border-white/60 shadow-sm backdrop-blur-sm text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-white focus:bg-white/60 transition-all"
                      placeholder={authMode === 'signup' ? 'Minimal 8 karakter' : 'Enter your password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>

                  {authMode === 'signup' && (
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-slate-500 tracking-widest uppercase">Confirm Password</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        className="w-full h-11 px-4 rounded-xl bg-white/40 border border-white/60 shadow-sm backdrop-blur-sm text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-white focus:bg-white/60 transition-all"
                        placeholder="Ulangi password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl text-[16px] font-bold text-white bg-gradient-to-t from-[#800F19] via-[#1D1A5B] to-[#0A2662] border border-white/20 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.5)] transition-all duration-300 hover:opacity-90 active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex justify-center items-center gap-2 mt-6"
              >
                {loading ? (
                  <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    {authMode === 'signin' ? 'Sign In' : 'Create Account'}
                    {authMode === 'signin' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  </>
                )}
              </button>
            </form>
            
          </div>
        </div>

      </div>
    </div>
  );
};

export default AdminLogin;


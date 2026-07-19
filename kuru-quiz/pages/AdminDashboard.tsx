import React, { useState, useEffect } from 'react';
import { BookOpen, LogOut, Plus, Play, Pencil, Trash2, Settings, Home, BarChart3, HelpCircle, Copy, Download, ChevronUp, ChevronDown, MessageSquare, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { createRoom, deleteQuizById, duplicateQuizById, getQuiz, listQuizzes } from '../src/lib/api.ts';
import { getStoredUser } from '../src/lib/auth.ts';
import { Quiz } from '../types.ts';
import * as XLSX from 'xlsx';

interface AdminDashboardProps {
  onLogout: () => void;
  userRole: 'admin' | 'instructor';
}

export default function AdminDashboard({ onLogout, userRole }: AdminDashboardProps) {
  const navigate = useNavigate();
  
  // States
  const [quizzes, setQuizzes] = useState<(Quiz & { questionCount?: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('koleksi'); // 'koleksi', 'laporan', 'bantuan', 'feedback'
  const [minimizedMap, setMinimizedMap] = useState<Record<string, boolean>>({});
  const [currentUserEmail, setCurrentUserEmail] = useState<string>('Memuat...');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [duplicateConfirmQuiz, setDuplicateConfirmQuiz] = useState<Quiz | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  
  // Style konsisten dari App.tsx (Bento box / Glassmorphism)
  const baseGlass = "backdrop-blur-2xl bg-white/40 border border-white/60 shadow-[0_8px_30px_rgba(0,0,0,0.04)]";

  useEffect(() => {
    const user = getStoredUser();
    if (user?.email) setCurrentUserEmail(user.email);
    fetchQuizzes();
  }, []);

  const fetchQuizzes = async () => {
    try {
      const result = await listQuizzes();
      setQuizzes(result.quizzes);
    } catch (error) {
      console.error("Error fetching quizzes:", error);
    } finally {
      setLoading(false);
    }
  };

  const startQuiz = async (quiz: Quiz) => {
    try {
      const result = await createRoom(quiz.id);
      navigate(`/host/${result.room.pin}`);
    } catch (error) {
      console.error("Error starting quiz:", error);
      alert("Gagal memulai kuis");
    }
  };

  const deleteQuiz = async (quizId: string) => {
    setIsDeleting(true);
    try {
      await deleteQuizById(quizId);
      setQuizzes(quizzes.filter(q => q.id !== quizId));
      setDeleteConfirmId(null);
    } catch (error) {
      console.error("Error deleting quiz:", error);
      alert("Gagal menghapus kuis");
    } finally {
      setIsDeleting(false);
    }
  };

  const duplicateQuiz = async (quiz: Quiz) => {
    setIsDuplicating(true);
    try {
      await duplicateQuizById(quiz.id);
      fetchQuizzes();
      alert(`Kuis "${quiz.title}" berhasil diduplikasi!`);
      setDuplicateConfirmQuiz(null);
    } catch (error) {
      console.error("Error duplicating quiz:", error);
      alert("Gagal menduplikasi kuis");
    } finally {
      setIsDuplicating(false);
    }
  };

  const downloadQuiz = async (quiz: Quiz) => {
    try {
      const { questions } = await getQuiz(quiz.id);
      if (!questions || questions.length === 0) {
        alert("Kuis ini tidak memiliki pertanyaan untuk diunduh.");
        return;
      }

      // Format data untuk Excel
      // Kolom A: Tipe Kuis, Kolom B: Soal, Kolom C-F: Opsi A-D
      const headers = ["Tipe Kuis", "Soal", "Opsi A", "Opsi B", "Opsi C", "Opsi D"];
      const excelData = [headers];

      questions.forEach(q => {
        const typeLabel = q.type === 'multiple-choice' ? 'pg' : q.type === 'true-false' ? 'benarsalah' : 'puzzle';
        const row: any[] = [typeLabel, q.questionText];
        const options = q.options || [];
        
        // Ambil 4 opsi pertama (atau isi dengan empty string jika kurang)
        for (let i = 0; i < 4; i++) {
          const opt = options[i] || '';
          if (i === q.correctAnswerIndex && opt !== '') {
            row.push(`*${opt}`);
          } else {
            row.push(opt);
          }
        }
        
        excelData.push(row);
      });

      // Buat workbook dan worksheet
      const worksheet = XLSX.utils.aoa_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Questions");

      // Download file
      XLSX.writeFile(workbook, `${quiz.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_export.xlsx`);
    } catch (error) {
      console.error("Error downloading quiz:", error);
      alert("Gagal mengunduh kuis");
    }
  };

  const toggleMinimize = (id: string) => {
    setMinimizedMap(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-white via-[#E2E6F0] to-[#CBD2E3]">
      <div className="w-full p-4 sm:p-6 md:p-8 max-w-[1600px] mx-auto animate-in fade-in zoom-in-95 duration-500">
        
        {/* Container Utama: Sidebar (Kiri) & Konten (Kanan) */}
        <div className="flex flex-col lg:flex-row gap-6 h-full min-h-[calc(100vh-4rem)] w-full">
        
        {/* --- SIDEBAR PANEL --- */}
        <aside className={`w-full lg:w-72 flex flex-col justify-between ${baseGlass} rounded-[2.5rem] p-6 shrink-0`}>
          <div className="flex flex-col gap-6">
            
            {/* Logo area */}
            <div className="flex items-center gap-4 px-2 pt-2 pb-4">
              <div className="w-12 h-12 rounded-[1rem] bg-gradient-to-br from-[#800F19] to-[#1D1A5B] flex items-center justify-center shadow-inner text-white">
                <BookOpen size={24} strokeWidth={2.5} />
              </div>
              <span className="text-2xl font-extrabold tracking-tight text-[#1D1A5B] leading-none">
                KURU <br/><span className="text-[#800F19] text-lg">QUIZ</span>
              </span>
            </div>

            {/* Tombol Buat Kuis Baru */}
            <button 
              onClick={() => navigate('/admin/create')}
              className="w-full rounded-[1.2rem] py-4 px-4 font-bold text-[14px] text-white bg-gradient-to-t from-[#800F19] via-[#1D1A5B] to-[#0A2662] hover:opacity-90 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.4)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 group border border-white/20"
            >
              <Plus size={18} strokeWidth={3} className="group-hover:rotate-90 transition-transform duration-300 shrink-0" />
              <span>BUAT KUIS BARU</span>
            </button>

            {/* Menu Navigasi */}
            <nav className="flex flex-col gap-2 mt-2">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-4 mb-2">Workspace</p>
              
              <button 
                onClick={() => setActiveTab('koleksi')}
                className={`flex items-center gap-3 px-4 py-3.5 rounded-[1rem] font-bold shadow-sm border transition-all ${activeTab === 'koleksi' ? 'bg-white/60 text-[#1D1A5B] border-white/80' : 'text-slate-500 hover:bg-white/40 hover:text-[#1D1A5B] border-transparent'}`}
              >
                <Home size={18} strokeWidth={2.5} />
                <span>Koleksi Kuis</span>
              </button>
              
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-4 mt-6 mb-2">Insights</p>
              
              <button 
                onClick={() => setActiveTab('laporan')}
                className={`flex items-center gap-3 px-4 py-3.5 rounded-[1rem] font-semibold transition-all border ${activeTab === 'laporan' ? 'bg-white/60 text-[#1D1A5B] border-white/80' : 'text-slate-500 hover:bg-white/40 hover:text-[#1D1A5B] border-transparent'}`}
              >
                <BarChart3 size={18} strokeWidth={2.5} />
                <span>Laporan & Analitik</span>
              </button>

              <button 
                onClick={() => setActiveTab('bantuan')}
                className={`flex items-center gap-3 px-4 py-3.5 rounded-[1rem] font-semibold transition-all border ${activeTab === 'bantuan' ? 'bg-white/60 text-[#1D1A5B] border-white/80' : 'text-slate-500 hover:bg-white/40 hover:text-[#1D1A5B] border-transparent'}`}
              >
                <HelpCircle size={18} strokeWidth={2.5} />
                <span>Pusat Bantuan</span>
              </button>
            </nav>
          </div>

          {/* Bagian Bawah Sidebar (Feedback & Logout) */}
          <div className="mt-10 flex flex-col gap-3">
            {/* Kartu Feedback */}
            <div className="p-4 rounded-[1.5rem] bg-gradient-to-br from-white/70 to-white/30 border border-white/80 shadow-sm relative overflow-hidden group mb-2">
              <div className="absolute -right-4 -top-4 w-20 h-20 bg-blue-400/10 rounded-full blur-xl group-hover:bg-blue-400/20 transition-all"></div>
              <div className="absolute -left-4 -bottom-4 w-20 h-20 bg-red-400/10 rounded-full blur-xl group-hover:bg-red-400/20 transition-all"></div>
              
              <div className="relative z-10 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-[#1D1A5B]">
                  <MessageSquare size={18} strokeWidth={2.5} />
                  <span className="font-extrabold text-sm tracking-tight">Punya Masukan?</span>
                </div>
                <p className="text-[11px] text-slate-500 font-semibold leading-relaxed">
                  Bantu kami meningkatkan Kuru Quiz. Ide Anda sangat berarti!
                </p>
                <button 
                  onClick={() => setActiveTab('feedback')}
                  className="mt-2 w-full py-2.5 bg-white hover:bg-[#1D1A5B] text-[#1D1A5B] hover:text-white text-xs font-bold rounded-xl shadow-sm transition-colors border border-white/80"
                >
                  Kirim Feedback
                </button>
              </div>
            </div>

            {/* Tombol Logout */}
            <button 
              onClick={onLogout}
              className="w-full py-3.5 rounded-xl bg-white/40 hover:bg-red-50 hover:text-red-600 border border-white/60 flex items-center justify-center gap-2 text-slate-500 font-bold text-sm transition-all shadow-sm"
              title="Logout"
            >
              <LogOut size={18} strokeWidth={2.5} />
              <span>Keluar Akun</span>
            </button>
          </div>
        </aside>

        {/* --- MAIN CONTENT AREA --- */}
        <main className="flex-1 flex flex-col gap-6 min-h-[calc(100vh-4rem)] w-full min-w-0">
          
          {/* Header Dashboard */}
          <div className={`w-full ${baseGlass} rounded-[2.5rem] p-6 sm:p-8 relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between shadow-sm gap-4 sm:gap-0 shrink-0`}>
            <div className="absolute top-0 right-0 w-80 h-80 bg-[#1D1A5B]/10 blur-[80px] rounded-full pointer-events-none -translate-y-1/2 translate-x-1/4" />
            <div className="absolute bottom-0 left-0 w-60 h-60 bg-[#800F19]/5 blur-[60px] rounded-full pointer-events-none translate-y-1/2 -translate-x-1/4" />
            
            <div className="relative z-10">
              <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1D1A5B] tracking-tight mb-2">
                {activeTab === 'koleksi' && 'Koleksi Kuis Anda'}
                {activeTab === 'laporan' && 'Laporan & Analitik'}
                {activeTab === 'bantuan' && 'Pusat Bantuan'}
                {activeTab === 'feedback' && 'Kirim Feedback'}
              </h1>
              <p className="text-slate-600 font-medium max-w-xl">
                {activeTab === 'koleksi' && 'Pilih kuis yang ingin Anda mainkan atau buat kuis baru.'}
                {activeTab !== 'koleksi' && 'Fitur ini sedang dalam tahap pengembangan.'}
              </p>
            </div>
            
            {/* Profil Identitas Instructor */}
            <div className="relative z-10 flex flex-col sm:items-end">
              <span className="px-2.5 py-1 rounded-md bg-white/60 border border-white/80 text-[#1D1A5B] text-[10px] font-extrabold uppercase tracking-widest leading-none mb-1.5 shadow-sm inline-block w-max">
                {userRole}
              </span>
              <span className="text-sm font-bold text-slate-700 bg-white/40 px-3 py-1.5 rounded-lg border border-white/60 shadow-sm backdrop-blur-sm">
                {currentUserEmail}
              </span>
            </div>
          </div>

          {/* Konten Berdasarkan Tab Aktif */}
          {activeTab === 'koleksi' && (
            <div key="koleksi" className="flex flex-col gap-5 flex-1 animate-in fade-in zoom-in-95 duration-500">
              {loading ? (
                <div className={`w-full ${baseGlass} rounded-[2.5rem] p-24 flex flex-col items-center justify-center h-full min-h-[400px]`}>
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#1D1A5B]/20 border-t-[#1D1A5B]"></div>
                  <p className="mt-4 text-[#1D1A5B] font-bold uppercase tracking-widest animate-pulse text-sm">Memuat data kuis...</p>
                </div>
              ) : quizzes.length === 0 ? (
                <div className={`w-full ${baseGlass} rounded-[2.5rem] p-16 text-center flex flex-col items-center justify-center h-full min-h-[400px]`}>
                  <div className="bg-white/50 p-6 rounded-full mb-6 shadow-sm border border-white/60">
                    <BookOpen className="h-16 w-16 text-[#1D1A5B]/40" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-[#1D1A5B] mb-3">Belum Ada Materi Tersimpan</h3>
                  <p className="text-slate-600 font-medium max-w-sm mb-8 leading-relaxed">
                    Mulai buat kuis pertama Anda untuk digunakan pada sesi pelatihan.
                  </p>
                  <button 
                    onClick={() => navigate('/admin/create')}
                    className="px-8 py-3.5 bg-gradient-to-br from-[#800F19] to-[#1D1A5B] text-white rounded-xl font-bold hover:opacity-90 transition-all shadow-lg"
                  >
                    Buat Kuis Sekarang
                  </button>
                </div>
              ) : (
                quizzes.map((quiz) => {
                  const isMinimized = minimizedMap[quiz.id] || false;
                  const formattedDate = quiz.createdAt ? new Date(quiz.createdAt).toLocaleDateString('id-ID') : '';
                  
                  return (
                    <div key={quiz.id} className={`w-full ${baseGlass} rounded-[1.5rem] overflow-hidden flex ${isMinimized ? 'flex-row items-stretch h-[150px]' : 'flex-col md:flex-row'} group hover:-translate-y-1 transition-all duration-300 shadow-sm hover:shadow-xl`}>
                      
                      {/* Bagian Gambar */}
                      <div className={`relative overflow-hidden shrink-0 bg-[#1D1A5B]/10 transition-all duration-300 ${isMinimized ? 'w-48 md:w-64 h-full' : 'w-full md:w-80 lg:w-96 h-48 md:h-auto md:min-h-[240px]'}`}>
                        <img 
                          src={`https://picsum.photos/seed/${quiz.id}/800/600`} 
                          alt="Materi Image" 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                        
                        {/* ID badge */}
                        <div className={`absolute ${isMinimized ? 'top-2 left-2 scale-90 origin-top-left' : 'top-3 left-3'} bg-black/60 backdrop-blur-md rounded-md px-2 py-1 flex items-center gap-1 border border-white/20 transition-all`}>
                          <Settings size={10} className="text-white" />
                          <span className="text-[10px] font-bold tracking-wider text-white drop-shadow-sm">
                            ID: {quiz.id.split('_').filter(p => /^\d+$/.test(p)).pop() || quiz.id.slice(0, 8).toUpperCase()}
                          </span>
                        </div>
                        
                        {/* Jumlah Soal pada Gambar (Hanya saat Maximize) */}
                        {!isMinimized && (
                          <div className="absolute bottom-4 right-4 bg-white/90 backdrop-blur-md rounded-lg px-3 py-1.5 flex items-center gap-1.5 shadow-md transition-all">
                            <HelpCircle size={14} className="text-[#1D1A5B]" />
                            <span className="text-xs font-bold text-[#1D1A5B]">{quiz.questionCount || 0} Soal</span>
                          </div>
                        )}
                      </div>
                      
                      {/* Bagian Konten */}
                      <div className={`flex flex-col flex-1 bg-white/20 backdrop-blur-sm relative transition-all duration-300 ${isMinimized ? 'py-4 px-6 md:px-8 justify-center min-w-0' : 'p-6 md:p-8'}`}>
                        
                        {/* Layout Berubah Berdasarkan State Minimize */}
                        {isMinimized ? (
                          // --- LAYOUT MINIMIZED ---
                          <div className="flex items-center justify-between w-full h-full gap-4">
                            <div className="flex flex-col justify-center min-w-0">
                              <h3 className="text-2xl font-extrabold text-[#1D1A5B] tracking-tight mb-2 truncate">
                                {quiz.title}
                              </h3>
                              <div className="flex items-center gap-1.5 text-slate-600">
                                <HelpCircle size={16} className="shrink-0" />
                                <span className="text-sm font-bold truncate">{quiz.questionCount || 0} Soal</span>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-3">
                              <button 
                                onClick={() => startQuiz(quiz)}
                                className="rounded-xl py-2.5 px-6 font-bold text-sm text-white bg-gradient-to-br from-[#800F19] to-[#b31926] hover:opacity-90 shadow-[0_4px_12px_rgba(128,15,25,0.3)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 border border-white/20"
                              >
                                <Play size={16} fill="currentColor" /> MAINKAN
                              </button>
                              <button 
                                onClick={() => toggleMinimize(quiz.id)}
                                className="w-10 h-10 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-[#1D1A5B] transition-colors shadow-sm"
                                title="Perluas"
                              >
                                <ChevronDown size={20} strokeWidth={2.5} />
                              </button>
                            </div>
                          </div>
                        ) : (
                          // --- LAYOUT MAXIMIZED ---
                          <>
                            <div className="flex sm:flex-row sm:items-start justify-between gap-4 mb-2">
                              <div className="flex-1">
                                <h3 className="text-2xl font-extrabold text-[#1D1A5B] tracking-tight mb-2">
                                  {quiz.title}
                                </h3>
                                <p className="text-sm text-slate-600 font-medium line-clamp-2">
                                  {quiz.description || "Tidak ada deskripsi untuk materi pelatihan ini."}
                                </p>
                              </div>
                              
                              <div className="flex items-center gap-3 shrink-0">
                                {formattedDate && (
                                  <span className="text-[11px] font-bold text-slate-500 bg-white/60 border border-white/80 px-3 py-1.5 rounded-full shadow-sm hidden sm:inline-block">
                                    Dibuat: {formattedDate}
                                  </span>
                                )}
                                <button 
                                  onClick={() => toggleMinimize(quiz.id)}
                                  className="w-10 h-10 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-[#1D1A5B] transition-colors shadow-sm"
                                  title="Perkecil"
                                >
                                  <ChevronUp size={20} strokeWidth={2.5} />
                                </button>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-4 mb-6">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                                <Play size={12} className="text-emerald-500" /> Dimainkan: 42x
                              </div>
                              <div className="w-1 h-1 rounded-full bg-slate-300"></div>
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                                <BarChart3 size={12} className="text-blue-500" /> Rata-rata skor: 78%
                              </div>
                            </div>
                            
                            <div className="flex-1 min-h-[1rem]"></div>
                            
                            <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-white/40 relative z-10">
                              <button 
                                onClick={() => startQuiz(quiz)}
                                className="flex-1 sm:flex-none sm:w-40 rounded-[1rem] py-3 font-bold text-sm text-white bg-gradient-to-br from-[#800F19] to-[#b31926] hover:opacity-90 shadow-[0_4px_12px_rgba(128,15,25,0.3)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 border border-white/20"
                              >
                                <Play size={16} fill="currentColor" /> MAINKAN
                              </button>
                              
                              <div className="flex items-center gap-2 sm:ml-auto">
                                <button 
                                  onClick={() => navigate(`/admin/edit/${quiz.id}`)}
                                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-blue-600 transition-colors shadow-sm" 
                                  title="Edit Kuis"
                                >
                                  <Pencil size={18} strokeWidth={2.5} />
                                </button>
                                <button 
                                  onClick={() => setDuplicateConfirmQuiz(quiz)}
                                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-[#1D1A5B] transition-colors shadow-sm" 
                                  title="Duplikasi"
                                >
                                  <Copy size={18} strokeWidth={2.5} />
                                </button>
                                <button 
                                  onClick={() => downloadQuiz(quiz)}
                                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-[#1D1A5B] transition-colors shadow-sm" 
                                  title="Download"
                                >
                                  <Download size={18} strokeWidth={2.5} />
                                </button>
                                <button 
                                  onClick={() => setDeleteConfirmId(quiz.id)}
                                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-red-600 transition-colors shadow-sm" 
                                  title="Hapus"
                                >
                                  <Trash2 size={18} strokeWidth={2.5} />
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Placeholder untuk Tab Selain Koleksi */}
          {activeTab !== 'koleksi' && (
            <div key={activeTab} className={`w-full ${baseGlass} rounded-[2.5rem] p-16 text-center flex flex-col items-center justify-center flex-1 min-h-[400px] animate-in fade-in zoom-in-95 duration-500`}>
              <div className="bg-white/50 p-6 rounded-full mb-6 shadow-sm border border-white/60">
                {activeTab === 'laporan' && <BarChart3 className="h-16 w-16 text-[#1D1A5B]/40" />}
                {activeTab === 'bantuan' && <HelpCircle className="h-16 w-16 text-[#1D1A5B]/40" />}
                {activeTab === 'feedback' && <MessageSquare className="h-16 w-16 text-[#1D1A5B]/40" />}
              </div>
              <h3 className="text-2xl font-extrabold text-[#1D1A5B] mb-3">Segera Hadir</h3>
              <p className="text-slate-600 font-medium max-w-sm leading-relaxed">
                Halaman ini sedang dalam tahap pengembangan dan akan tersedia pada pembaruan berikutnya.
              </p>
            </div>
          )}

        </main>
      </div>
      </div>

      {/* Custom Deletion Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isDeleting && setDeleteConfirmId(null)}
              className="absolute inset-0 bg-[#1D1A5B]/40 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] p-8 shadow-2xl border border-white/20 overflow-hidden"
            >
              <div className="absolute -right-10 -top-10 w-40 h-40 bg-red-500/5 rounded-full blur-3xl"></div>
              <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-blue-500/5 rounded-full blur-3xl"></div>
              
              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-20 h-20 rounded-3xl bg-red-50 flex items-center justify-center mb-6 shadow-inner">
                  <AlertTriangle size={40} className="text-red-500" strokeWidth={2.5} />
                </div>
                
                <h3 className="text-2xl font-extrabold text-[#1D1A5B] tracking-tight mb-3">Hapus Kuis?</h3>
                <p className="text-slate-500 font-medium leading-relaxed mb-8">
                  Tindakan ini tidak dapat dibatalkan. Semua data pertanyaan dan laporan terkait kuis ini akan dihapus secara permanen.
                </p>
                
                <div className="flex flex-col sm:flex-row gap-3 w-full">
                  <button 
                    disabled={isDeleting}
                    onClick={() => setDeleteConfirmId(null)}
                    className="flex-1 py-4 rounded-2xl font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 transition-colors active:scale-[0.98] disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button 
                    disabled={isDeleting}
                    onClick={() => deleteConfirmId && deleteQuiz(deleteConfirmId)}
                    className="flex-1 py-4 rounded-2xl font-bold text-white bg-gradient-to-r from-red-600 to-red-500 hover:opacity-90 shadow-lg shadow-red-500/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isDeleting ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <Trash2 size={18} strokeWidth={2.5} />
                        <span>Hapus Sekarang</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Custom Duplication Modal */}
      <AnimatePresence>
        {duplicateConfirmQuiz && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isDuplicating && setDuplicateConfirmQuiz(null)}
              className="absolute inset-0 bg-[#1D1A5B]/40 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] p-8 shadow-2xl border border-white/20 overflow-hidden"
            >
              <div className="absolute -right-10 -top-10 w-40 h-40 bg-blue-500/5 rounded-full blur-3xl"></div>
              
              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-20 h-20 rounded-3xl bg-blue-50 flex items-center justify-center mb-6 shadow-inner">
                  <Copy size={40} className="text-[#1D1A5B]" strokeWidth={2.5} />
                </div>
                
                <h3 className="text-2xl font-extrabold text-[#1D1A5B] tracking-tight mb-3">Duplikasi Kuis?</h3>
                <p className="text-slate-500 font-medium leading-relaxed mb-8">
                  Apakah Anda ingin menduplikasi kuis "{duplicateConfirmQuiz.title}"? Kuis baru akan dibuat dengan semua pertanyaan yang sama.
                </p>
                
                <div className="flex flex-col sm:flex-row gap-3 w-full">
                  <button 
                    disabled={isDuplicating}
                    onClick={() => setDuplicateConfirmQuiz(null)}
                    className="flex-1 py-4 rounded-2xl font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 transition-colors active:scale-[0.98] disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button 
                    disabled={isDuplicating}
                    onClick={() => duplicateQuiz(duplicateConfirmQuiz)}
                    className="flex-1 py-4 rounded-2xl font-bold text-white bg-gradient-to-r from-[#1D1A5B] to-[#0A2662] hover:opacity-90 shadow-lg shadow-blue-900/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isDuplicating ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <Copy size={18} strokeWidth={2.5} />
                        <span>Duplikasi</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

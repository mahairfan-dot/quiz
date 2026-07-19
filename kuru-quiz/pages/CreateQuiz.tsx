import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, Plus, Trash2, Image as ImageIcon, CheckCircle2, LayoutGrid, Clock, Star, Settings, Check, X, GripVertical, FileQuestion, Layers, Timer, Edit3, ImagePlus, ChevronDown, FileSpreadsheet, Upload, Bird, Fish, Rabbit, Turtle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { ApiError, createQuiz, getQuiz, updateQuiz } from '../src/lib/api.ts';
import { Question } from '../types.ts';

interface QuestionInput {
  id: number;
  type: 'multiple-choice' | 'true-false' | 'puzzle';
  text: string;
  options: string[];
  correctIndex: number;
  duration: number;
  points: string;
}

interface CreateQuizProps {
  userRole: 'admin' | 'instructor';
}

export default function CreateQuiz({ userRole }: CreateQuizProps) {
  const navigate = useNavigate();
  const { quizId } = useParams<{ quizId: string }>();
  
  const [title, setTitle] = useState('Kuis Pengetahuan Umum');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<'classic' | 'pyramid'>('classic');
  
  const [questions, setQuestions] = useState<QuestionInput[]>([
    { 
      id: Date.now(), 
      text: '', 
      options: ['', '', '', ''], 
      correctIndex: 0,
      type: 'multiple-choice', 
      duration: 20,                
      points: 'normal'         
    }
  ]);

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);

  // Layout baru: Master-Detail (Satu soal yang aktif)
  const [activeId, setActiveId] = useState(questions[0].id);
  const [sidebarTab, setSidebarTab] = useState<'questions' | 'settings'>('questions');
  
  const baseGlass = "backdrop-blur-2xl bg-white/40 border border-white/60 shadow-[0_8px_30px_rgba(0,0,0,0.04)]";
  const activeQuestion = questions.find(q => q.id === activeId) || questions[0];
  const activeIndex = questions.findIndex(q => q.id === activeId);

  const isEditing = !!quizId;

  // Load Quiz Data if Editing
  useEffect(() => {
    if (isEditing && quizId) {
      const loadQuiz = async () => {
        setFetching(true);
        try {
            const { quiz: quizData, questions: qSnap } = await getQuiz(quizId);
            if (!quizData) {
                alert("Kuis tidak ditemukan.");
                navigate('/admin');
                return;
            }
            setTitle(quizData.title || 'Kuis Pengetahuan Umum');
            setDescription(quizData.description || '');
            setMode(quizData.mode || 'classic');

            if (qSnap && qSnap.length > 0) {
                const loadedQuestions = qSnap.map((qData, idx) => {
                    return {
                        id: Date.now() + idx,
                        type: (qData.type as any) || 'multiple-choice',
                        text: qData.questionText || '',
                        options: qData.options || ['', '', '', ''],
                        correctIndex: qData.correctAnswerIndex || 0,
                        duration: qData.duration || 20,
                        points: qData.points || 'normal'
                    };
                });
                setQuestions(loadedQuestions);
                setActiveId(loadedQuestions[0].id);
            }
        } catch (error) {
            console.error("Error loading quiz:", error);
            alert("Gagal memuat data kuis.");
        } finally {
            setFetching(false);
        }
      };
      loadQuiz();
    }
  }, [quizId, isEditing, navigate]);

  const addQuestion = () => {
    const newId = Date.now();
    setQuestions([
      ...questions,
      { 
        id: newId, 
        text: '', 
        options: ['', '', '', ''], 
        correctIndex: 0,
        type: 'multiple-choice',
        duration: 20,
        points: 'normal'
      }
    ]);
    setActiveId(newId);
    setSidebarTab('questions');
  };

  const removeQuestion = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (questions.length > 1) {
      const newQuestions = questions.filter(q => q.id !== id);
      setQuestions(newQuestions);
      if (activeId === id) {
        setActiveId(newQuestions[0].id);
      }
    }
  };

  const updateActiveQuestion = (field: string, value: any) => {
    setQuestions(questions.map(q => {
      if (q.id === activeId) {
        if (field === 'type') {
          if (value === 'true-false') {
            return { ...q, [field]: value, options: ['Benar', 'Salah'], correctIndex: 0 };
          } else if (q.type === 'true-false') {
            return { ...q, [field]: value, options: ['', '', '', ''], correctIndex: 0 };
          } else if (value === 'puzzle') {
            return { ...q, [field]: value, options: ['', '', '', ''], correctIndex: -1 };
          }
        }
        return { ...q, [field]: value };
      }
      return q;
    }));
  };

  const updateActiveOptionText = (optIndex: number, value: string) => {
    setQuestions(questions.map(q => {
      if (q.id === activeId) {
        const newOptions = [...q.options];
        newOptions[optIndex] = value;
        return { ...q, options: newOptions };
      }
      return q;
    }));
  };

  const buildQuestionPayload = (q: QuestionInput, index: number): Question => {
    const filledOptions = q.options
      .map((option, originalIndex) => ({ option: option.trim(), originalIndex }))
      .filter(({ option }) => option.length > 0);

    const correctAnswerIndex = q.type === 'puzzle'
      ? -1
      : filledOptions.findIndex(({ originalIndex }) => originalIndex === q.correctIndex);

    return {
      quizId: quizId || '',
      type: q.type || 'multiple-choice',
      questionText: q.text.trim(),
      options: filledOptions.map(({ option }) => option),
      correctAnswerIndex,
      duration: q.duration,
      points: (q.points || 'normal') as Question['points'],
      order: index
    };
  };

  const getSaveErrorMessage = (error: unknown) => {
    if (error instanceof ApiError) {
      const suffix = error.code ? ` (${error.code})` : '';
      return `Gagal menyimpan kuis: ${error.message}${suffix}`;
    }
    if (error instanceof Error) {
      return `Gagal menyimpan kuis: ${error.message}`;
    }
    return 'Gagal menyimpan kuis.';
  };

  // Fungsi untuk import Excel
  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json<any>(worksheet);

        const importedQuestions = data.map((row, idx) => {
          // Mendukung header bahasa Indonesia dan Inggris
          const rawType = (row['Tipe Kuis'] || row['Tipe'] || row['Type'] || 'pg').toLowerCase();
          const questionType = rawType === 'benarsalah' || rawType === 'true-false' || rawType === 'true_false' ? 'true-false' : 
                               rawType === 'puzzle' ? 'puzzle' : 'multiple-choice';
          
          const questionText = row['Soal'] || row['Pertanyaan'] || row['Question'] || row['Pertanyaa'] || '';
          const duration = parseInt(row['Waktu'] || row['Time'] || row['Duration'] || '20');
          const points = (row['Poin'] || row['Points'] || 'normal').toLowerCase() === 'double' ? 'double' : 'normal';
          
          let options = [
            String(row['Opsi A'] || row['Option A'] || row['A'] || ''),
            String(row['Opsi B'] || row['Option B'] || row['B'] || ''),
            String(row['Opsi C'] || row['Option C'] || row['C'] || ''),
            String(row['Opsi D'] || row['Option D'] || row['D'] || '')
          ];

          // Deteksi tanda * untuk jawaban benar
          let correctIndex = 0;
          options = options.map((opt, i) => {
            if (opt.startsWith('*')) {
              correctIndex = i;
              return opt.substring(1).trim();
            }
            return opt.trim();
          });

          // Jika tidak ada tanda *, coba cari di kolom 'Jawaban Benar'
          if (!options.some((opt, i) => row['Opsi ' + String.fromCharCode(65 + i)]?.toString().startsWith('*'))) {
            const manualCorrect = parseInt(row['Jawaban Benar'] || row['Correct Answer'] || row['Correct'] || '1') - 1;
            if (!isNaN(manualCorrect)) correctIndex = manualCorrect;
          }

          // Filter opsi kosong jika tipe true-false
          if (questionType === 'true-false') {
            options = options.slice(0, 2);
            if (options[0] === '' && options[1] === '') {
              options = ['Benar', 'Salah'];
            }
          }

          return {
            id: Date.now() + idx,
            text: questionText,
            options: options,
            correctIndex: Math.max(0, Math.min(correctIndex, options.length - 1)),
            type: questionType as any,
            duration: duration,
            points: points
          };
        });

        if (importedQuestions.length > 0) {
          if (questions.length === 1 && !questions[0].text.trim() && questions[0].options.every(o => !o.trim())) {
            setQuestions(importedQuestions);
          } else {
            setQuestions([...questions, ...importedQuestions]);
          }
          setActiveId(importedQuestions[0].id);
          setSidebarTab('questions');
          alert(`Berhasil mengimport ${importedQuestions.length} soal dari Excel!`);
        }
      } catch (error) {
        console.error('Error parsing Excel:', error);
        alert('Gagal membaca file Excel. Pastikan format file sesuai.');
      }
    };
    reader.readAsBinaryString(file);
    
    // Reset input agar bisa upload file yang sama lagi
    e.target.value = '';
  };

  const saveQuiz = async () => {
    if (!title.trim()) {
      alert("⚠️ Judul Materi wajib diisi!");
      setSidebarTab('settings');
      return;
    }
    
    // Validasi isi pertanyaan
    // Minimal ada teks pertanyaan dan minimal 2 pilihan jawaban yang terisi
    const isInvalid = questions.some(q => {
      const hasText = q.text.trim().length > 0;
      const filledOptions = q.options.filter(o => o.trim().length > 0).length;
      const correctOptionFilled = q.type === 'puzzle' || Boolean(q.options[q.correctIndex]?.trim());
      return !hasText || filledOptions < 2 || !correctOptionFilled;
    });
    
    if (isInvalid) {
      alert("⚠️ Mohon lengkapi pertanyaan, minimal 2 pilihan jawaban, dan pastikan kunci jawaban tidak kosong!");
      setSidebarTab('questions');
      return;
    }

    setLoading(true);
    try {
        const payload = {
            title: title.trim(),
            description: description.trim(),
            mode,
            questions: questions.map(buildQuestionPayload)
        };

        if (isEditing && quizId) {
            await updateQuiz(quizId, payload);
            console.log("Quiz updated successfully");

        } else {
            const { quiz: newQuiz } = await createQuiz(payload);
            console.log("Quiz saved successfully with ID:", newQuiz.id);
        }
      
      alert("Kuis berhasil disimpan!");
      navigate('/admin');
    } catch (error: any) {
      console.error("Save Error:", error);
      alert(getSaveErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
      return (
        <div className="min-h-screen w-full bg-gradient-to-br from-white via-[#E2E6F0] to-[#CBD2E3] flex items-center justify-center">
            <div className="flex flex-col items-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#E31B23]"></div>
                <p className="mt-4 text-gray-600 font-medium">Memuat data kuis...</p>
            </div>
        </div>
      );
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-white via-[#E2E6F0] to-[#CBD2E3]">
      <div className="w-full h-screen p-2 sm:p-4 max-w-[1600px] mx-auto animate-in fade-in zoom-in-95 duration-500 flex flex-col overflow-hidden">
      
      {/* Top Header Navigation */}
      <div className={`${baseGlass} rounded-[1.5rem] px-4 py-2 mb-3 flex items-center justify-between shrink-0`}>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/admin')}
            className="w-10 h-10 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-[#1D1A5B] transition-colors shadow-sm"
          >
            <ArrowLeft size={20} strokeWidth={2.5} />
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-extrabold text-[#1D1A5B] tracking-tight">{title || 'Kuis Baru'}</h1>
            <span className="px-2.5 py-1 rounded-md bg-[#1D1A5B]/10 text-[#1D1A5B] text-[10px] font-extrabold uppercase tracking-widest">{isEditing ? 'Edit' : 'Draf'}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Tombol Import Excel */}
          <label className="relative cursor-pointer">
            <input 
              type="file" 
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
              className="hidden"
            />
            <div className="rounded-xl py-2.5 px-5 font-bold text-sm text-white bg-gradient-to-br from-[#800F19] to-[#b31926] hover:opacity-90 shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2 border border-white/20 group">
              <FileSpreadsheet size={16} strokeWidth={2.5} className="group-hover:scale-110 transition-transform" />
              <span className="hidden sm:inline">IMPORT EXCEL</span>
              <span className="sm:hidden">IMPORT</span>
            </div>
          </label>

          <button 
            onClick={saveQuiz}
            disabled={loading}
            className="rounded-xl py-2.5 px-6 font-bold text-sm text-white bg-gradient-to-br from-[#1D1A5B] to-[#2c277a] hover:opacity-90 shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2 border border-white/20 disabled:opacity-50"
          >
            {loading ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <Save size={16} strokeWidth={2.5} />
            )}
            {loading ? 'MENYIMPAN...' : 'SIMPAN'}
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-3 flex-1 min-h-0">
        
        {/* --- LEFT PANEL: Sidebar Master --- */}
        <aside className={`w-full lg:w-[300px] xl:w-[320px] flex flex-col ${baseGlass} rounded-[2rem] p-3 shrink-0 h-full overflow-hidden relative`}>
          
          {/* Tabs Navigasi Sidebar */}
          <div className="flex bg-white/50 p-1 rounded-2xl mb-3 shadow-inner border border-white/60 shrink-0">
            <button 
              onClick={() => setSidebarTab('questions')}
              className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${sidebarTab === 'questions' ? 'bg-white text-[#1D1A5B] shadow-sm' : 'text-slate-500 hover:text-[#1D1A5B]'}`}
            >
              <LayoutGrid size={16} />
              SLIDE SOAL
            </button>
            <button 
              onClick={() => setSidebarTab('settings')}
              className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${sidebarTab === 'settings' ? 'bg-white text-[#1D1A5B] shadow-sm' : 'text-slate-500 hover:text-[#1D1A5B]'}`}
            >
              <Settings size={16} />
              PENGATURAN
            </button>
          </div>

          {/* Konten Sidebar */}
          <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 pb-20 flex flex-col gap-3 relative">
            
            {sidebarTab === 'settings' ? (
              <div className="flex flex-col gap-5 animate-in slide-in-from-right-4 duration-300">
                <div 
                  onClick={() => alert('Fitur Tambah Cover Kuis akan segera hadir!')}
                  className="w-full aspect-[4/3] rounded-2xl bg-gradient-to-br from-[#1D1A5B]/5 to-[#1D1A5B]/10 border-2 border-dashed border-[#1D1A5B]/20 flex flex-col items-center justify-center gap-3 cursor-pointer hover:bg-[#1D1A5B]/10 transition-all group overflow-hidden relative"
                >
                  <ImagePlus size={32} className="text-[#1D1A5B]/40 group-hover:text-[#1D1A5B] transition-colors group-hover:scale-110 duration-300" />
                  <span className="text-xs font-bold text-[#1D1A5B]/60 group-hover:text-[#1D1A5B] transition-colors">Tambah Cover Kuis</span>
                </div>
                
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest ml-1">Judul Kuis</label>
                  <input 
                    type="text" 
                    placeholder="Masukkan judul..." 
                    className="w-full rounded-xl bg-white/60 border border-white/80 px-4 py-3 text-sm font-bold text-[#1D1A5B] outline-none focus:ring-2 focus:ring-[#1D1A5B]/20 shadow-sm"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest ml-1">Deskripsi Singkat</label>
                  <textarea 
                    placeholder="Opsional: Deskripsi kuis..." 
                    rows={4}
                    className="w-full rounded-xl bg-white/60 border border-white/80 px-4 py-3 text-sm font-medium text-slate-600 outline-none focus:ring-2 focus:ring-[#1D1A5B]/20 shadow-sm resize-none"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  ></textarea>
                </div>

                {userRole === 'admin' && (
                  <div className="flex flex-col gap-2 mt-2">
                    <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest ml-1">Mode Kuis</label>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setMode('classic')}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border ${mode === 'classic' ? 'bg-[#1D1A5B] text-white border-[#1D1A5B]' : 'bg-white/60 text-slate-500 border-white/80 hover:bg-white'}`}
                      >
                        CLASSIC
                      </button>
                      <button
                        onClick={() => setMode('pyramid')}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border ${mode === 'pyramid' ? 'bg-[#1D1A5B] text-white border-[#1D1A5B]' : 'bg-white/60 text-slate-500 border-white/80 hover:bg-white'}`}
                      >
                        PYRAMID
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3 pb-4 animate-in slide-in-from-left-4 duration-300">
                {questions.map((q, idx) => (
                  <div 
                    key={q.id} 
                    onClick={() => setActiveId(q.id)}
                    className={`w-full rounded-[1.2rem] p-2.5 flex flex-col gap-2 cursor-pointer transition-all duration-200 group relative border-2 ${
                      activeId === q.id 
                        ? 'bg-white border-[#1D1A5B] shadow-md ring-4 ring-[#1D1A5B]/10' 
                        : 'bg-white/40 border-white/60 hover:bg-white/80 hover:border-white'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black ${activeId === q.id ? 'bg-[#1D1A5B] text-white' : 'bg-[#1D1A5B]/10 text-[#1D1A5B]'}`}>
                          {idx + 1}
                        </span>
                        <div className="flex gap-1.5">
                          {q.type === 'multiple-choice' && <div className="w-6 h-6 rounded-lg bg-red-50 flex items-center justify-center" title="Pilihan Ganda"><LayoutGrid size={12} className="text-red-500" /></div>}
                          {q.type === 'true-false' && <div className="w-6 h-6 rounded-lg bg-blue-50 flex items-center justify-center" title="Benar/Salah"><Check size={12} className="text-blue-500" /></div>}
                          {q.type === 'puzzle' && <div className="w-6 h-6 rounded-lg bg-amber-50 flex items-center justify-center" title="Puzzle"><Layers size={12} className="text-amber-500" /></div>}
                        </div>
                      </div>
                      <button 
                        onClick={(e) => removeQuestion(q.id, e)} 
                        className={`w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center text-red-500 transition-opacity hover:bg-red-100 ${activeId === q.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                        title="Hapus Soal"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <p className={`text-xs font-semibold line-clamp-2 leading-relaxed ${activeId === q.id ? 'text-[#1D1A5B]' : 'text-slate-500'}`}>
                      {q.text || <span className="italic opacity-60">Belum ada pertanyaan...</span>}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Question Button (Fixed di bawah sidebar) */}
          {sidebarTab === 'questions' && (
            <div className="absolute bottom-0 left-0 right-0 p-3 pt-8 bg-gradient-to-t from-white/90 via-white/60 to-transparent z-10 rounded-b-[2rem] pointer-events-none">
              <button 
                onClick={addQuestion}
                className="w-full rounded-xl py-2.5 font-extrabold text-sm text-[#1D1A5B] bg-white border border-white shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center justify-center gap-2 pointer-events-auto"
              >
                <Plus size={18} strokeWidth={3} />
                TAMBAH SOAL
              </button>
            </div>
          )}
        </aside>

        {/* --- MAIN CONTENT AREA: Detail Active Question --- */}
        <main className={`flex-1 flex flex-col ${baseGlass} rounded-[2rem] p-4 lg:p-5 relative overflow-hidden h-full shadow-sm`}>
          
          <div className="w-full h-full flex flex-col max-w-5xl mx-auto overflow-y-auto custom-scrollbar pr-1">
            
            {/* Header Soal Aktif & Toolbar 3 Opsi */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="px-4 py-2 rounded-xl bg-[#1D1A5B] text-white text-sm font-black tracking-widest shadow-md">
                  SOAL {activeIndex + 1}
                </div>
              </div>

              {/* 3 Opsi Toolbar - Gaya Bento Modern */}
              <div className="flex flex-wrap items-center bg-white/50 p-1.5 rounded-2xl border border-white/80 shadow-sm">
                
                {/* Tipe */}
                <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl shadow-sm relative group/select cursor-pointer transition-colors hover:bg-slate-50">
                  <FileQuestion size={16} className="text-[#800F19]" />
                  <select 
                    className="bg-transparent text-xs font-bold text-slate-700 outline-none appearance-none pr-5 cursor-pointer z-10"
                    value={activeQuestion.type}
                    onChange={(e) => updateActiveQuestion('type', e.target.value)}
                  >
                    <option value="multiple-choice">Pilihan Ganda</option>
                    <option value="true-false">Benar / Salah</option>
                    <option value="puzzle">Puzzle</option>
                  </select>
                  <ChevronDown size={14} className="absolute right-3 text-slate-400 pointer-events-none" />
                </div>

                {/* Waktu */}
                <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl shadow-sm relative group/select cursor-pointer transition-colors hover:bg-slate-50 ml-1.5">
                  <Timer size={16} className="text-blue-600" />
                  <select 
                    className="bg-transparent text-xs font-bold text-slate-700 outline-none appearance-none pr-5 cursor-pointer z-10"
                    value={activeQuestion.duration}
                    onChange={(e) => updateActiveQuestion('duration', parseInt(e.target.value))}
                  >
                    <option value={10}>10 Detik</option>
                    <option value={20}>20 Detik</option>
                    <option value={30}>30 Detik</option>
                    <option value={60}>60 Detik</option>
                  </select>
                  <ChevronDown size={14} className="absolute right-3 text-slate-400 pointer-events-none" />
                </div>

                {/* Poin */}
                <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl shadow-sm relative group/select cursor-pointer transition-colors hover:bg-slate-50 ml-1.5">
                  <Star size={16} className="text-amber-500" />
                  <select 
                    className="bg-transparent text-xs font-bold text-slate-700 outline-none appearance-none pr-5 cursor-pointer z-10"
                    value={activeQuestion.points}
                    onChange={(e) => updateActiveQuestion('points', e.target.value)}
                  >
                    <option value="normal">Normal</option>
                    <option value="double">Dobel Poin</option>
                  </select>
                  <ChevronDown size={14} className="absolute right-3 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Area Editor Pertanyaan */}
            <div className="flex flex-col gap-6 flex-1">
              
              {/* Input Teks Pertanyaan */}
              <div className="relative group flex-1 flex flex-col">
                <div className="absolute top-4 left-4 text-slate-300 pointer-events-none">
                  <Edit3 size={24} />
                </div>
                <textarea 
                  placeholder="Mulai ketik pertanyaan Anda di sini..."
                  className="flex-1 w-full bg-white/70 border-2 border-white/80 focus:border-[#1D1A5B]/40 focus:bg-white rounded-[2rem] px-12 py-8 text-2xl sm:text-3xl font-extrabold text-[#1D1A5B] outline-none placeholder:text-slate-300 resize-none transition-all shadow-sm text-center"
                  value={activeQuestion.text}
                  onChange={(e) => updateActiveQuestion('text', e.target.value)}
                ></textarea>
                
                {/* Insert Image Button (Floating) */}
                <button 
                  onClick={() => alert('Fitur Tambah Media akan segera hadir!')}
                  className="absolute -bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-white rounded-full shadow-md border border-slate-100 flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-[#1D1A5B] hover:scale-105 transition-all"
                >
                  <ImageIcon size={16} />
                  Tambahkan Media
                </button>
              </div>

              {/* Area Jawaban Berdasarkan Tipe */}
              <div className="mt-auto pb-2">
                {activeQuestion.type === 'true-false' ? (
                  
                  /* --- Layout Benar / Salah --- */
                  <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:gap-8 p-1">
                    <button 
                      onClick={() => updateActiveQuestion('correctIndex', 0)}
                      className={`relative overflow-hidden p-6 sm:p-10 rounded-[2rem] flex flex-col items-center justify-center gap-3 transition-all duration-300 ${
                        activeQuestion.correctIndex === 0 
                          ? 'bg-gradient-to-br from-blue-500 to-blue-600 border-none shadow-[0_10px_20px_rgba(59,130,246,0.3)] scale-[1.02] text-white' 
                          : 'bg-white/80 border-2 border-blue-100 text-blue-500 hover:bg-blue-50'
                      }`}
                    >
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center border-6 ${activeQuestion.correctIndex === 0 ? 'border-white/20 bg-white/10' : 'border-blue-100 bg-white'}`}>
                        <Check size={32} strokeWidth={5} />
                      </div>
                      <span className="text-xl sm:text-2xl font-black tracking-wide">BENAR</span>
                    </button>

                    <button 
                      onClick={() => updateActiveQuestion('correctIndex', 1)}
                      className={`relative overflow-hidden p-6 sm:p-10 rounded-[2rem] flex flex-col items-center justify-center gap-3 transition-all duration-300 ${
                        activeQuestion.correctIndex === 1 
                          ? 'bg-gradient-to-br from-red-500 to-red-600 border-none shadow-[0_10px_20px_rgba(239,68,68,0.3)] scale-[1.02] text-white' 
                          : 'bg-white/80 border-2 border-red-100 text-red-500 hover:bg-red-50'
                      }`}
                    >
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center border-6 ${activeQuestion.correctIndex === 1 ? 'border-white/20 bg-white/10' : 'border-red-100 bg-white'}`}>
                        <X size={32} strokeWidth={5} />
                      </div>
                      <span className="text-xl sm:text-2xl font-black tracking-wide">SALAH</span>
                    </button>
                  </div>

                ) : (
                  
                  /* --- Layout Pilihan Ganda / Puzzle (Kahoot Style) --- */
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 p-1">
                    {activeQuestion.options.map((opt, optIndex) => {
                      // Warna solid dan ikon khas Kahoot
                      const styles = [
                        { bg: 'bg-[#e21b3c]', Icon: Bird },
                        { bg: 'bg-[#1368ce]', Icon: Fish },
                        { bg: 'bg-[#d89e00]', Icon: Rabbit },
                        { bg: 'bg-[#26890c]', Icon: Turtle }
                      ];

                      const isSelected = activeQuestion.type === 'multiple-choice' && activeQuestion.correctIndex === optIndex;

                      return (
                        <div 
                          key={optIndex} 
                          className={`relative flex items-stretch rounded-[1rem] overflow-hidden transition-all shadow-sm ${styles[optIndex].bg} ${
                            isSelected ? 'ring-[3px] ring-[#00d186] ring-offset-[2px] ring-offset-white z-10' : 'opacity-95 hover:opacity-100'
                          }`}
                        >
                          {/* Indikator Samping / Bentuk */}
                          <div className="w-14 shrink-0 flex items-center justify-center bg-black/15 text-white">
                            {activeQuestion.type === 'puzzle' ? (
                              <span className="font-black text-xl">{optIndex + 1}</span>
                            ) : (
                              (() => {
                                const Icon = styles[optIndex].Icon;
                                return <Icon size={28} stroke="white" fill={isSelected ? "none" : "white"} />;
                              })()
                            )}
                          </div>

                          <input 
                            type="text" 
                            placeholder={activeQuestion.type === 'puzzle' ? `Potongan puzzle ke-${optIndex + 1}` : `Ketik pilihan...`}
                            value={opt}
                            onChange={(e) => updateActiveOptionText(optIndex, e.target.value)}
                            className="w-full bg-transparent px-5 py-6 sm:py-8 text-[16px] font-bold text-white outline-none placeholder:text-white/80"
                          />
                          
                          {/* Tombol Checklist / Drag */}
                          <div className="w-16 shrink-0 flex items-center justify-center bg-black/5 hover:bg-black/10 transition-colors">
                            {activeQuestion.type === 'multiple-choice' ? (
                              <button 
                                onClick={() => updateActiveQuestion('correctIndex', optIndex)}
                                className="w-full h-full flex items-center justify-center"
                                title={isSelected ? "Jawaban Benar" : "Jadikan Jawaban Benar"}
                              >
                                {isSelected ? (
                                  <div className="w-[26px] h-[26px] rounded-full bg-[#00d186] flex items-center justify-center shadow-inner">
                                    <Check size={16} strokeWidth={4} className="text-white" />
                                  </div>
                                ) : (
                                  <div className="w-[26px] h-[26px] rounded-full border-[3px] border-white/40 transition-colors"></div>
                                )}
                              </button>
                            ) : (
                              <div className="text-white/50 cursor-grab active:cursor-grabbing hover:text-white transition-colors w-full h-full flex items-center justify-center">
                                <GripVertical size={24} />
                              </div>
                            )}
                          </div>

                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

            </div>
          </div>
        </main>
      </div>
    </div>
  </div>
);
}

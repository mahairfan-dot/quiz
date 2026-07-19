
import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { endRoom, getQuiz, getRoomState, nextRoomQuestion, startRoom, type RoomState } from '../src/lib/api.ts';
import { getStoredUser } from '../src/lib/auth.ts';
import { subscribeToRoom } from '../src/lib/realtime.ts';
import { Room, Participant, Question, RoomStatus } from '../types.ts';
import { Play, SkipForward, Power, Users, Trophy, Zap, Clock, BarChart3, TrendingUp, TrendingDown, Minus, CheckCircle2, Cat, ArrowLeft, HelpCircle, Settings2, Volume2 } from 'lucide-react';
import { getServerTime, isClockCalibrated, calibrateClock } from '../services/syncService.ts';
import QRCode from 'react-qr-code';
import PyramidHostView from '../components/pyramid/PyramidHostView.tsx';

interface HostRoomProps {
  userRole: 'admin' | 'instructor';
}

function AutoFitQuestionText({ text }: { text: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [fontSize, setFontSize] = useState(64);

  useLayoutEffect(() => {
    const fitText = () => {
      const container = containerRef.current;
      const textEl = textRef.current;
      if (!container || !textEl) return;

      const minSize = 22;
      const maxSize = 64;
      let low = minSize;
      let high = maxSize;
      let best = minSize;

      for (let i = 0; i < 12; i += 1) {
        const mid = (low + high) / 2;
        textEl.style.fontSize = `${mid}px`;
        textEl.style.lineHeight = '1.08';

        const fits =
          textEl.scrollHeight <= container.clientHeight &&
          textEl.scrollWidth <= container.clientWidth;

        if (fits) {
          best = mid;
          low = mid;
        } else {
          high = mid;
        }
      }

      setFontSize(Math.floor(best));
    };

    fitText();

    const resizeObserver = new ResizeObserver(fitText);
    if (containerRef.current) resizeObserver.observe(containerRef.current);
    window.addEventListener('resize', fitText);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', fitText);
    };
  }, [text]);

  return (
    <div ref={containerRef} className="w-full h-full flex items-center justify-center px-4 py-2">
      <div
        ref={textRef}
        style={{
          fontSize,
          lineHeight: 1.08,
          overflowWrap: 'anywhere'
        }}
        className="max-w-full max-h-full text-center font-black text-gray-900 tracking-normal"
      >
        {text}
      </div>
    </div>
  );
}

const HostRoom: React.FC<HostRoomProps> = ({ userRole }) => {
  const { pin } = useParams<{ pin: string }>();
  const [room, setRoom] = useState<Room | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [quizTitle, setQuizTitle] = useState('Memuat Kuis...');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [answers, setAnswers] = useState<any[]>([]);
  const [answerCount, setAnswerCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [isSyncing, setIsSyncing] = useState(!isClockCalibrated());
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [previousRanks, setPreviousRanks] = useState<Record<string, number>>({});
  const capturedQuestionIndexRef = useRef(-1);
  const activeQuestionIndexRef = useRef<number | null>(null);
  const timerRef = useRef<any>(null);
  const navigate = useNavigate();

  const applyRoomState = (state: RoomState) => {
    setRoom(state.room);
    setQuestions(state.questions);
    setParticipants(state.participants);
    setAnswers(state.answers);
    setAnswerCount(state.answerCount);
    setHasPendingWrites(false);
    setLoading(false);
  };

  // Capture ranks at the start of each question
  useEffect(() => {
    if (room?.status === RoomStatus.PLAYING && room.currentQuestionIndex !== capturedQuestionIndexRef.current) {
      const sorted = [...participants].sort((a, b) => b.score - a.score);
      const ranks: Record<string, number> = {};
      sorted.forEach((p, index) => {
        ranks[p.uid] = index + 1;
      });
      setPreviousRanks(ranks);
      capturedQuestionIndexRef.current = room.currentQuestionIndex;
    }
  }, [room?.currentQuestionIndex, room?.status, participants]);

  useEffect(() => {
    if (!pin) return;

    // Start calibration if not done
    if (!isClockCalibrated()) {
      calibrateClock('host').catch(console.error);
    }

    let cleanupRealtime: (() => void) | undefined;
    let cancelled = false;

    const refreshState = async () => {
      try {
        const state = await getRoomState(pin, 'host');
        if (!cancelled) applyRoomState(state);
      } catch (error) {
        console.error("Gagal memuat ruangan:", error);
        if (!cancelled) navigate('/admin');
      }
    };

    refreshState();

    const user = getStoredUser();
    subscribeToRoom({
      roomId: pin,
      user: user?.id || 'host',
      onEvent: () => refreshState(),
      onError: (error) => console.error('Realtime host error:', error)
    }).then((cleanup) => {
      cleanupRealtime = cleanup;
    }).catch((error) => {
      console.error('Gagal subscribe realtime host:', error);
    });

    // Check sync status periodically
    const syncCheck = setInterval(() => {
      if (isClockCalibrated()) {
        setIsSyncing(false);
        clearInterval(syncCheck);
      }
    }, 500);

    return () => {
      cancelled = true;
      cleanupRealtime?.();
      clearInterval(syncCheck);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [pin]);

  useEffect(() => {
    if (!room?.quizId) return;

    let cancelled = false;
    getQuiz(room.quizId)
      .then((data) => {
        if (cancelled) return;
        setQuizTitle(data.quiz.title || 'Kuis Tanpa Judul');
        if (data.questions.length > 0) setQuestions(data.questions);
      })
      .catch((error) => {
        console.error('Gagal memuat judul kuis:', error);
      });

    return () => {
      cancelled = true;
    };
  }, [room?.quizId]);

  // Sync Timer and Reset State when question changes
  useEffect(() => {
    if (room && room.status === RoomStatus.PLAYING && questions.length > 0 && !isSyncing) {
      const currentQ = questions[room.currentQuestionIndex];
      
      if (!currentQ || !room.currentQuestionStartTime || hasPendingWrites) {
        setTimeLeft(currentQ?.duration || 0);
        return;
      }

      if (activeQuestionIndexRef.current !== room.currentQuestionIndex) {
        activeQuestionIndexRef.current = room.currentQuestionIndex;
        setShowLeaderboard(false);
        setAnswers([]);
        setAnswerCount(0);
      }

      const updateTimer = () => {
        const now = getServerTime();
        const start = room.currentQuestionStartTime as number;

        if (start === 0) return;

        const elapsed = (now - start) / 1000;
        const remaining = Math.max(0, currentQ.duration - elapsed);
        
        setTimeLeft(Math.ceil(remaining));
        
        if (remaining <= 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleShowLeaderboard();
        }
      };

      if (timerRef.current) clearInterval(timerRef.current);
      updateTimer();
      timerRef.current = setInterval(updateTimer, 100);
    }
  }, [room?.currentQuestionIndex, room?.status, questions, room?.currentQuestionStartTime, isSyncing]);

  // Auto-show leaderboard when everyone answered
  useEffect(() => {
    if (room?.status === RoomStatus.PLAYING && participants.length > 0 && answerCount >= participants.length && !showLeaderboard) {
      handleShowLeaderboard();
    }
  }, [answerCount, participants.length, room?.status, showLeaderboard]);

  useEffect(() => {
    if (!pin || room?.status !== RoomStatus.PLAYING || showLeaderboard) return;

    const pollAnswers = setInterval(async () => {
      try {
        const state = await getRoomState(pin, 'host');
        applyRoomState(state);
      } catch (error) {
        console.error('Gagal memperbarui jumlah jawaban:', error);
      }
    }, 1000);

    return () => clearInterval(pollAnswers);
  }, [pin, room?.status, room?.currentQuestionIndex, showLeaderboard]);

  const handleShowLeaderboard = async () => {
    setShowLeaderboard(true);
    if (timerRef.current) clearInterval(timerRef.current);
    setTimeLeft(0);
  };

  const fetchQuestions = async (quizId: string) => {
    try {
      const data = await getQuiz(quizId);
      setQuestions(data.questions);
    } catch (err) {
      console.error("Fetch Questions Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const startQuiz = async () => {
    if (!pin) return;
    setHasPendingWrites(true);
    const state = await startRoom(pin);
    applyRoomState(state);
  };

  const nextQuestion = async () => {
    if (!pin || !room) return;
    // Reset leaderboard state immediately to prevent answer exposure
    setShowLeaderboard(false);
    setAnswers([]);
    setAnswerCount(0);
    setHasPendingWrites(true);
    const state = await nextRoomQuestion(pin);
    applyRoomState(state);
  };

  const endQuiz = async () => {
    if (!pin) return;
    setShowEndConfirm(true);
  };

  const confirmEndQuiz = async () => {
    if (!pin) return;
    await endRoom(pin);
    setShowEndConfirm(false);
    navigate('/admin');
  };

  const handleSettings = () => {
    console.log("Settings clicked - function coming soon");
  };

  const handleVolume = () => {
    console.log("Volume clicked - function coming soon");
  };

  const baseGlass = "backdrop-blur-2xl bg-white/40 border border-white/60 shadow-[0_8px_30px_rgba(0,0,0,0.04)]";

  const renderEndConfirmModal = () => {
    if (!showEndConfirm) return null;
    return (
      <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
        <div className="bg-white rounded-[2rem] p-8 max-w-md w-full text-center shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="bg-red-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <Power className="h-8 w-8 text-[#E31B23]" />
          </div>
          <h3 className="text-2xl font-black text-gray-900 mb-2 uppercase tracking-tight">Akhiri Kuis?</h3>
          <p className="text-gray-500 mb-8 font-medium">Apakah Anda yakin ingin mengakhiri sesi training ini sekarang? Semua peserta akan dialihkan ke halaman hasil akhir.</p>
          <div className="flex gap-4">
            <button 
              onClick={() => setShowEndConfirm(false)} 
              className="flex-1 py-4 rounded-xl font-black text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors uppercase tracking-widest text-sm"
            >
              Batal
            </button>
            <button 
              onClick={confirmEndQuiz} 
              className="flex-1 py-4 rounded-xl font-black text-white bg-[#E31B23] hover:bg-red-700 transition-colors shadow-lg shadow-red-900/20 uppercase tracking-widest text-sm"
            >
              Ya, Akhiri
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (loading || !room || isSyncing) return (
    <div className="h-screen flex flex-col items-center justify-center bg-white animate-in fade-in zoom-in-95 duration-500">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#E31B23] mb-4"></div>
      <p className="text-sm font-black text-gray-400 uppercase tracking-widest">
        {isSyncing ? 'Sinkronisasi Waktu Server...' : 'Memuat Ruangan...'}
      </p>
    </div>
  );

  if (room.status === RoomStatus.WAITING) {
    // Menggunakan origin saat ini agar sesuai dengan environment (dev/prod)
    const joinUrl = `${window.location.origin}/#/join?pin=${pin}`;

    // Calculate duration range
    const durations = questions.map(q => q.duration);
    const minDur = durations.length > 0 ? Math.min(...durations) : 0;
    const maxDur = durations.length > 0 ? Math.max(...durations) : 0;
    const durationText = minDur === maxDur ? `${minDur}s` : `${minDur}-${maxDur}s`;

    return (
      <div className="h-screen overflow-hidden p-3 md:p-4 max-w-[1800px] mx-auto animate-in fade-in zoom-in-95 duration-500 bg-gray-50 flex flex-col">

        {/* Header dengan tombol kembali */}
        <div className={`${baseGlass} rounded-2xl px-5 py-3 mb-3 flex items-center justify-between shrink-0`}>
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/admin')}
              className="w-10 h-10 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-[#1D1A5B] transition-colors shadow-sm"
            >
              <ArrowLeft size={20} strokeWidth={2.5} />
            </button>
            <div>
              <h1 className="text-lg md:text-xl font-extrabold text-[#1D1A5B] tracking-tight">Ruang Tunggu Kuis</h1>
              <p className="text-xs text-slate-500 font-semibold">Tunggu peserta bergabung sebelum memulai</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={handleSettings}
              className="w-10 h-10 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-[#1D1A5B] transition-colors shadow-sm"
            >
              <Settings2 size={18} strokeWidth={2.5} />
            </button>
            <button 
              onClick={handleVolume}
              className="w-10 h-10 rounded-xl bg-white/60 hover:bg-white/90 border border-white/80 flex items-center justify-center text-slate-500 hover:text-[#1D1A5B] transition-colors shadow-sm"
            >
              <Volume2 size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* Main Content - 2 Kolom Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">

          {/* LEFT SECTION: Quiz Info & PIN - 7 kolom */}
          <div className="lg:col-span-7 flex flex-col gap-3 min-h-0">

            {/* Card Quiz PIN - Hero */}
            <div className={`${baseGlass} rounded-2xl p-5 lg:p-6 relative overflow-hidden flex flex-col justify-between flex-1 min-h-0`}>
              {/* Background Effects */}
              <div className="absolute inset-0 bg-gradient-to-br from-[#1D1A5B]/5 via-transparent to-[#800F19]/5 pointer-events-none" />
              <div className="absolute top-0 right-0 w-96 h-96 bg-[#1D1A5B]/10 blur-[100px] rounded-full pointer-events-none -translate-y-1/2 translate-x-1/4" />
              <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#800F19]/5 blur-[80px] rounded-full pointer-events-none translate-y-1/2 -translate-x-1/4" />

              <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-5 h-full items-center">
                {/* Informasi Kuis */}
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/60 border border-white/80 mb-3 shadow-sm backdrop-blur-md">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                    <span className="text-[10px] font-extrabold text-[#1D1A5B] tracking-widest uppercase">MENUNGGU PESERTA</span>
                  </div>

                  <h2 className="text-[clamp(1.45rem,2.5vw,2.25rem)] font-extrabold text-[#1D1A5B] tracking-tight mb-2 leading-tight break-words">
                    {quizTitle}
                  </h2>
                  <p className="text-sm text-slate-600 font-medium leading-relaxed mb-4">
                    Bagikan kode PIN kepada peserta
                  </p>

                  {/* PIN Display */}
                  <div className="text-center">
                    <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-[0.2em] mb-2">Kode PIN Kuis</p>
                    <div className="relative inline-block">
                      <div className="text-[clamp(3.25rem,7vw,5.25rem)] font-black text-transparent bg-clip-text bg-gradient-to-br from-[#1D1A5B] via-[#2c277a] to-[#800F19] tracking-wider drop-shadow-sm tabular-nums leading-none">
                        {pin}
                      </div>
                      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3/4 h-1.5 bg-gradient-to-r from-transparent via-[#1D1A5B]/30 to-transparent rounded-full" />
                    </div>
                  </div>
                </div>

                {/* QR Code Display */}
                <div className="flex items-center justify-center">
                  <div className="p-4 rounded-2xl bg-white border border-white/80 shadow-lg backdrop-blur-sm">
                    <div className="w-[clamp(9rem,18vw,12rem)] h-[clamp(9rem,18vw,12rem)] bg-white rounded-xl flex items-center justify-center border-4 border-[#1D1A5B]/10 overflow-hidden">
                      <QRCode value={joinUrl} size={256} style={{ height: "100%", width: "100%" }} viewBox={`0 0 256 256`} />
                    </div>
                    <p className="text-center text-[10px] font-bold text-slate-600 mt-2">Scan untuk bergabung</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quiz Stats Bar */}
            <div className="grid grid-cols-3 gap-3 shrink-0 h-[118px]">
              <div className={`${baseGlass} rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 hover:-translate-y-1 transition-all`}>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-md">
                  <HelpCircle size={19} className="text-white" strokeWidth={2.5} />
                </div>
                <p className="text-2xl font-black text-[#1D1A5B] leading-none">{questions.length}</p>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Soal</p>
              </div>

              <div className={`${baseGlass} rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 hover:-translate-y-1 transition-all`}>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-md">
                  <Clock size={19} className="text-white" strokeWidth={2.5} />
                </div>
                <p className="text-xl font-black text-[#1D1A5B] leading-none">{durationText}</p>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Per Soal</p>
              </div>

              <div className={`${baseGlass} rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 hover:-translate-y-1 transition-all`}>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-md">
                  <Users size={19} className="text-white" strokeWidth={2.5} />
                </div>
                <p className="text-2xl font-black text-[#1D1A5B] leading-none">{participants.length}</p>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Peserta</p>
              </div>
            </div>

          </div>

          {/* RIGHT SECTION: Participants & Actions - 5 kolom */}
          <div className="lg:col-span-5 flex flex-col gap-3 min-h-0">

            {/* Participants List */}
            <div className={`${baseGlass} rounded-2xl p-4 flex-1 flex flex-col min-h-0 overflow-hidden`}>
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#1D1A5B] flex items-center justify-center shadow-md">
                    <Users size={16} className="text-white" strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#1D1A5B] tracking-tight">Peserta Aktif</h3>
                    <p className="text-[9px] text-slate-500 font-semibold">{participants.length} bergabung</p>
                  </div>
                </div>
              </div>

              {/* Participants Grid - 6 Kolom */}
              <div className="flex-1 overflow-y-auto pr-1 min-h-0">
                {participants.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-4">
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-2">
                      <Users size={20} className="text-slate-300" />
                    </div>
                    <p className="text-[10px] font-bold text-slate-400">Belum ada peserta</p>
                    <p className="text-[9px] text-slate-400 mt-0.5">Tunggu peserta join</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 content-start">
                    {participants.map((p, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col items-center gap-0.5 animate-in slide-in-from-bottom-4 duration-300"
                        style={{ animationDelay: `${idx * 50}ms` }}
                      >
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center text-white font-black text-[10px] shadow-md hover:scale-110 transition-transform uppercase">
                          {p.name.charAt(0)}
                        </div>
                        <p className="text-[8px] font-bold text-[#1D1A5B] truncate w-full text-center px-1">{p.name}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Action Button */}
            <button 
              onClick={startQuiz}
              disabled={participants.length === 0}
              className="w-full rounded-2xl py-4 font-extrabold text-base md:text-lg text-white bg-gradient-to-br from-[#800F19] via-[#a01525] to-[#b31926] hover:opacity-95 shadow-[0_10px_30px_rgba(128,15,25,0.4)] active:scale-[0.98] transition-all flex items-center justify-center gap-3 border border-white/20 relative overflow-hidden group disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100 shrink-0"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-white/0 to-white/10 pointer-events-none" />
              <Play size={24} fill="currentColor" className="group-hover:scale-110 transition-transform" />
              <span>MULAI KUIS SEKARANG</span>
            </button>

          </div>

        </div>
        {renderEndConfirmModal()}
      </div>
    );
  }

  if (room.status === RoomStatus.PLAYING) {
    if (room.mode === 'pyramid' && userRole === 'admin') {
      return (
        <PyramidHostView
          room={room}
          questions={questions}
          participants={participants}
          answers={answers}
          timeLeft={timeLeft}
          showLeaderboard={showLeaderboard}
          nextQuestion={nextQuestion}
        />
      );
    }

    const currentQ = questions[room.currentQuestionIndex];
    
    // Sort participants for leaderboard
    const topParticipants = [...participants].sort((a, b) => b.score - a.score).slice(0, 10);

    return (
      <div className="h-screen bg-gray-50 flex flex-col p-3 md:p-4 overflow-hidden animate-in fade-in zoom-in-95 duration-500">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-3 shrink-0 h-12">
          <div className="flex items-center space-x-4">
            <div className="bg-black text-white px-4 py-2 rounded-xl font-black text-base md:text-lg shadow-md">
              SOAL {room.currentQuestionIndex + 1} / {questions.length}
            </div>
            {showLeaderboard && (
              <div className="flex items-center bg-amber-100 text-amber-700 px-4 py-2 rounded-xl font-black text-base md:text-lg shadow-sm animate-in fade-in slide-in-from-top-2">
                <Trophy className="h-4 w-4 mr-2" />
                <span>KLASEMEN</span>
              </div>
            )}
          </div>
          <div className="flex items-center space-x-3">
            <button 
              onClick={nextQuestion}
              className="flex items-center px-5 py-2.5 bg-[#E31B23] text-white rounded-xl font-black hover:bg-red-700 transition-all shadow-lg active:scale-95"
            >
              <SkipForward className="mr-2 h-5 w-5" />
              {room.currentQuestionIndex + 1 >= questions.length ? 'SELESAI' : 'LANJUT'}
            </button>
            <button onClick={endQuiz} className="p-2.5 bg-white border-2 border-gray-200 text-red-600 rounded-xl hover:bg-red-50 transition-colors">
              <Power className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-h-0 w-full max-w-7xl mx-auto gap-4">
          {!showLeaderboard ? (
            <>
              {/* Question Card - Flexible Height */}
              <div className="bg-white rounded-[2rem] p-4 md:p-6 shadow-xl border-2 border-gray-100 w-full flex-[2] flex items-center justify-center min-h-0 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-red-500 via-yellow-500 to-blue-500 opacity-20"></div>
                <AutoFitQuestionText text={currentQ?.questionText || ''} />
              </div>

              {/* Stats Row - Fixed Height */}
              <div className="grid grid-cols-2 gap-4 h-40 shrink-0">
                <div className="flex flex-col items-center justify-center bg-white rounded-[2rem] shadow-lg border-2 border-gray-50 relative overflow-hidden group">
                   <div className="absolute inset-0 bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                   <div className={`relative z-10 h-20 w-20 rounded-full border-[6px] flex items-center justify-center mb-2 ${timeLeft < 5 ? 'border-red-500 text-red-500 animate-pulse' : 'border-[#E31B23] text-gray-900'}`}>
                      <span className="text-4xl font-black tabular-nums">{timeLeft}</span>
                   </div>
                   <span className="relative z-10 text-sm font-black text-gray-400 uppercase tracking-widest">Detik Tersisa</span>
                </div>

                <div className="flex flex-col items-center justify-center bg-gray-900 text-white rounded-[2rem] shadow-lg relative overflow-hidden">
                   <div className="absolute -right-4 -bottom-4 text-gray-800 opacity-20 transform rotate-12">
                      <Zap size={120} />
                   </div>
                   <span className="text-7xl font-black text-[#E31B23] mb-0 relative z-10 tabular-nums">{answerCount}</span>
                   <span className="text-sm font-black uppercase tracking-[0.3em] opacity-60 italic relative z-10">Jawaban Masuk</span>
                </div>
              </div>
            </>
          ) : (
            /* Leaderboard & Correct Answer - Takes full height */
            <div className="w-full h-full flex flex-col gap-3 min-h-0">
              {/* Correct Answer Banner */}
              <div className="bg-white rounded-2xl shadow-md border-2 border-emerald-100 w-full px-5 py-3 shrink-0 animate-in fade-in slide-in-from-top-4 duration-500">
                <div className="flex items-center justify-between gap-4 mb-2">
                  <h3 className="text-xs font-black text-emerald-500 uppercase tracking-widest shrink-0">Jawaban Benar</h3>
                  {currentQ?.type === 'puzzle' && (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 mr-1.5" />
                        <span className="text-emerald-700 font-black text-xs">
                          {answers.filter(a => a.isCorrect).length} Benar
                        </span>
                      </div>
                      <div className="flex items-center bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100">
                        <BarChart3 className="w-4 h-4 text-blue-500 mr-1.5" />
                        <span className="text-blue-700 font-black text-xs">
                          Avg: {Math.round(answers.reduce((acc, curr) => acc + (curr.puzzleScore || 0), 0) / (answers.length || 1))}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {currentQ?.type === 'puzzle' ? (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    {currentQ.options.map((opt, idx) => (
                      <div key={idx} className="bg-emerald-50 text-emerald-700 px-3 py-2 rounded-xl font-black text-sm border border-emerald-100 flex items-center">
                        <span className="bg-emerald-500 text-white w-7 h-7 rounded-lg flex items-center justify-center text-sm mr-2 shrink-0 shadow-sm">{idx + 1}</span>
                        <span className="truncate leading-tight">{opt}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xl md:text-2xl font-black text-gray-900 bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-100 inline-flex min-h-0 max-w-full">
                    {currentQ?.options[currentQ.correctAnswerIndex]}
                  </div>
                )}
              </div>

              {/* Leaderboard */}
              <div className="bg-white rounded-2xl shadow-xl border-2 border-gray-100 w-full flex-1 flex flex-col min-h-0 overflow-hidden animate-in fade-in zoom-in duration-300">
                <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/50 shrink-0">
                  <h2 className="text-xl md:text-2xl font-black italic uppercase tracking-tighter">Top 10 <span className="text-[#E31B23]">Leaderboard</span></h2>
                  <div className="bg-white border border-gray-200 px-3 py-1.5 rounded-lg font-black text-gray-500 uppercase tracking-widest text-[10px] shadow-sm">
                    {participants.length} Peserta
                  </div>
                </div>
                
                <div className="flex-1 overflow-hidden p-3 space-y-1.5">
                {topParticipants.map((p, idx) => {
                  const currentRank = idx + 1;
                  const prevRank = previousRanks[p.uid];
                  const rankChange = prevRank ? prevRank - currentRank : 0;

                  return (
                  <div key={idx} className="flex items-center justify-between h-[45px] px-3 bg-white rounded-xl border border-gray-100 hover:border-[#E31B23] transition-all group relative overflow-hidden">
                    {idx < 3 && (
                      <div className={`absolute top-0 left-0 w-1.5 h-full ${idx === 0 ? 'bg-yellow-400' : idx === 1 ? 'bg-gray-300' : 'bg-amber-600'}`}></div>
                    )}
                    <div className="flex items-center min-w-0">
                      <div className={`h-9 w-9 flex items-center justify-center rounded-lg font-black mr-3 text-base shrink-0 ${
                        idx === 0 ? 'bg-yellow-400 text-white rotate-3' : 
                        idx === 1 ? 'bg-gray-300 text-white -rotate-3' : 
                        idx === 2 ? 'bg-amber-600 text-white rotate-2' : 
                        'bg-gray-100 text-gray-500'
                      }`}>
                        {currentRank}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-base md:text-lg font-black uppercase text-gray-900 group-hover:text-[#E31B23] transition-colors tracking-tight truncate max-w-[42vw]">{p.name}</span>
                        {idx < 3 && (
                          <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest leading-none">
                            {idx === 0 ? 'Champion' : idx === 1 ? 'Runner Up' : 'Third Place'}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Rank Change Indicator */}
                      {room.currentQuestionIndex > 0 && (
                        <div className="flex items-center justify-center w-10">
                          {rankChange > 0 ? (
                            <div className="flex items-center text-emerald-500 bg-emerald-50 px-1.5 py-1 rounded-md">
                              <TrendingUp className="h-3 w-3 mr-0.5" />
                              <span className="font-black text-[10px]">{rankChange}</span>
                            </div>
                          ) : rankChange < 0 ? (
                            <div className="flex items-center text-red-500 bg-red-50 px-1.5 py-1 rounded-md">
                              <TrendingDown className="h-3 w-3 mr-0.5" />
                              <span className="font-black text-[10px]">{Math.abs(rankChange)}</span>
                            </div>
                          ) : (
                            <div className="flex items-center text-gray-400 bg-gray-50 px-1.5 py-1 rounded-md">
                              <Minus className="h-3 w-3" />
                            </div>
                          )}
                        </div>
                      )}
                      <div className="flex items-baseline gap-2 bg-gray-900 text-white px-3 py-1.5 rounded-lg shadow-inner min-w-[110px] justify-end">
                        <span className="text-lg md:text-xl font-black tabular-nums leading-none">{p.score.toLocaleString()}</span>
                        <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">PTS</span>
                      </div>
                    </div>
                  </div>
                )})}
              </div>
            </div>
            </div>
          )}
        </div>
        {renderEndConfirmModal()}
      </div>
    );
  }

  return (
    <div className="h-screen bg-gray-900 text-white flex flex-col p-4 items-center justify-center overflow-hidden animate-in fade-in zoom-in-95 duration-500">
      <div className="flex flex-col items-center mb-4 md:mb-8 scale-90 md:scale-100 shrink-0">
         <div className="bg-[#E31B23] p-3 rounded-full mb-3 shadow-2xl shadow-red-900/50">
            <Trophy className="h-8 w-8 md:h-10 md:w-10 text-white" />
         </div>
         <h1 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter text-center leading-none">
           Hasil Akhir <br/><span className="text-[#E31B23]">Kuis</span>
         </h1>
      </div>

      <div className="w-full max-w-4xl flex flex-col space-y-2 flex-1 overflow-y-auto justify-center px-2 md:px-4 scrollbar-hide">
        {participants.sort((a,b) => b.score - a.score).slice(0, 5).map((p, idx) => {
          const isTop3 = idx < 3;
          const trophyColors = ['text-yellow-400', 'text-gray-300', 'text-amber-600'];
          
          return (
            <div 
              key={idx} 
              className={`flex items-center justify-between p-3 md:p-4 rounded-[1.5rem] border-2 transition-all duration-500 ${
                idx === 0 ? 'bg-[#E31B23] border-white shadow-2xl scale-[1.02] z-10' : 'bg-gray-800/50 border-gray-700'
              }`}
            >
              <div className="flex items-center overflow-hidden">
                <div className={`h-8 w-8 md:h-10 md:w-10 flex items-center justify-center rounded-xl font-black text-sm md:text-xl mr-3 md:mr-4 shrink-0 ${
                  idx === 0 ? 'bg-white text-[#E31B23]' : 'bg-gray-700 text-gray-300'
                }`}>
                  {idx + 1}
                </div>
                <div className="flex flex-col overflow-hidden">
                  <div className="flex items-center">
                    <span className="text-sm md:text-xl font-black uppercase tracking-tight truncate max-w-[120px] md:max-w-none">{p.name}</span>
                    {isTop3 && <Trophy className={`h-3 w-3 md:h-4 md:w-4 ml-2 ${trophyColors[idx]} fill-current shrink-0`} />}
                  </div>
                  {idx === 0 && <span className="text-[8px] font-black uppercase tracking-[0.2em] text-white/60">Champion</span>}
                </div>
              </div>
              <div className="text-right shrink-0 ml-2">
                <span className="text-lg md:text-2xl font-black tabular-nums">{p.score.toLocaleString()}</span>
                <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">Points</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 md:mt-6 shrink-0">
        <button 
          onClick={() => navigate('/admin')}
          className="px-6 py-3 md:px-8 md:py-3 bg-white text-gray-900 rounded-xl font-black text-sm md:text-base shadow-xl active:scale-95 transition-all uppercase tracking-widest"
        >
          Kembali ke Dashboard
        </button>
      </div>
      {renderEndConfirmModal()}
    </div>
  );
};

export default HostRoom;


import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getQuiz, getRoomState, submitRoomAnswer, type RoomState } from '../src/lib/api.ts';
import { subscribeToRoom } from '../src/lib/realtime.ts';
import { Room, Question, RoomStatus, Participant } from '../types.ts';
import { Trophy, CheckCircle, XCircle, Clock, Zap, Target, Loader2, ArrowRight, Leaf, Droplets, Sun, Cloud, TrendingUp, TrendingDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { getServerTime, isClockCalibrated, calibrateClock } from '../services/syncService.ts';
import PuzzleQuiz from '../components/PuzzleQuiz.tsx';
import { FloatingShapes } from '../components/FloatingShapes.tsx';

const GameView: React.FC = () => {
  const { pin } = useParams<{ pin: string }>();
  const [room, setRoom] = useState<Room | null>(null);
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answered, setAnswered] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<{ correct: boolean, scoreAdded: number, puzzleScore?: number } | null>(null);
  const [showScorePopup, setShowScorePopup] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [preciseTimeLeft, setPreciseTimeLeft] = useState(0);
  const [rank, setRank] = useState<number | null>(null);
  const [isSyncing, setIsSyncing] = useState(!isClockCalibrated());
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [confettiTriggered, setConfettiTriggered] = useState(false);
  const timerRef = useRef<any>(null);
  const questionIndexRef = useRef<number | null>(null);
  const navigate = useNavigate();

  const pUid = sessionStorage.getItem('p_uid');
  const pName = sessionStorage.getItem('p_name');
  const playerToken = sessionStorage.getItem('p_token') || '';

  const applyRoomState = (state: RoomState) => {
    setRoom(state.room);
    setQuestions(state.questions);
    if (state.participant) {
      setParticipant(state.participant);
    } else {
      const currentParticipant = state.participants.find((item) => item.uid === pUid);
      if (currentParticipant) setParticipant(currentParticipant);
    }
    setAnswered(state.answered);
    setHasPendingWrites(false);
  };

  useEffect(() => {
    if (!pin || !pUid || !playerToken) {
      navigate('/join');
      return;
    }

    // Start calibration if not done
    if (!isClockCalibrated()) {
      calibrateClock(pUid).catch(console.error);
    }

    let cleanupRealtime: (() => void) | undefined;
    let cancelled = false;

    const refreshState = async () => {
      try {
        const state = await getRoomState(pin, 'player', playerToken);
        if (!cancelled) {
          applyRoomState(state);
          if (state.room.status === RoomStatus.FINISHED) calculateRank(state);
        }
      } catch (error) {
        console.error('Gagal memuat state pemain:', error);
        if (!cancelled) navigate('/join');
      }
    };

    refreshState();

    subscribeToRoom({
      roomId: pin,
      user: pUid,
      playerToken,
      onEvent: () => refreshState(),
      onError: (error) => console.error('Realtime player error:', error)
    }).then((cleanup) => {
      cleanupRealtime = cleanup;
    }).catch((error) => {
      console.error('Gagal subscribe realtime pemain:', error);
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
  }, [pin, pUid, playerToken]);

  const calculateRank = async (state?: RoomState) => {
    if (!pin || !pUid) return;
    try {
      const latestState = state || await getRoomState(pin, 'player', playerToken);
      const allParticipants = latestState.participants;
      
      let sorted;
      if (latestState.room.mode === 'pyramid') {
        sorted = allParticipants.sort((a, b) => b.currentFloor - a.currentFloor);
      } else {
        sorted = allParticipants.sort((a, b) => b.score - a.score);
      }

      const myIndex = sorted.findIndex(p => p.uid === pUid);
      if (myIndex !== -1) {
        setRank(myIndex + 1);
      }
    } catch (err) {
      console.error("Error calculating rank:", err);
    }
  };

  // Reset confetti when room status changes to not finished
  useEffect(() => {
    if (room?.status !== RoomStatus.FINISHED) {
      setConfettiTriggered(false);
    }
  }, [room?.status]);

  // Trigger confetti when finished
  useEffect(() => {
    if (room?.status === RoomStatus.FINISHED && rank !== null && !confettiTriggered) {
      setConfettiTriggered(true);
      
      if (rank === 1) {
        // Grand Winner
        const duration = 3 * 1000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

        const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

        const interval: any = setInterval(function() {
          const timeLeft = animationEnd - Date.now();

          if (timeLeft <= 0) {
            return clearInterval(interval);
          }

          const particleCount = 50 * (timeLeft / duration);
          confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
          confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
        }, 250);
      } else if (rank === 2) {
        // Runner Up
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#C0C0C0', '#1368CE']
        });
      } else if (rank === 3) {
        // Third Place
        confetti({
          particleCount: 100,
          spread: 50,
          origin: { y: 0.6 },
          colors: ['#CD7F32', '#D89E00']
        });
      }
    }
  }, [room?.status, rank, confettiTriggered]);

  // Sync Timer and Reset State when question changes
  useEffect(() => {
    if (room && room.status === RoomStatus.PLAYING && questions.length > 0 && !isSyncing) {
      const currentQ = questions[room.currentQuestionIndex];
      
      if (!currentQ || !room.currentQuestionStartTime || hasPendingWrites) {
        setTimeLeft(currentQ?.duration || 0);
        return;
      }

      if (questionIndexRef.current !== room.currentQuestionIndex) {
        questionIndexRef.current = room.currentQuestionIndex;
        setAnswered(false);
        setLastFeedback(null);
      }

      const updateTimer = () => {
        const now = getServerTime();
        const start = room.currentQuestionStartTime as number;

        if (start === 0) return;

        const elapsed = (now - start) / 1000;
        const remaining = Math.max(0, currentQ.duration - elapsed);
        
        const displayTime = Math.ceil(remaining);
        setTimeLeft(displayTime);
        setPreciseTimeLeft(remaining);
        
        if (remaining <= 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          setTimeLeft(0);
          setPreciseTimeLeft(0);
        }
      };

      if (timerRef.current) clearInterval(timerRef.current);
      updateTimer();
      timerRef.current = setInterval(updateTimer, 50);
    } else if (room && room.status === RoomStatus.WAITING) {
      // Reset timer display while waiting
      setTimeLeft(0);
      setPreciseTimeLeft(0);
    }
  }, [room?.currentQuestionIndex, room?.status, questions, room?.currentQuestionStartTime, isSyncing]);

  // Auto-scroll to hide address bar on mobile when question changes
  useEffect(() => {
    if (room?.status === RoomStatus.PLAYING) {
      setTimeout(() => {
        window.scrollTo({ top: 1, behavior: 'smooth' });
      }, 100);
    }
  }, [room?.status, room?.currentQuestionIndex]);

  const fetchQuestions = async (quizId: string) => {
    try {
      const data = await getQuiz(quizId);
      setQuestions(data.questions);
    } catch (err) {
      console.error("Error fetching questions:", err);
    }
  };

  const submitAnswer = async (optionIndex: number) => {
    if (answered || timeLeft <= 0 || !room || !pUid || !playerToken) return;

    setAnswered(true);

    try {
      const result = await submitRoomAnswer(pin || room.pin, {
        playerToken,
        selectedOption: optionIndex
      });
      if (result.feedback.scoreAdded > 0) {
        setShowScorePopup(true);
        setTimeout(() => setShowScorePopup(false), 2000);
      }
      setLastFeedback(result.feedback);
    } catch (err) {
      console.error("Error submitting answer:", err);
      setAnswered(false); // allow retry on error
    }
  };

  const submitPuzzleAnswer = async (result: {
    isCorrect: boolean;
    score: number;
    correctCount: number;
    totalItems: number;
    puzzleOrder: number[];
    puzzleOrderLabels: string[];
  }) => {
    if (answered || timeLeft <= 0 || !room || !pUid || !playerToken) return;

    setAnswered(true);

    try {
      const answer = await submitRoomAnswer(pin || room.pin, {
        playerToken,
        selectedOption: -1,
        puzzleOrder: result.puzzleOrder,
        puzzleOrderLabels: result.puzzleOrderLabels
      });
      if (answer.feedback.scoreAdded > 0) {
        setShowScorePopup(true);
        setTimeout(() => setShowScorePopup(false), 2000);
      }
      setLastFeedback(answer.feedback);
    } catch (err) {
      console.error("Error submitting puzzle answer:", err);
      setAnswered(false); // allow retry on error
    }
  };

  if (!room || !participant || isSyncing) {
    return (
      <div className="h-[100dvh] flex flex-col items-center justify-center bg-gradient-to-br from-[#800F19] via-[#1D1A5B] to-[#0A2662] p-8 text-center relative overflow-hidden animate-in fade-in zoom-in-95 duration-500">
        <FloatingShapes />
        <div className="relative z-10 flex flex-col items-center">
          <Loader2 className="h-16 w-16 text-white animate-spin mb-6 drop-shadow-lg" />
          <h2 className="text-2xl font-black text-white tracking-wide drop-shadow-md">
            {isSyncing ? 'Sinkronisasi Waktu...' : 'Menghubungkan ke Ruangan...'}
          </h2>
          {isSyncing && <p className="text-sm text-white/70 mt-3 uppercase tracking-[0.2em] font-bold">Menyesuaikan dengan server Kuru Quiz</p>}
        </div>
      </div>
    );
  }

  // --- WAITING FOR START ---
  if (room.status === RoomStatus.WAITING) {
    return (
      <div className="h-[100dvh] bg-gradient-to-br from-[#800F19] via-[#1D1A5B] to-[#0A2662] flex flex-col items-center justify-center p-8 text-center text-white relative overflow-hidden animate-in fade-in zoom-in-95 duration-500">
        <FloatingShapes />
        <div className="relative z-10 flex flex-col items-center w-full max-w-md">
          <div className="mb-10 w-full p-8 bg-white/10 rounded-[3rem] backdrop-blur-xl border border-white/20 shadow-2xl">
             <Zap className="h-24 w-24 mx-auto mb-6 text-yellow-400 animate-pulse drop-shadow-lg" />
             <h1 className="text-5xl font-black italic uppercase tracking-tighter drop-shadow-md">SIAP-SIAP!</h1>
             <p className="text-xl font-bold text-white/90 mt-4">Anda sudah masuk sebagai <br/><span className="text-2xl underline decoration-4 decoration-red-500 underline-offset-4">{participant.name}</span></p>
          </div>
          <div className="bg-black/30 backdrop-blur-md px-8 py-4 rounded-full border border-white/10 shadow-inner">
            <p className="text-lg font-black animate-pulse uppercase tracking-[0.2em] text-white/90">Menunggu Instruktur...</p>
          </div>
          <div className="mt-16 text-xs opacity-50 font-black uppercase tracking-[0.3em]">Kuru Quiz Training Center</div>
        </div>
      </div>
    );
  }

  // --- FINISHED SCREEN ---
  if (room.status === RoomStatus.FINISHED) {
    const trophyColors = ['text-yellow-400', 'text-gray-300', 'text-amber-600'];
    const isTop3 = rank !== null && rank <= 3;
    const trophyColor = isTop3 ? trophyColors[rank - 1] : 'text-white';

    return (
      <div className="h-[100dvh] bg-gradient-to-br from-[#800F19] via-[#1D1A5B] to-[#0A2662] flex flex-col items-center justify-center p-8 text-center relative overflow-hidden animate-in fade-in zoom-in-95 duration-500">
        <FloatingShapes />
        <div className="relative z-10 flex flex-col items-center w-full max-w-md">
          <motion.div 
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", bounce: 0.5, duration: 0.8 }}
            className={`p-10 rounded-full mb-10 shadow-2xl relative ${rank === 1 ? 'bg-yellow-500/20 shadow-yellow-500/50 border-4 border-yellow-400/50' : 'bg-white/10 shadow-black/50 border-4 border-white/20 backdrop-blur-md'}`}
          >
            <Trophy className={`h-24 w-24 ${trophyColor} fill-current drop-shadow-lg`} />
            <div className={`absolute -top-4 -right-4 h-16 w-16 rounded-full flex items-center justify-center font-black border-4 border-[#1D1A5B] text-2xl shadow-xl ${rank === 1 ? 'bg-yellow-400 text-black' : 'bg-white text-black'}`}>
              {rank ? `#${rank}` : '?'}
            </div>
          </motion.div>
          <motion.h1 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-5xl font-black text-white italic uppercase tracking-tighter drop-shadow-lg"
          >
            {rank === 1 ? 'LUAR BIASA!' : rank && rank <= 3 ? 'KERJA BAGUS!' : 'SESI SELESAI!'}
          </motion.h1>
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-10 bg-white/10 backdrop-blur-xl border border-white/20 p-10 rounded-[3rem] w-full shadow-2xl"
          >
             <p className="text-white/60 font-black uppercase text-sm tracking-[0.2em] mb-3">
               {room.mode === 'pyramid' ? 'Lantai Akhir Anda' : 'Skor Akhir Anda'}
             </p>
             <p className="text-7xl font-black text-white drop-shadow-md tabular-nums">
               {room.mode === 'pyramid' ? (participant.currentFloor > 0 ? `+${participant.currentFloor}` : participant.currentFloor) : participant.score.toLocaleString()}
             </p>
          </motion.div>
          <motion.button 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.7 }}
            onClick={() => navigate('/')}
            className="mt-12 w-full py-6 bg-white text-gray-900 rounded-[2rem] font-black text-xl hover:bg-gray-100 transition-all uppercase tracking-widest shadow-[0_8px_0_0_rgba(200,200,200,1)] active:shadow-[0_0px_0_0_rgba(200,200,200,1)] active:translate-y-2"
          >
            KELUAR KUIS
          </motion.button>
        </div>
      </div>
    );
  }

  // --- PLAYING SCREEN ---
  const currentQ = questions[room.currentQuestionIndex];

  // Feedback screen after answering
  if (answered && lastFeedback) {
    return (
      <div className={`h-[100dvh] flex flex-col items-center justify-center p-8 text-center text-white transition-colors duration-500 ${lastFeedback.correct ? 'bg-[#26890C]' : 'bg-[#E21B3C]'} relative overflow-hidden animate-in fade-in zoom-in-95 duration-500`}>
        <FloatingShapes />
        <div className="relative z-10 flex flex-col items-center w-full max-w-md">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", bounce: 0.6, duration: 0.6 }}
          >
            {lastFeedback.correct ? (
              <CheckCircle className="h-40 w-40 mb-8 drop-shadow-lg" />
            ) : (
              <XCircle className="h-40 w-40 mb-8 drop-shadow-lg" />
            )}
          </motion.div>
          <motion.h1 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-6xl font-black italic uppercase mb-6 drop-shadow-md"
          >
            {lastFeedback.correct ? 'BENAR!' : lastFeedback.puzzleScore !== undefined && lastFeedback.puzzleScore > 0 ? 'HAMPIR!' : 'SALAH'}
          </motion.h1>
          
          {lastFeedback.puzzleScore !== undefined && lastFeedback.puzzleScore < 100 && lastFeedback.puzzleScore > 0 && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="mb-6 bg-white/20 px-6 py-2 rounded-full font-black text-xl border border-white/30"
            >
              {lastFeedback.puzzleScore}% Akurat
            </motion.div>
          )}

          {room.mode !== 'pyramid' && (lastFeedback.correct || (lastFeedback.scoreAdded > 0)) && (
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.4, type: "spring" }}
              className="bg-black/20 backdrop-blur-md border border-white/20 px-10 py-5 rounded-[2rem] font-black text-4xl shadow-xl"
            >
              +{lastFeedback.scoreAdded}
            </motion.div>
          )}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mt-12 bg-black/20 backdrop-blur-md px-8 py-4 rounded-full border border-white/10"
          >
            <p className="text-xl font-bold text-white/90">Lihat layar Instruktur</p>
          </motion.div>
          <div className="mt-auto pt-16 pb-6 flex flex-col items-center">
             <div className="h-1.5 w-32 bg-white/30 rounded-full mb-4"></div>
             <p className="text-sm font-black uppercase tracking-[0.2em] text-white/80">
               {room.mode === 'pyramid' ? `Lantai: ${participant.currentFloor}` : `Total Skor: ${participant.score.toLocaleString()}`}
             </p>
          </div>
        </div>
      </div>
    );
  }

  // Time's up feedback
  if (timeLeft <= 0 && !answered) {
    return (
      <div className="h-[100dvh] bg-[#D89E00] flex flex-col items-center justify-center p-8 text-center text-black relative overflow-hidden animate-in fade-in zoom-in-95 duration-500">
        <FloatingShapes />
        <div className="relative z-10 flex flex-col items-center w-full max-w-md">
          <motion.div
            initial={{ rotate: -20, scale: 0.8 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", bounce: 0.5 }}
          >
            <Clock className="h-40 w-40 mb-8 drop-shadow-md" />
          </motion.div>
          <h1 className="text-6xl font-black italic uppercase mb-6 drop-shadow-sm">WAKTU HABIS!</h1>
          <div className="bg-black/10 backdrop-blur-md px-8 py-4 rounded-full border border-black/10">
            <p className="text-xl font-bold text-black/80">Ayo lebih cepat di soal berikutnya!</p>
          </div>
          <div className="mt-auto pt-16 pb-6 flex flex-col items-center">
             <p className="text-sm font-black uppercase tracking-[0.2em] text-black/60">Menunggu soal selanjutnya...</p>
          </div>
        </div>
      </div>
    );
  }

  // Active question screen
  return (
    <div className="h-[100dvh] bg-gradient-to-br from-[#800F19] via-[#1D1A5B] to-[#0A2662] flex flex-col overflow-hidden relative animate-in fade-in zoom-in-95 duration-500">
      <FloatingShapes />
      
      {/* Score Popup */}
      <AnimatePresence>
        {showScorePopup && lastFeedback && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.5 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -50, scale: 1.2 }}
            className="absolute top-1/4 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
          >
            <div className="bg-white text-gray-900 px-6 py-3 rounded-full font-black text-3xl shadow-2xl border-4 border-gray-100">
              +{lastFeedback.scoreAdded}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Info */}
      <div className="bg-white/10 backdrop-blur-md border-b border-white/20 text-white p-4 flex items-center justify-between shrink-0 relative z-10 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="bg-white/20 px-4 py-2 rounded-full border border-white/30">
            <span className="text-xs font-black uppercase tracking-widest text-white/80 mr-2">Q</span>
            <span className="text-lg font-black">{room.currentQuestionIndex + 1}</span>
          </div>
        </div>
        
        <div className="flex flex-col items-end">
          <div className="bg-black/30 px-5 py-2 rounded-full border border-white/10 flex items-center gap-2">
            <span className="text-[10px] font-black text-white/60 uppercase tracking-widest">
              {room.mode === 'pyramid' ? 'Lantai' : 'Skor'}
            </span>
            <span className="text-xl font-black tabular-nums">
              {room.mode === 'pyramid' ? (participant.currentFloor > 0 ? `+${participant.currentFloor}` : participant.currentFloor) : participant.score.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Timer Bar */}
      <div className="h-3 bg-black/30 w-full relative z-10 overflow-hidden">
        <motion.div 
          initial={{ width: '100%', backgroundColor: '#FFFFFF' }}
          animate={{ 
            width: `${(preciseTimeLeft / (questions[room.currentQuestionIndex]?.duration || 1)) * 100}%`,
            backgroundColor: preciseTimeLeft < 5 ? '#EF4444' : '#FFFFFF'
          }}
          transition={{ duration: 0.05, ease: "linear" }}
          className="h-full shadow-[0_0_10px_rgba(255,255,255,0.5)]"
        />
      </div>

      {/* Question Text Removed for better focus on answers */}
      <div className="p-4 flex-none flex flex-col items-center justify-center text-center relative z-10 mt-2">
         {room.mode === 'pyramid' ? (
           <div className="bg-white/10 backdrop-blur-md p-4 md:p-6 rounded-3xl border border-white/20 w-full max-w-md mx-auto shadow-xl flex flex-col items-center justify-center gap-2">
             <span className="text-[10px] font-black text-white/60 uppercase tracking-widest">Posisi Anda</span>
             <div className="flex items-center gap-4">
               <TrendingUp className={`h-8 w-8 ${participant.currentFloor >= 0 ? 'text-emerald-400' : 'text-gray-400'}`} />
               <span className="text-5xl font-black text-white tabular-nums">
                 {participant.currentFloor > 0 ? `+${participant.currentFloor}` : participant.currentFloor}
               </span>
               <TrendingDown className={`h-8 w-8 ${participant.currentFloor < 0 ? 'text-red-400' : 'text-gray-400'}`} />
             </div>
           </div>
         ) : (
           <div className="bg-white/10 backdrop-blur-md p-4 md:p-6 rounded-3xl border border-white/20 w-full max-w-md mx-auto shadow-xl flex items-center justify-center gap-4">
              <Zap className="h-8 w-8 text-yellow-400 animate-pulse drop-shadow-md" />
              <p className="text-sm md:text-base font-black text-white uppercase tracking-widest drop-shadow-sm">Lihat Layar Host</p>
           </div>
         )}
      </div>

      {/* Answer Area */}
      {currentQ?.type === 'puzzle' ? (
        <div className="flex-1 min-h-0 flex flex-col p-4 relative z-10 w-full max-w-5xl mx-auto">
          <PuzzleQuiz 
            items={currentQ.options.map((opt, idx) => ({ id: `item-${idx}`, label: opt, correctOrder: idx }))}
            onSubmit={submitPuzzleAnswer}
            timeLimit={timeLeft}
            hideHeader={true}
          />
        </div>
      ) : (
        <div className={`grid ${currentQ?.type === 'true-false' ? 'grid-cols-2 grid-rows-1' : 'grid-cols-1 grid-rows-4 md:grid-cols-2 md:grid-rows-2'} gap-3 md:gap-4 p-4 flex-1 min-h-0 relative z-10 max-w-5xl mx-auto w-full`}>
          {(() => {
            const maxOptionLength = currentQ?.options.reduce((max, opt) => Math.max(max, opt.length), 0) || 0;
            let sharedTextSizeClass = 'text-[clamp(1.25rem,4.5vw,2.5rem)]';
            if (currentQ?.type === 'true-false') {
              sharedTextSizeClass = 'text-[clamp(1.5rem,5vw,3rem)] uppercase tracking-wider';
            } else {
              if (maxOptionLength < 15) {
                sharedTextSizeClass = 'text-[clamp(1.25rem,5vw,2.5rem)]'; // Large for short text
              } else if (maxOptionLength < 35) {
                sharedTextSizeClass = 'text-[clamp(1rem,4vw,2rem)]'; // Medium
              } else {
                sharedTextSizeClass = 'text-[clamp(0.875rem,3vw,1.5rem)]'; // Small for long text
              }
            }

            return currentQ?.options.map((option, idx) => {
              // Colors for Multiple Choice matching reference
              const mcColors = [
                'bg-[#E21B3C] border-[#B91730] hover:bg-[#ff2245] text-white', // Red
                'bg-[#1368CE] border-[#0F55A8] hover:bg-[#1a75e6] text-white', // Blue
                'bg-[#D89E00] border-[#B28200] hover:bg-[#f2b200] text-white', // Yellow
                'bg-[#26890C] border-[#1E6B0A] hover:bg-[#2eb00f] text-white'  // Green
              ];
              
              const mcShapes = [
                <Leaf className="w-full h-full" />,
                <Droplets className="w-full h-full" />,
                <Sun className="w-full h-full" />,
                <Cloud className="w-full h-full" />
              ];

              // Colors for True/False
              const tfColors = [
                'bg-[#1368CE] border-[#0F55A8] hover:bg-[#1a75e6] text-white', // True (Blue)
                'bg-[#E21B3C] border-[#B91730] hover:bg-[#ff2245] text-white'  // False (Red)
              ];

              const isTF = currentQ?.type === 'true-false';
              const colorClass = isTF ? tfColors[idx % 2] : mcColors[idx % 4];
              const shapeIcon = isTF ? null : mcShapes[idx % 4];
              
              return (
                <button
                  key={idx}
                  onClick={() => submitAnswer(idx)}
                  className={`${colorClass} w-full h-full rounded-2xl border-b-[6px] md:border-b-[8px] flex ${isTF ? 'flex-col items-center justify-center text-center' : 'flex-row items-center justify-start'} px-4 py-2 md:px-8 md:py-4 transition-all active:translate-y-2 active:border-b-0 shadow-xl group overflow-hidden`}
                >
                  {!isTF && (
                    <div className="w-10 h-10 md:w-16 md:h-16 mr-3 md:mr-6 opacity-90 group-hover:scale-110 transition-transform shrink-0 flex items-center justify-center">
                      {shapeIcon}
                    </div>
                  )}
                  <span className={`${sharedTextSizeClass} font-black leading-tight break-words drop-shadow-sm ${isTF ? 'w-full text-center' : 'flex-1 text-left'} line-clamp-3 md:line-clamp-none`}>
                    {option}
                  </span>
                </button>
              );
            });
          })()}
        </div>
      )}
      
      {/* Brand Footer */}
      <div className="bg-black/20 backdrop-blur-md py-3 border-t border-white/10 text-center shrink-0 relative z-10">
         <span className="text-[10px] font-black text-white/50 uppercase tracking-[0.3em]">Kuru Quiz Training</span>
      </div>
    </div>
  );
};

export default GameView;

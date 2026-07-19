
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Participant, Question, Room } from '../../types';
import { Trophy, Zap, CheckCircle2, XCircle } from 'lucide-react';

interface PyramidHostViewProps {
  room: Room;
  questions: Question[];
  participants: Participant[];
  answers: any[];
  timeLeft: number;
  showLeaderboard: boolean;
  nextQuestion: () => void;
}

const PyramidHostView: React.FC<PyramidHostViewProps> = ({
  room,
  questions,
  participants,
  answers,
  timeLeft,
  showLeaderboard,
  nextQuestion
}) => {
  const currentQ = questions[room.currentQuestionIndex];
  const answerCount = answers.length;

  return (
    <div className="h-screen bg-gray-50 flex flex-row p-4 md:p-6 overflow-hidden gap-4">
      {/* LEFT SIDE: Question & Answer */}
      <div className="w-1/4 flex flex-col gap-4">
        <div className="bg-white rounded-[2rem] p-6 shadow-xl border-2 border-gray-100 flex-1 flex flex-col items-center text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-[#E31B23]"></div>
          
          <div className="mt-2 bg-black text-white px-4 py-2 rounded-xl font-black text-sm mb-6 shrink-0 z-10">
            SOAL {room.currentQuestionIndex + 1} / {questions.length}
          </div>

          <div className="flex-1 flex items-center justify-center w-full min-h-0">
            <AnimatePresence mode="wait">
              <motion.h1 
                key={room.currentQuestionIndex}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
                className="text-2xl md:text-3xl lg:text-4xl font-black text-gray-900 leading-tight overflow-y-auto max-h-full scrollbar-hide px-2"
              >
                {currentQ?.questionText}
              </motion.h1>
            </AnimatePresence>
          </div>
          
          <AnimatePresence>
            {showLeaderboard && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 p-4 bg-emerald-50 border-2 border-emerald-100 rounded-2xl w-full"
              >
                <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-2">Jawaban Benar:</p>
                <p className="text-xl font-black text-gray-900">
                  {currentQ?.options[currentQ.correctAnswerIndex]}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="bg-white rounded-[2rem] p-6 shadow-lg border-2 border-gray-50 flex flex-col items-center justify-center shrink-0">
          <div className={`h-16 w-16 rounded-full border-[6px] flex items-center justify-center mb-2 ${timeLeft < 5 ? 'border-red-500 text-red-500 animate-pulse' : 'border-[#E31B23] text-gray-900'}`}>
            <span className="text-2xl font-black tabular-nums">{timeLeft}</span>
          </div>
          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Detik Tersisa</span>
        </div>
      </div>

      {/* CENTER: Pyramid Visualization */}
      <div className="flex-1 bg-white rounded-[2rem] shadow-2xl border-2 border-gray-100 relative overflow-hidden flex flex-col">
        <div className="p-6 border-b-2 border-gray-100 flex items-center justify-between bg-gray-50/50">
          <h2 className="text-2xl font-black italic uppercase tracking-tighter">Pyramid <span className="text-[#E31B23]">Visualization</span></h2>
          <button 
            onClick={nextQuestion}
            className="px-6 py-2 bg-[#E31B23] text-white rounded-xl font-black hover:bg-red-700 transition-all shadow-lg active:scale-95 text-sm"
          >
            {room.currentQuestionIndex + 1 >= questions.length ? 'SELESAI' : 'LANJUT'}
          </button>
        </div>
        
        <div className="flex-1 relative p-4 overflow-hidden">
          <PyramidBoard participants={participants} showStatus={showLeaderboard} />
        </div>
      </div>

      {/* RIGHT SIDE: Answer Status */}
      <div className="w-1/5 bg-white rounded-[2rem] shadow-xl border-2 border-gray-100 flex flex-col overflow-hidden">
        <div className="p-6 border-b-2 border-gray-100 bg-gray-50/50">
          <h3 className="text-lg font-black uppercase tracking-tighter">Status <span className="text-[#E31B23]">Jawaban</span></h3>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">{answerCount} / {participants.length} Menjawab</p>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-hide">
          {participants.map((p) => {
            const hasAnswered = answers.some(a => a.uid === p.uid);
            const answer = answers.find(a => a.uid === p.uid);
            
            return (
              <div key={p.uid} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
                <span className="font-bold text-sm text-gray-700 truncate mr-2">{p.name}</span>
                {hasAnswered ? (
                  showLeaderboard ? (
                    answer?.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-500" />
                    )
                  ) : (
                    <div className="bg-emerald-100 text-emerald-600 px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest">
                      OK
                    </div>
                  )
                ) : (
                  <div className="h-2 w-2 bg-gray-300 rounded-full animate-pulse"></div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const PyramidBoard: React.FC<{ participants: Participant[], showStatus: boolean }> = ({ participants, showStatus }) => {
  const floors = Array.from({ length: 31 }, (_, i) => 20 - i); // 20 to -10

  return (
    <div className="h-full w-full flex flex-col relative">
      {floors.map((floor) => (
        <div 
          key={floor} 
          className={`flex-1 border-t border-gray-100 relative flex items-center px-4 ${floor === 0 ? 'bg-blue-50/30' : ''}`}
        >
          <span className={`text-[10px] font-black ${floor === 0 ? 'text-blue-500' : 'text-gray-300'} w-8`}>
            {floor > 0 ? `+${floor}` : floor}
          </span>
          
          <div className="flex-1 flex flex-wrap gap-2 items-center justify-center">
            <AnimatePresence>
              {participants
                .filter(p => p.currentFloor === floor)
                .map((p) => (
                  <PlayerMarker key={p.uid} participant={p} showStatus={showStatus} />
                ))}
            </AnimatePresence>
          </div>
        </div>
      ))}
    </div>
  );
};

const PlayerMarker: React.FC<{ participant: Participant, showStatus: boolean }> = ({ participant, showStatus }) => {
  return (
    <motion.div
      layout
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className={`px-3 py-1 rounded-full text-[10px] font-black text-white shadow-md flex items-center gap-1 ${
        showStatus 
          ? participant.lastAnswerStatus === 'correct' 
            ? 'bg-emerald-500' 
            : participant.lastAnswerStatus === 'wrong' 
              ? 'bg-red-500' 
              : 'bg-gray-800'
          : 'bg-gray-800'
      }`}
    >
      {participant.name.split(' ')[0]}
      {showStatus && participant.lastAnswerStatus === 'correct' && <Zap size={10} className="fill-current" />}
    </motion.div>
  );
};

export default PyramidHostView;

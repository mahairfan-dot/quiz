
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { joinRoom } from '../src/lib/api.ts';
import { calibrateClock } from '../services/syncService.ts';
import { ArrowLeft, Settings, Cat } from 'lucide-react';
import { FloatingShapes } from '../components/FloatingShapes.tsx';
import { motion, AnimatePresence } from 'motion/react';

const JoinRoom: React.FC = () => {
  const [pin, setPin] = useState(() => {
    const hash = window.location.hash;
    const match = hash.match(/[?&]pin=([^&]+)/);
    if (match) return match[1].replace(/\D/g, '').slice(0, 6);
    
    const search = window.location.search;
    const matchSearch = search.match(/[?&]pin=([^&]+)/);
    if (matchSearch) return matchSearch[1].replace(/\D/g, '').slice(0, 6);
    
    return '';
  });
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    // Start clock calibration as soon as they land on Join page
    calibrateClock('guest').catch(console.error);

    let pinFromUrl = searchParams.get('pin');

    if (!pinFromUrl) {
      const hash = window.location.hash;
      const pinMatch = hash.match(/[?&]pin=([^&]+)/);
      if (pinMatch) {
        pinFromUrl = pinMatch[1];
      }
    }

    if (!pinFromUrl) {
      const search = window.location.search;
      const pinMatch = search.match(/[?&]pin=([^&]+)/);
      if (pinMatch) {
        pinFromUrl = pinMatch[1];
      }
    }

    if (pinFromUrl) {
      const cleanPin = pinFromUrl.replace(/\D/g, '').slice(0, 6);
      setPin(cleanPin);
    }
  }, [searchParams]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 6 || !name.trim()) return;
    
    setLoading(true);
    setError('');
    
    try {
      const result = await joinRoom(pin, name.trim());
      sessionStorage.setItem('p_uid', result.player.uid);
      sessionStorage.setItem('p_name', name.trim().toUpperCase());
      sessionStorage.setItem('p_pin', pin);
      sessionStorage.setItem('p_token', result.playerToken);

      navigate(`/play/${pin}`);
    } catch (err: any) {
      console.error("Join Error Detail:", err);
      if (!error) {
        if (err.code === 'ROOM_NOT_FOUND') {
          setError("PIN kuis tidak valid. Periksa kembali PIN di layar Instruktor.");
        } else if (err.code === 'ROOM_NOT_WAITING') {
          setError("Kuis ini sudah dimulai atau telah berakhir.");
        } else {
          setError(err.message || "Gagal bergabung. Pastikan koneksi stabil.");
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0, y: 40 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        ease: [0.16, 1, 0.3, 1],
        when: "beforeChildren",
        staggerChildren: 0.1,
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#800F19] via-[#1D1A5B] to-[#0A2662] flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans animate-in fade-in zoom-in-95 duration-500">
      <FloatingShapes />
      
      <div className="w-full max-w-md relative z-10">
        <motion.button 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          onClick={() => navigate('/')}
          className="flex items-center text-white/60 hover:text-white mb-8 transition-colors duration-300 font-bold text-sm uppercase tracking-wider group"
        >
          <ArrowLeft className="h-4 w-4 mr-2 transform group-hover:-translate-x-1 transition-transform duration-300" />
          BACK
        </motion.button>

        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="bg-white/10 backdrop-blur-2xl border border-white/20 rounded-[2.5rem] p-8 md:p-10 shadow-[0_24px_60px_rgba(0,0,0,0.4)] relative overflow-hidden"
        >
          {/* Subtle inner glow */}
          <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent pointer-events-none rounded-[2.5rem]" />

          <div className="text-center relative z-10 mb-8">
            <motion.div variants={itemVariants} className="inline-flex p-4 bg-gradient-to-br from-white/20 to-white/5 backdrop-blur-md border border-white/20 rounded-3xl mb-5 shadow-[0_8px_32px_rgba(0,0,0,0.2)] group cursor-pointer transition-transform hover:scale-110">
              <Cat className="h-10 w-10 text-white fill-current group-hover:fill-transparent transition-all duration-300 drop-shadow-md" />
            </motion.div>
            <motion.h1 variants={itemVariants} className="text-4xl font-black text-white tracking-tighter uppercase italic drop-shadow-md">
              KURU QUIZ <br/><span className="text-red-400">CHALLENGE</span>
            </motion.h1>
          </div>

          <AnimatePresence mode="wait">
            {error && (
              <motion.div 
                key="error"
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                className="bg-red-500/20 backdrop-blur-md text-red-100 p-4 rounded-2xl text-xs border border-red-400/50 font-bold text-center uppercase tracking-wider leading-relaxed shadow-lg relative z-10 mb-6"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleJoin} className="space-y-6 relative z-10">
            <motion.div variants={itemVariants} className="space-y-2">
              <label className="block text-[10px] font-black text-white/60 uppercase tracking-[0.2em] ml-2">Game Code</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="000 000"
                className="w-full text-center text-5xl font-black py-6 bg-white/10 border-4 border-white/20 rounded-[2rem] outline-none transition-all duration-300 ease-out placeholder:text-white/30 tracking-[0.1em] text-white shadow-inner hover:bg-white/15 hover:border-white/40 hover:-translate-y-0.5 focus:bg-white/20 focus:border-white/60 focus:shadow-[0_0_20px_rgba(255,255,255,0.2)] focus:-translate-y-0.5"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                maxLength={6}
                required
              />
            </motion.div>

            <motion.div variants={itemVariants} className="space-y-2">
              <label className="block text-[10px] font-black text-white/60 uppercase tracking-[0.2em] ml-2">Nickname</label>
              <input
                type="text"
                placeholder="Enter your name"
                className="w-full text-center text-xl font-black py-6 bg-white/10 border-4 border-white/20 rounded-[2rem] outline-none transition-all duration-300 ease-out placeholder:text-white/30 uppercase tracking-widest text-white shadow-inner hover:bg-white/15 hover:border-white/40 hover:-translate-y-0.5 focus:bg-white/20 focus:border-white/60 focus:shadow-[0_0_20px_rgba(255,255,255,0.2)] focus:-translate-y-0.5"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </motion.div>

            <motion.div variants={itemVariants} className="pt-2">
              <motion.button
                type="submit"
                disabled={loading || pin.length < 6 || !name.trim()}
                whileHover={loading || pin.length < 6 || !name.trim() ? {} : { scale: 1.04, y: -3 }}
                whileTap={loading || pin.length < 6 || !name.trim() ? {} : { scale: 0.97, y: 0 }}
                className="w-full py-6 bg-white text-gray-900 rounded-[2rem] font-black text-xl transition-all duration-300 ease-out disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(0,0,0,0.2)] hover:shadow-[0_12px_25px_rgba(0,0,0,0.3)] flex items-center justify-center uppercase tracking-widest relative overflow-hidden"
              >
                {loading ? (
                  <div className="h-6 w-6 border-4 border-gray-300 border-t-gray-900 rounded-full animate-spin"></div>
                ) : (
                  <>
                    <Cat className="h-6 w-6 mr-3" />
                    Join Game
                  </>
                )}
              </motion.button>
            </motion.div>
          </form>
        </motion.div>
      </div>
    </div>
  );
};

export default JoinRoom;

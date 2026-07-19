
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Gamepad2, Crown, Users } from 'lucide-react';

const Home: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen relative flex items-center justify-center bg-slate-900 overflow-hidden p-6 font-sans animate-in fade-in zoom-in-95 duration-500">
      {/* Background Blobs */}
      <motion.div
        animate={{
          y: [0, -40, 0],
          rotate: [0, 5, 0],
          scale: [1, 1.05, 1],
        }}
        transition={{
          duration: 8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-red-500/20 blur-[100px] pointer-events-none"
      />
      <motion.div
        animate={{
          y: [0, 40, 0],
          rotate: [0, -5, 0],
          scale: [1, 1.1, 1],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute bottom-[-10%] right-[-10%] w-[55vw] h-[55vw] rounded-full bg-blue-600/20 blur-[120px] pointer-events-none"
      />
      <motion.div
        animate={{
          x: [0, 30, 0],
          y: [0, 20, 0],
        }}
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-[20%] right-[15%] w-[30vw] h-[30vw] rounded-full bg-indigo-500/15 blur-[80px] pointer-events-none"
      />

      {/* Main Card */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[420px] bg-gradient-to-b from-white/20 to-white/5 backdrop-blur-2xl rounded-[2.5rem] shadow-[0_24px_60px_rgba(0,0,0,0.4)] border border-white/20 p-8 sm:p-10 flex flex-col items-center text-center group"
      >
        {/* Top Icon Badge Area */}
        <div className="relative group mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.1 }}
            className="relative z-10"
          >
            <div className="w-24 h-24 bg-gradient-to-br from-red-500 to-blue-600 rounded-[1.75rem] shadow-[0_12px_40px_rgba(37,99,235,0.4)] flex items-center justify-center -rotate-3 transition-transform duration-500 group-hover:rotate-0">
              <Gamepad2 className="w-12 h-12 text-white" strokeWidth={2} />
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4, type: "spring" }}
            className="absolute -top-2 -right-2 bg-yellow-400 text-yellow-900 rounded-full p-2 shadow-lg z-20"
          >
            <Crown className="w-5 h-5" strokeWidth={2.5} />
          </motion.div>
        </div>

        {/* Title Area */}
        <div className="mb-10 w-full">
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="text-4xl sm:text-5xl font-bold text-white tracking-tight mb-4 drop-shadow-md"
          >
            Kuru Quiz
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="text-white/80 text-sm sm:text-base font-medium leading-relaxed max-w-[280px] mx-auto"
          >
            An interactive and competitive quiz platform. Ready to test your knowledge?
          </motion.p>
        </div>

        {/* Buttons Area */}
        <div className="w-full space-y-4">
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.4 }}
            whileHover={{ scale: 1.02, y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate('/join')}
            className="w-full group/btn relative overflow-hidden flex items-center justify-center px-6 py-4 bg-red-500 text-white rounded-2xl font-bold text-lg shadow-[0_8px_20px_rgba(239,68,68,0.25)] hover:bg-red-400 transition-colors"
          >
            {/* Animated glossy overlay */}
            <div className="absolute inset-0 bg-white/10 -translate-y-full group-hover/btn:translate-y-full transition-transform duration-500 ease-in-out" />
            <Users className="mr-3 h-6 w-6 text-white relative z-10" strokeWidth={2.5} />
            <span className="relative z-10">Join as Player</span>
          </motion.button>

          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.4 }}
            whileHover={{ scale: 1.02, y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate('/admin')}
            className="w-full group/btn2 relative flex items-center justify-center px-6 py-4 bg-white/10 text-blue-200 border border-white/20 rounded-2xl font-bold text-lg shadow-sm hover:bg-white/20 hover:border-blue-400/50 transition-all duration-300"
          >
            <Crown className="mr-3 h-6 w-6 text-blue-300 group-hover/btn2:text-yellow-400 transition-colors duration-300" strokeWidth={2.5} />
            Host Login
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
};

export default Home;

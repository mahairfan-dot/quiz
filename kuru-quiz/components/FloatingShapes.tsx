import React from 'react';
import { motion } from 'framer-motion';
import { Bird, Rabbit, Fish, Turtle } from 'lucide-react';

export const FloatingShapes: React.FC = () => {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
      {/* Bird */}
      <motion.div
        className="absolute top-[10%] left-[10%] opacity-10 text-white"
        animate={{
          y: [0, -40, 0],
          rotate: [0, 20, -20, 0],
          x: [0, 20, 0]
        }}
        transition={{
          duration: 15,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      >
        <Bird size={96} />
      </motion.div>

      {/* Fish */}
      <motion.div
        className="absolute top-[60%] left-[15%] opacity-10 text-white"
        animate={{
          x: [0, 50, 0],
          y: [0, 20, 0],
          rotate: [0, 10, -10, 0],
        }}
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      >
        <Fish size={128} />
      </motion.div>

      {/* Rabbit */}
      <motion.div
        className="absolute top-[20%] right-[15%] opacity-10 text-white"
        animate={{
          y: [0, 30, 0],
          scale: [1, 1.05, 1],
        }}
        transition={{
          duration: 20,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      >
        <Rabbit size={80} />
      </motion.div>

      {/* Turtle */}
      <motion.div
        className="absolute top-[70%] right-[20%] opacity-10 text-white"
        animate={{
          x: [0, -30, 0],
          y: [0, -20, 0],
          rotate: [0, 5, -5, 0],
        }}
        transition={{
          duration: 25,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      >
        <Turtle size={112} />
      </motion.div>
    </div>
  );
};

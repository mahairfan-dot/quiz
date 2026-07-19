
import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { getCurrentUser, logout } from './src/lib/auth.ts';
import { calibrateClock } from './services/syncService.ts';

import Home from './pages/Home.tsx';
import AdminLogin from './pages/AdminLogin.tsx';
import AdminDashboard from './pages/AdminDashboard.tsx';
import CreateQuiz from './pages/CreateQuiz.tsx';
import HostRoom from './pages/HostRoom.tsx';
import JoinRoom from './pages/JoinRoom.tsx';
import GameView from './pages/GameView.tsx';
import PuzzleDemo from './pages/PuzzleDemo.tsx';

const App: React.FC = () => {
  const [userRole, setUserRole] = useState<'admin' | 'instructor' | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUser = async () => {
      try {
        const user = await getCurrentUser();
        if (user) {
          calibrateClock(user.id).catch(console.error);
          setUserRole(user.role);
        } else {
          setUserRole(null);
        }
      } catch (error) {
        console.error("Auth initialization error:", error);
        setUserRole(null);
      } finally {
        setLoading(false);
      }
    };

    checkUser();
  }, []);

  const handleLogin = (role: 'admin' | 'instructor') => {
    setUserRole(role);
  };

  const handleLogout = async () => {
    logout();
    setUserRole(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#E31B23]"></div>
          <p className="mt-4 text-gray-600 font-medium font-sans">Menghubungkan ke Kuru Quiz...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen flex flex-col font-sans">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route 
            path="/login" 
            element={userRole ? <Navigate to="/admin" replace /> : <AdminLogin onLogin={(role) => handleLogin(role as 'admin' | 'instructor')} />} 
          />
          <Route 
            path="/admin" 
            element={userRole ? <AdminDashboard onLogout={handleLogout} userRole={userRole} /> : <Navigate to="/login" replace />} 
          />
          <Route 
            path="/admin/create" 
            element={userRole ? <CreateQuiz userRole={userRole} /> : <Navigate to="/login" replace />} 
          />
          <Route 
            path="/admin/edit/:quizId" 
            element={userRole ? <CreateQuiz userRole={userRole} /> : <Navigate to="/login" replace />} 
          />
          <Route 
            path="/host/:pin" 
            element={userRole ? <HostRoom userRole={userRole} /> : <Navigate to="/login" replace />} 
          />
          <Route path="/join" element={<JoinRoom />} />
          <Route path="/play/:pin" element={<GameView />} />
          <Route path="/puzzle-demo" element={<PuzzleDemo />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
};

export default App;

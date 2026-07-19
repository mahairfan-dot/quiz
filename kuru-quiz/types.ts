
export interface UserProfile {
  uid: string;
  email: string;
  role: 'admin' | 'participant';
  createdAt: number;
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  coverUrl?: string;
  mode: 'classic' | 'pyramid';
  createdBy: string;
  createdAt: number;
}

export interface Question {
  id?: string;
  quizId: string;
  type: 'multiple-choice' | 'true-false' | 'puzzle';
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  duration: number; // in seconds
  points: 'normal' | 'double';
  order: number;
}

export enum RoomStatus {
  WAITING = 'waiting',
  PLAYING = 'playing',
  FINISHED = 'finished'
}

export interface Room {
  pin: string;
  quizId: string;
  mode: 'classic' | 'pyramid';
  status: RoomStatus;
  currentQuestionIndex: number;
  currentQuestionStartTime?: number;
  createdAt: number;
}

export interface Participant {
  uid: string;
  name: string;
  score: number;
  currentFloor: number;
  lastAnswerStatus: 'pending' | 'correct' | 'wrong';
  joinedAt: number;
  lastAnswerTime?: number;
}

export interface Answer {
  uid: string;
  questionIndex: number;
  selectedOption: number;
  isCorrect: boolean;
  answerTime: number;
}

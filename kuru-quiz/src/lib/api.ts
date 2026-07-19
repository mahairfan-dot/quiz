import type { Answer, Participant, Question, Quiz, Room } from '../../types.ts';

const DEFAULT_API_BASE_URL = '/api';

function resolveApiBaseUrl() {
  const configuredUrl =
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
    DEFAULT_API_BASE_URL;

  if (configuredUrl.startsWith('/')) {
    return configuredUrl.replace(/\/$/, '');
  }

  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && configuredUrl.startsWith('http://')) {
    return `${window.location.origin}/api`;
  }

  return configuredUrl;
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  token?: string | null;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = options.token ?? localStorage.getItem('kuru_auth_token');

  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text ? { message: text } : null;
  }

  if (!response.ok) {
    const code = data?.error || response.statusText;
    const message = data?.message || code;
    throw new ApiError(message, response.status, code, data?.details);
  }

  return data as T;
}

export type RoomState = {
  room: Room;
  questions: Question[];
  participants: Participant[];
  answers: Answer[];
  answerCount: number;
  participant: Participant | null;
  answered: boolean;
  serverTime: string;
};

export function getStats() {
  return apiRequest<{ totalUsers: number; activeQuizzes: number }>('/stats', { token: null });
}

export function listQuizzes() {
  return apiRequest<{ quizzes: (Quiz & { questionCount?: number; updatedAt?: number })[] }>('/quizzes');
}

export function getQuiz(quizId: string) {
  return apiRequest<{ quiz: Quiz & { questionCount?: number; updatedAt?: number }; questions: Question[] }>(`/quizzes/${quizId}`);
}

export function createQuiz(input: {
  title: string;
  description: string;
  mode: 'classic' | 'pyramid';
  questions: Question[];
}) {
  return apiRequest<{ quiz: Quiz & { questionCount?: number } }>('/quizzes', {
    method: 'POST',
    body: input
  });
}

export function updateQuiz(quizId: string, input: {
  title: string;
  description: string;
  mode: 'classic' | 'pyramid';
  questions: Question[];
}) {
  return apiRequest<{ quiz: Quiz & { questionCount?: number } }>(`/quizzes/${quizId}`, {
    method: 'PUT',
    body: input
  });
}

export function deleteQuizById(quizId: string) {
  return apiRequest<{ ok: boolean }>(`/quizzes/${quizId}`, { method: 'DELETE' });
}

export function duplicateQuizById(quizId: string) {
  return apiRequest<{ quiz: Quiz & { questionCount?: number } }>(`/quizzes/${quizId}/duplicate`, { method: 'POST' });
}

export function createRoom(quizId: string) {
  return apiRequest<{ room: Room }>('/rooms', {
    method: 'POST',
    body: { quizId }
  });
}

export function joinRoom(roomId: string, name: string) {
  return apiRequest<{ player: Participant; playerToken: string; state: RoomState }>(`/rooms/${roomId}/join`, {
    method: 'POST',
    token: null,
    body: { name }
  });
}

export function getRoomState(roomId: string, role: 'host' | 'player', playerToken?: string) {
  const params = new URLSearchParams({ role });
  if (playerToken) params.set('playerToken', playerToken);
  return apiRequest<RoomState>(`/rooms/${roomId}/state?${params.toString()}`);
}

export function startRoom(roomId: string) {
  return apiRequest<RoomState>(`/rooms/${roomId}/start`, { method: 'POST' });
}

export function nextRoomQuestion(roomId: string) {
  return apiRequest<RoomState>(`/rooms/${roomId}/next`, { method: 'POST' });
}

export function endRoom(roomId: string) {
  return apiRequest<RoomState>(`/rooms/${roomId}/end`, { method: 'POST' });
}

export function submitRoomAnswer(roomId: string, body: {
  playerToken: string;
  selectedOption?: number | null;
  puzzleOrder?: number[];
  puzzleOrderLabels?: string[];
}) {
  return apiRequest<{
    feedback: { correct: boolean; scoreAdded: number; puzzleScore?: number };
    serverTime: string;
  }>(`/rooms/${roomId}/answers`, {
    method: 'POST',
    token: null,
    body
  });
}

export function getServerClock() {
  return apiRequest<{ serverTime: number; serverTimeIso: string }>('/time', { token: null });
}

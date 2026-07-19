export function mapQuiz(row: any, questionCount?: number) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    coverUrl: row.cover_url || undefined,
    mode: row.mode || 'classic',
    createdBy: row.created_by,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : undefined,
    questionCount
  };
}

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function mapQuestion(row: any, includeCorrectAnswer = true) {
  const options = row.options || [];
  return {
    id: row.id,
    quizId: row.quiz_id,
    type: row.type,
    questionText: row.question,
    options: !includeCorrectAnswer && row.type === 'puzzle' ? shuffle(options) : options,
    correctAnswerIndex: includeCorrectAnswer ? row.correct_answer_index : -1,
    duration: row.duration,
    points: row.points || 'normal',
    order: row.order_index
  };
}

export function mapRoom(row: any) {
  return {
    pin: row.id,
    quizId: row.quiz_id,
    mode: row.mode || 'classic',
    status: String(row.status || 'waiting').toLowerCase(),
    currentQuestionIndex: row.current_question_index || 0,
    currentQuestionStartTime: row.current_question_start_time
      ? new Date(row.current_question_start_time).getTime()
      : undefined,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now()
  };
}

export function mapParticipant(row: any) {
  return {
    uid: row.id,
    name: row.name,
    score: row.score || 0,
    currentFloor: row.current_floor || 0,
    lastAnswerStatus: row.last_answer_status || 'pending',
    joinedAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    lastAnswerTime: row.last_answer_time || undefined
  };
}

export function mapAnswer(row: any) {
  return {
    uid: row.uid,
    questionIndex: row.question_index,
    selectedOption: row.selected_option,
    isCorrect: row.is_correct,
    answerTime: row.answer_time,
    puzzleScore: row.puzzle_score,
    pointsAwarded: row.points_awarded || 0
  };
}

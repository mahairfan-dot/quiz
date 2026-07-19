type ScoreInput = {
  mode: string;
  questionType: string;
  durationSeconds: number;
  responseTimeMs: number;
  isCorrect: boolean;
  puzzleScore?: number;
};

export function calculatePoints(input: ScoreInput) {
  if (input.mode === 'pyramid') {
    return input.isCorrect ? 1000 : 0;
  }

  if (input.questionType === 'puzzle') {
    if (input.isCorrect) {
      const remainingRatio = Math.max(0, 1 - input.responseTimeMs / (input.durationSeconds * 1000));
      return 1000 + Math.floor(remainingRatio * 1000);
    }

    if (input.puzzleScore && input.puzzleScore > 0) {
      return Math.floor(1000 * (input.puzzleScore / 100));
    }

    return 0;
  }

  if (!input.isCorrect) return 0;

  const remainingRatio = Math.max(0, 1 - input.responseTimeMs / (input.durationSeconds * 1000));
  return 1000 + Math.floor(remainingRatio * 1000);
}

export function gradePuzzleOrder(selectedOrder: number[], totalItems: number) {
  let correctCount = 0;

  selectedOrder.forEach((optionIndex, currentIndex) => {
    if (optionIndex === currentIndex) correctCount += 1;
  });

  const score = totalItems > 0 ? Math.round((correctCount / totalItems) * 100) : 0;

  return {
    correctCount,
    totalItems,
    score,
    isCorrect: totalItems > 0 && correctCount === totalItems
  };
}

export function gradePuzzleLabels(selectedLabels: string[], correctLabels: string[]) {
  let correctCount = 0;

  selectedLabels.forEach((label, index) => {
    if (label === correctLabels[index]) correctCount += 1;
  });

  const totalItems = correctLabels.length;
  const score = totalItems > 0 ? Math.round((correctCount / totalItems) * 100) : 0;

  return {
    correctCount,
    totalItems,
    score,
    isCorrect: totalItems > 0 && correctCount === totalItems
  };
}

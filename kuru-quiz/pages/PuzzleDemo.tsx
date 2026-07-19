import React from 'react';
import PuzzleQuiz, { PuzzleItemData } from '../components/PuzzleQuiz';

const SAMPLE_ITEMS: PuzzleItemData[] = [
  { id: 'item-1', label: 'Start the engine', correctOrder: 0 },
  { id: 'item-2', label: 'Check the mirrors', correctOrder: 1 },
  { id: 'item-3', label: 'Put on seatbelt', correctOrder: 2 },
  { id: 'item-4', label: 'Release parking brake', correctOrder: 3 },
  { id: 'item-5', label: 'Drive safely', correctOrder: 4 },
];

const PuzzleDemo: React.FC = () => {
  const [timeLeft, setTimeLeft] = React.useState(30);

  React.useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const handlePuzzleSubmit = (result: any) => {
    console.log('Puzzle submitted:', result);
    // You can handle the score here (e.g. send to backend, show next question)
  };

  return (
    <div className="min-h-screen bg-gray-100 py-12 px-4 animate-in fade-in zoom-in-95 duration-500">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-5xl font-black text-gray-900 mb-4 uppercase tracking-tight">
            Puzzle Quiz Demo
          </h1>
          <p className="text-gray-600 text-lg">
            Drag and drop the items to arrange them in the correct order.
          </p>
        </div>

        <PuzzleQuiz 
          items={SAMPLE_ITEMS} 
          onSubmit={handlePuzzleSubmit}
          timeLimit={timeLeft}
        />
      </div>
    </div>
  );
};

export default PuzzleDemo;

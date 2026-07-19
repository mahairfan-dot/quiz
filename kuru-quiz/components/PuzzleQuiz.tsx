import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  defaultDropAnimationSideEffects,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence } from 'framer-motion';
import { GripVertical, CheckCircle2, XCircle, RefreshCw, Clock, Send } from 'lucide-react';

export interface PuzzleItemData {
  id: string;
  label: string;
  correctOrder: number;
}

interface InternalPuzzleItem extends PuzzleItemData {
  colorClass: string;
  shape: string;
}

interface PuzzleQuizProps {
  items: PuzzleItemData[];
  onSubmit?: (result: {
    isCorrect: boolean;
    score: number;
    correctCount: number;
    totalItems: number;
    puzzleOrder: number[];
    puzzleOrderLabels: string[];
  }) => void;
  timeLimit?: number; // in seconds
  hideHeader?: boolean;
}

// Utility to shuffle array
const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

// Predefined colors for items matching brand palette
const ITEM_COLORS = [
  'bg-[#E21B3C] border-[#B91730]', // Red
  'bg-[#1368CE] border-[#0F55A8]', // Blue
  'bg-[#D89E00] border-[#B28200]', // Yellow
  'bg-[#26890C] border-[#1E6B0A]', // Green
  'bg-[#800F19] border-[#5A0A11]', // Dark Red
  'bg-[#1D1A5B] border-[#141240]', // Dark Blue
  'bg-[#7c3aed] border-[#5b21b6]', // Purple
  'bg-[#db2777] border-[#9d174d]', // Pink
];

const ITEM_SHAPES = ['▲', '◆', '●', '■', '★', '✚', '✿', '✦'];

interface SortableItemProps {
  item: InternalPuzzleItem;
  isSubmitted: boolean;
  isCorrectPosition?: boolean;
}

const SortableItem: React.FC<SortableItemProps> = ({ item, isSubmitted, isCorrectPosition }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative w-full rounded-2xl md:rounded-3xl flex-1 min-h-0 ${
        isDragging ? 'opacity-50 scale-105 shadow-2xl' : 'opacity-100 shadow-md'
      } transition-shadow duration-200`}
    >
      <div
        className={`flex items-center w-full h-full rounded-2xl md:rounded-3xl text-white px-4 py-2 md:px-6 md:py-4 border-b-[6px] ${item.colorClass} ${
          isSubmitted
            ? isCorrectPosition
              ? 'ring-4 ring-emerald-400 ring-offset-2'
              : 'ring-4 ring-red-400 ring-offset-2'
            : ''
        }`}
      >
        <span className="text-2xl md:text-4xl font-black mr-3 md:mr-5 opacity-40 shrink-0 leading-none">
          {item.shape}
        </span>
        <span className="text-lg md:text-xl font-bold md:font-black text-left leading-tight flex-1 break-words">
          {item.label}
        </span>
        
        {!isSubmitted && (
          <div
            {...attributes}
            {...listeners}
            className="ml-3 p-2 md:p-3 cursor-grab active:cursor-grabbing hover:bg-white/20 rounded-xl transition-colors shrink-0 touch-none"
          >
            <GripVertical className="h-6 w-6 md:h-8 md:w-8 opacity-70" />
          </div>
        )}

        {isSubmitted && (
          <div className="ml-3 shrink-0">
            {isCorrectPosition ? (
              <CheckCircle2 className="h-8 w-8 text-emerald-100 drop-shadow-md" />
            ) : (
              <XCircle className="h-8 w-8 text-red-100 drop-shadow-md" />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const PuzzleQuiz: React.FC<PuzzleQuizProps> = ({ items, onSubmit, timeLimit, hideHeader = false }) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [currentItems, setCurrentItems] = useState<InternalPuzzleItem[]>([]);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  
  const [result, setResult] = useState<{
    isCorrect: boolean;
    score: number;
    correctCount: number;
    totalItems: number;
    itemResults: Record<string, boolean>;
  } | null>(null);

  const itemsHash = useMemo(() => items.map(i => i.id).join(','), [items]);

  // Initialize and shuffle items
  useEffect(() => {
    if (items && items.length > 0) {
      // Shuffle until it's not in the correct order (if possible)
      let shuffled: PuzzleItemData[] = shuffleArray(items);
      let attempts = 0;
      const isAlreadySorted = () => shuffled.every((item, idx) => item.correctOrder === idx);
      
      while (isAlreadySorted() && attempts < 5 && items.length > 1) {
        shuffled = shuffleArray(items);
        attempts++;
      }
      
      const itemsWithStyle: InternalPuzzleItem[] = shuffled.map((item, index) => ({
        ...item,
        colorClass: ITEM_COLORS[index % ITEM_COLORS.length],
        shape: ITEM_SHAPES[index % ITEM_SHAPES.length],
      }));

      setCurrentItems(itemsWithStyle);
      setIsSubmitted(false);
      setResult(null);
      setHasInteracted(false);
    }
  }, [itemsHash]); // Only re-run when the actual items change

  const handleAutoSubmit = useCallback(() => {
    if (!isSubmitted) {
      calculateAndSubmitResult(currentItems);
    }
  }, [currentItems, isSubmitted]);

  // Timer logic
  useEffect(() => {
    if (timeLimit === 0 && !isSubmitted) {
      handleAutoSubmit();
    }
  }, [timeLimit, isSubmitted, handleAutoSubmit]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // 5px movement required before drag starts
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    setHasInteracted(true);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (over && active.id !== over.id) {
      setCurrentItems((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const calculateAndSubmitResult = (itemsToGrade: PuzzleItemData[]) => {
    let correctCount = 0;
    const itemResults: Record<string, boolean> = {};

    itemsToGrade.forEach((item, index) => {
      // Assuming correctOrder is 0-indexed and matches the final expected index
      const isCorrect = item.correctOrder === index;
      itemResults[item.id] = isCorrect;
      if (isCorrect) correctCount++;
    });

    const totalItems = itemsToGrade.length;
    const isCorrect = correctCount === totalItems;
    const score = Math.round((correctCount / totalItems) * 100);

    const finalResult = {
      isCorrect,
      score,
      correctCount,
      totalItems,
      itemResults,
    };

    setResult(finalResult);
    setIsSubmitted(true);

    // Give a small delay before calling onSubmit so the user can see the feedback on the puzzle items
    if (onSubmit) {
      setTimeout(() => {
        onSubmit({
          isCorrect,
          score,
          correctCount,
          totalItems,
          puzzleOrder: itemsToGrade.map((item) => item.correctOrder),
          puzzleOrderLabels: itemsToGrade.map((item) => item.label),
        });
      }, 1500);
    }
  };

  const handleSubmitClick = () => {
    calculateAndSubmitResult(currentItems);
  };

  const handleTryAgain = () => {
    // Reshuffle and reset
    let shuffled: PuzzleItemData[] = shuffleArray(items);
    let attempts = 0;
    const isAlreadySorted = () => shuffled.every((item, idx) => item.correctOrder === idx);
    
    while (isAlreadySorted() && attempts < 5 && items.length > 1) {
      shuffled = shuffleArray(items);
      attempts++;
    }
    
    const itemsWithStyle: InternalPuzzleItem[] = shuffled.map((item, index) => ({
      ...item,
      colorClass: ITEM_COLORS[index % ITEM_COLORS.length],
      shape: ITEM_SHAPES[index % ITEM_SHAPES.length],
    }));

    setCurrentItems(itemsWithStyle);
    setIsSubmitted(false);
    setResult(null);
    setHasInteracted(false);
  };

  const activeItem = useMemo(
    () => currentItems.find((item) => item.id === activeId),
    [activeId, currentItems]
  );

  const dropAnimation = {
    sideEffects: defaultDropAnimationSideEffects({
      styles: {
        active: {
          opacity: '0.4',
        },
      },
    }),
  };

  return (
    <div className="w-full h-full max-w-2xl mx-auto flex flex-col gap-3 md:gap-4">
      {/* Header / Timer */}
      {!hideHeader && (
        <div className="flex items-center justify-between bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
          <h2 className="text-xl font-black text-gray-800 uppercase tracking-wide">
            Urutkan Jawaban
          </h2>
          {timeLimit !== undefined && timeLimit !== null && (
            <div className={`flex items-center px-4 py-2 rounded-xl font-bold ${
              timeLimit <= 5 && !isSubmitted ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-gray-100 text-gray-600'
            }`}>
              <Clock className="w-5 h-5 mr-2" />
              <span className="tabular-nums">{timeLimit}s</span>
            </div>
          )}
        </div>
      )}

      {/* Puzzle Container */}
      <div className="bg-gray-50 p-3 md:p-4 rounded-[2rem] border-2 border-dashed border-gray-200 flex-1 min-h-0 flex flex-col">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={currentItems.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="flex flex-col gap-2 md:gap-3 flex-1 min-h-0">
              {currentItems.map((item) => (
                <SortableItem
                  key={item.id}
                  item={item}
                  isSubmitted={isSubmitted}
                  isCorrectPosition={result?.itemResults[item.id]}
                />
              ))}
            </div>
          </SortableContext>

          <DragOverlay dropAnimation={dropAnimation}>
            {activeItem ? (
              <div className="opacity-90 scale-105 shadow-2xl cursor-grabbing h-[80px] md:h-[100px]">
                <div className={`flex items-center w-full h-full rounded-2xl md:rounded-3xl text-white px-4 py-2 md:px-6 md:py-4 ${activeItem.colorClass}`}>
                  <span className="text-2xl md:text-4xl font-black mr-3 md:mr-5 opacity-40 shrink-0 leading-none">
                    {activeItem.shape}
                  </span>
                  <span className="text-lg md:text-xl font-bold md:font-black text-left leading-tight flex-1 break-words">
                    {activeItem.label}
                  </span>
                  <div className="ml-3 p-2 md:p-3 cursor-grabbing rounded-xl shrink-0">
                    <GripVertical className="h-6 w-6 md:h-8 md:w-8 opacity-70" />
                  </div>
                </div>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Result Feedback Removed */}

      {/* Submit Button */}
      {!isSubmitted && (
        <button
          onClick={handleSubmitClick}
          disabled={!hasInteracted}
          className={`w-full py-3 md:py-4 rounded-2xl font-black text-lg md:text-xl uppercase tracking-widest transition-all shadow-xl active:scale-95 flex items-center justify-center shrink-0 ${
            hasInteracted
              ? 'bg-[#E31B23] text-white hover:bg-red-700 shadow-red-900/20'
              : 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
          }`}
        >
          <Send className="w-6 h-6 mr-2" />
          Kirim Jawaban
        </button>
      )}
    </div>
  );
};

export default PuzzleQuiz;

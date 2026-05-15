import { useState, useEffect } from "react";
import { useRoute, Link } from "wouter";
import { useGetFlashcardDeck, getGetFlashcardDeckQueryKey, useUpdateFlashcard } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, Check, X, RotateCcw, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function FlashcardsStudyPage() {
  const [, params] = useRoute("/flashcards/:id");
  const id = parseInt(params?.id || "0", 10);
  const queryClient = useQueryClient();
  
  const { data: deck, isLoading } = useGetFlashcardDeck(id, {
    query: { enabled: !!id, queryKey: getGetFlashcardDeckQueryKey(id) }
  });
  
  const updateFlashcard = useUpdateFlashcard();
  
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [direction, setDirection] = useState<"left" | "right" | null>(null);
  
  const cards = deck?.cards || [];
  const currentCard = cards[currentIndex];
  const isFinished = cards.length > 0 && currentIndex >= cards.length;
  const progress = cards.length > 0 ? (currentIndex / cards.length) * 100 : 0;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isFinished) return;
      
      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped(prev => !prev);
      } else if (e.code === "ArrowLeft") {
        handleMark(false);
      } else if (e.code === "ArrowRight") {
        handleMark(true);
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFinished, currentCard]);

  const handleMark = async (isKnown: boolean) => {
    if (!currentCard) return;
    
    setDirection(isKnown ? "right" : "left");
    
    // Optimistic update
    updateFlashcard.mutate({ id, cardId: currentCard.id, data: { isKnown } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetFlashcardDeckQueryKey(id) });
      }
    });

    setTimeout(() => {
      setIsFlipped(false);
      setCurrentIndex(prev => prev + 1);
      setDirection(null);
    }, 300);
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!deck) return <div className="text-center py-20">Deck not found</div>;

  return (
    <div className="max-w-2xl mx-auto py-4">
      <div className="flex items-center justify-between mb-8">
        <Link href="/flashcards">
          <Button variant="ghost" className="rounded-xl -ml-4 text-gray-500 hover:text-gray-900">
            <ArrowLeft className="w-5 h-5 mr-2" /> Back to Decks
          </Button>
        </Link>
        <div className="text-sm font-bold text-gray-400">
          {currentIndex < cards.length ? `${currentIndex + 1} / ${cards.length}` : 'Completed'}
        </div>
      </div>

      <Progress value={isFinished ? 100 : progress} className="h-2 mb-12" />

      {isFinished ? (
        <div className="text-center py-16 px-4 bg-white rounded-3xl shadow-sm border border-gray-100">
          <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <Check className="w-10 h-10" />
          </div>
          <h2 className="text-3xl font-bold mb-3 text-gray-900">You did it!</h2>
          <p className="text-gray-500 mb-8 text-lg">You've gone through all the flashcards in this deck.</p>
          <div className="flex justify-center gap-4">
            <Link href="/flashcards">
              <Button variant="outline" size="lg" className="rounded-xl">Go Back</Button>
            </Link>
            <Button size="lg" className="rounded-xl shadow-sm" onClick={handleRestart}>
              <RotateCcw className="w-5 h-5 mr-2" /> Study Again
            </Button>
          </div>
        </div>
      ) : (
        currentCard && (
          <div className="relative">
            <div className="perspective-1000 h-80 w-full mb-8 relative z-10">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentCard.id + (isFlipped ? "-back" : "-front")}
                  initial={{ 
                    rotateY: isFlipped ? -90 : 90, 
                    x: direction === "left" ? -100 : direction === "right" ? 100 : 0,
                    opacity: direction ? 0 : 0
                  }}
                  animate={{ rotateY: 0, x: 0, opacity: 1 }}
                  exit={{ 
                    rotateY: isFlipped ? 90 : -90,
                    x: direction === "left" ? -100 : direction === "right" ? 100 : 0,
                    opacity: direction ? 0 : 0
                  }}
                  transition={{ duration: direction ? 0.3 : 0.4 }}
                  className="absolute inset-0 cursor-pointer"
                  onClick={() => setIsFlipped(!isFlipped)}
                >
                  <div className="w-full h-full bg-white rounded-3xl shadow-xl shadow-primary/5 border border-gray-100 p-8 flex flex-col items-center justify-center text-center">
                    <div className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-6 absolute top-8">
                      {isFlipped ? 'Answer' : 'Question'}
                    </div>
                    <div className="prose prose-lg">
                      <p className="text-2xl font-medium text-gray-900 leading-snug">
                        {isFlipped ? currentCard.back : currentCard.front}
                      </p>
                    </div>
                    <div className="text-xs font-medium text-gray-300 absolute bottom-8">
                      Click or press Space to flip
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="flex justify-center gap-6 mt-10">
              <Button 
                size="lg" 
                variant="outline" 
                className="w-32 h-16 rounded-2xl border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300 shadow-sm"
                onClick={() => handleMark(false)}
                data-testid="button-mark-unknown"
              >
                <X className="w-6 h-6 mr-2" /> Still learning
              </Button>
              <Button 
                size="lg" 
                className="w-32 h-16 rounded-2xl bg-green-500 hover:bg-green-600 text-white shadow-sm"
                onClick={() => handleMark(true)}
                data-testid="button-mark-known"
              >
                <Check className="w-6 h-6 mr-2" /> Got it
              </Button>
            </div>
            
            <div className="flex justify-between max-w-[280px] mx-auto mt-4 text-xs text-gray-400 font-medium">
              <span>Press ←</span>
              <span>Press →</span>
            </div>
          </div>
        )
      )}
    </div>
  );
}

import { useState } from "react";
import { useRoute, Link } from "wouter";
import { useGetQuiz, getGetQuizQueryKey, useSubmitQuizAttempt, QuizAnswer } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, CheckCircle2, XCircle, Trophy, RotateCcw, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";

export default function QuizTakePage() {
  const [, params] = useRoute("/quizzes/:id");
  const id = parseInt(params?.id || "0", 10);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: quiz, isLoading } = useGetQuiz(id, {
    query: { enabled: !!id, queryKey: getGetQuizQueryKey(id) }
  });
  
  const submitAttempt = useSubmitQuizAttempt();
  
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [score, setScore] = useState(0);

  const questions = quiz?.questions || [];
  const currentQuestion = questions[currentIndex];
  const progress = questions.length > 0 ? (currentIndex / questions.length) * 100 : 0;

  const handleSelectOption = (option: string) => {
    if (showExplanation) return;
    
    const isCorrect = option === currentQuestion.correctAnswer;
    const newAnswer: QuizAnswer = {
      questionId: currentQuestion.id,
      selectedAnswer: option,
      isCorrect
    };
    
    setAnswers(prev => [...prev, newAnswer]);
    if (isCorrect) setScore(prev => prev + 1);
    setShowExplanation(true);
  };

  const handleNext = async () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setShowExplanation(false);
    } else {
      // Finish quiz
      try {
        await submitAttempt.mutateAsync({
          id,
          data: { answers }
        });
        queryClient.invalidateQueries({ queryKey: getGetQuizQueryKey(id) });
        setIsFinished(true);
      } catch (err) {
        toast({ title: "Error", description: "Failed to save quiz results.", variant: "destructive" });
        setIsFinished(true);
      }
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setAnswers([]);
    setIsFinished(false);
    setShowExplanation(false);
    setScore(0);
  };

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!quiz) return <div className="text-center py-20">Quiz not found</div>;

  if (isFinished) {
    const percentage = Math.round((score / questions.length) * 100);
    return (
      <div className="max-w-2xl mx-auto py-12 text-center animate-in fade-in zoom-in duration-500">
        <div className="w-24 h-24 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
          <Trophy className="w-12 h-12" />
        </div>
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Quiz Complete!</h1>
        <div className="text-6xl font-extrabold text-emerald-500 mb-8">{percentage}%</div>
        <p className="text-gray-600 mb-10 text-lg">You got {score} out of {questions.length} questions right.</p>
        
        <div className="flex justify-center gap-4">
          <Link href="/quizzes">
            <Button variant="outline" size="lg" className="rounded-xl px-8">Back to Quizzes</Button>
          </Link>
          <Button size="lg" className="rounded-xl px-8 shadow-sm bg-emerald-500 hover:bg-emerald-600" onClick={handleRestart}>
            <RotateCcw className="w-5 h-5 mr-2" /> Try Again
          </Button>
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;

  const currentAnswer = answers.find(a => a.questionId === currentQuestion.id);

  return (
    <div className="max-w-3xl mx-auto py-4">
      <div className="flex items-center justify-between mb-8">
        <Link href="/quizzes">
          <Button variant="ghost" className="rounded-xl -ml-4 text-gray-500 hover:text-gray-900">
            <ArrowLeft className="w-5 h-5 mr-2" /> Quit Quiz
          </Button>
        </Link>
        <div className="text-sm font-bold text-gray-400 bg-white px-3 py-1 rounded-lg border border-gray-100 shadow-sm">
          Question {currentIndex + 1} of {questions.length}
        </div>
      </div>

      <Progress value={progress} className="h-2 mb-10 bg-gray-100 [&>div]:bg-emerald-500" />

      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ x: 20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -20, opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="rounded-3xl shadow-xl shadow-gray-200/40 border-gray-100 overflow-hidden mb-6">
            <CardContent className="p-8 md:p-10">
              <h2 className="text-2xl font-bold text-gray-900 mb-8 leading-snug">
                {currentQuestion.questionText}
              </h2>

              <div className="space-y-3">
                {currentQuestion.options.map((option, i) => {
                  const isSelected = currentAnswer?.selectedAnswer === option;
                  const isCorrectOption = option === currentQuestion.correctAnswer;
                  
                  let optionStateClass = "bg-white border-gray-200 hover:border-emerald-300 hover:bg-gray-50 text-gray-700";
                  
                  if (showExplanation) {
                    if (isCorrectOption) {
                      optionStateClass = "bg-emerald-50 border-emerald-500 text-emerald-900 font-medium ring-1 ring-emerald-500";
                    } else if (isSelected && !isCorrectOption) {
                      optionStateClass = "bg-red-50 border-red-300 text-red-900 font-medium";
                    } else {
                      optionStateClass = "bg-white border-gray-200 text-gray-400 opacity-50";
                    }
                  }

                  return (
                    <button
                      key={i}
                      onClick={() => handleSelectOption(option)}
                      disabled={showExplanation}
                      className={`w-full text-left px-6 py-4 rounded-2xl border-2 transition-all duration-200 flex items-center justify-between group ${optionStateClass}`}
                      data-testid={`button-quiz-option-${i}`}
                    >
                      <span className="text-lg">{option}</span>
                      {showExplanation && isCorrectOption && <CheckCircle2 className="w-6 h-6 text-emerald-500" />}
                      {showExplanation && isSelected && !isCorrectOption && <XCircle className="w-6 h-6 text-red-500" />}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {showExplanation && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm mb-6"
            >
              <h3 className="font-bold text-gray-900 mb-2">Explanation</h3>
              <p className="text-gray-600 mb-6">{currentQuestion.explanation}</p>
              
              <div className="flex justify-end">
                <Button 
                  size="lg" 
                  className="rounded-xl px-8 shadow-sm bg-emerald-500 hover:bg-emerald-600"
                  onClick={handleNext}
                  data-testid="button-quiz-next"
                >
                  {currentIndex < questions.length - 1 ? "Next Question" : "Finish Quiz"}
                </Button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

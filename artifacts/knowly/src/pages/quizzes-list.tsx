import { useListQuizzes, getListQuizzesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { Link } from "wouter";
import { BrainCircuit, Play, ArrowRight, Loader2, Award } from "lucide-react";

export default function QuizzesListPage() {
  const { data: quizzes, isLoading } = useListQuizzes({ query: { queryKey: getListQuizzesQueryKey() } });

  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">Quizzes</h1>
        <p className="text-gray-600">Test your knowledge and earn achievements.</p>
      </div>

      {!quizzes?.length ? (
        <Card className="border-dashed shadow-none bg-gray-50/50">
          <CardContent className="p-12 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
              <BrainCircuit className="w-8 h-8 text-gray-300" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">No quizzes available</h3>
            <p className="text-gray-500 text-sm mb-6 max-w-md">Quizzes are automatically generated from your study sessions.</p>
            <Link href="/ask">
              <Button className="rounded-xl shadow-sm">Start a Study Session</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quizzes.map(quiz => (
             <Link key={quiz.id} href={`/quizzes/${quiz.id}`}>
              <Card className="rounded-2xl hover:border-emerald-300 hover:shadow-md transition-all cursor-pointer h-full flex flex-col group border-gray-100">
                <CardContent className="p-6 flex flex-col h-full">
                  <div className="flex justify-between items-start mb-4">
                    <SubjectBadge subject={quiz.subject} />
                    {quiz.bestScore !== null && quiz.bestScore !== undefined && (
                      <div className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5" />
                        Best: {Math.round((quiz.bestScore / quiz.questionCount) * 100)}%
                      </div>
                    )}
                  </div>
                  
                  <h3 className="font-bold text-gray-900 text-lg mb-2 group-hover:text-emerald-600 transition-colors line-clamp-2">
                    {quiz.title || "Untitled Quiz"}
                  </h3>
                  
                  <p className="text-sm text-gray-500 mb-6">
                    {quiz.questionCount} questions • {quiz.attemptCount} attempts
                  </p>
                  
                  <div className="mt-auto flex items-center justify-between">
                    <Button variant="ghost" className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl p-0 h-auto group-hover:underline">
                      Take Quiz <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                    <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white flex items-center justify-center transition-colors shadow-sm">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

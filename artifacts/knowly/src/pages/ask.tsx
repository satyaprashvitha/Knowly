import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { SUBJECTS } from "@/components/shared/SubjectBadge";
import { useCreateStudySession, useGetDailyUsage, getGetDailyUsageQueryKey } from "@workspace/api-client-react";
import { Send, Image as ImageIcon, Lock, Sparkles, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [subject, setSubject] = useState("other");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const { data: usage } = useGetDailyUsage({ query: { queryKey: getGetDailyUsageQueryKey() } });
  const createSession = useCreateStudySession();

  const isLimitReached = usage && !usage.isPremium && usage.used >= usage.limit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    if (isLimitReached) {
      toast({ title: "Limit reached", description: "You've reached your daily free question limit. Upgrade to Premium to ask more.", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await createSession.mutateAsync({
        data: { questionText: question, subject }
      });
      setLocation(`/session/${session.id}`);
    } catch (error) {
      toast({ title: "Error", description: "Failed to start session. Please try again.", variant: "destructive" });
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-8">
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 text-primary rounded-2xl mb-4">
          <Sparkles className="w-8 h-8" />
        </div>
        <h1 className="text-4xl font-bold text-gray-900 mb-3 tracking-tight">What do you want to learn?</h1>
        <p className="text-lg text-gray-600">Type your homework question or paste a concept you're struggling with.</p>
      </div>

      <Card className="rounded-2xl shadow-lg border-gray-200 overflow-hidden">
        <form onSubmit={handleSubmit}>
          <CardContent className="p-6 sm:p-8">
            <div className="mb-6">
              <Textarea 
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="E.g., How do I solve 2x + 5 = 15? or Explain the water cycle like I'm 5."
                className="min-h-[160px] text-lg resize-none border-0 focus-visible:ring-0 p-0 placeholder:text-gray-300"
                disabled={isSubmitting || isLimitReached}
                data-testid="input-question"
              />
            </div>
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-gray-100">
              <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 hide-scrollbar">
                {SUBJECTS.map((s) => {
                  const Icon = s.icon;
                  const isSelected = subject === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSubject(s.id)}
                      disabled={isSubmitting || isLimitReached}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap
                        ${isSelected ? `bg-gray-900 text-white` : `bg-gray-50 text-gray-600 hover:bg-gray-100`}`}
                      data-testid={`button-subject-${s.id}`}
                    >
                      <Icon className="w-4 h-4" />
                      {s.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <Button type="button" variant="outline" size="icon" className="rounded-xl" disabled={isSubmitting || isLimitReached} title="Upload image (Coming soon)">
                  <ImageIcon className="w-5 h-5 text-gray-500" />
                </Button>
                <Button 
                  type="submit" 
                  size="lg" 
                  className="rounded-xl px-8 shadow-md"
                  disabled={!question.trim() || isSubmitting || isLimitReached}
                  data-testid="button-submit-question"
                >
                  {isSubmitting ? (
                    <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Starting...</>
                  ) : isLimitReached ? (
                    <><Lock className="w-5 h-5 mr-2" /> Limit Reached</>
                  ) : (
                    <>Ask Knowly <Send className="w-5 h-5 ml-2" /></>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}

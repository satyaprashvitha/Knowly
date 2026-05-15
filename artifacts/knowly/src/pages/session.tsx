import { useEffect, useState, useRef } from "react";
import { useRoute, useLocation } from "wouter";
import { 
  useGetStudySession, 
  getGetStudySessionQueryKey, 
  StudyMessage,
  useCreateFlashcardDeck,
  useCreateQuiz,
  useGetMyProfile,
  getGetMyProfileQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { MarkdownRender } from "@/components/shared/MarkdownRender";
import { Send, Loader2, PlayCircle, Bot, User, AlertCircle, Layers, BrainCircuit } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAudioPlayback } from "@workspace/integrations-openai-ai-react/audio";

export default function SessionPage() {
  const [, params] = useRoute("/session/:id");
  const [, setLocation] = useLocation();
  const id = parseInt(params?.id || "0", 10);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: session, isLoading } = useGetStudySession(id, { 
    query: { enabled: !!id, queryKey: getGetStudySessionQueryKey(id) } 
  });
  
  const { data: profile } = useGetMyProfile({
    query: { queryKey: getGetMyProfileQueryKey() }
  });

  const createFlashcards = useCreateFlashcardDeck();
  const createQuiz = useCreateQuiz();

  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  
  const [isCreatingDeck, setIsCreatingDeck] = useState(false);
  const [isCreatingQuiz, setIsCreatingQuiz] = useState(false);

  // Auto-trigger first AI response if session is new (1 message = user question)
  useEffect(() => {
    if (session?.messages?.length === 1 && session.messages[0].role === "user" && !isStreaming) {
      const timer = setTimeout(() => {
        streamResponse("Please explain this to me step by step.");
      }, 500);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [session?.messages?.length]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [session?.messages, streamingContent]);

  const streamResponse = async (contentToSend: string) => {
    setIsStreaming(true);
    setStreamingContent("");
    
    try {
      const response = await fetch(`/api/study/sessions/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: contentToSend }),
      });

      if (!response.ok) throw new Error("Network response was not ok");
      if (!response.body) throw new Error("No body in response");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6);
            if (!dataStr.trim()) continue;
            try {
              const data = JSON.parse(dataStr);
              if (data.content) {
                setStreamingContent(prev => prev + data.content);
              }
              if (data.done) {
                 queryClient.invalidateQueries({ queryKey: getGetStudySessionQueryKey(id) });
              }
            } catch (e) {
              // ignore parse errors for partial chunks
            }
          }
        }
      }
    } catch (error) {
      toast({ title: "Error", description: "Connection lost while generating answer.", variant: "destructive" });
    } finally {
      setIsStreaming(false);
      setStreamingContent("");
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isStreaming) return;
    
    const contentToSend = input;
    setInput("");
    
    // Optimistically update UI
    const tempMessage: StudyMessage = {
      id: Date.now(),
      sessionId: id,
      role: "user",
      content: contentToSend,
      createdAt: new Date().toISOString()
    };
    
    queryClient.setQueryData(getGetStudySessionQueryKey(id), (old: any) => {
      if (!old) return old;
      return { ...old, messages: [...old.messages, tempMessage] };
    });

    await streamResponse(contentToSend);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCreateFlashcards = async () => {
    if (!session) return;
    setIsCreatingDeck(true);
    try {
      const deck = await createFlashcards.mutateAsync({
        data: {
          sessionId: session.id,
          subject: session.subject,
          title: session.title || "Study Session Flashcards"
        }
      });
      toast({ title: "Success", description: "Flashcards generated!" });
      setLocation(`/flashcards/${deck.id}`);
    } catch (err) {
      toast({ title: "Error", description: "Failed to generate flashcards.", variant: "destructive" });
    } finally {
      setIsCreatingDeck(false);
    }
  };

  const handleCreateQuiz = async () => {
    if (!session) return;
    setIsCreatingQuiz(true);
    try {
      const quiz = await createQuiz.mutateAsync({
        data: {
          sessionId: session.id,
          subject: session.subject,
          title: session.title || "Study Session Quiz",
          questionCount: 5
        }
      });
      toast({ title: "Success", description: "Quiz generated!" });
      setLocation(`/quizzes/${quiz.id}`);
    } catch (err) {
      toast({ title: "Error", description: "Failed to generate quiz.", variant: "destructive" });
    } finally {
      setIsCreatingQuiz(false);
    }
  };

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!session) return <div className="text-center py-20"><AlertCircle className="w-12 h-12 mx-auto text-gray-400 mb-4" /><h2 className="text-xl font-bold">Session not found</h2></div>;

  const isPremium = profile?.plan === "premium";

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">
      <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4 shrink-0">
        <div>
          <SubjectBadge subject={session.subject} className="mb-2" />
          <h1 className="text-xl font-bold text-gray-900 line-clamp-1">{session.title || "Study Session"}</h1>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            className="rounded-xl"
            onClick={handleCreateFlashcards}
            disabled={isCreatingDeck || session.messages.length < 2}
          >
            {isCreatingDeck ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Layers className="w-4 h-4 mr-2" />}
            Make Flashcards
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            className="rounded-xl"
            onClick={handleCreateQuiz}
            disabled={isCreatingQuiz || session.messages.length < 2}
          >
            {isCreatingQuiz ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <BrainCircuit className="w-4 h-4 mr-2" />}
            Make Quiz
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-4 space-y-6 hide-scrollbar pb-4">
        {session.messages.map((msg) => (
          <div key={msg.id} className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : ''}`}>
            {msg.role === 'assistant' && (
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Bot className="w-6 h-6" />
              </div>
            )}
            <div className={`max-w-[80%] rounded-2xl p-5 shadow-sm ${msg.role === 'user' ? 'bg-primary text-white rounded-tr-sm' : 'bg-white border border-gray-100 rounded-tl-sm'}`}>
              <div className={msg.role === 'user' ? 'text-white' : ''}>
                {msg.role === 'assistant' ? (
                  <MarkdownRender content={msg.content} />
                ) : (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                )}
              </div>
              
              {/* Premium Voice Button for assistant messages */}
              {msg.role === 'assistant' && (
                <div className="mt-4 pt-3 border-t border-gray-100 flex justify-end">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-gray-500 hover:text-primary rounded-lg"
                    onClick={() => {
                      if (!isPremium) {
                        toast({ title: "Premium Feature", description: "Voice explanations require a Premium subscription.", variant: "default" });
                        setLocation('/settings');
                        return;
                      }
                      // Implement voice playback here when backend supports TTS for study sessions
                      toast({ title: "Playing", description: "Voice playback started (mocked)." });
                    }}
                  >
                    <PlayCircle className="w-4 h-4 mr-2" />
                    {isPremium ? "Listen" : "Premium Voice"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        ))}
        
        {isStreaming && (
          <div className="flex gap-4">
            <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Bot className="w-6 h-6" />
            </div>
            <div className="max-w-[80%] rounded-2xl p-5 shadow-sm bg-white border border-gray-100 rounded-tl-sm">
              {!streamingContent ? (
                <div className="flex items-center gap-1.5 h-6">
                  <span className="w-2 h-2 rounded-full bg-gray-300 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 rounded-full bg-gray-300 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-gray-300 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              ) : (
                <MarkdownRender content={streamingContent} />
              )}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="pt-4 border-t border-gray-100 shrink-0 bg-gray-50/50">
        <form ref={formRef} onSubmit={handleSubmit} className="relative max-w-3xl mx-auto">
          <Textarea 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a follow-up question..."
            className="w-full min-h-[60px] max-h-32 rounded-2xl bg-white border-gray-200 pr-14 py-4 shadow-sm focus-visible:ring-primary resize-none"
            disabled={isStreaming}
          />
          <Button 
            type="submit" 
            size="icon" 
            className="absolute right-2 bottom-2 rounded-xl bg-primary text-white hover:bg-primary/90 shadow-sm"
            disabled={!input.trim() || isStreaming}
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
        <p className="text-center text-xs text-gray-400 mt-2">Knowly can make mistakes. Verify important information.</p>
      </div>
    </div>
  );
}

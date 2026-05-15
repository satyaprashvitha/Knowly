import { useListFlashcardDecks, getListFlashcardDecksQueryKey, useCreateFlashcardDeck } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SubjectBadge } from "@/components/shared/SubjectBadge";
import { Link } from "wouter";
import { Library, Plus, ArrowRight, Layers, Loader2 } from "lucide-react";

export default function FlashcardsListPage() {
  const { data: decks, isLoading } = useListFlashcardDecks({ query: { queryKey: getListFlashcardDecksQueryKey() } });
  
  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">Flashcards</h1>
          <p className="text-gray-600">Review your generated decks and master key concepts.</p>
        </div>
      </div>

      {!decks?.length ? (
        <Card className="border-dashed shadow-none bg-gray-50/50">
          <CardContent className="p-12 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
              <Library className="w-8 h-8 text-gray-300" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-1">No flashcard decks yet</h3>
            <p className="text-gray-500 text-sm mb-6 max-w-md">Decks are automatically generated from your study sessions. Ask a question to get started.</p>
            <Link href="/ask">
              <Button className="rounded-xl shadow-sm">Start a Study Session</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {decks.map(deck => (
            <Link key={deck.id} href={`/flashcards/${deck.id}`}>
              <Card className="rounded-2xl hover:border-primary/30 hover:shadow-md transition-all cursor-pointer h-full flex flex-col group border-gray-100">
                <CardContent className="p-6 flex flex-col h-full">
                  <div className="flex justify-between items-start mb-4">
                    <SubjectBadge subject={deck.subject} />
                    <div className="bg-gray-100 text-gray-600 text-xs font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" />
                      {deck.cardCount} cards
                    </div>
                  </div>
                  
                  <h3 className="font-bold text-gray-900 text-lg mb-2 group-hover:text-primary transition-colors line-clamp-2">
                    {deck.title || "Untitled Deck"}
                  </h3>
                  
                  <div className="mt-auto pt-6 flex items-center justify-between">
                    <div className="text-sm font-medium text-gray-500">
                      Mastered: {deck.knownCount}/{deck.cardCount}
                    </div>
                    <div className="w-8 h-8 rounded-full bg-gray-50 group-hover:bg-primary/10 flex items-center justify-center transition-colors">
                      <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-primary transition-colors" />
                    </div>
                  </div>
                  
                  {/* Progress bar */}
                  <div className="w-full bg-gray-100 h-1.5 rounded-full mt-4 overflow-hidden">
                    <div 
                      className="bg-primary h-full rounded-full transition-all duration-500" 
                      style={{ width: `${Math.max(5, (deck.knownCount / (deck.cardCount || 1)) * 100)}%` }}
                    />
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

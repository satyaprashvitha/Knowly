import { useGetMyStats, getGetMyStatsQueryKey, useGetDailyUsage, getGetDailyUsageQueryKey, useListStudySessions, getListStudySessionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import { Flame, BrainCircuit, Library, Clock, ArrowRight, MessageSquarePlus, Lock } from "lucide-react";
import { SubjectBadge } from "@/components/shared/SubjectBadge";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetMyStats({ query: { queryKey: getGetMyStatsQueryKey() } });
  const { data: usage, isLoading: usageLoading } = useGetDailyUsage({ query: { queryKey: getGetDailyUsageQueryKey() } });
  const { data: sessions, isLoading: sessionsLoading } = useListStudySessions({ limit: 5 }, { query: { queryKey: getListStudySessionsQueryKey({ limit: 5 }) } });

  if (statsLoading || usageLoading || sessionsLoading) {
    return <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 bg-gray-200 rounded-lg"></div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="h-32 bg-gray-200 rounded-2xl"></div>
        <div className="h-32 bg-gray-200 rounded-2xl"></div>
        <div className="h-32 bg-gray-200 rounded-2xl"></div>
      </div>
    </div>;
  }

  return (
    <div className="space-y-8 pb-10">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">Welcome back!</h1>
          <p className="text-gray-600">Here's a look at your study progress.</p>
        </div>
        <Link href="/ask" className="inline-flex">
          <Button size="lg" className="w-full md:w-auto rounded-xl shadow-sm group">
            <MessageSquarePlus className="w-5 h-5 mr-2 group-hover:scale-110 transition-transform" />
            Ask a Question
          </Button>
        </Link>
      </header>

      {/* Trial banner */}
      {usage?.isOnTrial && usage.trialEndsAt && (() => {
        const ms = new Date(usage.trialEndsAt).getTime() - Date.now();
        const daysLeft = Math.max(0, Math.ceil(ms / 86400000));
        return (
          <Card className="border-primary/20 bg-primary/5 shadow-none">
            <CardContent className="p-5 flex flex-col md:flex-row justify-between md:items-center gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">7-Day Free Trial Active</h3>
                  <p className="text-sm text-gray-600">
                    You have unlimited access for {daysLeft} more day{daysLeft !== 1 ? "s" : ""}. Trial ends {new Date(usage.trialEndsAt).toLocaleDateString()}.
                  </p>
                </div>
              </div>
              <Link href="/settings">
                <Button variant="outline" className="border-primary/30 text-primary hover:bg-primary/5 rounded-xl shrink-0">
                  View Plans
                </Button>
              </Link>
            </CardContent>
          </Card>
        );
      })()}

      {/* Usage Bar (Free tier only, not on trial) */}
      {usage && !usage.isPremium && !usage.isOnTrial && (
        <Card className="border-orange-100 bg-orange-50/50 shadow-none">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-3">
              <div>
                <h3 className="font-semibold text-orange-900 flex items-center gap-2">
                  Daily Questions Limit
                  {usage.used >= usage.limit && <Lock className="w-4 h-4" />}
                </h3>
                <p className="text-sm text-orange-700">You've used {usage.used} of {usage.limit} free questions today.</p>
              </div>
              <Link href="/settings">
                <Button variant="outline" className="bg-white border-orange-200 text-orange-700 hover:bg-orange-50 rounded-xl">
                  Upgrade to Premium
                </Button>
              </Link>
            </div>
            <Progress value={(usage.used / usage.limit) * 100} className="h-2.5 bg-orange-100 [&>div]:bg-orange-500" />
            <p className="text-xs text-orange-600 mt-2">Resets at midnight PCT</p>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        <Card className="rounded-2xl shadow-sm border-gray-100 overflow-hidden relative">
          <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
          <CardContent className="p-6 relative">
            <div className="w-12 h-12 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center mb-4">
              <Flame className="w-6 h-6 fill-current" />
            </div>
            <p className="text-sm font-medium text-gray-500 mb-1">Current Streak</p>
            <h2 className="text-3xl font-bold text-gray-900">{stats?.streak || 0} <span className="text-lg font-normal text-gray-500">days</span></h2>
          </CardContent>
        </Card>
        
        <Card className="rounded-2xl shadow-sm border-gray-100 overflow-hidden relative">
           <div className="absolute top-0 right-0 w-24 h-24 bg-primary/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
          <CardContent className="p-6 relative">
            <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center mb-4">
              <Library className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-gray-500 mb-1">Flashcards Studied</p>
            <h2 className="text-3xl font-bold text-gray-900">{stats?.totalFlashcards || 0}</h2>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm border-gray-100 overflow-hidden relative">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
          <CardContent className="p-6 relative">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center mb-4">
              <BrainCircuit className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-gray-500 mb-1">Quizzes Taken</p>
            <h2 className="text-3xl font-bold text-gray-900">{stats?.totalQuizzes || 0}</h2>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-900">Recent Sessions</h2>
            <Link href="/ask" className="text-primary text-sm font-medium hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          
          <div className="space-y-3">
            {!sessions?.length ? (
              <Card className="border-dashed shadow-none bg-gray-50/50">
                <CardContent className="p-8 text-center flex flex-col items-center">
                  <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
                    <MessageSquarePlus className="w-8 h-8 text-gray-300" />
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-1">No sessions yet</h3>
                  <p className="text-gray-500 text-sm mb-4">Ask a question to start your first study session.</p>
                  <Link href="/ask">
                    <Button variant="outline" className="rounded-xl">Ask your first question</Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              sessions.map((session) => (
                <Link key={session.id} href={`/session/${session.id}`}>
                  <Card className="rounded-xl hover:border-primary/30 hover:shadow-md transition-all cursor-pointer group border-gray-100">
                    <CardContent className="p-4 flex items-start gap-4">
                      <div className="mt-1">
                        <SubjectBadge subject={session.subject} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-gray-900 truncate group-hover:text-primary transition-colors">
                          {session.title || session.questionText || "Untitled Session"}
                        </h4>
                        <div className="flex items-center gap-4 mt-2 text-xs text-gray-500 font-medium">
                          <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {new Date(session.createdAt).toLocaleDateString()}</span>
                          <span className="flex items-center gap-1"><MessageSquarePlus className="w-3.5 h-3.5" /> {session.messageCount} msgs</span>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-primary group-hover:translate-x-1 transition-all self-center" />
                    </CardContent>
                  </Card>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="space-y-6">
           <h2 className="text-xl font-bold text-gray-900">Subject Focus</h2>
           <Card className="rounded-2xl shadow-sm border-gray-100">
             <CardContent className="p-6">
                {!stats?.subjectBreakdown?.length ? (
                  <p className="text-center text-sm text-gray-500 py-8">Start studying to see your breakdown.</p>
                ) : (
                  <div className="space-y-5">
                    {stats.subjectBreakdown.map((subject) => {
                      const total = stats.subjectBreakdown.reduce((acc, curr) => acc + curr.count, 0);
                      const percent = Math.round((subject.count / total) * 100);
                      return (
                        <div key={subject.subject}>
                          <div className="flex justify-between items-center mb-2">
                            <SubjectBadge subject={subject.subject} />
                            <span className="text-sm font-bold text-gray-700">{percent}%</span>
                          </div>
                          <Progress value={percent} className="h-2" />
                        </div>
                      )
                    })}
                  </div>
                )}
             </CardContent>
           </Card>
        </div>
      </div>
    </div>
  );
}

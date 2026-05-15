import { useListAchievements, getListAchievementsQueryKey, useGetMyStats, getGetMyStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Trophy, Star, Loader2, Award, Flame } from "lucide-react";

export default function AchievementsPage() {
  const { data: achievements, isLoading: achievementsLoading } = useListAchievements({ query: { queryKey: getListAchievementsQueryKey() } });
  const { data: stats, isLoading: statsLoading } = useGetMyStats({ query: { queryKey: getGetMyStatsQueryKey() } });

  if (achievementsLoading || statsLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  const unlockedCount = stats?.unlockedAchievements || 0;
  const totalCount = stats?.totalAchievements || 1;
  const progressPercent = Math.round((unlockedCount / totalCount) * 100);

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">Achievements</h1>
          <p className="text-gray-600">Track your progress and unlock rewards as you study.</p>
        </div>
      </div>

      {/* Progress Overview */}
      <Card className="rounded-3xl border-gray-100 shadow-sm bg-gradient-to-br from-indigo-50 to-purple-50 overflow-hidden relative">
        <div className="absolute right-0 top-0 w-64 h-64 bg-white/40 rounded-full blur-3xl -mr-20 -mt-20"></div>
        <CardContent className="p-8 md:p-10 relative">
          <div className="flex flex-col md:flex-row md:items-center gap-8">
            <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-md shrink-0">
              <Trophy className="w-12 h-12 text-primary drop-shadow-sm" />
            </div>
            <div className="flex-1 space-y-4">
              <div>
                <div className="flex justify-between items-end mb-2">
                  <h3 className="text-xl font-bold text-gray-900">Collector Progress</h3>
                  <span className="text-primary font-bold text-lg">{unlockedCount} / {totalCount}</span>
                </div>
                <Progress value={progressPercent} className="h-3 bg-white [&>div]:bg-primary" />
              </div>
              <p className="text-gray-600 font-medium">
                {progressPercent === 100 ? "Amazing! You've unlocked everything!" : "Keep studying to unlock more badges!"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Summary Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm text-center">
          <Flame className="w-6 h-6 text-orange-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats?.longestStreak || 0}</div>
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Best Streak</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm text-center">
          <Star className="w-6 h-6 text-yellow-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats?.totalSessions || 0}</div>
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Sessions</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm text-center">
          <Award className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats?.totalQuizzes || 0}</div>
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Quizzes</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm text-center">
          <Trophy className="w-6 h-6 text-blue-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{Math.round((stats?.averageQuizScore || 0)*100)}%</div>
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Avg Score</div>
        </div>
      </div>

      {/* Achievement Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-4">
        {achievements?.map((achievement) => (
          <Card key={achievement.id} className={`rounded-2xl border-gray-100 shadow-sm transition-all duration-300 ${achievement.unlocked ? 'bg-white hover:-translate-y-1 hover:shadow-md' : 'bg-gray-50 grayscale opacity-60'}`}>
            <CardContent className="p-6">
              <div className="flex gap-4">
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 ${achievement.unlocked ? 'bg-primary/10 text-primary shadow-inner' : 'bg-gray-200 text-gray-400'}`}>
                  {/* Map icon string to actual lucide icon ideally, but fallback to Trophy */}
                  <Trophy className={`w-7 h-7 ${achievement.unlocked ? 'drop-shadow-sm' : ''}`} />
                </div>
                <div className="flex-1">
                  <h3 className={`font-bold text-lg mb-1 ${achievement.unlocked ? 'text-gray-900' : 'text-gray-500'}`}>
                    {achievement.title}
                  </h3>
                  <p className="text-sm text-gray-500 leading-tight mb-3">
                    {achievement.description}
                  </p>
                  
                  {!achievement.unlocked && achievement.progress !== undefined && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-bold text-gray-400">
                        <span>Progress</span>
                        <span>{achievement.progress} / {achievement.threshold}</span>
                      </div>
                      <Progress value={(achievement.progress / achievement.threshold) * 100} className="h-1.5 bg-gray-200 [&>div]:bg-gray-400" />
                    </div>
                  )}
                  
                  {achievement.unlocked && achievement.unlockedAt && (
                    <div className="text-xs font-semibold text-primary bg-primary/5 inline-block px-2 py-1 rounded-md">
                      Unlocked {new Date(achievement.unlockedAt).toLocaleDateString()}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

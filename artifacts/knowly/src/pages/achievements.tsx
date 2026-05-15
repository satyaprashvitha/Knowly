import { useListAchievements, getListAchievementsQueryKey, useGetMyStats, getGetMyStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Trophy, Star, Loader2, Award, Flame, Zap, Crown, BookOpen,
  Lightbulb, GraduationCap, Brain, Rocket, CheckCircle, ClipboardCheck,
  Medal, ShieldCheck, type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  flame: Flame,
  star: Star,
  zap: Zap,
  crown: Crown,
  "book-open": BookOpen,
  lightbulb: Lightbulb,
  trophy: Trophy,
  "graduation-cap": GraduationCap,
  brain: Brain,
  rocket: Rocket,
  "check-circle": CheckCircle,
  "clipboard-check": ClipboardCheck,
  award: Award,
  medal: Medal,
  "shield-check": ShieldCheck,
};

const CATEGORY_LABELS: Record<string, string> = {
  streak: "Streaks",
  sessions: "Study Sessions",
  quizzes: "Quizzes",
};

const CATEGORY_ORDER = ["streak", "sessions", "quizzes"];

const CATEGORY_COLORS: Record<string, { bg: string; icon: string; badge: string }> = {
  streak:   { bg: "bg-orange-50",  icon: "text-orange-500",  badge: "bg-orange-100 text-orange-700" },
  sessions: { bg: "bg-blue-50",    icon: "text-blue-500",    badge: "bg-blue-100 text-blue-700" },
  quizzes:  { bg: "bg-emerald-50", icon: "text-emerald-500", badge: "bg-emerald-100 text-emerald-700" },
};

export default function AchievementsPage() {
  const { data: achievements, isLoading: achievementsLoading } = useListAchievements({ query: { queryKey: getListAchievementsQueryKey() } });
  const { data: stats, isLoading: statsLoading } = useGetMyStats({ query: { queryKey: getGetMyStatsQueryKey() } });

  if (achievementsLoading || statsLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  const unlockedCount = stats?.unlockedAchievements || 0;
  const totalCount = stats?.totalAchievements || 1;
  const progressPercent = Math.round((unlockedCount / totalCount) * 100);

  const grouped = CATEGORY_ORDER.reduce<Record<string, typeof achievements>>((acc, cat) => {
    acc[cat] = achievements?.filter(a => a.category === cat) ?? [];
    return acc;
  }, {});

  return (
    <div className="space-y-8 pb-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">Achievements</h1>
        <p className="text-gray-600">Track your progress and unlock rewards as you study.</p>
      </div>

      {/* Progress Overview */}
      <Card className="rounded-3xl border-gray-100 shadow-sm bg-gradient-to-br from-indigo-50 to-purple-50 overflow-hidden relative">
        <div className="absolute right-0 top-0 w-64 h-64 bg-white/40 rounded-full blur-3xl -mr-20 -mt-20" />
        <CardContent className="p-8 md:p-10 relative">
          <div className="flex flex-col md:flex-row md:items-center gap-8">
            <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-md shrink-0">
              <Trophy className="w-12 h-12 text-primary drop-shadow-sm" />
            </div>
            <div className="flex-1 space-y-4">
              <div>
                <div className="flex justify-between items-end mb-2">
                  <h3 className="text-xl font-bold text-gray-900">Overall Progress</h3>
                  <span className="text-primary font-bold text-lg">{unlockedCount} / {totalCount} unlocked</span>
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
          <BookOpen className="w-6 h-6 text-blue-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats?.totalSessions || 0}</div>
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Sessions</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm text-center">
          <Award className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{stats?.totalQuizzes || 0}</div>
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Quizzes</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm text-center">
          <Trophy className="w-6 h-6 text-yellow-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-gray-900">{unlockedCount}</div>
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">Unlocked</div>
        </div>
      </div>

      {/* Achievements grouped by category */}
      {CATEGORY_ORDER.map(cat => {
        const items = grouped[cat] ?? [];
        const colors = CATEGORY_COLORS[cat];
        const unlockedInCat = items.filter(a => a.unlocked).length;

        return (
          <div key={cat}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">{CATEGORY_LABELS[cat]}</h2>
              <span className={`text-xs font-bold px-3 py-1 rounded-full ${colors.badge}`}>
                {unlockedInCat} / {items.length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map(achievement => {
                const IconComponent = ICON_MAP[achievement.icon ?? "trophy"] ?? Trophy;
                const colors = CATEGORY_COLORS[achievement.category ?? "sessions"];

                return (
                  <Card
                    key={achievement.id}
                    className={`rounded-2xl border-gray-100 shadow-sm transition-all duration-300 ${
                      achievement.unlocked
                        ? "bg-white hover:-translate-y-1 hover:shadow-md ring-1 ring-primary/10"
                        : "bg-gray-50 opacity-60"
                    }`}
                  >
                    <CardContent className="p-5">
                      <div className="flex gap-4 items-start">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                          achievement.unlocked ? colors.bg : "bg-gray-200"
                        }`}>
                          <IconComponent className={`w-6 h-6 ${achievement.unlocked ? colors.icon : "text-gray-400"}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className={`font-bold mb-0.5 ${achievement.unlocked ? "text-gray-900" : "text-gray-500"}`}>
                            {achievement.title}
                          </h3>
                          <p className="text-sm text-gray-500 leading-snug mb-3">
                            {achievement.description}
                          </p>

                          {!achievement.unlocked && achievement.progress !== undefined && (
                            <div className="space-y-1">
                              <div className="flex justify-between text-xs font-semibold text-gray-400">
                                <span>Progress</span>
                                <span>{achievement.progress} / {achievement.threshold}</span>
                              </div>
                              <Progress
                                value={(achievement.progress / achievement.threshold) * 100}
                                className="h-1.5 bg-gray-200 [&>div]:bg-gray-400"
                              />
                            </div>
                          )}

                          {achievement.unlocked && achievement.unlockedAt && (
                            <div className={`text-xs font-semibold inline-block px-2 py-1 rounded-md ${colors.badge}`}>
                              Unlocked {new Date(achievement.unlockedAt).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

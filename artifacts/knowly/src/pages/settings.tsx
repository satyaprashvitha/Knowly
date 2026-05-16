import { useGetMyProfile, getGetMyProfileQueryKey, useUpgradeSubscription, useUpdateMyProfile, useStartTrial } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Crown, CheckCircle2, User, Settings2, Sparkles, Clock, FlaskConical } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: profile, isLoading } = useGetMyProfile({ query: { queryKey: getGetMyProfileQueryKey() } });
  const upgradeSub = useUpgradeSubscription();
  const startTrial = useStartTrial();
  const updateProfile = useUpdateMyProfile();
  
  const [displayName, setDisplayName] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!profile) return null;

  const handleUpgrade = async () => {
    try {
      await upgradeSub.mutateAsync({ data: { plan: "premium" } });
      queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
      toast({ title: "Upgraded!", description: "Welcome to Premium. Enjoy unlimited questions and voice explanations.", variant: "default" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to upgrade.", variant: "destructive" });
    }
  };

  const handleStartTrial = async () => {
    try {
      await startTrial.mutateAsync();
      queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
      toast({ title: "Trial started!", description: "You now have 7 days of unlimited premium access. Enjoy!" });
    } catch (error) {
      toast({ title: "Error", description: "Could not start trial.", variant: "destructive" });
    }
  };

  const handleSaveName = async () => {
    if (!displayName.trim()) return;
    try {
      await updateProfile.mutateAsync({ data: { displayName } });
      queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
      setIsEditingName(false);
      toast({ title: "Profile updated" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to update profile.", variant: "destructive" });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">Settings</h1>
        <p className="text-gray-600">Manage your account and subscription.</p>
      </div>

      <Card className="rounded-2xl border-gray-100 shadow-sm overflow-hidden">
        <CardHeader className="bg-gray-50/50 border-b border-gray-100 pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="w-5 h-5 text-gray-400" /> Profile Information
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center shrink-0 border-4 border-white shadow-sm overflow-hidden">
              {profile.avatarUrl ? (
                 <img src={profile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                 <User className="w-8 h-8" />
              )}
            </div>
            <div className="flex-1">
              <Label className="text-gray-500 mb-1 block">Email</Label>
              <div className="font-medium text-gray-900 bg-gray-50 px-4 py-2 rounded-xl inline-block">{profile.email}</div>
            </div>
          </div>
          
          <div className="max-w-md">
            <Label className="text-gray-500 mb-2 block">Display Name</Label>
            {isEditingName ? (
              <div className="flex gap-2">
                <Input 
                  value={displayName} 
                  onChange={(e) => setDisplayName(e.target.value)} 
                  placeholder={profile.displayName || "Enter your name"}
                  className="rounded-xl h-11"
                />
                <Button onClick={handleSaveName} className="rounded-xl h-11">Save</Button>
                <Button variant="ghost" onClick={() => setIsEditingName(false)} className="rounded-xl h-11">Cancel</Button>
              </div>
            ) : (
              <div className="flex items-center justify-between bg-white border border-gray-200 px-4 py-3 rounded-xl">
                <span className="font-medium text-gray-900">{profile.displayName || "No display name set"}</span>
                <Button variant="ghost" size="sm" onClick={() => { setDisplayName(profile.displayName || ""); setIsEditingName(true); }}>Edit</Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Trial notice banner */}
      {profile.isOnTrial && profile.trialEndsAt && (() => {
        const ms = new Date(profile.trialEndsAt).getTime() - Date.now();
        const daysLeft = Math.max(0, Math.ceil(ms / 86400000));
        return (
          <Card className="rounded-2xl border-primary/20 bg-primary/5 shadow-none">
            <CardContent className="p-5 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Your 7-day free trial is active</h3>
                <p className="text-sm text-gray-600">
                  You have full premium access for <span className="font-bold text-primary">{daysLeft} more day{daysLeft !== 1 ? "s" : ""}</span>.
                  Trial ends on {new Date(profile.trialEndsAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}.
                  Upgrade before it expires to keep unlimited access.
                </p>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      <Card className={`rounded-2xl border-2 shadow-sm overflow-hidden ${profile.plan === 'premium' ? 'border-primary shadow-primary/10' : 'border-gray-100'}`}>
        <CardHeader className={`${profile.plan === 'premium' ? 'bg-primary/5' : profile.isOnTrial ? 'bg-primary/5' : 'bg-gray-50/50'} border-b border-gray-100 pb-4 flex flex-row items-center justify-between`}>
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Crown className={`w-5 h-5 ${profile.plan === 'premium' || profile.isOnTrial ? 'text-primary' : 'text-gray-400'}`} /> 
              Subscription Plan
            </CardTitle>
          </div>
          <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
            profile.plan === 'premium'
              ? 'bg-primary text-white shadow-sm'
              : profile.isOnTrial
                ? 'bg-primary/15 text-primary'
                : 'bg-gray-200 text-gray-600'
          }`}>
            {profile.plan === 'premium' ? 'Premium' : profile.isOnTrial ? 'Free Trial' : 'Free'}
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-8 items-start">
            <div className="flex-1 space-y-4">
              <h3 className="text-xl font-bold text-gray-900">
                {profile.plan === 'premium'
                  ? 'You are on the Premium Plan'
                  : profile.isOnTrial
                    ? 'Enjoying your free trial'
                    : 'Upgrade to Premium'}
              </h3>
              <p className="text-gray-600">
                {profile.plan === 'premium'
                  ? 'Enjoy unlimited questions, voice explanations, and priority AI generation.'
                  : profile.isOnTrial
                    ? 'You currently have full premium access. Upgrade to keep it after your trial ends.'
                    : 'Get unlimited questions and hear Knowly explain answers out loud.'}
              </p>
              
              <ul className="space-y-3 pt-2">
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                  <span className="font-medium text-gray-700">Unlimited daily questions</span>
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                  <span className="font-medium text-gray-700">Voice explanations</span>
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                  <span className="font-medium text-gray-700">Unlimited flashcards & quizzes</span>
                </li>
              </ul>
            </div>
            
            {profile.plan !== 'premium' && (
              <div className="w-full md:w-auto shrink-0 space-y-3 min-w-[220px]">
                {/* Monthly */}
                <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100 text-center space-y-3">
                  <div>
                    <div className="text-2xl font-extrabold text-gray-900">$4.99<span className="text-base font-normal text-gray-500">/mo</span></div>
                    <p className="text-xs text-gray-500 mt-0.5">Cancel anytime</p>
                  </div>
                  <Button
                    size="lg"
                    className="w-full rounded-xl shadow-md"
                    onClick={handleUpgrade}
                    disabled={upgradeSub.isPending || startTrial.isPending}
                  >
                    {upgradeSub.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : profile.isOnTrial ? "Upgrade & Keep Access" : "Upgrade Now"}
                  </Button>
                </div>

                {/* Yearly */}
                <div className="bg-primary/5 p-5 rounded-2xl border border-primary/20 text-center space-y-3 relative overflow-hidden">
                  <div className="absolute top-2 right-2 bg-primary text-white text-[10px] font-bold px-2 py-0.5 rounded-full">SAVE 33%</div>
                  <div>
                    <div className="text-2xl font-extrabold text-gray-900">$39.99<span className="text-base font-normal text-gray-500">/yr</span></div>
                    <p className="text-xs text-gray-500 mt-0.5">$3.33/mo · best value</p>
                  </div>
                  <Button
                    size="lg"
                    className="w-full rounded-xl shadow-md"
                    onClick={handleUpgrade}
                    disabled={upgradeSub.isPending || startTrial.isPending}
                  >
                    {upgradeSub.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Get Yearly"}
                  </Button>
                </div>

                {!profile.isTrialUsed && (
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full rounded-xl border-primary/30 text-primary hover:bg-primary/5"
                    onClick={handleStartTrial}
                    disabled={startTrial.isPending || upgradeSub.isPending}
                  >
                    {startTrial.isPending
                      ? <Loader2 className="w-5 h-5 animate-spin" />
                      : <><FlaskConical className="w-4 h-4 mr-2" />Start 7-Day Free Trial</>}
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

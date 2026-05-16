import { useGetMyProfile, getGetMyProfileQueryKey, useUpdateMyProfile, useStartTrial } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Crown, CheckCircle2, User, Sparkles, FlaskConical, CreditCard, ExternalLink } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { useSearch, useLocation } from "wouter";

interface StripePrice {
  id: string;
  unit_amount: number;
  currency: string;
  recurring: { interval: string } | null;
  product_name: string;
  product_metadata: Record<string, string> | null;
}

async function fetchStripePrices(): Promise<StripePrice[]> {
  const res = await fetch("/api/stripe/prices");
  if (!res.ok) return [];
  const json = await res.json();
  return json.data ?? [];
}

async function createCheckoutSession(priceId: string): Promise<string | null> {
  const res = await fetch("/api/stripe/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ priceId }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.url ?? null;
}

async function createPortalSession(): Promise<string | null> {
  const res = await fetch("/api/stripe/portal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.url ?? null;
}

async function syncSubscription(): Promise<string> {
  const res = await fetch("/api/stripe/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });
  if (!res.ok) return "free";
  const json = await res.json();
  return json.plan ?? "free";
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const search = useSearch();
  const [, setLocation] = useLocation();

  const { data: profile, isLoading } = useGetMyProfile({ query: { queryKey: getGetMyProfileQueryKey() } });
  const startTrial = useStartTrial();
  const updateProfile = useUpdateMyProfile();

  const [displayName, setDisplayName] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [prices, setPrices] = useState<StripePrice[]>([]);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);
  const syncedRef = useRef(false);

  useEffect(() => {
    fetchStripePrices().then(setPrices);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(search);
    if (params.get("checkout_success") === "1" && !syncedRef.current) {
      syncedRef.current = true;
      setShowSuccessBanner(true);
      syncSubscription().then(() => {
        queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
      });
      setLocation("/settings", { replace: true });
    }
  }, [search, queryClient, setLocation]);

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!profile) return null;

  const monthlyPrice = prices.find(p => p.recurring?.interval === "month");
  const yearlyPrice = prices.find(p => p.recurring?.interval === "year");
  const lifetimePrice = prices.find(p => !p.recurring);

  const handleCheckout = async (priceId: string) => {
    setCheckoutLoading(priceId);
    try {
      const url = await createCheckoutSession(priceId);
      if (url) {
        window.location.href = url;
      } else {
        toast({ title: "Error", description: "Could not start checkout. Please try again.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Could not start checkout. Please try again.", variant: "destructive" });
    } finally {
      setCheckoutLoading(null);
    }
  };

  const handlePortal = async () => {
    setPortalLoading(true);
    try {
      const url = await createPortalSession();
      if (url) {
        window.open(url, "_blank");
      } else {
        toast({ title: "Error", description: "Could not open billing portal.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Could not open billing portal.", variant: "destructive" });
    } finally {
      setPortalLoading(false);
    }
  };

  const handleStartTrial = async () => {
    try {
      await startTrial.mutateAsync();
      queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
      toast({ title: "Trial started!", description: "You now have 7 days of unlimited premium access. Enjoy!" });
    } catch {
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
    } catch {
      toast({ title: "Error", description: "Failed to update profile.", variant: "destructive" });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">Settings</h1>
        <p className="text-gray-600">Manage your account and subscription.</p>
      </div>

      {showSuccessBanner && (
        <Card className="rounded-2xl border-primary/30 bg-primary/5 shadow-none">
          <CardContent className="p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-1">Payment successful!</h3>
              <p className="text-sm text-gray-600">
                Welcome to Knowly Pro. Your plan is being activated — it may take a moment to reflect.
              </p>
            </div>
            <button className="ml-auto text-gray-400 hover:text-gray-600 text-lg leading-none" onClick={() => setShowSuccessBanner(false)}>×</button>
          </CardContent>
        </Card>
      )}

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

      <Card className={`rounded-2xl border-2 shadow-sm overflow-hidden ${profile.plan === "premium" ? "border-primary shadow-primary/10" : "border-gray-100"}`}>
        <CardHeader className={`${profile.plan === "premium" || profile.isOnTrial ? "bg-primary/5" : "bg-gray-50/50"} border-b border-gray-100 pb-4 flex flex-row items-center justify-between`}>
          <CardTitle className="text-lg flex items-center gap-2">
            <Crown className={`w-5 h-5 ${profile.plan === "premium" || profile.isOnTrial ? "text-primary" : "text-gray-400"}`} />
            Subscription Plan
          </CardTitle>
          <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
            profile.plan === "premium"
              ? "bg-primary text-white shadow-sm"
              : profile.isOnTrial
                ? "bg-primary/15 text-primary"
                : "bg-gray-200 text-gray-600"
          }`}>
            {profile.plan === "premium" ? "Premium" : profile.isOnTrial ? "Free Trial" : "Free"}
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {profile.plan === "premium" ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-xl font-bold text-gray-900 mb-1">You're on Knowly Pro</h3>
                <p className="text-gray-600">Enjoy unlimited questions, voice explanations, and priority AI generation.</p>
              </div>
              <ul className="space-y-3">
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary" /><span className="font-medium text-gray-700">Unlimited daily questions</span></li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary" /><span className="font-medium text-gray-700">Voice explanations</span></li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary" /><span className="font-medium text-gray-700">Unlimited flashcards & quizzes</span></li>
              </ul>
              <Button
                variant="outline"
                className="rounded-xl border-primary/30 text-primary hover:bg-primary/5"
                onClick={handlePortal}
                disabled={portalLoading}
              >
                {portalLoading
                  ? <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  : <CreditCard className="w-4 h-4 mr-2" />}
                Manage Billing
                <ExternalLink className="w-3 h-3 ml-2 opacity-50" />
              </Button>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row gap-8 items-start">
              <div className="flex-1 space-y-4">
                <h3 className="text-xl font-bold text-gray-900">
                  {profile.isOnTrial ? "Enjoying your free trial" : "Upgrade to Knowly Pro"}
                </h3>
                <p className="text-gray-600">
                  {profile.isOnTrial
                    ? "You currently have full premium access. Upgrade before your trial ends to keep it."
                    : "Get unlimited questions and hear Knowly explain answers out loud."}
                </p>
                <ul className="space-y-3 pt-2">
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary" /><span className="font-medium text-gray-700">Unlimited daily questions</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary" /><span className="font-medium text-gray-700">Voice explanations</span></li>
                  <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-primary" /><span className="font-medium text-gray-700">Unlimited flashcards & quizzes</span></li>
                </ul>
              </div>

              <div className="w-full md:w-auto shrink-0 space-y-3 min-w-[220px]">
                {/* Monthly */}
                <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100 text-center space-y-3">
                  <div>
                    <div className="text-2xl font-extrabold text-gray-900">
                      {monthlyPrice ? `$${(monthlyPrice.unit_amount / 100).toFixed(2)}` : "$4.99"}
                      <span className="text-base font-normal text-gray-500">/mo</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">Cancel anytime</p>
                  </div>
                  <Button
                    size="lg"
                    className="w-full rounded-xl shadow-md"
                    onClick={() => monthlyPrice && handleCheckout(monthlyPrice.id)}
                    disabled={!!checkoutLoading || !monthlyPrice}
                  >
                    {checkoutLoading === monthlyPrice?.id
                      ? <Loader2 className="w-5 h-5 animate-spin" />
                      : profile.isOnTrial ? "Upgrade & Keep Access" : "Upgrade Now"}
                  </Button>
                </div>

                {/* Yearly */}
                <div className="bg-primary/5 p-5 rounded-2xl border border-primary/20 text-center space-y-3 relative overflow-hidden">
                  <div className="absolute top-2 right-2 bg-primary text-white text-[10px] font-bold px-2 py-0.5 rounded-full">SAVE 33%</div>
                  <div>
                    <div className="text-2xl font-extrabold text-gray-900">
                      {yearlyPrice ? `$${(yearlyPrice.unit_amount / 100).toFixed(2)}` : "$39.99"}
                      <span className="text-base font-normal text-gray-500">/yr</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {yearlyPrice ? `$${((yearlyPrice.unit_amount / 100) / 12).toFixed(2)}/mo · best value` : "$3.33/mo · best value"}
                    </p>
                  </div>
                  <Button
                    size="lg"
                    className="w-full rounded-xl shadow-md"
                    onClick={() => yearlyPrice && handleCheckout(yearlyPrice.id)}
                    disabled={!!checkoutLoading || !yearlyPrice}
                  >
                    {checkoutLoading === yearlyPrice?.id
                      ? <Loader2 className="w-5 h-5 animate-spin" />
                      : "Get Yearly"}
                  </Button>
                </div>

                {/* Lifetime */}
                {lifetimePrice && (
                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 text-center space-y-2">
                    <div>
                      <div className="text-lg font-extrabold text-gray-900">
                        ${(lifetimePrice.unit_amount / 100).toFixed(2)}
                        <span className="text-sm font-normal text-gray-500 ml-1">one-time</span>
                      </div>
                      <p className="text-xs text-gray-500">Lifetime access · pay once</p>
                    </div>
                    <Button
                      variant="outline"
                      className="w-full rounded-xl"
                      onClick={() => handleCheckout(lifetimePrice.id)}
                      disabled={!!checkoutLoading}
                    >
                      {checkoutLoading === lifetimePrice.id
                        ? <Loader2 className="w-4 h-4 animate-spin" />
                        : "Get Lifetime Access"}
                    </Button>
                  </div>
                )}

                {!profile.isTrialUsed && (
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full rounded-xl border-primary/30 text-primary hover:bg-primary/5"
                    onClick={handleStartTrial}
                    disabled={startTrial.isPending || !!checkoutLoading}
                  >
                    {startTrial.isPending
                      ? <Loader2 className="w-5 h-5 animate-spin" />
                      : <><FlaskConical className="w-4 h-4 mr-2" />Start 7-Day Free Trial</>}
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import { Link, useLocation } from "wouter";
import { useUser, useClerk } from "@clerk/react";
import { LayoutDashboard, MessageSquarePlus, Library, BrainCircuit, Trophy, Settings, LogOut, Menu, Flame, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";
import { useGetMyProfile, getGetMyProfileQueryKey } from "@workspace/api-client-react";

function trialDaysLeft(trialEndsAt: string): number {
  const ms = new Date(trialEndsAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86400000));
}

export function Sidebar() {
  const [location] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();
  const { data: profile } = useGetMyProfile({ query: { queryKey: getGetMyProfileQueryKey() } });

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/ask", label: "Ask a Question", icon: MessageSquarePlus },
    { href: "/flashcards", label: "Flashcards", icon: Library },
    { href: "/quizzes", label: "Quizzes", icon: BrainCircuit },
    { href: "/achievements", label: "Achievements", icon: Trophy },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  const NavLinks = () => (
    <div className="flex flex-col h-full h-[calc(100vh-2rem)] py-6 px-4">
      <div className="flex items-center gap-3 px-2 mb-8">
        <div className="w-8 h-8 bg-primary text-white rounded-xl flex items-center justify-center shrink-0">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5"><path d="M8 3H2v15h7c1.7 0 3 1.3 3 3V7c0-2.2-1.8-4-4-4Z"/><path d="m16 12 2 2 4-4"/><path d="M22 6V3h-6c-2.2 0-4 1.8-4 4v14c0-1.7 1.3-3 3-3h7v-2.3"/></svg>
        </div>
        <span className="text-xl font-bold tracking-tight">Knowly</span>
      </div>

      {profile && (
        <div className="px-2 mb-6 flex items-center gap-2">
          <div className="bg-orange-100 text-orange-600 px-3 py-1.5 rounded-full flex items-center gap-1.5 text-sm font-bold shadow-sm">
            <Flame className="w-4 h-4 fill-current" />
            {profile.streak} Day Streak!
          </div>
        </div>
      )}

      <nav className="flex-1 space-y-1">
        {navItems.map((item) => {
          const isActive = location === item.href || location.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-all ${isActive ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`} data-testid={`link-sidebar-${item.label.toLowerCase().replace(/\s+/g, '-')}`}>
              <item.icon className={`w-5 h-5 ${isActive ? 'text-primary' : 'text-gray-400'}`} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-6 border-t border-gray-100">
        <div className="px-3 py-3 rounded-xl bg-gray-50 flex items-center gap-3 mb-4">
          <img src={user?.imageUrl} alt={user?.fullName || "User"} className="w-10 h-10 rounded-full bg-white shadow-sm" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate text-gray-900">{user?.fullName || "Student"}</p>
            <p className="text-xs text-gray-500 truncate">
              {profile?.plan === 'premium'
                ? 'Premium'
                : profile?.isOnTrial
                  ? `Free Trial · ${trialDaysLeft(profile.trialEndsAt!)}d left`
                  : 'Free Plan'}
            </p>
          </div>
        </div>
        <Button variant="ghost" className="w-full justify-start text-gray-600 hover:text-gray-900 hover:bg-gray-100" onClick={() => signOut({ redirectUrl: import.meta.env.BASE_URL || "/" })} data-testid="button-logout">
          <LogOut className="w-5 h-5 mr-3 text-gray-400" />
          Log out
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden md:flex w-64 flex-col fixed inset-y-0 left-0 bg-white border-r border-gray-200 z-50">
        <NavLinks />
      </div>
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-gray-200 z-50 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary text-white rounded-lg flex items-center justify-center shrink-0">
             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5"><path d="M8 3H2v15h7c1.7 0 3 1.3 3 3V7c0-2.2-1.8-4-4-4Z"/><path d="m16 12 2 2 4-4"/><path d="M22 6V3h-6c-2.2 0-4 1.8-4 4v14c0-1.7 1.3-3 3-3h7v-2.3"/></svg>
          </div>
          <span className="font-bold">Knowly</span>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="-mr-2">
              <Menu className="w-6 h-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-72">
            <NavLinks />
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

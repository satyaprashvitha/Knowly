import { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { Show } from "@clerk/react";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50/50">
      <Show when="signed-in">
        <Sidebar />
        <main className="md:pl-64 pt-16 md:pt-0 min-h-screen">
          <div className="max-w-5xl mx-auto p-4 md:p-8 animate-in fade-in duration-300">
            {children}
          </div>
        </main>
      </Show>
      <Show when="signed-out">
        {children}
      </Show>
    </div>
  );
}

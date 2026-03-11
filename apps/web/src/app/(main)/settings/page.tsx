'use client'

import { useState } from "react";
import Profile from "@/components/settings/Profile";
import SideBarSettings from "@/components/settings/SideBarSettings";

export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState<string>("profile");

  return (
    <div className="h-screen bg-linear-to-br from-purple-200 via-pink-100 to-blue-200 overflow-hidden relative">
      <div className="absolute top-0 left-0 w-125 h-125 bg-violet-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob" />
      <div className="absolute top-0 right-0 w-125 h-125 bg-rose-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-2000" />
      <div className="absolute bottom-0 left-1/2 w-125 h-125 bg-fuchsia-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-4000" />

      <div className="relative z-10 h-full">
        <div className="flex h-full p-4 md:p-6 gap-4 md:gap-6">
          <SideBarSettings activeSection={activeSection} onSelectSection={setActiveSection} />

          {activeSection === "profile" ? <Profile /> : null}
        </div>
      </div>
    </div>
  );
}

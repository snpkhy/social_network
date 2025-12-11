"use client";

import "../../../app/globals.css";
import Link from "next/link";
import React from "react";

export default function LoginPage() {

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    //TO DO!!!!
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#cfeaff] via-white to-[#d6ecff] dark:from-[#071420] dark:via-[#0c1b2b] dark:to-[#0f2538] px-4">
      <div className="w-full max-w-md">
        <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/70 border border-[#51bbfe]/30 rounded-2xl shadow-2xl p-8 transition-all duration-300">
          <h1 className="text-3xl font-extrabold text-center mb-8 bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] bg-clip-text text-transparent tracking-tight">
            Sign In
          </h1>

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                placeholder="your@email.com"
                className="w-full px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
                focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
                text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                placeholder="••••••"
                className="w-full px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
                focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
                text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 
              bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] 
              text-white rounded-xl font-semibold 
              hover:scale-[1.02] active:scale-[0.98] 
              hover:from-[#3caaf7] hover:to-[#2387c8] 
              transition-all duration-200 shadow-lg shadow-[#51bbfe]/30 
              disabled:opacity-70"
            >
              Sign In
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
            Don't have an account?{" "}
            <Link
              href="/register"
              className="font-medium text-[#51bbfe] hover:underline hover:opacity-80 transition-opacity"
            >
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

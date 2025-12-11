'use client';

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import React from "react";

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    userId: "",
    email: "",
    username: "",
    password: "",
    confirmPassword: "",
  });
  const [status, setStatus] = useState<{ type: "error" | "success"; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (field: keyof typeof formData) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);

    if (formData.password !== formData.confirmPassword) {
      setStatus({ type: "error", message: "Passwords do not match." });
      return;
    }

    setIsSubmitting(true);

    try {
      await api.register({
        userId: formData.userId,
        email: formData.email,
        username: formData.username,
        password: formData.password,
      });

      setStatus({ type: "success", message: "Account created successfully." });
      setFormData({
        userId: "",
        email: "",
        username: "",
        password: "",
        confirmPassword: "",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Registration failed. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-violet-100 via-white to-violet-200 dark:from-[#0f0a1a] dark:via-[#1a1027] dark:to-[#2d1b3d] px-4">
      <div className="w-full max-w-md">
        <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/70 border border-violet-200 dark:border-violet-900 rounded-2xl shadow-2xl p-8 transition-all duration-300">
          <h1 className="text-3xl font-extrabold text-center mb-8 bg-gradient-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-transparent tracking-tight">
            Create Account
          </h1>

          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                placeholder="your@email.com"
                value={formData.email}
                onChange={handleChange("email")}
                className="w-full px-4 py-2.5 border border-violet-200 dark:border-violet-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 dark:focus:ring-fuchsia-500 bg-white dark:bg-zinc-800/70 text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
            </div>

            {/* Username */}
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300"
              >
                Username
              </label>
              <input
                id="username"
                type="text"
                required
                minLength={3}
                maxLength={30}
                placeholder="username"
                value={formData.username}
                onChange={handleChange("username")}
                className="w-full px-4 py-2.5 border border-violet-200 dark:border-violet-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 dark:focus:ring-fuchsia-500 bg-white dark:bg-zinc-800/70 text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                placeholder="••••••"
                value={formData.password}
                onChange={handleChange("password")}
                className="w-full px-4 py-2.5 border border-violet-200 dark:border-violet-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 dark:focus:ring-fuchsia-500 bg-white dark:bg-zinc-800/70 text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300"
              >
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                type="password"
                required
                minLength={6}
                placeholder="••••••"
                value={formData.confirmPassword}
                onChange={handleChange("confirmPassword")}
                className="w-full px-4 py-2.5 border border-violet-200 dark:border-violet-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 dark:focus:ring-fuchsia-500 bg-white dark:bg-zinc-800/70 text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
            </div>

            {/* Status Message */}
            {status && (
              <p
                className={`text-sm ${
                  status.type === "error" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"
                }`}
              >
                {status.message}
              </p>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white rounded-xl font-semibold hover:scale-[1.02] active:scale-[0.98] hover:from-violet-700 hover:to-fuchsia-600 transition-all duration-200 shadow-lg shadow-violet-500/30 disabled:opacity-70"
            >
              {isSubmitting ? "Signing Up..." : "Sign Up"}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-violet-600 dark:text-fuchsia-400 hover:underline hover:opacity-80 transition-opacity"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

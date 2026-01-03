'use client';

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();

  const [formData, setFormData] = useState({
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
        email: formData.email,
        username: formData.username,
        password: formData.password,
      });

      setStatus({ type: "success", message: "Account created successfully! Redirecting..." });
      
      setFormData({
        email: "",
        username: "",
        password: "",
        confirmPassword: "",
      });

      setTimeout(() => {
        router.push("/auth/login");
      }, 1500);

    } catch (error: any) {
      console.error("Registration error:", error);
      setStatus({
        type: "error",
        message: error.message || "Registration failed. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#cfeaff] via-white to-[#d6ecff] dark:from-[#071420] dark:via-[#0c1b2b] dark:to-[#0f2538] px-4">
      <div className="w-full max-w-md">
        <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/70 border border-[#51bbfe]/30 rounded-2xl shadow-2xl p-8 transition-all duration-300">
          <h1 className="text-3xl font-extrabold text-center mb-8 bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] bg-clip-text text-transparent tracking-tight">
            Create Account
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
                value={formData.email}
                onChange={handleChange("email")}
                className="w-full px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
                focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
                text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
            </div>

            <div>
              <label htmlFor="username" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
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
                value={formData.password}
                onChange={handleChange("password")}
                className="w-full px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
                focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
                text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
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
                className="w-full px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
                focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
                text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
            </div>

            {status && (
              <p className={`text-sm ${status.type === "error" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
                {status.message}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 
              bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] 
              text-white rounded-xl font-semibold 
              hover:scale-[1.02] active:scale-[0.98] 
              hover:from-[#3caaf7] hover:to-[#2387c8] 
              transition-all duration-200 shadow-lg shadow-[#51bbfe]/30 
              disabled:opacity-70"
            >
              {isSubmitting ? "Signing Up..." : "Sign Up"}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
            Already have an account?{" "}
            <Link
              href="/auth/login"
              className="font-medium text-[#51bbfe] hover:underline hover:opacity-80 transition-opacity"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

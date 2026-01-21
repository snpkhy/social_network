'use client';

import { useState } from "react";
import { Lock, ArrowRight, ArrowLeft, Eye, EyeOff } from "lucide-react";

interface PasswordScreenProps {
  password: string;
  phone: string;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  onBack: () => void;
  isSubmitting?: boolean;
  error?: string | null;
}

export default function StepPassword({password, phone, onPasswordChange, onSubmit, onBack, isSubmitting = false, error: externalError}: PasswordScreenProps) {
  const [localError, setLocalError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const error = externalError || localError;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setLocalError('Password is required');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters');
      return;
    }
    setLocalError('');
    onSubmit();
  };

  return (
    <div className="animate-fadeIn">
      <div className="flex items-center justify-center w-16 h-16 bg-purple-500/20 backdrop-blur-md rounded-full mb-6 mx-auto border border-white/30 shadow-lg"> 
        <Lock className="w-8 h-8 text-purple-700 animate-pulse" />
      </div>

      <h2 className="text-center mb-2 text-gray-800">Enter your password</h2>
      <p className="text-center text-gray-700 mb-2">
        for <span className="font-medium text-gray-900">{phone}</span>
      </p>
      <button
        onClick={onBack}
        className="text-sm text-purple-700 hover:text-purple-800 mx-auto block mb-6"
      >
        Change number
      </button>

      <form onSubmit={handleSubmit}>
        <div className="mb-6">
          <label htmlFor="password" className="block text-sm text-gray-800 mb-2">
            Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              id="password"
              value={password}
              onChange={(e) => {
                onPasswordChange(e.target.value);
                setLocalError('');
              }}
              className={`w-full px-4 py-3 bg-white/40 backdrop-blur-md border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all pr-12 placeholder:text-gray-500 text-gray-900 ${
                error ? 'border-red-500' : 'border-white/50'
              }`}
              placeholder="Enter your password"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-800"
            >
              {showPassword ? (
                <EyeOff className="w-5 h-5" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </button>
          </div>
          {error && (
            <p className="mt-2 text-sm text-red-600">{error}</p>
          )}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !password || password.length < 6}
            className="flex-1 bg-gradient-to-r from-purple-600 to-violet-600 text-white py-3 rounded-lg hover:from-purple-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-500/50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? "Signing In..." : "Sign In"}
            {!isSubmitting && <ArrowRight className="w-5 h-5" />}
          </button>
        </div>
      </form>

      <p className="text-center text-sm text-purple-700 hover:text-purple-800 mt-6">
        <a href="#">Forgot password?</a>
      </p>
    </div>
  );
}
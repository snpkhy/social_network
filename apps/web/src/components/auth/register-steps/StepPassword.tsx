'use client';

import { useState } from 'react';
import { Lock, Eye, EyeOff, ArrowLeft, ArrowRight, Check, X } from 'lucide-react';

interface StepPasswordProps {
  password: string;
  setPassword: (password: string) => void;
  onNext: () => void;
  onBack: () => void;
  isSubmitting?: boolean;
  error?: string | null;
}

export default function StepPassword({ password, setPassword, onNext, onBack, isSubmitting = false, error: externalError }: StepPasswordProps) {
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const error = externalError || localError;

  const passwordChecks = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
  };

  const isPasswordValid = Object.values(passwordChecks).every(Boolean);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isPasswordValid) {
      setLocalError('Password does not meet all requirements');
      return;
    }
    
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match');
      return;
    }
    
    setLocalError('');
    onNext();
  };

  return (
    <div className="animate-fadeIn">
      <div className="flex items-center justify-center w-16 h-16 bg-purple-500/20 backdrop-blur-md rounded-full mb-6 mx-auto border border-white/30 shadow-lg">
        <Lock className="w-8 h-8 text-purple-700 animate-pulse" />
      </div>

      <h2 className="text-center mb-2 text-gray-800">Create password</h2>
      <p className="text-center text-gray-700 mb-8">
        Secure your account with a strong password
      </p>

      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label htmlFor="password" className="block text-sm text-gray-800 mb-2">
            Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              id="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setLocalError('');
              }}
              placeholder="Enter your password"
              className={`w-full px-4 py-3 bg-white/40 backdrop-blur-md border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all pr-12 placeholder:text-gray-500 text-gray-900 ${
                error ? 'border-red-500' : 'border-white/50'
              }`}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-800"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <div className="mb-6">
          <label htmlFor="confirmPassword" className="block text-sm text-gray-800 mb-2">
            Confirm password
          </label>
          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              id="confirmPassword"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setLocalError('');
              }}
              placeholder="Confirm your password"
              className={`w-full px-4 py-3 bg-white/40 backdrop-blur-md border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all pr-12 placeholder:text-gray-500 text-gray-900 ${
                error ? 'border-red-500' : 'border-white/50'
              }`}
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-800"
            >
              {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {error && (
            <p className="mt-2 text-sm text-red-600">{error}</p>
          )}
        </div>

        {/* Password Requirements */}
        <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-lg p-4 mb-6 space-y-2">
          <p className="text-sm font-medium text-gray-800 mb-2">Password requirements:</p>
          {[
            { key: 'length', text: 'At least 8 characters' },
            { key: 'uppercase', text: 'One uppercase letter' },
            { key: 'lowercase', text: 'One lowercase letter' },
            { key: 'number', text: 'One number' },
          ].map(({ key, text }) => (
            <div key={key} className="flex items-center gap-2 text-sm">
              {passwordChecks[key as keyof typeof passwordChecks] ? (
                <Check className="w-4 h-4 text-green-600" />
              ) : (
                <X className="w-4 h-4 text-gray-400" />
              )}
              <span className={passwordChecks[key as keyof typeof passwordChecks] ? 'text-green-600' : 'text-gray-600'}>
                {text}
              </span>
            </div>
          ))}
        </div>

        {error && <p className="text-sm text-red-600 text-center mb-4">{error}</p>}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-3 rounded-lg border border-white/50 bg-white/30 text-gray-700 hover:bg-white/50 transition-all flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !isPasswordValid || password !== confirmPassword}
            className="flex-1 bg-gradient-to-r from-purple-600 to-violet-600 text-white py-3 rounded-lg hover:from-purple-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-500/50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? "Creating Account..." : "Create Account"}
            {!isSubmitting && <ArrowRight className="w-5 h-5" />}
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
}

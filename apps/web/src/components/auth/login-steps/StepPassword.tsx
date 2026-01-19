'use client';

import { Lock, ArrowRight, ArrowLeft , Eye , EyeOff } from "lucide-react";
import { useState } from "react";



interface PasswordScreenProps {
  phone: string;
  onPasswordChange: (value: string) => void;
  onNext: () => void;
  onBack: () => void;
}

export default function StepPassword({phone,onPasswordChange, onNext,onBack,
}: PasswordScreenProps) {
  const [showPassword, setShowPassword] = useState(false);
  return (
    <div className="animate-fadeIn">

        {/* Icon */}
        <div className="flex items-center justify-center w-16 h-16 bg-purple-500/20 backdrop-blur-md rounded-full mb-6 mx-auto border border-white/30 shadow-lg">
          <Lock className="w-8 h-8 text-purple-700 animate-pulse" />
        </div>

        {/* Title */}
        <h2 className="text-center mb-2 text-gray-800">Enter your password</h2>

        {/* Subtitle */}
        <p className="text-center text-gray-700 mb-1">
          for <span className="font-medium">{phone}</span>
        </p>
        <div className="text-center">
        <button
          type="button"
          onClick={onBack}
          className="text-purple-600 hover:text-purple-700 text-sm font-medium transition"
        >
          Change number
        </button>
      </div>
        {/* Password Input */}
        <form onSubmit={(e) => {
            e.preventDefault();
            onNext();
          }}>
          <div className="mb-6">
            <label htmlFor="password" className="block text-sm text-gray-800 mb-2">
              Password
            </label>
            <div className="flex intems-center relative">
               <input
              type={showPassword ? "text" : "password"}
              id="password"
              onChange={(e) => onPasswordChange(e.target.value)}
              className="w-full px-4 py-3 bg-white/40 backdrop-blur-md border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all placeholder:text-gray-500 text-gray-900 border-white/50"
              placeholder="Enter your password"
              autoFocus
            />
           <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="
                    absolute
                    right-4
                    top-1/2
                    -translate-y-1/2
                    text-gray-500
                    hover:text-gray-700
                    transition
                  "
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
           </button>
            </div>
          </div>
            <div className="flex gap-4">
                <button
                      type="submit"
                      className="flex-[1] bg-gradient-to-r border border-gray-300 bg-white text-gray-900 flex items-center justify-center gap-2 hover:bg-gray-100 transition shadow-lg   rounded-xl"
                    >
                      <ArrowLeft className="w-5 h-5" />
                      Back
                    </button>

                      <button
                      type="submit"
                      className="flex-[2.5] bg-gradient-to-r from-purple-600 to-violet-600 text-white py-3 rounded-lg hover:from-purple-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-500/50"
                    >
                      Continue
                      <ArrowRight className="w-5 h-5" />
                    </button>
            </div>
        </form>
    </div>
  );
}

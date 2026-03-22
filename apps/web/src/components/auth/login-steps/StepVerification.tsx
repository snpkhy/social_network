'use client';

import { useState, useRef, useEffect } from "react";
import { Shield, ArrowLeft, Check } from "lucide-react";

interface VerificationScreenProps {
    verificationCode: string;
    onCodeChange: (value: string) => void;
    onSubmit: () => void;
    onBack: () => void;
  }

export default function StepVerification({ verificationCode: _verificationCode, onCodeChange, onSubmit, onBack }: VerificationScreenProps) {

  const [code, setCode] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef<HTMLInputElement[]>([]);

  const setRef = (el: HTMLInputElement | null, index: number) => {
    if (el) {
      inputRefs.current[index] = el;
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (inputRefs.current[0]) {
        inputRefs.current[0].focus();
      }
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const handleChange = (index: number, value: string) => {
    if (value.length > 1) {
      value = value[0];
    }

    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);
    onCodeChange(newCode.join(''));

    if (value && index < 5) {
      const nextInput = inputRefs.current[index + 1];
      if (nextInput) {
        nextInput.focus();
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      const prevInput = inputRefs.current[index - 1];
      if (prevInput) {
        prevInput.focus();
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.every(digit => digit !== '')) {
      onSubmit();
    }
  };

  const isComplete = code.every(digit => digit !== '');

  return (
    <div className="animate-fadeIn">
        <div className="flex items-center justify-center w-16 h-16 bg-purple-500/20 backdrop-blur-md rounded-full mb-6 mx-auto border border-white/30 shadow-lg">
            <Shield className="w-8 h-8 text-purple-700 animate-pulse" />
        </div>
        
        <h2 className="text-center mb-2 text-gray-800">Verification code</h2>
        <p className="text-center text-gray-700 mb-8">
            Enter the 6-digit code sent to your phone
        </p>

        <form onSubmit={handleSubmit}>
        <div className="flex gap-2 mb-6 justify-center">
          {code.map((digit, index) => (
            <input
              key={index}
              ref={(el) => setRef(el, index)}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              className="w-12 h-14 text-center bg-white/40 backdrop-blur-md border border-white/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all text-gray-900"
            />
          ))}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-3 bg-white/30 backdrop-blur-md border border-white/40 rounded-lg hover:bg-white/40 transition-all flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>
          <button
            type="submit"
            disabled={!isComplete}
            className="flex-1 bg-linear-to-r from-purple-600 to-violet-600 text-white py-3 rounded-lg hover:from-purple-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/50"
          >
            Verify & Login
            <Check className="w-5 h-5" />
          </button>
        </div>
      </form>

      <p className="text-center text-sm text-gray-700 mt-6">
        Didn't receive a code?{' '}
        <button className="text-purple-700 hover:text-purple-800">
          Resend
        </button>
      </p>
    </div>
  );
}
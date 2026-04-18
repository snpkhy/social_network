'use client';

import { useState, useCallback } from "react";
import { Phone, ArrowRight } from "lucide-react";
import Link from "next/link";
import {
  validatePhone,
  extractLocalDigits,
  formatLocalPhone,
  buildFullPhone,
} from "@/lib/validators/auth";

interface PhoneInputStepProps {
  phone: string;
  onPhoneChange: (value: string) => void;
  onNext: () => void;
  title: string;
  subtitle: string;
  footerText: string;
  footerLinkText: string;
  footerLinkHref: string;
}

export default function PhoneInputStep({
  phone,
  onPhoneChange,
  onNext,
  title,
  subtitle,
  footerText,
  footerLinkText,
  footerLinkHref,
}: PhoneInputStepProps) {
  const [error, setError] = useState('');

  // Extract local digits from the full phone for display
  const localDigits = extractLocalDigits(phone);
  const displayValue = formatLocalPhone(localDigits);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const rawInput = e.target.value;
      // Only keep digits from the input (user types in the local part)
      const digits = rawInput.replace(/\D/g, '').slice(0, 9);
      // Build the full phone and pass it up
      onPhoneChange(buildFullPhone(digits));
      if (error) setError('');
    },
    [onPhoneChange, error],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!localDigits) {
      setError('Введіть номер телефону');
      return;
    }

    if (localDigits.length < 9) {
      setError(`Введіть ще ${9 - localDigits.length} цифр(и)`);
      return;
    }

    if (!validatePhone(phone)) {
      setError('Невірний формат номера');
      return;
    }

    setError('');
    onNext();
  };

  const digitsRemaining = 9 - localDigits.length;
  const isComplete = localDigits.length === 9;

  return (
    <div className="animate-fadeIn">
      <div className="flex items-center justify-center w-16 h-16 bg-purple-500/20 backdrop-blur-md rounded-full mb-6 mx-auto border border-white/30 shadow-lg">
        <Phone className="w-8 h-8 text-purple-700 animate-pulse" />
      </div>

      <h2 className="text-center mb-2 text-gray-800">{title}</h2>
      <p className="text-center text-gray-700 mb-8">{subtitle}</p>

      <form onSubmit={handleSubmit}>
        <div className="mb-6">
          <label htmlFor="phone" className="block text-sm text-gray-800 mb-2">
            Номер телефону
          </label>
          <div className="relative">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600 font-medium select-none pointer-events-none">
              +380
            </div>
            <input
              type="tel"
              id="phone"
              value={displayValue}
              onChange={handleInputChange}
              inputMode="numeric"
              className={`w-full pl-16 pr-4 py-3 bg-white/40 backdrop-blur-md border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all placeholder:text-gray-400 text-gray-900 ${
                error ? 'border-red-500' : 'border-white/50'
              }`}
              placeholder="XX XXX XX XX"
              autoFocus
              autoComplete="tel-national"
            />
          </div>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          {!error && localDigits.length > 0 && !isComplete && (
            <p className="mt-2 text-xs text-gray-500">
              Залишилось {digitsRemaining} цифр(и)
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={!isComplete}
          className={`w-full py-3 rounded-lg flex items-center justify-center gap-2 shadow-lg transition-all ${
            isComplete
              ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white hover:from-purple-700 hover:to-violet-700 shadow-purple-500/50'
              : 'bg-gray-300/60 text-gray-500 cursor-not-allowed shadow-none'
          }`}
        >
          Continue
          <ArrowRight className="w-5 h-5" />
        </button>
      </form>

      <p className="text-center text-sm text-gray-700 mt-6">
        {footerText}{' '}
        <Link href={footerLinkHref} className="text-purple-700 hover:text-purple-800">
          {footerLinkText}
        </Link>
      </p>
    </div>
  );
}

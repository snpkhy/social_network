'use client';

import { useState, useCallback, useEffect, useRef } from "react";
import { Phone, ArrowRight } from "lucide-react";
import Link from "next/link";
import CountryCodeSelector from "./CountryCodeSelector";
import {
  COUNTRIES,
  DEFAULT_COUNTRY_CODE,
  findCountryByCode,
  getMaxPhoneLength,
  isValidLocalLength,
  type CountryInfo,
} from "@/lib/phone/countries";
import { detectCountryByIP, invalidateCountryCache } from "@/lib/phone/detectCountry";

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
  const [country, setCountry] = useState<CountryInfo>(
    () => findCountryByCode(DEFAULT_COUNTRY_CODE) ?? COUNTRIES[0],
  );
  const hasInteracted = useRef(false);
  const hasDetectedCountry = useRef(false);
  const onPhoneChangeRef = useRef(onPhoneChange);

  useEffect(() => {
    onPhoneChangeRef.current = onPhoneChange;
  }, [onPhoneChange]);

  useEffect(() => {
    if (hasDetectedCountry.current || phone) return;

    hasDetectedCountry.current = true;

    void detectCountryByIP().then((code) => {
      if (hasInteracted.current) return;
      const detected = findCountryByCode(code);
      if (detected) {
        setCountry(detected);
        onPhoneChangeRef.current(detected.dialCode);
      }
    });
  }, [phone]);

  useEffect(() => {
    const handleFocus = () => {
      if (hasInteracted.current) return;
      invalidateCountryCache();
      void detectCountryByIP(true).then((code) => {
        if (hasInteracted.current) return;
        const detected = findCountryByCode(code);
        if (detected) {
          setCountry(detected);
          onPhoneChangeRef.current(detected.dialCode);
        }
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') handleFocus();
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const dialCodeDigits = country.dialCode.replace(/\D/g, '');
  const allDigits = phone.replace(/\D/g, '');
  const localDigits = allDigits.startsWith(dialCodeDigits)
    ? allDigits.slice(dialCodeDigits.length)
    : allDigits;

  const maxLen = getMaxPhoneLength(country);
  const isComplete = isValidLocalLength(country, localDigits);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      hasInteracted.current = true;
      const digits = e.target.value.replace(/\D/g, '').slice(0, maxLen);
      onPhoneChange(`${country.dialCode}${digits}`);
      if (error) setError('');
    },
    [onPhoneChange, error, country, maxLen],
  );

  const handleCountryChange = useCallback(
    (newCountry: CountryInfo) => {
      hasInteracted.current = true;
      setCountry(newCountry);
      onPhoneChange(newCountry.dialCode);
      setError('');
    },
    [onPhoneChange],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!localDigits) {
      setError('Введіть номер телефону');
      return;
    }

    if (!isComplete) {
      const needed = Math.min(...country.phoneLengths);
      setError(`Номер має містити ${needed} цифр`);
      return;
    }

    setError('');
    onNext();
  };

  const formatDisplay = (digits: string): string => {
    if (!country.mask) return digits;
    let result = '';
    let di = 0;
    for (const ch of country.mask) {
      if (di >= digits.length) break;
      if (ch === 'X') {
        result += digits[di++];
      } else {
        result += ch;
      }
    }
    return result;
  };

  const displayValue = formatDisplay(localDigits);
  const digitsRemaining = Math.min(...country.phoneLengths) - localDigits.length;

  return (
    <div className="animate-fadeIn">
      <div className="flex items-center justify-center w-16 h-16 bg-purple-500/20 backdrop-blur-md rounded-full mb-6 mx-auto border border-white/30 shadow-lg">
        <Phone className="w-8 h-8 text-purple-700 animate-pulse" />
      </div>

      <h2 className="text-center mb-2 text-gray-800">{title}</h2>
      <p className="text-center text-gray-700 mb-8">{subtitle}</p>

      <form onSubmit={handleSubmit}>
        <div className="mb-6">
          <div className="flex gap-2">
            <CountryCodeSelector selected={country} onSelect={handleCountryChange} />
            <input
              type="tel"
              id="phone"
              value={displayValue}
              onChange={handleInputChange}
              inputMode="numeric"
              className={`flex-1 min-w-0 px-4 py-3 bg-white/40 backdrop-blur-md border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all placeholder:text-gray-400 text-gray-900 ${error ? 'border-red-500' : 'border-white/50'
                }`}
              placeholder={country.mask ?? 'XX XXX XX XX'}
              autoFocus
              autoComplete="tel-national"
            />
          </div>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          {!error && localDigits.length > 0 && digitsRemaining > 0 && (
            <p className="mt-2 text-xs text-gray-500">
              Залишилось {digitsRemaining} цифр(и)
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={!isComplete}
          className={`w-full py-3 rounded-lg flex items-center justify-center gap-2 shadow-lg transition-all ${isComplete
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

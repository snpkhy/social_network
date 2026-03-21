'use client';

import { useState } from "react";
import { Phone } from "lucide-react";
import Link from "next/link";

interface StepPhoneProps {
    phone: string;
    onPhoneChange: (phone: string) => void;
    /** Called with the validated phone so the parent can advance even if state is one frame behind (e.g. E2E). */
    onContinueWithPhone: (phone: string) => void;
}

export default function StepPhone({ phone, onPhoneChange, onContinueWithPhone }: StepPhoneProps) {
    const [error, setError] = useState('');

    const validatePhone = (phone: string) => {
        const regex = /^[\d\s+()-]{10,}$/;
        return regex.test(phone);
      };
  
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!phone) {
          setError('Phone number is required');
          return;
        }
        if (!validatePhone(phone)) {
          setError('Please enter a valid phone number');
          return;
        }
        setError('');
        onContinueWithPhone(phone);
    };
      
    return (
        <div className="animate-fadeIn">
            <div className="flex items-center justify-center w-16 h-16 bg-purple-500/20 backdrop-blur-md rounded-full mb-6 mx-auto border border-white/30 shadow-lg">
                <Phone className="w-8 h-8 text-purple-700 animate-pulse" />
            </div>

            <h2 className="text-center mb-2 text-gray-800">Registration</h2>
            <p className="text-center text-gray-700 mb-8">
                Enter your phone number to continue
            </p>

            <form onSubmit={handleSubmit}>
                <div className="mb-6">
                <label htmlFor="phone" className="block text-sm text-gray-800 mb-2">
                    Phone number
                </label>
                <input
                    type="tel"
                    id="phone"
                    data-testid="register-phone-input"
                    value={phone}
                    onChange={(e) => {
                    onPhoneChange(e.target.value);
                    setError('');
                    }}
                    className={`w-full px-4 py-3 bg-white/40 backdrop-blur-md border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all placeholder:text-gray-500 text-gray-900 ${
                    error ? 'border-red-500' : 'border-white/50'
                    }`}
                    placeholder="+380 XX XXX XX XX"
                    autoFocus
                />
                {error && (
                    <p className="mt-2 text-sm text-red-600">{error}</p>
                )}
                </div>

                <button
                type="submit"
                className="w-full bg-gradient-to-r from-purple-600 to-violet-600 text-white py-3 rounded-lg hover:from-purple-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-500/50"
                >
                Continue
                </button>
            </form>

            <p className="text-center text-sm text-gray-700 mt-6">
                Already have an account?{' '}
                <Link href="/auth/login" className="text-purple-700 hover:text-purple-800">
                Log in
                </Link>
            </p>
        </div>
    )
}
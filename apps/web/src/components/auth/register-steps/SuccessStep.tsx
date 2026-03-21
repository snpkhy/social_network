'use client';

import { CheckCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

interface SuccessStepProps {
  phoneNumber?: string | undefined;
  message?: string | undefined;
}

export default function SuccessStep({ phoneNumber, message }: SuccessStepProps) {
  const router = useRouter();

  useEffect(() => {
    // Auto-redirect to login after 3 seconds
    const timer = setTimeout(() => {
      router.push('/auth/login');
    }, 3000);

    return () => clearTimeout(timer);
  }, [router]);

  const handleGoToLogin = () => {
    router.push('/auth/login');
  };

  const handleGoToHome = () => {
    router.push('/');
  };

  return (
    <div className="animate-fadeIn text-center">
      <div className="flex items-center justify-center w-16 h-16 bg-green-500/20 backdrop-blur-md rounded-full mb-6 mx-auto border border-green-300/30 shadow-lg">
        <CheckCircle className="w-8 h-8 text-green-700" />
      </div>

      <h2
        className="text-center mb-2 text-gray-800"
        data-testid="register-success-title"
      >
        All set!
      </h2>
      <p className="text-center text-gray-700 mb-2">
        {message || "Your account has been created successfully!"}
      </p>
      {phoneNumber && (
        <p className="text-center text-sm text-gray-600 mb-8">
          Phone: {phoneNumber}
        </p>
      )}

      <div className="space-y-3">
        <button
          onClick={handleGoToLogin}
          className="w-full bg-gradient-to-r from-purple-600 to-violet-600 text-white py-3 rounded-lg hover:from-purple-700 hover:to-violet-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-500/50"
        >
          Go to Login
        </button>

        <button
          onClick={handleGoToHome}
          className="w-full border border-white/50 bg-white/30 text-gray-700 hover:bg-white/50 transition-all py-3 rounded-lg"
        >
          Back to Home
        </button>
      </div>

      <div className="mt-6 pt-6 border-t border-white/30">
        <p className="text-sm text-gray-600">
          Thank you for joining us! 🎉
        </p>
        <p className="text-xs text-gray-500 mt-2">
          Redirecting to login in a few seconds...
        </p>
      </div>
    </div>
  );
}

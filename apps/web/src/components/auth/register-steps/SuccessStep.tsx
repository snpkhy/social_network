'use client';
import { CheckCircle, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';  
import { useEffect } from 'react';

interface SuccessStepProps {
  phoneNumber?: string | undefined;
  message?: string | undefined;
}

export default function SuccessStep({ phoneNumber, message }: SuccessStepProps) {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.push('/home');
    }, 5000);
    return () => clearTimeout(timer);
  }, [router]);

  const handleGoToApp = () => {
    router.push('/home');
  };

  return (
    <div className="animate-fadeIn text-center">
      <div className="flex items-center justify-center w-16 h-16 bg-green-500/20 backdrop-blur-md rounded-full mb-6 mx-auto border border-green-300/30 shadow-lg shadow-green-500/20">
        <CheckCircle className="w-8 h-8 text-green-600" />
      </div>

      <h2
        className="text-2xl font-bold text-center mb-2 text-gray-800"
        data-testid="register-success-title"
      >
        All set!
      </h2>

      <p className="text-center text-gray-700 mb-2">
        {message || "Your account has been created successfully!"}
      </p>

      {phoneNumber && (
        <div className="bg-white/40 backdrop-blur-sm rounded-lg p-3 mb-8 border border-white/50 inline-block">
          <p className="text-sm text-gray-700 font-medium">
            {phoneNumber}
          </p>
        </div>
      )}

      <div className="space-y-4">
        <button
          type="button"
          onClick={handleGoToApp}
          className="w-full bg-gradient-to-r from-purple-600 to-violet-600 text-white py-3.5 rounded-xl hover:from-purple-700 hover:to-violet-700 transition-all transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg shadow-purple-500/30 font-medium"
        >
          Go to Feed
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </button>
      </div>

      <div className="mt-8 pt-6 border-t border-gray-200/30">
        <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
          <span>Redirecting to your feed...</span>
        </div>
      </div>
    </div>
  );
}
'use client';

import { useState } from "react";
import StepPhone from "@/components/auth/register-steps/StepPhone";
import StepVerification from "@/components/auth/register-steps/StepVerification";
import StepPassword from "@/components/auth/register-steps/StepPassword";
import SuccessStep from "@/components/auth/register-steps/SuccessStep";
import { api } from "@/lib/api";

export default function RegisterPage() {
    const [currentStep, setCurrentStep] = useState(1);
    const [formData, setFormData] = useState({
      phone: '',
      verificationCode: '',
      password: '',
      confirmPassword: '',
    });

    const [status, setStatus] = useState<{ type: "error" | "success"; message: string } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const updateFormData = (field: string, value: string) => {
      setFormData(prev => ({ ...prev, [field]: value }));
      if (status) setStatus(null);
    };

    const continueFromPhoneStep = (phone: string) => {
      setFormData((prev) => ({ ...prev, phone }));
      setCurrentStep(2);
      if (status) setStatus(null);
    };

    const handleNext = () => {
      if (currentStep === 1 && formData.phone) {
        setCurrentStep(2);
      } else if (currentStep === 2) {
        setCurrentStep(3);
      } else if (currentStep === 3) {
        handleRegister();
      }
    };

    const handleRegister = async () => {
      setStatus(null);
      setIsSubmitting(true);

      try {
        const username = `user_${formData.phone.replace(/\D/g, '').slice(-8)}`;

        await api.register({
          phone: formData.phone,
          username,
          password: formData.password
        } as any);

        setStatus({ type: "success", message: "Account created successfully!" });
        setCurrentStep(4);

      } catch(error: any) {
        setStatus({ 
          type: "error", 
          message: error.response?.data?.message || error.message || "Registration failed. Please try again." 
        });
      } finally {
        setIsSubmitting(false);
      }
    };
    const handleBack = () => {
      setStatus(null);
      setCurrentStep(prev => Math.max(prev - 1, 1));
    };

  
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-violet-100 p-4 relative overflow-hidden">
        {/* Blobs */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-0 -left-4 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
          <div className="absolute top-0 -right-4 w-72 h-72 bg-violet-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
          <div className="absolute -bottom-8 left-20 w-72 h-72 bg-pink-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
        </div>

        <div className="w-full max-w-lg relative z-10">
          {/* Steps Indicator */} 
          <div className="mb-8">
            <div className="flex items-center justify-between relative">
              {/* Progress Line */}
              <div className="absolute top-5 left-0 right-0 h-1 bg-white/30 backdrop-blur-md rounded-full overflow-hidden border border-white/40 -z-10">
                <div 
                  className="h-full bg-gradient-to-r from-purple-600 to-violet-600 transition-all duration-500 ease-out shadow-lg"
                  style={{ width: `${((currentStep - 1) / 3) * 100}%` }}
                />
              </div>

              {/* Step 1: Phone */}
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm transition-all duration-300 backdrop-blur-md border-2 ${
                    currentStep >= 1
                      ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-lg shadow-purple-500/50 border-purple-500 scale-110'
                      : 'bg-white/30 text-gray-600 border-white/40'
                  }`}
                >
                  {currentStep > 1 ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    '1'
                  )}
                </div>
                <span className={`mt-2 text-xs font-medium transition-colors duration-300 ${currentStep >= 1 ? 'text-purple-700' : 'text-gray-500'}`}>
                  Phone
                </span>
              </div>

              {/* Step 2: Verification */}
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm transition-all duration-300 backdrop-blur-md border-2 ${
                    currentStep >= 2
                      ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-lg shadow-purple-500/50 border-purple-500 scale-110'
                      : 'bg-white/30 text-gray-600 border-white/40'
                  }`}
                >
                  {currentStep > 2 ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    '2'
                  )}
                </div>
                <span className={`mt-2 text-xs font-medium transition-colors duration-300 ${currentStep >= 2 ? 'text-purple-700' : 'text-gray-500'}`}>
                  Verify
                </span>
              </div>

              {/* Step 3: Password */}
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm transition-all duration-300 backdrop-blur-md border-2 ${
                    currentStep >= 3
                      ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-lg shadow-purple-500/50 border-purple-500 scale-110'
                      : 'bg-white/30 text-gray-600 border-white/40'
                  }`}
                >
                  {currentStep > 3 ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    '3'
                  )}
                </div>
                <span className={`mt-2 text-xs font-medium transition-colors duration-300 ${currentStep >= 3 ? 'text-purple-700' : 'text-gray-500'}`}>
                  Password
                </span>
              </div>

              {/* Step 4: Complete */}
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm transition-all duration-300 backdrop-blur-md border-2 ${
                    currentStep >= 4
                      ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-lg shadow-purple-500/50 border-purple-500 scale-110'
                      : 'bg-white/30 text-gray-600 border-white/40'
                  }`}
                >
                  4
                </div>
                <span className={`mt-2 text-xs font-medium transition-colors duration-300 ${currentStep >= 4 ? 'text-purple-700' : 'text-gray-500'}`}>
                  Complete
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white/20 backdrop-blur-xl rounded-2xl shadow-2xl p-8 border border-white/30">
            {currentStep === 3 && status?.type === 'error' && (
              <p
                className="mb-4 rounded-lg bg-red-500/15 px-4 py-3 text-center text-sm text-red-700"
                role="alert"
                data-testid="register-error"
              >
                {status.message}
              </p>
            )}
            {currentStep === 1 && (
              <StepPhone
                phone={formData.phone}
                onPhoneChange={(value) => updateFormData('phone', value)}
                onContinueWithPhone={continueFromPhoneStep}
              />
            )}

            {currentStep === 2 && (
              <StepVerification
                phoneNumber={formData.phone}
                onNext={handleNext}
                onBack={handleBack}
              />
            )}

            {currentStep === 3 && (
              <StepPassword
                password={formData.password}
                setPassword={(value) => updateFormData('password', value)}
                onNext={handleNext}
                onBack={handleBack}
                isSubmitting={isSubmitting}
                error={status?.type === "error" ? status.message : null}
              />
            )}

            {currentStep === 4 && (
              <SuccessStep
                phoneNumber={formData.phone}
                {...(status?.type === "success" ? { message: status.message } : {})}
              />
            )}
          </div>
        </div>
      </div>
    )
}
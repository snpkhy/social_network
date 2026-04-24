'use client';

import { useState } from "react";
import PhoneInputStep from "@/components/auth/shared/PhoneInputStep";
import StepVerification from "@/components/auth/register-steps/StepVerification";
import StepPassword from "@/components/auth/register-steps/StepPassword";
import SuccessStep from "@/components/auth/register-steps/SuccessStep";
import AuthLayout from "@/components/auth/shared/AuthLayout";
import AuthStepper from "@/components/auth/shared/AuthStepper";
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

  const handleNext = () => {
    if (currentStep === 1 && formData.phone) setCurrentStep(2);
    else if (currentStep === 2) setCurrentStep(3);
    else if (currentStep === 3) handleRegister();
  };

  const handleRegister = async () => {
    setStatus(null);
    setIsSubmitting(true);
    try {
      const username = `user_${formData.phone.replace(/\D/g, '').slice(-8)}`;
      await api.register({ phone: formData.phone, username, password: formData.password } as any);
      setStatus({ type: "success", message: "Account created successfully!" });
      setCurrentStep(4);
    } catch(error: any) {
      setStatus({ type: "error", message: error.response?.data?.message || error.message || "Registration failed. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    setStatus(null);
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const steps = [
    { label: 'Phone' },
    { label: 'Verify' },
    { label: 'Password' },
    { label: 'Complete' } 
  ];

  return (
    <AuthLayout currentStep={Math.min(currentStep, 4)} totalSteps={4}>
      <AuthStepper currentStep={currentStep} steps={steps} />
      
      <div className="bg-white/20 backdrop-blur-xl rounded-2xl shadow-2xl p-8 border border-white/30">
        {currentStep === 1 && (
          <PhoneInputStep 
            phone={formData.phone}
            onPhoneChange={(value) => updateFormData('phone', value)}
            onNext={handleNext}
            title="Registration"
            subtitle="Enter your phone number to continue"
            footerText="Already have an account?"
            footerLinkText="Log in"
            footerLinkHref="/auth/login"
          />
        )}
        {currentStep === 2 && (
          <StepVerification phoneNumber={formData.phone} onNext={handleNext} onBack={handleBack} />
        )}
        {currentStep === 3 && (
          <StepPassword password={formData.password} setPassword={(value) => updateFormData('password', value)} onNext={handleNext} onBack={handleBack} isSubmitting={isSubmitting} error={status?.type === "error" ? status.message : null} />
        )}
        {currentStep === 4 && (
          <SuccessStep phoneNumber={formData.phone} {...(status?.type === "success" ? { message: status.message } : {})} />
        )}
      </div>
    </AuthLayout>
  );
}

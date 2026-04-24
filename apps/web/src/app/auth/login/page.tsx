'use client';

import { useState } from "react";
import PhoneInputStep from "@/components/auth/shared/PhoneInputStep";
import StepPassword from "@/components/auth/login-steps/StepPassword";
import AuthLayout from "@/components/auth/shared/AuthLayout";
import AuthStepper from "@/components/auth/shared/AuthStepper";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export default function LoginPage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({ phone: '', password: '' });
  const [status, setStatus] = useState<{ type: "error" | "success"; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const updateFormData = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (status) setStatus(null);
  };

  const handleNext = () => {
    if (currentStep === 1 && formData.phone) setCurrentStep(2);
  };

  const handleBack = () => {
    setStatus(null);
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const handleLoginSubmit = async () => {
    setStatus(null);
    setIsSubmitting(true);
    try {
      await api.login({ phone: formData.phone, password: formData.password });
      setStatus({ type: "success", message: "Login successful! Redirecting..." }); 
      setTimeout(() => { router.push("/home"); }, 500);
    } catch(error: any) {
      setIsSubmitting(false);
      if (error.response?.status === 429) {
        setStatus({ type: "error", message: "Too many attempts. Wait a bit." });
      } else {
        setStatus({ type: "error", message: error.response?.data?.message || error.message || "Login failed. Please try again." });
      }
    }
  };

  const steps = [
    { label: 'Phone' },
    { label: 'Password' }
  ];

  return (
    <AuthLayout currentStep={currentStep} totalSteps={2}>
      <AuthStepper currentStep={currentStep} steps={steps} />
      
      <div className="bg-white/20 backdrop-blur-xl rounded-2xl shadow-2xl p-8 border border-white/30">
        {currentStep === 1 && (
          <PhoneInputStep 
            phone={formData.phone}
            onPhoneChange={(value) => updateFormData('phone', value)}
            onNext={handleNext}
            title="Welcome back"
            subtitle="Enter your phone number to get started"
            footerText="Don't have an account?"
            footerLinkText="Sign up"
            footerLinkHref="/auth/register"
          />
        )}
        {currentStep === 2 && (
          <StepPassword
            password={formData.password}
            phone={formData.phone}
            onPasswordChange={(value) => updateFormData('password', value)}
            onSubmit={handleLoginSubmit}
            onBack={handleBack}
            isSubmitting={isSubmitting}
            error={status?.type === "error" ? status.message : null}
          />
        )}
      </div>
    </AuthLayout>
  );
}
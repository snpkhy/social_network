import React from 'react';

export interface StepConfig {
  label: string;
  icon?: React.ReactNode;
}

interface AuthStepperProps {
  currentStep: number;
  steps: StepConfig[];
}

export default function AuthStepper({ currentStep, steps }: AuthStepperProps) {
  const stepsCount = Math.max(1, steps.length - 1);
  const progressRatio = (Math.min(currentStep, steps.length) - 1) / stepsCount;

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between relative">
        <div className="absolute top-5 left-0 right-0 h-1 bg-white/30 backdrop-blur-md rounded-full overflow-hidden border border-white/40 -z-10">
          <div
            className="h-full bg-gradient-to-r from-purple-600 to-violet-600 transition-all duration-500 ease-out shadow-lg"
            style={{ width: `${progressRatio * 100}%` }}
          />
        </div>

        {steps.map((step, index) => {
          const stepNumber = index + 1;
          const isActiveOrCompleted = currentStep >= stepNumber;
          const isCompleted = currentStep > stepNumber;

          return (
            <div key={step.label} className="flex flex-col items-center flex-1">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm transition-all duration-300 backdrop-blur-md border-2 ${isActiveOrCompleted
                  ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-lg shadow-purple-500/50 border-purple-500 scale-110'
                  : 'bg-white/30 text-gray-600 border-white/40'
                  }`}
              >
                {isCompleted ? (
                  step.icon || (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )
                ) : (
                  stepNumber
                )}
              </div>
              <span
                className={`mt-2 text-xs font-medium transition-colors duration-300 ${isActiveOrCompleted ? 'text-purple-700' : 'text-gray-500'
                  }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// 'use client';

// import Link from "next/link";
// import { FormEvent, useState } from "react";
// import { api } from "@/lib/api";
// import { useRouter } from "next/navigation";

// export default function RegisterPage() {
//   const router = useRouter();

//   const [formData, setFormData] = useState({
//     email: "",
//     username: "",
//     password: "",
//     confirmPassword: "",
//   });

//   const [status, setStatus] = useState<{ type: "error" | "success"; message: string } | null>(null);
//   const [isSubmitting, setIsSubmitting] = useState(false);

//   const handleChange = (field: keyof typeof formData) => (event: React.ChangeEvent<HTMLInputElement>) => {
//     setFormData((prev) => ({ ...prev, [field]: event.target.value }));
//   };

//   const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
//     event.preventDefault();
//     setStatus(null);

//     if (formData.password !== formData.confirmPassword) {
//       setStatus({ type: "error", message: "Passwords do not match." });
//       return;
//     }

//     setIsSubmitting(true);

//     try {
//       await api.register({
//         email: formData.email,
//         username: formData.username,
//         password: formData.password,
//       });

//       setStatus({ type: "success", message: "Account created successfully! Redirecting..." });
      
//       setFormData({
//         email: "",
//         username: "",
//         password: "",
//         confirmPassword: "",
//       });

//       setTimeout(() => {
//         router.push("/auth/login");
//       }, 1500);

//     } catch (error: any) {
//       setStatus({
//         type: "error",
//         message: error.message || "Registration failed. Please try again.",
//       });
//     } finally {
//       setIsSubmitting(false);
//     }
//   };

//   return (
//     <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#cfeaff] via-white to-[#d6ecff] dark:from-[#071420] dark:via-[#0c1b2b] dark:to-[#0f2538] px-4">
//       <div className="w-full max-w-md">
//         <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/70 border border-[#51bbfe]/30 rounded-2xl shadow-2xl p-8 transition-all duration-300">
//           <h1 className="text-3xl font-extrabold text-center mb-8 bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] bg-clip-text text-transparent tracking-tight">
//             Create Account
//           </h1>

//           <form className="space-y-6" onSubmit={handleSubmit}>
//             <div>
//               <label htmlFor="email" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
//                 Email
//               </label>
//               <input
//                 id="email"
//                 type="email"
//                 required
//                 placeholder="your@email.com"
//                 value={formData.email}
//                 onChange={handleChange("email")}
//                 className="w-full px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
//                 focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
//                 text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
//               />
//             </div>

//             <div>
//               <label htmlFor="username" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
//                 Username
//               </label>
//               <input
//                 id="username"
//                 type="text"
//                 required
//                 minLength={3}
//                 maxLength={30}
//                 placeholder="username"
//                 value={formData.username}
//                 onChange={handleChange("username")}
//                 className="w-full px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
//                 focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
//                 text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
//               />
//             </div>

//             <div>
//               <label htmlFor="password" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
//                 Password
//               </label>
//               <input
//                 id="password"
//                 type="password"
//                 required
//                 minLength={6}
//                 placeholder="••••••"
//                 value={formData.password}
//                 onChange={handleChange("password")}
//                 className="w-full px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
//                 focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
//                 text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
//               />
//             </div>

//             <div>
//               <label htmlFor="confirmPassword" className="block text-sm font-medium mb-2 text-zinc-700 dark:text-zinc-300">
//                 Confirm Password
//               </label>
//               <input
//                 id="confirmPassword"
//                 type="password"
//                 required
//                 minLength={6}
//                 placeholder="••••••"
//                 value={formData.confirmPassword}
//                 onChange={handleChange("confirmPassword")}
//                 className="w-full px-4 py-2.5 border border-[#51bbfe]/40 dark:border-[#51bbfe]/30 rounded-xl 
//                 focus:outline-none focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70 
//                 text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
//               />
//             </div>

//             {status && (
//               <p className={`text-sm ${status.type === "error" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
//                 {status.message}
//               </p>
//             )}

//             <button
//               type="submit"
//               disabled={isSubmitting}
//               className="w-full py-2.5 px-4 
//               bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] 
//               text-white rounded-xl font-semibold 
//               hover:scale-[1.02] active:scale-[0.98] 
//               hover:from-[#3caaf7] hover:to-[#2387c8] 
//               transition-all duration-200 shadow-lg shadow-[#51bbfe]/30 
//               disabled:opacity-70"
//             >
//               {isSubmitting ? "Signing Up..." : "Sign Up"}
//             </button>
//           </form>

//           <p className="mt-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
//             Already have an account?{" "}
//             <Link
//               href="/auth/login"
//               className="font-medium text-[#51bbfe] hover:underline hover:opacity-80 transition-opacity"
//             >
//               Sign in
//             </Link>
//           </p>
//         </div>
//       </div>
//     </div>
//   );
// }



'use client';

import { useState } from "react";
import StepPhone from "@/components/auth/register-steps/StepPhone";

export default function RegisterPage() {
    const [currentStep, setCurrentStep] = useState(1);
    const [formData, setFormData] = useState({
      phone: '',
      verificationCode: '',
      password: '',
      confirmPassword: '',
    });

    const [status, setStatus] = useState<{ type: "error" | "success"; message: string } | null>(null);

    const updateFormData = (field: string, value: string) => {
      setFormData(prev => ({ ...prev, [field]: value }));
      if (status) setStatus(null);
    };
    const handleNext = () => {
      if (currentStep === 1 && formData.phone) {
         setCurrentStep(2);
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
            {currentStep === 1 && (
              <StepPhone 
                phone={formData.phone}
                onPhoneChange={(value) => updateFormData('phone', value)}
                onNext={handleNext}
              />
            )}
          </div>
        </div>
      </div>
    )
}
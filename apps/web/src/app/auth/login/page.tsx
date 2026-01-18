// 'use client';

// import React, { FormEvent, useState } from "react";
// import "../../../app/globals.css";
// import Link from "next/link";
// import { api, tokenStorage } from "@/lib/api";

// export default function LoginPage() {
//   const [formData, setFormData] = useState({
//     email: "",
//     password: ""
//   });

//   const [status, setStatus] = useState<{ type: "error" | "success"; message: string } | null>(null);
//   const [isSubmitting, setIsSubmitting] = useState(false);

//   const handleChange = (field: keyof typeof formData) => (event: React.ChangeEvent<HTMLInputElement>) => {
//     setFormData((prev) => ({ ...prev, [field]: event.target.value }));
//   };

//   const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
//     event.preventDefault();
//     setStatus(null);

//     setIsSubmitting(true);

//     try {
//       await api.login({
//         email: formData.email,
//         password: formData.password
//       });

//       const savedToken = tokenStorage.getAccessToken();

//       if (!savedToken) {
//         setStatus({ type: "error", message: "Authentication error. Please try again." });
//         setIsSubmitting(false);
//         return;
//       }

//       setStatus({ type: "success", message: "Login successful! Redirecting..." });

//       setFormData({
//         email: "",
//         password: ""
//       });

//       await new Promise(resolve => setTimeout(resolve, 300));
      
//       const tokenBeforeRedirect = tokenStorage.getAccessToken();
      
//       if (!tokenBeforeRedirect) {
//         setStatus({ type: "error", message: "Authentication error. Please try again." });
//         setIsSubmitting(false);
//         return;
//       }
      
//       window.location.href = "/home";
//     } catch(error: any) {
//       if (error.response?.status === 429) {
//         const errorMessage = error.response?.data?.message || 
//                             "Too many login attempts. Please wait a few minutes and try again.";
//         setStatus({
//           type: "error",
//           message: errorMessage,
//         });
//       } else {
//         const errorMessage = error.response?.data?.message || 
//                             error.message || 
//                             "Login failed. Please try again.";
//         setStatus({
//           type: "error",
//           message: errorMessage,
//         });
//       }
//     } finally {
//       setIsSubmitting(false);
//     }
//   };

  
//   return (
//     <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#cfeaff] via-white to-[#d6ecff] dark:from-[#071420] dark:via-[#0c1b2b] dark:to-[#0f2538] px-4">
//       <div className="w-full max-w-md">
//         <div className="backdrop-blur-xl bg-white/80 dark:bg-zinc-900/70 border border-[#51bbfe]/30 rounded-2xl shadow-2xl p-8 transition-all duration-300">
//           <h1 className="text-3xl font-extrabold text-center mb-8 bg-gradient-to-r from-[#51bbfe] to-[#2a94d8] bg-clip-text text-transparent tracking-tight">
//             Sign In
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

//             {status && (
//               <p className={`text-sm ${status.type === "error" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
//               {status.message}
//             </p>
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
//               {isSubmitting ? "Signing In..." : "Sign In"}
//             </button>
//           </form>

//           <p className="mt-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
//             Don't have an account?{" "}
//             <Link
//               href="/auth/register"
//               className="font-medium text-[#51bbfe] hover:underline hover:opacity-80 transition-opacity"
//             >
//               Sign up
//             </Link>
//           </p>
//         </div>
//       </div>
//     </div>
//   );
// }

'use client';

import { useState } from "react";
import StepPhone from "../../../components/auth/login-steps/StepPhone";
import StepPassword from "../../../components/auth/login-steps/StepPassword";
import StepVerification from "../../../components/auth/login-steps/StepVerification";
import { api, tokenStorage } from "@/lib/api";

export default function LoginPage() {
  const [currentStep, setCurrentStep] = useState(1);
  
  const [formData, setFormData] = useState({
    phone: '',
    password: '',
    verificationCode: ''
  });

  const [status, setStatus] = useState<{ type: "error" | "success"; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const handleLoginSubmit = async () => {
    setStatus(null);
    setIsSubmitting(true);

    try {
      await api.login({
        phone: formData.phone,
        password: formData.password
      });

      const savedToken = tokenStorage.getAccessToken();
      if (!savedToken) throw new Error("Authentication error. Please try again.");

      setStatus({ type: "success", message: "Login successful!" });
      setCurrentStep(3); 
      
      setTimeout(() => {
         if (tokenStorage.getAccessToken()) {
            window.location.href = "/home";
         } else {
            setStatus({ type: "error", message: "Session lost. Try again." });
            setIsSubmitting(false);
            setCurrentStep(2);
         }
      }, 1500);

    } catch(error: any) {
      setIsSubmitting(false);
      if (error.response?.status === 429) {
        setStatus({ type: "error", message: "Too many attempts. Wait a bit." });
      } else {
        setStatus({ 
          type: "error", 
          message: error.response?.data?.message || error.message || "Login failed." 
        });
      }
    }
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
        {/* Steps */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-2">
            {[1, 2, 3].map((step) => (
              <div
              key={step}
              className={`flex items-center justify-center w-10 h-10 rounded-full transition-all duration-300 backdrop-blur-md ${
                currentStep >= step
                  ? 'bg-purple-600/80 text-white shadow-lg shadow-purple-500/50'
                  : 'bg-white/30 text-gray-600 border border-white/40'
              }`}
            >
              {step}
            </div>
            ))}
          </div>
          <div className="h-2 bg-white/30 backdrop-blur-md rounded-full overflow-hidden border border-white/40">
            <div
              className="h-full bg-gradient-to-r from-purple-600 to-violet-600 transition-all duration-300 shadow-lg"
              style={{ width: `${(currentStep / 3) * 100}%` }}
            />
          </div>
        </div>

        {/* Form */}
        <div className="bg-white/20 backdrop-blur-xl rounded-2xl shadow-2xl p-8 border border-white/30">
        {currentStep === 1 && (
            <StepPhone 
              phone={formData.phone}
              onPhoneChange={(value) => updateFormData('phone', value)}
              onNext={handleNext}
            />
          )}

          {currentStep === 2 && (
            <StepPassword
              phone={formData.phone}
              onPasswordChange={(value) => updateFormData('password', value)}
              onNext={handleNext}
              onBack={handleBack}
            />
          )}

          {currentStep === 3 && (
            <StepVerification/> //TODO!!!
          )}
        </div>

        {/* Current Step */}
        <p className="text-center mt-4 text-sm text-gray-600">
          Step {currentStep} of 3
        </p>
      </div>
    </div>
  );
}
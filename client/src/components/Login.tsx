import React, { useState } from 'react';
import { auth, signIn, signInWithPhoneNumber } from '../dataClient';
import { motion, AnimatePresence } from 'motion/react';
import { Phone, Mail, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';

function getPhoneAuthMessage(err: any) {
  const rawMessage = String(err?.message || '');

  if (rawMessage.includes('Too many requests')) {
    return 'Bahut zyada attempts ho gaye. Thodi der baad try karo.';
  }

  if (rawMessage.includes('Phone number')) {
    return 'Phone number invalid hai. Sahi mobile number dalo.';
  }

  return rawMessage || 'OTP send ya verify karne mein problem aa rahi hai.';
}

export const Login = ({ onLoginSuccess }: { onLoginSuccess: () => void }) => {
  const [method, setMethod] = useState<'google' | 'phone'>('google');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [confirmationResult, setConfirmationResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signIn();
      onLoginSuccess();
    } catch (err: any) {
      setError(err.message || 'Google login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!phoneNumber) return;
    setLoading(true);
    setError(null);
    try {
      const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+91${phoneNumber}`;
      const confirmation = await signInWithPhoneNumber(auth, formattedPhone);
      setConfirmationResult(confirmation);
      setStep('otp');
    } catch (err: any) {
      setError(getPhoneAuthMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || !confirmationResult) return;
    setLoading(true);
    setError(null);
    try {
      await confirmationResult.confirm(otp);
      onLoginSuccess();
    } catch (err: any) {
      setError(getPhoneAuthMessage(err) || 'Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8 gap-12">
      <div className="text-center flex flex-col gap-4">
        <div className="w-40 rounded-full overflow-hidden border-4 border-black bg-[#0f2f24] mx-auto shadow-2xl aspect-square ring-4 ring-yellow-200/70">
          <img src="/scorewala-login-logo.jpg" alt="Score Wala logo" className="w-full h-full object-cover scale-110" />
        </div>
        <h1 className="text-4xl font-black italic uppercase tracking-tighter text-gray-900 mt-4">Score Wala</h1>
        <p className="text-gray-500 font-medium max-w-xs mx-auto">
          The #1 Cricket Scoring App for Local Cricket Heroes.
        </p>
      </div>

      <div className="w-full max-w-sm flex flex-col gap-6">
        <div className="flex bg-gray-100 p-1 rounded-2xl">
          <button
            onClick={() => setMethod('google')}
            className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${method === 'google' ? 'bg-white shadow-sm text-black' : 'text-gray-500'}`}
          >
            <Mail size={18} /> Google
          </button>
          <button
            onClick={() => setMethod('phone')}
            className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${method === 'phone' ? 'bg-white shadow-sm text-black' : 'text-gray-500'}`}
          >
            <Phone size={18} /> Phone
          </button>
        </div>

        <AnimatePresence mode="wait">
          {method === 'google' ? (
            <motion.div
              key="google"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex flex-col gap-4"
            >
              <button
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full bg-yellow-500 text-black py-4 rounded-2xl font-bold text-lg shadow-xl shadow-yellow-500/20 active:scale-95 transition-transform flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {loading ? (
                  <div className="w-6 h-6 border-3 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
                    Continue with Google
                  </>
                )}
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="phone"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex flex-col gap-4"
            >
              {step === 'phone' ? (
                <div className="flex flex-col gap-4">
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">+91</span>
                    <input
                      type="tel"
                      placeholder="Enter Mobile Number"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl py-4 pl-14 pr-4 font-bold focus:border-yellow-500 outline-none transition-colors"
                    />
                  </div>
                  <button
                    onClick={handleSendOtp}
                    disabled={loading || phoneNumber.length < 10}
                    className="w-full bg-black text-white py-4 rounded-2xl font-bold text-lg shadow-xl active:scale-95 transition-transform flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    {loading ? (
                      <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        Send OTP <ArrowRight size={20} />
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="text-center mb-2">
                    <p className="text-sm text-gray-500">OTP sent to <span className="font-bold text-black">+91 {phoneNumber}</span></p>
                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-2">Server-side verification in progress</p>
                    <button onClick={() => setStep('phone')} className="text-yellow-600 text-xs font-bold uppercase mt-1">Change Number</button>
                  </div>
                  <input
                    type="text"
                    placeholder="Enter 6-digit OTP"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl py-4 px-4 text-center text-2xl font-black tracking-[0.5em] focus:border-yellow-500 outline-none transition-colors"
                  />
                  <button
                    onClick={handleVerifyOtp}
                    disabled={loading || otp.length !== 6}
                    className="w-full bg-yellow-500 text-black py-4 rounded-2xl font-bold text-lg shadow-xl active:scale-95 transition-transform flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    {loading ? (
                      <div className="w-6 h-6 border-3 border-black border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        Verify & Login <CheckCircle2 size={20} />
                      </>
                    )}
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 rounded-2xl px-4 py-3 text-sm font-medium">
            {error}
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-gray-400 text-xs">
          <ShieldCheck size={14} />
          <span>Secure login protected by Score Wala</span>
        </div>
      </div>
    </div>
  );
};

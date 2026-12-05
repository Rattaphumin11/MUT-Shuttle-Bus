import React, { useState } from 'react';
import {
  Mail,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Send,
  Lock,
  Eye,
  EyeOff,
  User,
  Shield,
  CarFront,
  GraduationCap,
  Clock,
  Sparkles,
} from 'lucide-react';
import { LoginRole } from '../types';
import {
  findAccountByEmailOrUsername,
  updatePassword,
  getDatabase,
} from '../data/mockDatabase';

interface ForgotPasswordViewProps {
  initialRole?: LoginRole;
  onBackToLogin: (role?: LoginRole, username?: string, password?: string) => void;
}

export const ForgotPasswordView: React.FC<ForgotPasswordViewProps> = ({
  initialRole = 'user',
  onBackToLogin,
}) => {
  const [role, setRole] = useState<LoginRole>(initialRole);
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [step, setStep] = useState<'input_email' | 'verify_otp' | 'success'>('input_email');

  const [accountInfo, setAccountInfo] = useState<{
    name: string;
    email: string;
    username: string;
  } | null>(null);

  const [generatedOtp, setGeneratedOtp] = useState<string>('');
  const [otpInput, setOtpInput] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSimulatedEmail, setShowSimulatedEmail] = useState(false);

  const handleRoleChange = (newRole: LoginRole) => {
    setRole(newRole);
    setErrorMessage(null);
    setAccountInfo(null);
    setEmailOrUsername('');
  };

  const handleRequestReset = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!emailOrUsername.trim()) {
      setErrorMessage('กรุณากรอกอีเมลหรือ Username ที่ลงทะเบียนไว้');
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      setIsSubmitting(false);
      const searchRes = findAccountByEmailOrUsername(role, emailOrUsername);

      if (!searchRes.found || !searchRes.email || !searchRes.name || !searchRes.username) {
        setErrorMessage(
          searchRes.message || 'ไม่พบข้อมูลบัญชีหรืออีเมลที่ระบุในฐานข้อมูลสำหรับบทบาทนี้'
        );
        return;
      }

      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedOtp(otp);
      setAccountInfo({
        name: searchRes.name,
        email: searchRes.email,
        username: searchRes.username,
      });
      setShowSimulatedEmail(true);
      setStep('verify_otp');
    }, 450);
  };

  const handleCompleteReset = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (otpInput.trim() !== generatedOtp.trim()) {
      setErrorMessage('รหัสยืนยัน OTP จากอีเมลไม่ถูกต้อง');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMessage('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    if (!accountInfo) {
      setErrorMessage('เกิดข้อผิดพลาด ไม่พบข้อมูลบัญชี');
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      setIsSubmitting(false);
      const res = updatePassword(role, accountInfo.email, newPassword);
      if (res.success) {
        setStep('success');
      } else {
        setErrorMessage(res.message);
      }
    }, 400);
  };

  return (
    <div className="w-full max-w-lg mx-auto">
      <button
        onClick={() => onBackToLogin(role)}
        className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 mb-4 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>กลับไปหน้าเข้าสู่ระบบ</span>
      </button>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-100 p-6 sm:p-8">
        <div className="text-center pb-5 border-b border-slate-100">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 mb-3 border border-blue-100">
            <Mail className="w-6 h-6" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
            รีเซ็ตรหัสผ่านผ่านอีเมล
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {step === 'input_email' && 'กรอกอีเมลเพื่อรับรหัสยืนยันในการตั้งรหัสผ่านใหม่'}
            {step === 'verify_otp' && 'ตรวจสอบรหัสยืนยันจากอีเมลและกำหนดรหัสผ่านใหม่'}
            {step === 'success' && 'การรีเซ็ตรหัสผ่านของคุณเสร็จสมบูรณ์'}
          </p>
        </div>

        {errorMessage && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-500" />
            <div>
              <p className="font-semibold">ข้อผิดพลาด</p>
              <p className="text-rose-600 mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        {step === 'input_email' && (
          <form onSubmit={handleRequestReset} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                เลือกประเภทบัญชีที่ต้องการรีเซ็ต
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleRoleChange('user')}
                  className={`py-2 px-2 rounded-xl text-xs font-medium border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    role === 'user'
                      ? 'bg-blue-50 border-blue-400 text-blue-700 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>ผู้ใช้งาน</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleChange('driver')}
                  className={`py-2 px-2 rounded-xl text-xs font-medium border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    role === 'driver'
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-700 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <CarFront className="w-4 h-4" />
                  <span>คนขับรถ</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleChange('admin')}
                  className={`py-2 px-2 rounded-xl text-xs font-medium border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    role === 'admin'
                      ? 'bg-purple-50 border-purple-400 text-purple-700 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Shield className="w-4 h-4" />
                  <span>แอดมิน</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                อีเมลที่ลงทะเบียน (Registered Email) หรือ Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={emailOrUsername}
                  onChange={(e) => setEmailOrUsername(e.target.value)}
                  placeholder="เช่น student.mut@mut.ac.th หรือชื่อผู้ใช้"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 hover:bg-slate-50/80 focus:bg-white text-slate-800 text-sm rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-2 py-3 px-4 rounded-xl font-semibold text-sm bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>ส่งรหัสยืนยันไปยังอีเมล</span>
                </>
              )}
            </button>
          </form>
        )}

        {step === 'verify_otp' && accountInfo && (
          <div className="mt-5 space-y-5">
            {showSimulatedEmail && (
              <div className="p-4 rounded-xl border-2 border-blue-200 bg-blue-50/70 text-slate-800 shadow-sm relative overflow-hidden">
                <div className="flex items-center justify-between pb-2 border-b border-blue-200/80 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-blue-900">
                    <Mail className="w-4 h-4 text-blue-600" />
                    <span>กล่องจดหมายจำลอง (Simulated MUT Email Inbox)</span>
                  </div>
                  <span className="text-[11px] text-blue-600 bg-white px-2 py-0.5 rounded-full border border-blue-200 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> ส่งถึงคุณทันที
                  </span>
                </div>
                <div className="mt-2.5 text-xs space-y-1">
                  <p>
                    <span className="text-slate-500">ถึง:</span>{' '}
                    <strong className="text-slate-800">{accountInfo.name}</strong> ({accountInfo.email})
                  </p>
                  <p>
                    <span className="text-slate-500">เรื่อง:</span>{' '}
                    <span className="font-semibold text-slate-700">
                      [MUT Shuttle Bus] รหัสยืนยันเพื่อรีเซ็ตรหัสผ่านของคุณ
                    </span>
                  </p>
                </div>
                <div className="mt-3 p-3 bg-white rounded-lg border border-blue-200 text-center">
                  <p className="text-xs text-slate-500">รหัสยืนยัน OTP 6 หลักของคุณคือ:</p>
                  <div className="text-2xl font-bold font-mono tracking-widest text-blue-700 my-1">
                    {generatedOtp}
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtpInput(generatedOtp)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 underline mt-0.5 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" /> กรอกรหัสนี้ลงในช่องยืนยันอัตโนมัติ
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleCompleteReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  รหัสยืนยัน OTP จากอีเมล (6 หลัก)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="เช่น 123456"
                  className="w-full text-center tracking-widest font-mono text-lg font-bold py-2.5 bg-slate-50 focus:bg-white text-slate-800 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  รหัสผ่านใหม่ (New Password)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                    className="w-full pl-10 pr-11 py-2.5 bg-slate-50 focus:bg-white text-slate-800 text-sm rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ยืนยันรหัสผ่านใหม่อีกครั้ง (Confirm Password)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="พิมพ์รหัสผ่านใหม่อีกครั้ง"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 focus:bg-white text-slate-800 text-sm rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-3 px-4 rounded-xl font-semibold text-sm bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-md shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>บันทึกรหัสผ่านใหม่ลงฐานข้อมูล</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {step === 'success' && accountInfo && (
          <div className="mt-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">รีเซ็ตรหัสผ่านสำเร็จ!</h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-sm mx-auto">
                รหัสผ่านใหม่ของบัญชี{' '}
                <strong className="text-slate-800">{accountInfo.username}</strong> ({accountInfo.name})
                ได้รับการบันทึกและอัปเดตลงฐานข้อมูลเรียบร้อยแล้ว
              </p>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-left max-w-sm mx-auto space-y-1 font-mono">
              <p className="text-slate-500 font-sans font-medium text-[11px]">ข้อมูลสำหรับเข้าสู่ระบบ:</p>
              <p>
                <span className="text-slate-400">Username:</span>{' '}
                <strong className="text-slate-800">{accountInfo.username}</strong>
              </p>
              <p>
                <span className="text-slate-400">Password ใหม่:</span>{' '}
                <strong className="text-emerald-700">{newPassword}</strong>
              </p>
            </div>

            <button
              onClick={() => onBackToLogin(role, accountInfo.username, newPassword)}
              className="w-full py-3 px-4 rounded-xl font-semibold text-sm bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>ไปที่หน้าเข้าสู่ระบบด้วยรหัสผ่านใหม่ทันที</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

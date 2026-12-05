import React, { useState } from 'react';
import {
  UserPlus,
  User,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Phone,
} from 'lucide-react';
import { LoginRole, AuthSession } from '../types';
import {
  registerNewUser,
  authenticate,
  syncAuthenticatedSession,
} from '../data/mockDatabase';
import { api } from '../services/api';

interface RegisterFormProps {
  onBackToLogin: (role?: LoginRole, username?: string, password?: string) => void;
  onRegisterSuccess: (session: AuthSession) => void;
}

export const RegisterForm: React.FC<RegisterFormProps> = ({
  onBackToLogin,
  onRegisterSuccess,
}) => {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [email, setEmail] = useState('');
  const [tel, setTel] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successUser, setSuccessUser] = useState<{
    id: string;
    name: string;
    username: string;
    email: string;
    tel?: string;
  } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanName = name.trim();
    const cleanUser = username.trim();
    const cleanEmail = email.trim();
    const cleanTel = tel.trim();

    if (!cleanName) {
      setErrorMessage('กรุณาระบุชื่อ - นามสกุล');
      return;
    }

    if (!cleanUser) {
      setErrorMessage('กรุณาระบุ Username');
      return;
    }

    if (cleanUser.length < 3) {
      setErrorMessage('Username ต้องมีความยาวอย่างน้อย 3 ตัวอักษร');
      return;
    }

    if (!password) {
      setErrorMessage('กรุณาระบุรหัสผ่าน (Password)');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage('กรุณาระบุอีเมลที่ถูกต้อง (เช่น student@mut.ac.th)');
      return;
    }

    if (!cleanTel) {
      setErrorMessage('กรุณาระบุเบอร์โทรศัพท์');
      return;
    }

    const telDigits = cleanTel.replace(/\D/g, '');
    if (telDigits.length !== 10) {
      setErrorMessage(`เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น (ขณะนี้ระบุ ${telDigits.length} หลัก)`);
      return;
    }

    setIsSubmitting(true);

    (async () => {
      let oracleUser: { id: string; name: string; username: string; email: string; tel?: string } | null = null;
      try {
        const res = await api.register({
          name: cleanName,
          username: cleanUser,
          password,
          email: cleanEmail,
          tel: cleanTel,
        });

        if (res && res.success && res.user) {
          oracleUser = res.user;
        } else if (res && !res.success && !res.offline && res.message) {
          setIsSubmitting(false);
          setErrorMessage(res.message);
          return;
        }
      } catch (err) {
        console.warn('Backend API unavailable, saving to local store:', err);
      }

      const cleanPass = password.trim();
      const result = registerNewUser({
        name: cleanName,
        username: cleanUser,
        password: cleanPass,
        email: cleanEmail,
        tel: cleanTel,
        id: oracleUser?.id,
      });

      setIsSubmitting(false);

      if (result.success && result.user) {
        setSuccessUser({
          id: result.user.id,
          name: result.user.name,
          username: result.user.username,
          email: result.user.email,
          tel: result.user.tel,
        });
      } else if (oracleUser) {
        setSuccessUser({
          id: oracleUser.id,
          name: oracleUser.name,
          username: oracleUser.username,
          email: oracleUser.email,
          tel: oracleUser.tel,
        });
      } else {
        setErrorMessage(result.message);
      }
    })();
  };

  const handleInstantLogin = async () => {
    if (!successUser) return;
    const auth = authenticate('user', successUser.username, password);
    if (auth.success && auth.session) {
      onRegisterSuccess(auth.session);
      return;
    }

    try {
      const apiRes = await api.login({
        role: 'user',
        username: successUser.username,
        password,
      });
      if (apiRes && apiRes.success && apiRes.session) {
        syncAuthenticatedSession(apiRes.session);
        onRegisterSuccess(apiRes.session);
        return;
      }
    } catch {
      // ignore
    }

    onBackToLogin('user', successUser.username, password);
  };

  if (successUser) {
    return (
      <div className="w-full max-w-md mx-auto bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden animate-fadeIn my-6">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-6 text-white text-center">
          <div className="w-14 h-14 bg-white/20 backdrop-blur-md rounded-2xl mx-auto flex items-center justify-center mb-3">
            <CheckCircle2 className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-xl font-bold">ลงทะเบียนสำเร็จ!</h2>
          <p className="text-emerald-100 text-xs mt-1">
            บันทึกข้อมูลผู้ใช้งานลงสู่ฐานข้อมูลเรียบร้อยแล้ว
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs space-y-2.5">
            <div className="flex justify-between items-center pb-2 border-b border-slate-200">
              <span className="text-slate-500">รหัสผู้ใช้งานที่ได้รับ:</span>
              <span className="font-mono font-bold text-slate-800 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                {successUser.id}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">ชื่อ - นามสกุล:</span>
              <span className="font-semibold text-slate-800">{successUser.name}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Username:</span>
              <span className="font-mono font-bold text-blue-600">{successUser.username}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Email:</span>
              <span className="font-medium text-slate-700">{successUser.email}</span>
            </div>
            {successUser.tel && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">เบอร์โทรศัพท์:</span>
                <span className="font-mono font-medium text-slate-700">{successUser.tel}</span>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleInstantLogin}
              className="w-full py-3 px-4 rounded-xl font-semibold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>เข้าสู่ระบบและเริ่มใช้งานทันที</span>
            </button>

            <button
              type="button"
              onClick={() => onBackToLogin('user', successUser.username, password)}
              className="w-full py-2.5 px-4 rounded-xl font-medium text-xs sm:text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับสู่หน้าเข้าสู่ระบบ (Login)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg mx-auto my-4 sm:my-8 px-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 p-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
                <UserPlus className="w-6 h-6 text-white" />
              </div>
              <div>
                <span className="text-[11px] font-medium text-blue-200 tracking-wider uppercase">
                  MUT Shuttle Bus Registration
                </span>
                <h2 className="text-lg sm:text-xl font-bold tracking-tight">ลงทะเบียนผู้ใช้งาน</h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onBackToLogin('user')}
              className="inline-flex items-center gap-1.5 text-xs text-blue-100 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg border border-white/10 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>เข้าสู่ระบบ</span>
            </button>
          </div>
          <p className="text-xs text-blue-100 mt-2.5 leading-relaxed">
            กรอกข้อมูลเพื่อลงทะเบียนบัญชีผู้ใช้งานระบบรถรับส่งมหาวิทยาลัยเทคโนโลยีมหานคร
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mx-6 mt-6 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-fadeIn">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ชื่อ - นามสกุล <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น นายกิตติคุณ มหานคร"
                className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm bg-slate-50 focus:bg-white text-slate-800 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Username <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <BadgeCheck className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="เช่น student.mut หรือ kittikun"
                className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm bg-slate-50 focus:bg-white text-slate-800 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden font-mono"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="ขั้นต่ำ 6 ตัวอักษร"
                  className="w-full pl-9 pr-9 py-2.5 text-xs sm:text-sm bg-slate-50 focus:bg-white text-slate-800 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden font-mono"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ยืนยัน Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านซ้ำ"
                  className="w-full pl-9 pr-9 py-2.5 text-xs sm:text-sm bg-slate-50 focus:bg-white text-slate-800 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden font-mono"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="text-[11px] text-rose-500 mt-1">รหัสผ่านไม่ตรงกัน</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="เช่น student@mut.ac.th"
                  className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm bg-slate-50 focus:bg-white text-slate-800 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden font-mono"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  เบอร์โทรศัพท์ <span className="text-rose-500">*</span>
                </label>
                <span className={`text-[11px] font-mono ${tel.replace(/\D/g, '').length === 10 ? 'text-emerald-600 font-bold' : 'text-slate-400'}`}>
                  {tel.replace(/\D/g, '').length}/10
                </span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  value={tel}
                  maxLength={10}
                  onChange={(e) => setTel(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="เช่น 0812345678 (ตัวเลข 10 หลัก)"
                  className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm bg-slate-50 focus:bg-white text-slate-800 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden font-mono"
                  required
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-4 py-3 px-4 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2 shadow-md bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/25 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>ลงทะเบียนผู้ใช้งาน</span>
              </>
            )}
          </button>
        </form>

        <div className="px-6 sm:px-8 py-4 bg-slate-50 border-t border-slate-200 text-center text-xs">
          <button
            type="button"
            onClick={() => onBackToLogin('user')}
            className="text-slate-600 hover:text-blue-600 font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <span>มีบัญชีอยู่แล้ว? เข้าสู่ระบบ</span>
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  User,
  Shield,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  LogIn,
  CarFront,
  GraduationCap,
  UserPlus,
} from 'lucide-react';
import { LoginRole, AuthSession } from '../types';
import { authenticate, syncAuthenticatedSession } from '../data/mockDatabase';
import { api } from '../services/api';

interface LoginFormProps {
  initialRole?: LoginRole;
  initialUsername?: string;
  initialPassword?: string;
  onLoginSuccess: (session: AuthSession) => void;
  onForgotPassword: (role: LoginRole) => void;
  onNavigateToRegister: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  initialRole = 'user',
  initialUsername = '',
  initialPassword = '',
  onLoginSuccess,
  onForgotPassword,
  onNavigateToRegister,
}) => {
  const [selectedRole, setSelectedRole] = useState<LoginRole>(initialRole);
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState(initialPassword);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  React.useEffect(() => {
    if (initialRole) setSelectedRole(initialRole);
    if (initialUsername) setUsername(initialUsername);
    if (initialPassword) setPassword(initialPassword);
  }, [initialRole, initialUsername, initialPassword]);

  const handleRoleChange = (role: LoginRole) => {
    setSelectedRole(role);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (!cleanUser) {
      setErrorMessage('กรุณากรอก Username');
      return;
    }
    if (!cleanPass) {
      setErrorMessage('กรุณากรอก Password');
      return;
    }

    setIsLoading(true);

    const localResult = authenticate(selectedRole, cleanUser, cleanPass);
    if (localResult.success && localResult.session) {
      setIsLoading(false);
      onLoginSuccess(localResult.session);
      return;
    }

    try {
      const apiRes = await api.login({
        role: selectedRole,
        username: cleanUser,
        password: cleanPass,
      });

      if (apiRes && apiRes.success && apiRes.session) {
        syncAuthenticatedSession(apiRes.session);
        setIsLoading(false);
        onLoginSuccess(apiRes.session);
        return;
      }

      if (apiRes && !apiRes.success && !apiRes.offline && apiRes.message) {
        setIsLoading(false);
        setErrorMessage(apiRes.message);
        return;
      }
    } catch (err) {
      console.warn('Backend login check failed:', err);
    }

    setIsLoading(false);
    setErrorMessage(localResult.message || 'Username หรือ รหัสผ่านไม่ถูกต้อง');
  };

  const roleConfig = {
    user: {
      title: 'ผู้ใช้งานทั่วไป',
      sub: 'เข้าสู่ระบบเพื่อดูรอบรถและจองที่นั่งรถรับส่ง MUT',
      icon: GraduationCap,
      color: 'blue',
      activeTab: 'bg-blue-600 text-white shadow-sm',
      inactiveTab: 'text-slate-600 hover:text-slate-900 hover:bg-slate-100',
      borderAccent: 'border-blue-500 ring-blue-500/20',
      btnBg: 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/25',
    },
    driver: {
      title: 'พนักงานขับรถ',
      sub: 'เข้าสู่ระบบสำหรับคนขับรถเพื่อดูรอบวิ่งและตรวจสอบรายชื่อผู้โดยสาร',
      icon: CarFront,
      color: 'emerald',
      activeTab: 'bg-emerald-600 text-white shadow-sm',
      inactiveTab: 'text-slate-600 hover:text-slate-900 hover:bg-slate-100',
      borderAccent: 'border-emerald-500 ring-emerald-500/20',
      btnBg: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/25',
    },
    admin: {
      title: 'เจ้าหน้าที่ / ผู้ดูแลระบบ',
      sub: 'เข้าสู่ระบบสำหรับเจ้าหน้าที่และผู้ดูแลระบบ เพื่อจัดการงาน กำหนดสิทธิ์ และควบคุมระบบ',
      icon: Shield,
      color: 'purple',
      activeTab: 'bg-purple-600 text-white shadow-sm',
      inactiveTab: 'text-slate-600 hover:text-slate-900 hover:bg-slate-100',
      borderAccent: 'border-purple-500 ring-purple-500/20',
      btnBg: 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-500/25',
    },
  };

  const current = roleConfig[selectedRole];
  const CurrentIcon = current.icon;

  return (
    <div className="w-full max-w-lg mx-auto">
      {/* Role Selection Tabs */}
      <div className="bg-slate-100/90 p-1.5 rounded-2xl flex items-center gap-1 mb-6 border border-slate-200">
        <button
          type="button"
          onClick={() => handleRoleChange('user')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            selectedRole === 'user' ? roleConfig.user.activeTab : roleConfig.user.inactiveTab
          }`}
        >
          <GraduationCap className="w-4 h-4 shrink-0" />
          <span>ผู้ใช้งาน</span>
        </button>

        <button
          type="button"
          onClick={() => handleRoleChange('driver')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            selectedRole === 'driver' ? roleConfig.driver.activeTab : roleConfig.driver.inactiveTab
          }`}
        >
          <CarFront className="w-4 h-4 shrink-0" />
          <span>คนขับ</span>
        </button>

        <button
          type="button"
          onClick={() => handleRoleChange('admin')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            selectedRole === 'admin' ? roleConfig.admin.activeTab : roleConfig.admin.inactiveTab
          }`}
        >
          <Shield className="w-4 h-4 shrink-0" />
          <span>เจ้าหน้าที่ / แอดมิน</span>
        </button>
      </div>

      {/* Main Login Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-100 p-6 sm:p-8 relative">
        {/* Card Header */}
        <div className="text-center pb-6 border-b border-slate-100">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 mb-3 shadow-inner">
            <CurrentIcon
              className={`w-7 h-7 ${
                selectedRole === 'user'
                  ? 'text-blue-600'
                  : selectedRole === 'driver'
                  ? 'text-emerald-600'
                  : 'text-purple-600'
              }`}
            />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
            เข้าสู่ระบบ {current.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm mx-auto">
            {current.sub}
          </p>
        </div>

        {/* Error Notification */}
        {errorMessage && (
          <div className="mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2.5 animate-fadeIn">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-500" />
            <div>
              <p className="font-semibold">เข้าสู่ระบบไม่สำเร็จ</p>
              <p className="text-rose-600 mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* Username Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Username (ชื่อผู้ใช้)
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={
                  selectedRole === 'user'
                    ? 'เช่น student.mut'
                    : selectedRole === 'driver'
                    ? 'เช่น driver.wichai'
                    : 'เช่น admin'
                }
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 hover:bg-slate-50/80 focus:bg-white text-slate-800 text-sm rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono"
                autoComplete="username"
                required
              />
            </div>
          </div>

          {/* Password Input */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Password (รหัสผ่าน)
              </label>
              <button
                type="button"
                onClick={() => onForgotPassword(selectedRole)}
                className="text-xs text-blue-600 hover:text-blue-700 font-medium hover:underline focus:outline-hidden cursor-pointer"
              >
                ลืมรหัสผ่าน? รีเซ็ตผ่านอีเมล
              </button>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <KeyRound className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่านของคุณ"
                className="w-full pl-10 pr-11 py-2.5 bg-slate-50 hover:bg-slate-50/80 focus:bg-white text-slate-800 text-sm rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                title={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className={`w-full mt-2 py-3 px-4 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2 shadow-md disabled:opacity-50 cursor-pointer ${current.btnBg}`}
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>เข้าสู่ระบบ</span>
              </>
            )}
          </button>

          {/* Register New Account Link */}
          <div className="pt-2 text-center">
            <p className="text-xs text-slate-500">
              ยังไม่มีบัญชีสำหรับใช้งาน?{' '}
              <button
                type="button"
                onClick={onNavigateToRegister}
                className="font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer inline-flex items-center gap-1 ml-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>ลงทะเบียนสมาชิกใหม่ (Register)</span>
              </button>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};

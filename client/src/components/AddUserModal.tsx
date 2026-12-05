import React, { useState } from 'react';
import {
  X,
  UserPlus,
  Mail,
  Phone,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  AlertCircle,
  User as UserIcon,
} from 'lucide-react';
import { User } from '../types';
import { registerNewUser, saveDatabase } from '../data/mockDatabase';
import { api } from '../services/api';

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newUser: User, message: string) => void;
}

export const AddUserModal: React.FC<AddUserModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('password123');
  const [email, setEmail] = useState('');
  const [tel, setTel] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleGeneratePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(`pass${result}`);
    setShowPassword(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('กรุณาระบุชื่อ-นามสกุลของผู้ใช้งาน');
      return;
    }
    if (!username.trim()) {
      setErrorMsg('กรุณาระบุ Username');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('กรุณาระบุอีเมล');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('กรุณาระบุรหัสผ่าน');
      return;
    }

    const cleanTel = tel.trim();
    const telDigits = cleanTel.replace(/\D/g, '');
    if (!cleanTel || telDigits.length !== 10) {
      setErrorMsg(`เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น (ขณะนี้ระบุ ${telDigits.length} หลัก)`);
      return;
    }

    setIsSubmitting(true);

    (async () => {
      let oracleUser: { id: string; name: string; username: string; email: string; tel?: string } | null = null;
      try {
        const backendRes = await api.register({
          name: name.trim(),
          username: username.trim(),
          password: password.trim(),
          email: email.trim().toLowerCase(),
          tel: telDigits,
        });
        if (backendRes && backendRes.success === false && !backendRes.offline) {
          setIsSubmitting(false);
          setErrorMsg(backendRes.message || backendRes.error || 'ไม่สามารถบันทึกผู้ใช้งานลงฐานข้อมูลได้');
          return;
        }
        if (backendRes && backendRes.success && backendRes.user) {
          oracleUser = backendRes.user;
        }
      } catch (err) {
        console.warn('Backend API unavailable, saving to local store:', err);
      }

      const res = registerNewUser({
        name: name.trim(),
        username: username.trim(),
        email: email.trim().toLowerCase(),
        password: password.trim(),
        tel: telDigits,
        id: oracleUser?.id,
      });

      setIsSubmitting(false);

      if (res.success && res.user) {
        saveDatabase();
        onSuccess(res.user, res.message);
        onClose();
      } else {
        setErrorMsg(res.message);
      }
    })();
  };

  return (
    <div
      id="add-user-modal"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all animate-fadeIn">
        <div className="px-6 py-4 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 border-b border-blue-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                เพิ่มผู้ใช้งานใหม่เข้าสู่ระบบ (Users)
              </h3>
              <p className="text-xs text-slate-500">
                รหัสผู้ใช้งานจะถูกสร้างตามลำดับ (เช่น user0004) โดยอัตโนมัติ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200/50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              ชื่อ-นามสกุลผู้ใช้งาน <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <UserIcon className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น นายธนภัทร วงศ์เจริญ"
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-medium"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-600">
                  เบอร์โทรศัพท์ (Tel) <span className="text-rose-500">*</span>
                </label>
                <span className={`text-[10px] font-mono ${tel.replace(/\D/g, '').length === 10 ? 'text-emerald-600 font-bold' : 'text-slate-400'}`}>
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
                  placeholder="เช่น 0812345678 (10 หลัก)"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                อีเมล (Email) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@mut.ac.th"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
                  required
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                บัญชีเข้าสู่ระบบ (Login Credentials)
              </span>
              <button
                type="button"
                onClick={handleGeneratePassword}
                className="text-[11px] font-semibold text-blue-700 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>สุ่มรหัสผ่าน</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Username <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="เช่น thanaphat.w"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  รหัสผ่าน (Password) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 pr-9 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isSubmitting ? 'กำลังบันทึก...' : 'เพิ่มผู้ใช้งาน'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

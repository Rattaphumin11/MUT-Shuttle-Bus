import React, { useState } from 'react';
import {
  X,
  UserPlus,
  Building2,
  Briefcase,
  Mail,
  Phone,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  AlertCircle,
  User as UserIcon,
} from 'lucide-react';
import { Position, Department, Employee } from '../types';
import { registerNewEmployee } from '../data/mockDatabase';
import { api } from '../services/api';

interface AddEmployeeModalProps {
  isOpen: boolean;
  positions: Position[];
  departments: Department[];
  onClose: () => void;
  onSuccess: (newEmp: Employee, message: string) => void;
}

export const AddEmployeeModal: React.FC<AddEmployeeModalProps> = ({
  isOpen,
  positions,
  departments,
  onClose,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [tel, setTel] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('password123');
  const [positionId, setPositionId] = useState(positions[1]?.id || 'POS02');
  const [departmentId, setDepartmentId] = useState(departments[1]?.id || 'DEP02');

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
    setPassword(`mut${result}`);
    setShowPassword(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('กรุณาระบุชื่อ-นามสกุลของพนักงาน');
      return;
    }
    const telDigits = tel.replace(/\D/g, '');
    if (!tel.trim()) {
      setErrorMsg('กรุณาระบุเบอร์โทรศัพท์');
      return;
    }
    if (telDigits.length !== 10) {
      setErrorMsg(`เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น (ขณะนี้ระบุ ${telDigits.length} หลัก)`);
      return;
    }
    if (!email.trim()) {
      setErrorMsg('กรุณาระบุอีเมล');
      return;
    }
    if (!username.trim()) {
      setErrorMsg('กรุณาระบุ Username');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('กรุณาระบุรหัสผ่าน');
      return;
    }

    setIsSubmitting(true);

    (async () => {
      let oracleEmp: Employee | null = null;
      try {
        const backendRes = await api.createEmployee({
          name: name.trim(),
          tel: telDigits,
          email: email.trim().toLowerCase(),
          username: username.trim(),
          password: password.trim(),
          position_id: positionId,
          department_id: departmentId,
        });
        if (backendRes && backendRes.success === false && !backendRes.offline) {
          setIsSubmitting(false);
          setErrorMsg(backendRes.message || backendRes.error || 'ไม่สามารถบันทึกข้อมูลพนักงานลงฐานข้อมูลได้');
          return;
        }
        if (backendRes && backendRes.success && backendRes.employee) {
          oracleEmp = backendRes.employee;
        }
      } catch (err) {
        console.warn('Backend API unavailable, saving to local store:', err);
      }

      const res = registerNewEmployee({
        name: name.trim(),
        tel: telDigits,
        email: email.trim().toLowerCase(),
        username: username.trim(),
        password: password.trim(),
        position_id: positionId,
        department_id: departmentId,
        id: oracleEmp?.id,
      });

      setIsSubmitting(false);

      const targetEmp = oracleEmp || res.employee;
      if (targetEmp) {
        onSuccess(targetEmp, res.message || 'เพิ่มพนักงานและบันทึกเข้าสู่ระบบเรียบร้อยแล้ว');
        onClose();
      } else {
        setErrorMsg(res.message || 'ไม่สามารถเพิ่มพนักงานได้ กรุณาลองใหม่อีกครั้ง');
      }
    })();
  };

  return (
    <div
      id="add-employee-modal"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all animate-fadeIn">
        <div className="px-6 py-4 bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 border-b border-purple-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-md shadow-purple-600/20">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                เพิ่มพนักงานใหม่เข้าสู่ระบบ
              </h3>
              <p className="text-xs text-slate-500">
                รหัสพนักงานจะถูกสร้างตามลำดับ (เช่น EMP005) โดยอัตโนมัติ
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
              ชื่อ-นามสกุลพนักงาน <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <UserIcon className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น นายวีระ นำโชค"
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-medium"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ตำแหน่งงาน (Position) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Briefcase className="w-4 h-4" />
                </div>
                <select
                  value={positionId}
                  onChange={(e) => setPositionId(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-medium"
                  required
                >
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                แผนก / ฝ่าย (Department) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Building2 className="w-4 h-4" />
                </div>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-medium"
                  required
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.id})
                    </option>
                  ))}
                </select>
              </div>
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
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-mono"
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
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-mono"
                  required
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-purple-600" />
                บัญชีเข้าสู่ระบบ (Login Credentials)
              </span>
              <button
                type="button"
                onClick={handleGeneratePassword}
                className="text-[11px] font-semibold text-purple-700 hover:text-purple-800 flex items-center gap-1 cursor-pointer"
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
                  placeholder="เช่น driver.weera"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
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
                    className="w-full px-3 pr-9 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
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
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-md shadow-purple-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isSubmitting ? 'กำลังบันทึก...' : 'เพิ่มพนักงาน'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

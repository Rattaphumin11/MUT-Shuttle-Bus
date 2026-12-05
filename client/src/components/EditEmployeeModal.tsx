import React, { useState, useEffect } from 'react';
import {
  X,
  Building2,
  Briefcase,
  Mail,
  Phone,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  AlertCircle,
  Save,
  Shield,
  CarFront,
  GraduationCap,
  ArrowRightLeft,
  User as UserIcon,
} from 'lucide-react';
import { Employee, Position, Department, User } from '../types';
import { updateEmployee, convertEmployeeToUser } from '../data/mockDatabase';
import { api } from '../services/api';

interface EditEmployeeModalProps {
  isOpen: boolean;
  employee: Employee | null;
  positions: Position[];
  departments: Department[];
  onClose: () => void;
  onSuccess: (updated: Employee, message: string) => void;
  onConvertedToUser?: (convertedUser: User, message: string) => void;
}

export const EditEmployeeModal: React.FC<EditEmployeeModalProps> = ({
  isOpen,
  employee,
  positions,
  departments,
  onClose,
  onSuccess,
  onConvertedToUser,
}) => {
  const [name, setName] = useState('');
  const [tel, setTel] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [positionId, setPositionId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [targetRoleType, setTargetRoleType] = useState<'admin' | 'driver' | 'user'>('admin');

  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (employee) {
      setName(employee.name);
      setTel(employee.tel);
      setEmail(employee.email);
      setUsername(employee.username);
      setPassword(employee.password);
      setPositionId(employee.position_id);
      setDepartmentId(employee.department_id);
      setErrorMsg(null);
      setShowPassword(false);

      if (employee.position_id === 'POS02') {
        setTargetRoleType('driver');
      } else {
        setTargetRoleType('admin');
      }
    }
  }, [employee, isOpen]);

  if (!isOpen || !employee) return null;

  const handleRoleTypeSelect = (type: 'admin' | 'driver' | 'user') => {
    setTargetRoleType(type);
    setErrorMsg(null);
    if (type === 'admin') {
      const adminPos = positions.find((p) => p.name.includes('ผู้ดูแลระบบ') || p.id === 'POS01');
      setPositionId(adminPos?.id || 'POS01');
      const itDept = departments.find((d) => d.id === 'DEP01' || d.name.includes('IT'));
      setDepartmentId(itDept?.id || 'DEP01');
    } else if (type === 'driver') {
      const driverPos = positions.find((p) => p.name.includes('พนักงานขับรถ') || p.id === 'POS02');
      setPositionId(driverPos?.id || 'POS02');
      const transDept = departments.find((d) => d.id === 'DEP02' || d.name.includes('ขนส่ง'));
      setDepartmentId(transDept?.id || 'DEP02');
    }
  };

  const handleGeneratePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(`mut${result}`);
    setShowPassword(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('กรุณาระบุชื่อ-นามสกุลของพนักงาน');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('กรุณาระบุอีเมล');
      return;
    }
    if (!username.trim()) {
      setErrorMsg('กรุณาระบุ Username สำหรับเข้าสู่ระบบ');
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

    if (targetRoleType === 'user') {
      setIsSubmitting(true);
      const userPayload = {
        empId: employee.id,
        name: name.trim(),
        tel: telDigits,
        email: email.trim().toLowerCase(),
        username: username.trim(),
        password: password.trim(),
      };

      const backendConv = await api.convertEmployeeToUser(userPayload);
      if (backendConv && backendConv.success === false && !backendConv.offline) {
        setIsSubmitting(false);
        setErrorMsg(backendConv.message || backendConv.error || 'ไม่สามารถเปลี่ยนสถานะพนักงานเป็นผู้ใช้งานในฐานข้อมูลได้');
        return;
      }

      const res = convertEmployeeToUser(employee.id, userPayload);
      setIsSubmitting(false);

      if (res.success && res.user) {
        if (onConvertedToUser) {
          onConvertedToUser(backendConv?.user || res.user, backendConv?.message || res.message);
        }
        onClose();
      } else {
        setErrorMsg(res.message);
      }
      return;
    }

    if (!tel.trim()) {
      setErrorMsg('กรุณาระบุเบอร์โทรศัพท์');
      return;
    }
    if (telDigits.length !== 10) {
      setErrorMsg(`เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น (ขณะนี้ระบุ ${telDigits.length} หลัก)`);
      return;
    }
    if (!positionId) {
      setErrorMsg('กรุณาเลือกตำแหน่งของพนักงาน');
      return;
    }
    if (!departmentId) {
      setErrorMsg('กรุณาเลือกแผนกของพนักงาน');
      return;
    }

    setIsSubmitting(true);
    const empPayload = {
      name: name.trim(),
      tel: telDigits,
      email: email.trim().toLowerCase(),
      username: username.trim(),
      password: password.trim(),
      position_id: positionId,
      department_id: departmentId,
    };

    const backendUpd = await api.updateEmployee(employee.id, empPayload);
    if (backendUpd && backendUpd.success === false && !backendUpd.offline) {
      setIsSubmitting(false);
      setErrorMsg(backendUpd.message || backendUpd.error || 'ไม่สามารถบันทึกการแก้ไขพนักงานลงฐานข้อมูลได้');
      return;
    }

    const res = updateEmployee(employee.id, empPayload);
    setIsSubmitting(false);

    if (res.success && res.employee) {
      onSuccess(res.employee, res.message);
      onClose();
    } else {
      setErrorMsg(res.message);
    }
  };

  return (
    <div
      id="edit-employee-modal"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all animate-fadeIn my-6">
        <div className={`px-6 py-4 border-b flex items-center justify-between ${
          targetRoleType === 'driver'
            ? 'bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border-emerald-100'
            : targetRoleType === 'admin'
            ? 'bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 border-purple-100'
            : 'bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 border-blue-100'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shadow-md ${
              targetRoleType === 'driver'
                ? 'bg-emerald-600 shadow-emerald-600/20'
                : targetRoleType === 'admin'
                ? 'bg-purple-600 shadow-purple-600/20'
                : 'bg-blue-600 shadow-blue-600/20'
            }`}>
              {targetRoleType === 'driver' ? (
                <CarFront className="w-5 h-5" />
              ) : targetRoleType === 'admin' ? (
                <Shield className="w-5 h-5" />
              ) : (
                <GraduationCap className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-800">
                  {targetRoleType === 'driver'
                    ? 'แก้ไขข้อมูลพนักงานขับรถ (Driver)'
                    : targetRoleType === 'admin'
                    ? 'แก้ไขข้อมูลผู้ดูแลระบบ (Admin)'
                    : 'เปลี่ยนสถานะเป็นผู้ใช้งานทั่วไป (User)'}
                </h3>
                <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-bold">
                  {employee.id}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                อัปเดตข้อมูลส่วนตัว บทบาท ตำแหน่ง แผนก และสิทธิ์การใช้งาน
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <ArrowRightLeft className="w-3.5 h-3.5 text-blue-600" />
                <span>สลับบทบาท / สิทธิ์การเข้าถึง (Role Switch)</span>
              </label>
              <span className="text-[11px] text-slate-500">เปลี่ยนบทบาทได้ตามต้องการ</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleRoleTypeSelect('admin')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  targetRoleType === 'admin'
                    ? 'bg-purple-50 border-purple-500 ring-2 ring-purple-500/20 text-purple-950 font-bold shadow-xs'
                    : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-purple-600" />
                    <span className="text-xs">ผู้ดูแลระบบ (Admin)</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 font-normal">จัดการระบบและสิทธิ์ RBAC</p>
              </button>

              <button
                type="button"
                onClick={() => handleRoleTypeSelect('driver')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  targetRoleType === 'driver'
                    ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20 text-emerald-950 font-bold shadow-xs'
                    : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <CarFront className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs">คนขับรถ (Driver)</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 font-normal">ปฏิบัติหน้าที่ขับและสแกนตั๋ว</p>
              </button>

              <button
                type="button"
                onClick={() => handleRoleTypeSelect('user')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  targetRoleType === 'user'
                    ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-500/20 text-blue-950 font-bold shadow-xs'
                    : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-blue-600" />
                    <span className="text-xs">ผู้ใช้ทั่วไป (User)</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 font-normal">ลดระดับเป็นผู้โดยสารทั่วไป</p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                รหัสพนักงาน (ID)
              </label>
              <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-700 select-all">
                {employee.id}
              </div>
              <span className="text-[10px] text-slate-400">Primary Key (PK)</span>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อ-นามสกุล <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <UserIcon className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="เช่น นายสมชาย ใจดี"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-medium"
                  required
                />
              </div>
            </div>
          </div>

          {targetRoleType !== 'user' && (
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
                    onChange={(e) => {
                      setPositionId(e.target.value);
                      if (e.target.value === 'POS02') setTargetRoleType('driver');
                      else if (e.target.value === 'POS01') setTargetRoleType('admin');
                    }}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-medium"
                    required
                  >
                    <option value="">-- เลือกตำแหน่ง --</option>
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
                    <option value="">-- เลือกแผนก --</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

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
                  placeholder="เช่น somchai@mut.ac.th"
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
                <span>สุ่มรหัสผ่านใหม่</span>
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
                  placeholder="เช่น driver.somchai"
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
                    placeholder="รหัสผ่านใหม่"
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
              className={`inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50 ${
                targetRoleType === 'driver'
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                  : targetRoleType === 'admin'
                  ? 'bg-purple-600 hover:bg-purple-700 shadow-purple-600/20'
                  : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'กำลังบันทึก...'
                  : targetRoleType === 'driver'
                  ? 'บันทึกบทบาทคนขับรถ'
                  : targetRoleType === 'admin'
                  ? 'บันทึกบทบาทผู้ดูแลระบบ'
                  : 'บันทึกและเปลี่ยนเป็นผู้ใช้ทั่วไป'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

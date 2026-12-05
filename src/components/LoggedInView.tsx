import React from 'react';
import {
  AuthSession,
  LoginRole,
} from '../types';
import {
  User,
  Shield,
  CarFront,
  GraduationCap,
  LogOut,
  Building2,
  Briefcase,
  Phone,
  Mail,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  ArrowRight,
  Database,
  Layers,
} from 'lucide-react';
import { getDatabase } from '../data/mockDatabase';

interface LoggedInViewProps {
  session: AuthSession;
  onLogout: () => void;
}

export const LoggedInView: React.FC<LoggedInViewProps> = ({
  session,
  onLogout,
}) => {
  const db = getDatabase();
  const { role, user, employee, position, department, permissions } = session;

  const displayName = user?.name || employee?.name || 'ผู้ใช้งาน';
  const displayUsername = user?.username || employee?.username || '-';
  const displayEmail = user?.email || employee?.email || '-';
  const displayId = user?.id || employee?.id || '-';
  const displayTel = employee?.tel;

  const roleMetaMap = {
    user: {
      title: 'ผู้ใช้งานทั่วไป',
      badge: 'User / Passenger',
      badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
      icon: GraduationCap,
      color: 'blue',
      sourceTable: 'ตาราง `ผู้ใช้งาน` (Users)',
      description: 'สิทธิ์สำหรับการจองที่นั่งรถรับส่ง ดูประวัติการเดินทาง และแสดงตั๋วโดยสาร (E-Ticket)',
    },
    driver: {
      title: 'พนักงานขับรถ',
      badge: 'Driver Operator',
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      icon: CarFront,
      color: 'emerald',
      sourceTable: 'ตาราง `พนักงาน` (Employees) FK ตำแหน่ง: พนักงานขับรถ',
      description: 'สิทธิ์สำหรับดูตารางเดินรถประจำวัน เริ่มงาน ตรวจสอบรายชื่อผู้โดยสาร และปิดงานประจำรอบ',
    },
    admin: {
      title: position?.name || 'เจ้าหน้าที่ / ผู้ดูแลระบบ',
      badge: position?.name || 'Staff / Administrator',
      badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
      icon: Shield,
      color: 'purple',
      sourceTable: 'ตาราง `พนักงาน` (Employees) FK ตำแหน่ง: ' + (position?.name || 'เจ้าหน้าที่'),
      description: 'สิทธิ์ในการจัดการพนักงาน, กำหนดสิทธิ์แบบ Dynamic (Master.2), จัดเส้นทางและรอบรถ',
    },
  };

  const roleMeta = (role && (role in roleMetaMap)) ? roleMetaMap[role as keyof typeof roleMetaMap] : roleMetaMap.admin;

  const RoleIcon = roleMeta.icon;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-600/20">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-200/60 text-emerald-800">
                เข้าสู่ระบบสำเร็จ
              </span>
              <span className="text-xs text-slate-500 font-mono">หน้าแรก (Login & Security System)</span>
            </div>
            <h2 className="text-lg font-bold text-slate-800 mt-0.5">
              ยินดีต้อนรับคุณ {displayName}
            </h2>
            <p className="text-xs text-slate-600">
              สถานะ: เข้าสู่ระบบในบทบาท{' '}
              <strong className="text-slate-800">{roleMeta.title}</strong>
            </p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-rose-700 bg-white hover:bg-rose-50 border border-rose-200 rounded-xl transition-all shadow-xs cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>ออกจากระบบ</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-100 overflow-hidden">
        <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
              <RoleIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-800 text-base">{displayName}</h3>
                <span className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${roleMeta.badgeColor}`}>
                  {roleMeta.badge}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono">Username: {displayUsername}</p>
            </div>
          </div>

          <span className="hidden sm:inline-block text-xs font-mono px-2.5 py-1 rounded bg-slate-200/70 text-slate-700">
            ID: {displayId}
          </span>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                ข้อมูลฟิลด์ในฐานข้อมูล ({roleMeta.sourceTable})
              </h4>
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2.5 text-xs font-mono">
                <div className="flex justify-between items-center pb-1.5 border-b border-slate-200/60">
                  <span className="text-slate-500 font-sans">รหัส (ID):</span>
                  <span className="font-bold text-slate-800">{displayId}</span>
                </div>
                <div className="flex justify-between items-center pb-1.5 border-b border-slate-200/60">
                  <span className="text-slate-500 font-sans">ชื่อ (Name):</span>
                  <span className="font-semibold text-slate-800 font-sans">{displayName}</span>
                </div>
                <div className="flex justify-between items-center pb-1.5 border-b border-slate-200/60">
                  <span className="text-slate-500 font-sans">Username:</span>
                  <span className="text-blue-600 font-bold">{displayUsername}</span>
                </div>
                <div className="flex justify-between items-center pb-1.5 border-b border-slate-200/60">
                  <span className="text-slate-500 font-sans">Email:</span>
                  <span className="text-slate-700">{displayEmail}</span>
                </div>

                {displayTel && (
                  <div className="flex justify-between items-center pb-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500 font-sans">เบอร์โทร (Tel):</span>
                    <span className="text-slate-700">{displayTel}</span>
                  </div>
                )}

                {position && (
                  <div className="flex justify-between items-center pb-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500 font-sans">ตำแหน่ง (Position):</span>
                    <span className="font-semibold text-purple-700 font-sans">{position.name}</span>
                  </div>
                )}

                {department && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-sans">แผนก (Department):</span>
                    <span className="font-semibold text-indigo-700 font-sans">{department.name}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                การตรวจสอบสิทธิ์การเข้าถึงหน้าจอ (Master.2 & Master.3)
              </h4>

              {role === 'user' ? (
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 text-xs space-y-2">
                  <p className="font-semibold text-blue-900">
                    สิทธิ์ระดับผู้ใช้งานทั่วไป (นักศึกษา / บุคลากร ม.เทคโนโลยีมหานคร)
                  </p>
                  <p className="text-slate-600 font-sans leading-relaxed">
                    สามารถเข้าถึงระบบการจองรถรับส่ง (Passenger Booking), ค้นหารอบรถ และยกเลิกการจองตามเงื่อนไขที่กำหนด
                  </p>
                  <div className="pt-2 border-t border-blue-200 flex items-center gap-2 text-blue-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>พร้อมใช้งานระบบจองรถและตั๋วโดยสาร</span>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2 max-h-56 overflow-y-auto">
                  {db.screens.map((screen) => {
                    const posId = employee?.position_id || position?.id;
                    const dbPerm = posId ? db.permissions?.find((p) => p.position_id === posId && p.screen_code === screen.code) : null;
                    const perm = dbPerm || permissions?.find((p) => p.screen_code === screen.code);
                    const canView = perm?.can_view ?? false;
                    const canEdit = perm?.can_edit ?? false;

                    return (
                      <div
                        key={screen.code}
                        className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 text-xs"
                      >
                        <div>
                          <span className="font-mono text-slate-400 mr-1.5">{screen.code}:</span>
                          <span className="font-medium text-slate-700">{screen.name}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-0.5 ${
                              canView
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-400 border border-slate-200'
                            }`}
                          >
                            {canView ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                            ดู
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-0.5 ${
                              canEdit
                                ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                : 'bg-slate-100 text-slate-400 border border-slate-200'
                            }`}
                          >
                            {canEdit ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                            แก้ไข
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

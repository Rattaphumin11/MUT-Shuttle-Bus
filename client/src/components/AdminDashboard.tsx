import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Shield,
  Users,
  UserCheck,
  Building2,
  Briefcase,
  Search,
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Phone,
  Mail,
  GraduationCap,
  Bus,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  LogOut,
  ShieldCheck,
  Lock,
  Route as RouteIcon,
} from 'lucide-react';
import {
  Employee,
  User,
  AuthSession,
} from '../types';
import { RouteManagement } from './RouteManagement';
import {
  getDatabase,
  reloadDatabaseFromStorage,
  pullDatabaseFromSql,
  deleteEmployee,
  deleteUser,
  setUsers,
  setEmployees,
  getUserBookingCount,
  getEmployeeTripCount,
  canViewScreen,
  canEditScreen,
} from '../data/mockDatabase';
import { api } from '../services/api';
import { EditEmployeeModal } from './EditEmployeeModal';
import { EditUserModal } from './EditUserModal';
import { DynamicRbacManager } from './DynamicRbacManager';
import { AddEmployeeModal } from './AddEmployeeModal';
import { AddUserModal } from './AddUserModal';

interface AdminDashboardProps {
  employee: Employee;
  session: AuthSession;
  onLogout: () => void;
  onUpdateSession?: (updatedEmp: Employee) => void;
  initialTab?: 'employees' | 'users' | 'permissions' | 'routes';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  employee: currentAdmin,
  session,
  onLogout,
  onUpdateSession,
  initialTab = 'employees',
}) => {
  const [dbState, setDbState] = useState(() => getDatabase());

  // Tabs supported in Admin: employees (SCR01), users (SCR02), permissions (SCR03), routes (SCR07)
  const resolveInitialTab = (tab: string): 'employees' | 'users' | 'permissions' | 'routes' => {
    if (tab === 'SCR01' || tab === 'employees') return 'employees';
    if (tab === 'SCR02' || tab === 'users') return 'users';
    if (tab === 'SCR03' || tab === 'permissions') return 'permissions';
    if (tab === 'SCR07' || tab === 'routes') return 'routes';
    return 'employees';
  };

  const [activeTab, setActiveTab] = useState<'employees' | 'users' | 'permissions' | 'routes'>(() => resolveInitialTab(initialTab));

  // Search & filters for SCR01 (Employees)
  const [empSearch, setEmpSearch] = useState('');
  const [posFilter, setPosFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');

  // Search for SCR02 (Users)
  const [userSearch, setUserSearch] = useState('');

  // Modals
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editingUserRole, setEditingUserRole] = useState<'user' | 'driver' | 'admin'>('user');
  const [isAddEmpOpen, setIsAddEmpOpen] = useState(false);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: 'employee' | 'user';
    id: string;
    name: string;
  } | null>(null);

  const [visibleEmpPasswords, setVisibleEmpPasswords] = useState<Record<string, boolean>>({});
  const [visibleUserPasswords, setVisibleUserPasswords] = useState<Record<string, boolean>>({});

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3500);
  };

  const refreshData = async () => {
    try {
      const pulled = await pullDatabaseFromSql();
      if (!pulled) {
        const [empRes, userRes] = await Promise.allSettled([
          api.getEmployees(),
          api.getUsers(),
        ]);

        const empList: Employee[] | null =
          empRes.status === 'fulfilled' && Array.isArray(empRes.value)
            ? empRes.value
            : null;

        const userList: User[] | null =
          userRes.status === 'fulfilled' && Array.isArray(userRes.value)
            ? userRes.value
            : null;

        if (empList) {
          const validBackendEmps = empList
            .filter((e) => e && e.id && e.username)
            .map((e) => ({ ...e, tel: e.tel ? String(e.tel).replace(/\D/g, '') : '' }));
          setEmployees(validBackendEmps, true);
        }

        if (userList) {
          const currentDb = getDatabase();
          const empUsers = new Set(currentDb.employees.map((e) => e.username.trim().toLowerCase()));
          const empEmails = new Set(currentDb.employees.map((e) => e.email.trim().toLowerCase()));
          const validBackendUsers = userList.filter(
            (u) =>
              u &&
              u.id &&
              u.username &&
              !empUsers.has(u.username.trim().toLowerCase()) &&
              !empEmails.has(u.email.trim().toLowerCase())
          );
          setUsers(validBackendUsers, true);
        }
      }
    } catch (err) {
      console.warn('Backend sync warning:', err);
    }

    const latestDb = reloadDatabaseFromStorage();
    setDbState({ ...latestDb });
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshData();
      showToast('รีเฟรชและซิงค์ข้อมูลกับฐานข้อมูล SQL ล่าสุดเรียบร้อยแล้ว', 'success');
    } catch {
      showToast('เกิดข้อผิดพลาดในการรีเฟรชข้อมูล', 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    refreshData();
    const handleStorageChange = () => {
      const latest = reloadDatabaseFromStorage();
      setDbState({ ...latest });
    };
    const handleDbUpdated = () => {
      const latest = getDatabase();
      setDbState({ ...latest });
    };
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('mut_db_updated', handleDbUpdated);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('mut_db_updated', handleDbUpdated);
    };
  }, []);

  // Permission checks for Admin screens (SCR01, SCR02, SCR03, SCR07)
  const isEmpViewAllowed = useMemo(() => canViewScreen(currentAdmin.position_id, 'SCR01'), [currentAdmin.position_id, dbState.permissions]);
  const isEmpEditAllowed = useMemo(() => canEditScreen(currentAdmin.position_id, 'SCR01'), [currentAdmin.position_id, dbState.permissions]);

  const isUserViewAllowed = useMemo(() => canViewScreen(currentAdmin.position_id, 'SCR02'), [currentAdmin.position_id, dbState.permissions]);
  const isUserEditAllowed = useMemo(() => canEditScreen(currentAdmin.position_id, 'SCR02'), [currentAdmin.position_id, dbState.permissions]);

  const isPermViewAllowed = useMemo(() => canViewScreen(currentAdmin.position_id, 'SCR03'), [currentAdmin.position_id, dbState.permissions]);
  const isPermEditAllowed = useMemo(() => canEditScreen(currentAdmin.position_id, 'SCR03'), [currentAdmin.position_id, dbState.permissions]);

  const isRouteViewAllowed = useMemo(() => canViewScreen(currentAdmin.position_id, 'SCR07'), [currentAdmin.position_id, dbState.permissions]);
  const isRouteEditAllowed = useMemo(() => canEditScreen(currentAdmin.position_id, 'SCR07'), [currentAdmin.position_id, dbState.permissions]);

  // Fallback if current tab is not allowed
  useEffect(() => {
    if (activeTab === 'employees' && !isEmpViewAllowed) {
      if (isUserViewAllowed) setActiveTab('users');
      else if (isPermViewAllowed) setActiveTab('permissions');
      else if (isRouteViewAllowed) setActiveTab('routes');
    } else if (activeTab === 'users' && !isUserViewAllowed) {
      if (isEmpViewAllowed) setActiveTab('employees');
      else if (isPermViewAllowed) setActiveTab('permissions');
      else if (isRouteViewAllowed) setActiveTab('routes');
    } else if (activeTab === 'permissions' && !isPermViewAllowed) {
      if (isEmpViewAllowed) setActiveTab('employees');
      else if (isUserViewAllowed) setActiveTab('users');
      else if (isRouteViewAllowed) setActiveTab('routes');
    } else if (activeTab === 'routes' && !isRouteViewAllowed) {
      if (isEmpViewAllowed) setActiveTab('employees');
      else if (isUserViewAllowed) setActiveTab('users');
      else if (isPermViewAllowed) setActiveTab('permissions');
    }
  }, [activeTab, isEmpViewAllowed, isUserViewAllowed, isPermViewAllowed, isRouteViewAllowed]);

  const toggleEmpPassword = (id: string) => {
    setVisibleEmpPasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleUserPassword = (id: string) => {
    setVisibleUserPasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredEmployees = useMemo(() => {
    return dbState.employees.filter((emp) => {
      const matchPos = posFilter === 'ALL' || emp.position_id === posFilter;
      const matchDept = deptFilter === 'ALL' || emp.department_id === deptFilter;
      const q = empSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        emp.id.toLowerCase().includes(q) ||
        emp.name.toLowerCase().includes(q) ||
        emp.username.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.tel.includes(q);

      return matchPos && matchDept && matchSearch;
    });
  }, [dbState.employees, empSearch, posFilter, deptFilter]);

  const filteredUsers = useMemo(() => {
    return dbState.users.filter((u) => {
      const q = userSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        u.id.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.tel && u.tel.includes(q));

      return matchSearch;
    });
  }, [dbState.users, userSearch]);

  const executeDelete = async () => {
    if (!deleteConfirm) return;

    const targetId = deleteConfirm.id;
    const targetType = deleteConfirm.type;

    if (targetType === 'employee' && !isEmpEditAllowed) {
      showToast('คุณไม่มีสิทธิ์ลบข้อมูลพนักงาน (สิทธิ์อ่านอย่างเดียว)', 'error');
      setDeleteConfirm(null);
      return;
    }
    if (targetType === 'user' && !isUserEditAllowed) {
      showToast('คุณไม่มีสิทธิ์ลบข้อมูลผู้ใช้งาน (สิทธิ์อ่านอย่างเดียว)', 'error');
      setDeleteConfirm(null);
      return;
    }

    setDeleteConfirm(null);

    if (targetType === 'employee') {
      try {
        const delBackend = await api.deleteEmployee(targetId);
        if (delBackend && delBackend.success === false && !delBackend.offline) {
          showToast(delBackend.message || delBackend.error || 'ไม่สามารถลบพนักงานจากฐานข้อมูลได้', 'error');
          await refreshData();
          return;
        }
      } catch (err) {
        console.warn('Oracle delete employee warning:', err);
      }

      const res = deleteEmployee(targetId);
      if (res.success) {
        showToast(res.message, 'success');
      } else {
        showToast(res.message, 'error');
      }

      await refreshData();
    } else {
      try {
        const delBackend = await api.deleteUser(targetId);
        if (delBackend && delBackend.success === false && !delBackend.offline) {
          showToast(delBackend.message || delBackend.error || 'ไม่สามารถลบผู้ใช้งานจากฐานข้อมูลได้', 'error');
          await refreshData();
          return;
        }
      } catch (err) {
        console.warn('Oracle delete user warning:', err);
      }

      const res = deleteUser(targetId);
      if (res.success) {
        showToast(res.message, 'success');
      } else {
        showToast(res.message, 'error');
      }

      await refreshData();
    }
  };

  const driverCount = dbState.employees.filter((e) => e.position_id === 'POS02').length;
  const adminCount = dbState.employees.filter((e) => e.position_id === 'POS01').length;
  const staffCount = dbState.employees.filter((e) => e.position_id !== 'POS01' && e.position_id !== 'POS02').length;

  return (
    <div className="min-h-screen bg-slate-50/70 pb-16 font-sans">
      {toast && (
        <div className="fixed top-5 right-5 z-50 animate-fadeIn">
          <div
            className={`px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-semibold ${
              toast.type === 'success'
                ? 'bg-emerald-600 text-white shadow-emerald-600/20'
                : 'bg-rose-600 text-white shadow-rose-600/20'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 text-white shadow-lg border-b border-indigo-900/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-purple-900/40 border border-purple-400/30">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                    ระบบจัดการฐานข้อมูลผู้ดูแลระบบ (Admin Master Console)
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/30 text-purple-200 border border-purple-400/30">
                    {currentAdmin.position_id} • {dbState.positions.find((p) => p.id === currentAdmin.position_id)?.name || 'แอดมิน'}
                  </span>
                </div>
                <p className="text-xs text-indigo-200/80 mt-0.5">
                  MUT Shuttle Bus Control Center — สิทธิ์แก้ไขข้อมูลพนักงานและผู้ใช้งานทั้งหมดในระบบ
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 text-slate-200 text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>ผู้ดูแล: <strong className="text-white">{currentAdmin.name}</strong> ({currentAdmin.id})</span>
              </div>

              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700/80 flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-60"
                title="รีเฟรชข้อมูลล่าสุด"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-purple-400' : ''}`} />
                <span className="hidden sm:inline">รีเฟรชข้อมูล</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="px-3 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* KPI Summary Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500">พนักงานในระบบ (Employees)</p>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-slate-800">{dbState.employees.length}</span>
                <span className="text-[10px] text-purple-600 font-medium">
                  (คนขับ {driverCount} / แอดมิน {adminCount}{staffCount > 0 ? ` / เจ้าหน้าที่ ${staffCount}` : ''})
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500">ผู้ใช้งานทั่วไป (Users)</p>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-slate-800">{dbState.users.length}</span>
                <span className="text-[10px] text-blue-600 font-medium">
                  บัญชีผู้ใช้งาน
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <Bus className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500">ยานพาหนะ & รอบเดินรถ</p>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-slate-800">{dbState.buses.length} คัน</span>
                <span className="text-[10px] text-emerald-600 font-medium">({dbState.trips.length} รอบเดินรถ)</span>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500">ยอดการจองตั๋วโดยสาร</p>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-slate-800">{dbState.bookings.length}</span>
                <span className="text-[10px] text-amber-600 font-medium">รายการจอง</span>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Main Admin Master Tabs */}
        <div className="bg-white rounded-2xl border border-slate-200 p-1.5 shadow-xs flex flex-wrap gap-1.5">
          {isEmpViewAllowed && (
            <button
              type="button"
              onClick={() => setActiveTab('employees')}
              className={`flex-1 min-w-[150px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'employees'
                  ? 'bg-purple-600 text-white shadow-sm shadow-purple-600/30'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>พนักงาน (Master.1)</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'employees' ? 'bg-purple-800 text-purple-100' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {dbState.employees.length}
              </span>
              {!isEmpEditAllowed && (
                <span className="px-1.5 py-0.2 rounded-md text-[9px] bg-slate-200/80 text-slate-600 font-normal">
                  ดูอย่างเดียว
                </span>
              )}
            </button>
          )}

          {isUserViewAllowed && (
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`flex-1 min-w-[150px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>ผู้ใช้งานทั่วไป</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'users' ? 'bg-blue-800 text-blue-100' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {dbState.users.length}
              </span>
              {!isUserEditAllowed && (
                <span className="px-1.5 py-0.2 rounded-md text-[9px] bg-slate-200/80 text-slate-600 font-normal">
                  ดูอย่างเดียว
                </span>
              )}
            </button>
          )}

          {isPermViewAllowed && (
            <button
              type="button"
              onClick={() => setActiveTab('permissions')}
              className={`flex-1 min-w-[150px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'permissions'
                  ? 'bg-indigo-700 text-white shadow-sm shadow-indigo-700/30'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>สิทธิ์ Dynamic RBAC</span>
              {!isPermEditAllowed && (
                <span className="px-1.5 py-0.2 rounded-md text-[9px] bg-slate-200/80 text-slate-600 font-normal">
                  ดูอย่างเดียว
                </span>
              )}
            </button>
          )}

          {isRouteViewAllowed && (
            <button
              type="button"
              onClick={() => setActiveTab('routes')}
              className={`flex-1 min-w-[150px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'routes'
                  ? 'bg-[#f95700] text-white shadow-sm shadow-orange-600/30'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <RouteIcon className="w-4 h-4" />
              <span>จัดเส้นทางเดินรถ (SCR07)</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'routes' ? 'bg-orange-800 text-orange-100' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {dbState.routes.length}
              </span>
              {!isRouteEditAllowed && (
                <span
                  className={`px-1.5 py-0.2 rounded-md text-[9px] ${
                    activeTab === 'routes' ? 'bg-orange-800 text-orange-100' : 'bg-slate-200/80 text-slate-600'
                  } font-normal`}
                >
                  ดูอย่างเดียว
                </span>
              )}
            </button>
          )}
        </div>

        {/* TAB 1: พนักงาน (SCR01) */}
        {activeTab === 'employees' && isEmpViewAllowed && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {!isEmpEditAllowed && (
              <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs font-medium flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>โหมดอ่านอย่างเดียว:</strong> บทบาทของคุณ ({currentAdmin.position_id}) ไม่มีสิทธิ์แก้ไขข้อมูลพนักงาน (SCR01 can_edit = 0)
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/80 text-amber-800">
                  Read Only
                </span>
              </div>
            )}

            <div className="p-4 sm:p-5 border-b border-slate-200/80 bg-slate-50/50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    placeholder="ค้นหาชื่อ, รหัส, อีเมล, เบอร์โทร, username..."
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent font-medium"
                  />
                  {empSearch && (
                    <button
                      type="button"
                      onClick={() => setEmpSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      ล้าง
                    </button>
                  )}
                </div>

                <select
                  value={posFilter}
                  onChange={(e) => setPosFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
                >
                  <option value="ALL">ทุกตำแหน่ง (All Positions)</option>
                  {dbState.positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
                >
                  <option value="ALL">ทุกแผนก (All Departments)</option>
                  {dbState.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!isEmpEditAllowed) {
                      showToast('คุณไม่มีสิทธิ์เพิ่มพนักงานใหม่ (สิทธิ์อ่านอย่างเดียว)', 'error');
                      return;
                    }
                    setIsAddEmpOpen(true);
                  }}
                  disabled={!isEmpEditAllowed}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm ${
                    isEmpEditAllowed
                      ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-600/30 cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                  }`}
                  title={isEmpEditAllowed ? 'เพิ่มพนักงานใหม่เข้าสู่ฐานข้อมูล' : 'ไม่มีสิทธิ์เพิ่มพนักงานใหม่ (Read Only)'}
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่มพนักงานใหม่</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">รหัส & ข้อมูลพนักงาน</th>
                    <th className="py-3 px-4">ตำแหน่ง & แผนก</th>
                    <th className="py-3 px-4">ข้อมูลติดต่อ</th>
                    <th className="py-3 px-4">บัญชีเข้าสู่ระบบ (CREDENTIALS)</th>
                    <th className="py-3 px-4 text-center">ภาระงานขับรถ</th>
                    <th className="py-3 px-4 text-right">การจัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        ไม่พบข้อมูลพนักงานตามเงื่อนไขที่ค้นหา
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const pos = dbState.positions.find((p) => p.id === emp.position_id);
                      const dept = dbState.departments.find((d) => d.id === emp.department_id);
                      const tripCount = getEmployeeTripCount(emp.id);
                      const isPwdVisible = !!visibleEmpPasswords[emp.id];

                      return (
                        <tr key={emp.id} className="hover:bg-purple-50/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-100 to-indigo-100 text-purple-700 font-bold flex items-center justify-center text-xs shadow-xs border border-purple-200/50 shrink-0">
                                {emp.name.charAt(0)}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-800 text-xs">{emp.name}</span>
                                  {emp.id === currentAdmin.id && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-800 font-bold">
                                      คุณ (Active)
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono text-[11px] text-purple-700 font-semibold">
                                  {emp.id}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="space-y-1">
                              <div>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                    emp.position_id === 'POS01'
                                      ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                      : emp.position_id === 'POS02'
                                      ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  }`}
                                >
                                  <Briefcase className="w-3 h-3" />
                                  {pos?.name || emp.position_id}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                                <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{dept?.name || emp.department_id}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-[11px]">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 text-slate-700">
                                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="font-mono">{emp.tel}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-slate-500">
                                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="font-mono">{emp.email}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1 text-[11px] max-w-[220px]">
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500 text-[10px]">User:</span>
                                <span className="font-mono font-bold text-slate-800">{emp.username}</span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 text-[10px]">Pass:</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-slate-700">
                                    {isPwdVisible ? emp.password : '••••••••'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleEmpPassword(emp.id)}
                                    className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                                    title={isPwdVisible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                                  >
                                    {isPwdVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            {emp.position_id === 'POS02' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold border border-blue-200/70">
                                <Bus className="w-3 h-3" />
                                <span>{tripCount} รอบรถ</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[11px]">-</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!isEmpEditAllowed) {
                                    showToast('คุณไม่มีสิทธิ์แก้ไขพนักงาน (สิทธิ์อ่านอย่างเดียว)', 'error');
                                    return;
                                  }
                                  setEditingEmployee(emp);
                                }}
                                disabled={!isEmpEditAllowed}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
                                  isEmpEditAllowed
                                    ? 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200/60 cursor-pointer'
                                    : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                }`}
                                title={isEmpEditAllowed ? 'แก้ไขข้อมูลพนักงานคนนี้' : 'ไม่มีสิทธิ์แก้ไข (Read Only)'}
                              >
                                <Edit className="w-3.5 h-3.5" />
                                <span>แก้ไข</span>
                              </button>

                              {emp.id !== currentAdmin.id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!isEmpEditAllowed) {
                                      showToast('คุณไม่มีสิทธิ์ลบพนักงาน (สิทธิ์อ่านอย่างเดียว)', 'error');
                                      return;
                                    }
                                    setDeleteConfirm({
                                      type: 'employee',
                                      id: emp.id,
                                      name: emp.name,
                                    });
                                  }}
                                  disabled={!isEmpEditAllowed}
                                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                                    isEmpEditAllowed
                                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200/60 cursor-pointer'
                                      : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                  }`}
                                  title={isEmpEditAllowed ? 'ลบพนักงานคนนี้' : 'ไม่มีสิทธิ์ลบ (Read Only)'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: ผู้ใช้งานทั่วไป (SCR02) */}
        {activeTab === 'users' && isUserViewAllowed && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {!isUserEditAllowed && (
              <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs font-medium flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>โหมดอ่านอย่างเดียว:</strong> บทบาทของคุณ ({currentAdmin.position_id}) ไม่มีสิทธิ์แก้ไขข้อมูลผู้ใช้งาน (SCR02 can_edit = 0)
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/80 text-amber-800">
                  Read Only
                </span>
              </div>
            )}

            <div className="p-4 sm:p-5 border-b border-slate-200/80 bg-slate-50/50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ, รหัสผู้ใช้, username, อีเมล, เบอร์โทร..."
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-medium"
                />
                {userSearch && (
                  <button
                    type="button"
                    onClick={() => setUserSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    ล้าง
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!isUserEditAllowed) {
                      showToast('คุณไม่มีสิทธิ์เพิ่มผู้ใช้ใหม่ (สิทธิ์อ่านอย่างเดียว)', 'error');
                      return;
                    }
                    setIsAddUserOpen(true);
                  }}
                  disabled={!isUserEditAllowed}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm ${
                    isUserEditAllowed
                      ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/30 cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                  }`}
                  title={isUserEditAllowed ? 'เพิ่มผู้ใช้ใหม่เข้าสู่ฐานข้อมูล' : 'ไม่มีสิทธิ์เพิ่มผู้ใช้งาน (Read Only)'}
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่มผู้ใช้ใหม่</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">รหัส & ข้อมูลผู้ใช้งาน</th>
                    <th className="py-3 px-4">ข้อมูลติดต่อ</th>
                    <th className="py-3 px-4">บัญชีเข้าสู่ระบบ (CREDENTIALS)</th>
                    <th className="py-3 px-4 text-center">บทบาท</th>
                    <th className="py-3 px-4 text-center">ประวัติการจองตั๋ว</th>
                    <th className="py-3 px-4 text-right">การจัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        ไม่พบข้อมูลผู้ใช้งานทั่วไปในระบบ
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const bkgCount = getUserBookingCount(u.id);
                      const isPwdVisible = !!visibleUserPasswords[u.id];

                      return (
                        <tr key={u.id} className="hover:bg-blue-50/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-100 to-indigo-100 text-blue-700 font-bold flex items-center justify-center text-xs shadow-xs border border-blue-200/50 shrink-0">
                                {u.name.charAt(0)}
                              </div>
                              <div>
                                <span className="font-bold text-slate-800 text-xs block">{u.name}</span>
                                <span className="font-mono text-[11px] text-blue-700 font-semibold">
                                  {u.id}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-[11px]">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 text-slate-700">
                                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="font-mono">{u.tel || '-'}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-slate-500">
                                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="font-mono">{u.email}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1 text-[11px] max-w-[220px]">
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500 text-[10px]">User:</span>
                                <span className="font-mono font-bold text-slate-800">{u.username}</span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 text-[10px]">Pass:</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-slate-700">
                                    {isPwdVisible ? u.password : '••••••••'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleUserPassword(u.id)}
                                    className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                                    title={isPwdVisible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                                  >
                                    {isPwdVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold border border-blue-200/80">
                              <GraduationCap className="w-3.5 h-3.5 text-blue-600" />
                              <span>ผู้ใช้งานทั่วไป</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200/70">
                              <Calendar className="w-3 h-3" />
                              <span>{bkgCount} รายการจอง</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!isUserEditAllowed) {
                                    showToast('คุณไม่มีสิทธิ์แก้ไขผู้ใช้งาน (สิทธิ์อ่านอย่างเดียว)', 'error');
                                    return;
                                  }
                                  setEditingUser(u);
                                  setEditingUserRole('user');
                                }}
                                disabled={!isUserEditAllowed}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
                                  isUserEditAllowed
                                    ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200/60 cursor-pointer'
                                    : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                }`}
                                title={isUserEditAllowed ? 'แก้ไขข้อมูลผู้ใช้งานคนนี้' : 'ไม่มีสิทธิ์แก้ไข (Read Only)'}
                              >
                                <Edit className="w-3.5 h-3.5" />
                                <span>แก้ไข</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (!isUserEditAllowed) {
                                    showToast('คุณไม่มีสิทธิ์ลบผู้ใช้งาน (สิทธิ์อ่านอย่างเดียว)', 'error');
                                    return;
                                  }
                                  setDeleteConfirm({
                                    type: 'user',
                                    id: u.id,
                                    name: u.name,
                                  });
                                }}
                                disabled={!isUserEditAllowed}
                                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                                  isUserEditAllowed
                                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200/60 cursor-pointer'
                                    : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                }`}
                                title={isUserEditAllowed ? 'ลบผู้ใช้งานคนนี้' : 'ไม่มีสิทธิ์ลบ (Read Only)'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: สิทธิ์ Dynamic RBAC (SCR03) */}
        {activeTab === 'permissions' && isPermViewAllowed && (
          <div className="space-y-6">
            <DynamicRbacManager
              positions={dbState.positions}
              screens={dbState.screens}
              permissions={dbState.permissions}
              employees={dbState.employees}
              canEdit={isPermEditAllowed}
              currentUser={currentAdmin}
              onPermissionsChanged={() => {
                refreshData();
              }}
            />

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  <span>ตารางแผนกสังกัด (Department Master)</span>
                </h4>
                <span className="text-[11px] text-slate-500 font-mono">
                  {dbState.departments.length} แผนก
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {dbState.departments.map((dept) => {
                  const empInDept = dbState.employees.filter((e) => e.department_id === dept.id).length;
                  return (
                    <div
                      key={dept.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-800 block">{dept.name}</span>
                        <span className="text-[10px] text-slate-500">บุคลากรสังกัด: {empInDept} คน</span>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 shrink-0">
                        {dept.id}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: จัดเส้นทางเดินรถ (SCR07) */}
        {activeTab === 'routes' && isRouteViewAllowed && (
          <RouteManagement
            canEdit={isRouteEditAllowed}
            currentUser={currentAdmin}
            onRefresh={refreshData}
          />
        )}
      </div>

      {/* MODALS */}
      <EditEmployeeModal
        isOpen={!!editingEmployee}
        employee={editingEmployee}
        positions={dbState.positions}
        departments={dbState.departments}
        onClose={() => setEditingEmployee(null)}
        onSuccess={(updatedEmp, msg) => {
          showToast(msg, 'success');
          setDbState((prev) => ({
            ...prev,
            employees: prev.employees.map((e) => (e.id === updatedEmp.id ? updatedEmp : e)),
          }));
          refreshData();
          if (updatedEmp.id === currentAdmin.id && onUpdateSession) {
            onUpdateSession(updatedEmp);
          }
        }}
        onConvertedToUser={(convertedUser, msg) => {
          showToast(msg, 'success');
          setActiveTab('users');
          setUserSearch('');
          setDbState((prev) => ({
            ...prev,
            employees: prev.employees.filter((e) => e.id.toLowerCase() !== editingEmployee?.id.toLowerCase()),
            users: [
              convertedUser,
              ...prev.users.filter(
                (u) =>
                  u.id.toLowerCase() !== convertedUser.id.toLowerCase() &&
                  u.username.toLowerCase() !== convertedUser.username.toLowerCase()
              ),
            ],
          }));
          setTimeout(() => {
            refreshData();
          }, 350);
        }}
      />

      <EditUserModal
        isOpen={!!editingUser}
        user={editingUser}
        positions={dbState.positions}
        departments={dbState.departments}
        initialTargetRole={editingUserRole}
        onClose={() => setEditingUser(null)}
        onSuccess={(updatedUser, msg, convertedEmp) => {
          showToast(msg, 'success');
          if (convertedEmp) {
            setActiveTab('employees');
            setDbState((prev) => ({
              ...prev,
              users: prev.users.filter(
                (u) =>
                  u.id !== editingUser?.id &&
                  u.username.toLowerCase() !== convertedEmp.username.toLowerCase() &&
                  u.email.toLowerCase() !== convertedEmp.email.toLowerCase()
              ),
              employees: [
                convertedEmp,
                ...prev.employees.filter(
                  (e) =>
                    e.id !== convertedEmp.id &&
                    e.username.toLowerCase() !== convertedEmp.username.toLowerCase()
                ),
              ],
            }));
          } else if (updatedUser) {
            setDbState((prev) => ({
              ...prev,
              users: prev.users.map((u) => (u.id === updatedUser.id ? updatedUser : u)),
            }));
          }
          refreshData();
        }}
      />

      <AddEmployeeModal
        isOpen={isAddEmpOpen}
        positions={dbState.positions}
        departments={dbState.departments}
        onClose={() => setIsAddEmpOpen(false)}
        onSuccess={(newEmp, msg) => {
          showToast(msg, 'success');
          setActiveTab('employees');
          setEmpSearch('');
          setPosFilter('ALL');
          setDeptFilter('ALL');
          setDbState((prev) => ({
            ...prev,
            employees: [newEmp, ...prev.employees.filter((e) => e.id.toLowerCase() !== newEmp.id.toLowerCase())],
          }));
          const current = getDatabase();
          const merged = [
            newEmp,
            ...current.employees.filter((e) => e.id.toLowerCase() !== newEmp.id.toLowerCase()),
          ];
          setEmployees(merged);
          setTimeout(() => {
            refreshData();
          }, 400);
        }}
      />

      <AddUserModal
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        onSuccess={(newUser, msg) => {
          showToast(msg, 'success');
          setActiveTab('users');
          setUserSearch('');
          setDbState((prev) => ({
            ...prev,
            users: [newUser, ...prev.users.filter((u) => u.id !== newUser.id)],
          }));
          refreshData();
        }}
      />

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4 animate-fadeIn">
            <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <h4 className="text-sm font-bold text-slate-800">
                ยืนยันการลบข้อมูล{deleteConfirm.type === 'employee' ? 'พนักงาน' : 'ผู้ใช้งาน'}?
              </h4>
              <p className="text-xs text-slate-500">
                คุณต้องการลบ <strong>"{deleteConfirm.name}"</strong> ({deleteConfirm.id}) ออกจากฐานข้อมูลหรือไม่? การดำเนินการนี้ไม่สามารถยกเลิกได้
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={executeDelete}
                className="flex-1 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md shadow-rose-600/20 transition-all cursor-pointer"
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

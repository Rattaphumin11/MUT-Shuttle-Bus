import React, { useState, useMemo, useRef } from 'react';
import {
  Shield,
  ShieldCheck,
  Lock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Sparkles,
  Layers,
  Sliders,
  Check,
  Briefcase,
  UserCheck,
  Search,
  X,
} from 'lucide-react';
import { Position, Screen, Permission, Employee } from '../types';
import {
  updatePermission,
  applyRolePreset,
  addRole,
  updateRole,
  deleteRole,
  resetPermissionsToDefault,
  getDatabase,
} from '../data/mockDatabase';

interface DynamicRbacManagerProps {
  positions: Position[];
  screens: Screen[];
  permissions: Permission[];
  employees: Employee[];
  canEdit?: boolean;
  currentUser?: Employee;
  onPermissionsChanged: (message?: string) => void;
}

export const DynamicRbacManager: React.FC<DynamicRbacManagerProps> = ({
  positions,
  screens,
  permissions,
  employees,
  canEdit = true,
  currentUser,
  onPermissionsChanged,
}) => {
  const [localPermissions, setLocalPermissions] = useState<Permission[]>(permissions);

  React.useEffect(() => {
    setLocalPermissions(permissions);
  }, [permissions]);

  const [viewMode, setViewMode] = useState<'matrix' | 'role_focus' | 'simulator'>('matrix');
  const [selectedRoleId, setSelectedRoleId] = useState<string>(positions[0]?.id || 'POS01');
  const [simulatorEmpId, setSimulatorEmpId] = useState<string>(employees[0]?.id || 'EMP001');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'master' | 'operation' | 'passenger' | 'report'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [isAddRoleOpen, setIsAddRoleOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Position | null>(null);
  const [deletingRoleId, setDeletingRoleId] = useState<string | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [newRoleCloneFrom, setNewRoleCloneFrom] = useState<string>('POS02');
  const [formError, setFormError] = useState('');

  const [editRoleName, setEditRoleName] = useState('');
  const [editRoleDesc, setEditRoleDesc] = useState('');

  const [localToast, setLocalToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setLocalToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setLocalToast(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  const getPerm = (posId: string, scrCode: string) => {
    return localPermissions.find((p) => p.position_id === posId && p.screen_code === scrCode);
  };

  const handleToggleView = (posId: string, scrCode: string) => {
    if (canEdit === false) {
      showToast('คุณไม่มีสิทธิ์แก้ไขนโยบาย RBAC (สิทธิ์อ่านอย่างเดียว)', 'error');
      return;
    }
    const current = getPerm(posId, scrCode);
    const currentView = current ? current.can_view : false;
    const currentEdit = current ? current.can_edit : false;

    const nextView = !currentView;
    const nextEdit = nextView ? currentEdit : false;

    // 1. Optimistic instant local update so switch flips in 0ms
    setLocalPermissions((prev) => {
      const idx = prev.findIndex((p) => p.position_id === posId && p.screen_code === scrCode);
      const updated: Permission = {
        position_id: posId,
        screen_code: scrCode,
        can_view: nextView,
        can_edit: nextEdit,
      };
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = updated;
        return next;
      }
      return [...prev, updated];
    });

    const res = updatePermission(posId, scrCode, nextView, nextEdit);
    if (res.success) {
      showToast(res.message, 'success');
      onPermissionsChanged(res.message);
    } else {
      setLocalPermissions(getDatabase().permissions);
      showToast(res.message, 'error');
    }
  };

  const handleToggleEdit = (posId: string, scrCode: string) => {
    if (canEdit === false) {
      showToast('คุณไม่มีสิทธิ์แก้ไขนโยบาย RBAC (สิทธิ์อ่านอย่างเดียว)', 'error');
      return;
    }
    const current = getPerm(posId, scrCode);
    const currentEdit = current ? current.can_edit : false;

    const nextEdit = !currentEdit;
    const nextView = nextEdit ? true : (current ? current.can_view : false);

    // 1. Optimistic instant local update
    setLocalPermissions((prev) => {
      const idx = prev.findIndex((p) => p.position_id === posId && p.screen_code === scrCode);
      const updated: Permission = {
        position_id: posId,
        screen_code: scrCode,
        can_view: nextView,
        can_edit: nextEdit,
      };
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = updated;
        return next;
      }
      return [...prev, updated];
    });

    const res = updatePermission(posId, scrCode, nextView, nextEdit);
    if (res.success) {
      showToast(res.message, 'success');
      onPermissionsChanged(res.message);
    } else {
      setLocalPermissions(getDatabase().permissions);
      showToast(res.message, 'error');
    }
  };

  const handleApplyPreset = (posId: string, preset: 'full' | 'view_only' | 'none' | 'dispatcher' | 'driver') => {
    if (canEdit === false) {
      showToast('คุณไม่มีสิทธิ์แก้ไขนโยบาย RBAC (สิทธิ์อ่านอย่างเดียว)', 'error');
      return;
    }
    const res = applyRolePreset(posId, preset);
    if (res.success) {
      const fresh = getDatabase().permissions;
      setLocalPermissions(fresh);
      showToast(res.message, 'success');
      onPermissionsChanged(res.message);
    } else {
      showToast(res.message, 'error');
    }
  };

  const handleAddRoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!newRoleName.trim()) {
      setFormError('กรุณาระบุชื่อตำแหน่ง/บทบาท');
      return;
    }

    const res = addRole(newRoleName, newRoleDesc, newRoleCloneFrom || undefined);
    if (res.success && res.position) {
      showToast(res.message, 'success');
      onPermissionsChanged(res.message);
      setSelectedRoleId(res.position.id);
      setIsAddRoleOpen(false);
      setNewRoleName('');
      setNewRoleDesc('');
    } else {
      setFormError(res.message);
    }
  };

  const openEditRole = (pos: Position) => {
    setEditingRole(pos);
    setEditRoleName(pos.name);
    setEditRoleDesc(pos.description || '');
    setFormError('');
  };

  const handleEditRoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole) return;
    setFormError('');

    if (!editRoleName.trim()) {
      setFormError('กรุณาระบุชื่อตำแหน่ง/บทบาท');
      return;
    }

    const res = updateRole(editingRole.id, editRoleName, editRoleDesc);
    if (res.success) {
      showToast(res.message, 'success');
      onPermissionsChanged(res.message);
      setEditingRole(null);
    } else {
      setFormError(res.message);
    }
  };

  const handleDeleteRole = (id: string) => {
    const res = deleteRole(id);
    if (res.success) {
      showToast(res.message, 'success');
      onPermissionsChanged(res.message);
      if (selectedRoleId === id) {
        const remaining = positions.filter((p) => p.id !== id);
        setSelectedRoleId(remaining[0]?.id || 'POS01');
      }
      setDeletingRoleId(null);
    } else {
      showToast(res.message, 'error');
      setDeletingRoleId(null);
    }
  };

  const handleResetDefaults = () => {
    if (canEdit === false) {
      showToast('คุณไม่มีสิทธิ์แก้ไขนโยบาย RBAC (สิทธิ์อ่านอย่างเดียว)', 'error');
      return;
    }
    const res = resetPermissionsToDefault();
    if (res.success) {
      const fresh = getDatabase().permissions;
      setLocalPermissions(fresh);
      showToast(res.message, 'success');
      onPermissionsChanged(res.message);
      setIsResetConfirmOpen(false);
    } else {
      showToast(res.message, 'error');
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const roleMatchesSearch = (pos: Position, q: string) => {
    if (!q) return true;
    return (
      pos.id.toLowerCase().includes(q) ||
      pos.name.toLowerCase().includes(q) ||
      (pos.description || '').toLowerCase().includes(q)
    );
  };

  const screenMatchesSearch = (scr: Screen, q: string) => {
    if (!q) return true;
    return (
      scr.code.toLowerCase().includes(q) ||
      scr.name.toLowerCase().includes(q) ||
      (scr.description || '').toLowerCase().includes(q) ||
      (scr.category || '').toLowerCase().includes(q)
    );
  };

  const categoryFilteredScreens = useMemo(() => {
    if (categoryFilter === 'ALL') return screens;
    return screens.filter((s) => s.category === categoryFilter);
  }, [screens, categoryFilter]);

  const { matrixPositions, filteredScreens, roleFocusPositions, roleFocusScreens, simulatorScreens } = useMemo(() => {
    if (!normalizedQuery) {
      return {
        matrixPositions: positions,
        filteredScreens: categoryFilteredScreens,
        roleFocusPositions: positions,
        roleFocusScreens: screens,
        simulatorScreens: screens,
      };
    }

    const matchedRoles = positions.filter((p) => roleMatchesSearch(p, normalizedQuery));
    const matchedCatScreens = categoryFilteredScreens.filter((s) => screenMatchesSearch(s, normalizedQuery));
    const matchedAllScreens = screens.filter((s) => screenMatchesSearch(s, normalizedQuery));

    // หากคำค้นหาตรงกับเฉพาะตำแหน่งงาน (เช่น POS03, ผู้ช่วย) ให้แสดงคอลัมน์ตำแหน่งนั้นพร้อมทุกหน้าจอ
    // หากคำค้นหาตรงกับเฉพาะหน้าจอ (เช่น SCR04, จองรถ) ให้แสดงหน้าจอนั้นพร้อมทุกตำแหน่งงาน
    const mPositions =
      matchedRoles.length > 0 ? matchedRoles : matchedCatScreens.length > 0 ? positions : [];
    const mScreens =
      matchedCatScreens.length > 0 ? matchedCatScreens : matchedRoles.length > 0 ? categoryFilteredScreens : [];

    const rfPositions = matchedRoles.length > 0 ? matchedRoles : matchedAllScreens.length > 0 ? positions : [];
    const rfScreens = matchedAllScreens.length > 0 ? matchedAllScreens : screens;
    const simScreens = matchedAllScreens.length > 0 ? matchedAllScreens : matchedRoles.length > 0 ? screens : [];

    return {
      matrixPositions: mPositions,
      filteredScreens: mScreens,
      roleFocusPositions: rfPositions,
      roleFocusScreens: rfScreens,
      simulatorScreens: simScreens,
    };
  }, [positions, screens, categoryFilteredScreens, normalizedQuery]);

  const activeRole = useMemo(() => {
    return (
      roleFocusPositions.find((p) => p.id === selectedRoleId) ||
      roleFocusPositions[0] ||
      positions.find((p) => p.id === selectedRoleId) ||
      positions[0]
    );
  }, [roleFocusPositions, positions, selectedRoleId]);

  const activeSimEmp = useMemo(() => {
    return employees.find((e) => e.id === simulatorEmpId) || employees[0];
  }, [employees, simulatorEmpId]);

  const activeSimRole = useMemo(() => {
    if (!activeSimEmp) return null;
    return positions.find((p) => p.id === activeSimEmp.position_id) || null;
  }, [positions, activeSimEmp]);

  return (
    <div className="space-y-6">
      {localToast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-xs font-semibold animate-fadeIn ${
            localToast.type === 'success'
              ? 'bg-emerald-600 text-white shadow-emerald-600/20'
              : 'bg-rose-600 text-white shadow-rose-600/20'
          }`}
        >
          {localToast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{localToast.message}</span>
        </div>
      )}

      {canEdit === false && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-2xl text-xs font-semibold flex items-center gap-2.5 shadow-xs">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>โหมดอ่านอย่างเดียว (Read Only): ตำแหน่งงานของคุณไม่มีสิทธิ์แก้ไขการกำหนดสิทธิ์ RBAC (SCR03) สามารถตรวจสอบนโยบายได้เท่านั้น</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-700 text-white flex items-center justify-center shadow-md shadow-indigo-600/20 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-slate-800">
                  ระบบกำหนดสิทธิ์แบบ Dynamic RBAC (Role-Based Access Control)
                </h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                  <Sparkles className="w-3 h-3 text-emerald-500" />
                  Live Policy Engine
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                กำหนดและปรับเปลี่ยนนโยบายความปลอดภัย สิทธิ์การเข้าดู (View) และการแก้ไข (Edit) รายหน้าจอได้แบบไดนามิกและมีผลทันที
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAddRoleOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มตำแหน่ง/บทบาทใหม่</span>
            </button>

            <button
              type="button"
              onClick={() => setIsResetConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors cursor-pointer"
              title="รีเซ็ตสิทธิ์กลับสู่ค่าเริ่มต้นของระบบ"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>รีเซ็ตเป็นค่าเริ่มต้น</span>
            </button>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/80 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                viewMode === 'matrix'
                  ? 'bg-white text-indigo-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>ตารางเมทริกซ์รวม (Matrix View)</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('role_focus')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                viewMode === 'role_focus'
                  ? 'bg-white text-indigo-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>จัดการตามบทบาท (Role Focused)</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('simulator')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                viewMode === 'simulator'
                  ? 'bg-white text-indigo-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>ทดสอบสิทธิ์พนักงาน (RBAC Simulator)</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 font-mono">
            <span>บทบาท: <strong className="text-slate-800">{positions.length}</strong></span>
            <span>•</span>
            <span>หน้าจอ: <strong className="text-slate-800">{screens.length}</strong></span>
            <span>•</span>
            <span>นโยบายสิทธิ์: <strong className="text-indigo-600">{localPermissions.length}</strong></span>
          </div>
        </div>

        {/* แถบค้นหาสิทธิ์ หน้าจอ และบทบาทแบบ Dynamic */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาสิทธิ์แบบ Dynamic: รหัส/ชื่อหน้าจอ (เช่น SCR04, จองรถ) หรือ รหัส/ชื่อตำแหน่งบทบาท (เช่น POS03, ผู้ช่วย)..."
              className="w-full pl-9 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-hidden text-xs text-slate-800 placeholder:text-slate-400 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                title="ล้างคำค้นหา"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {normalizedQuery && (
            <div className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl shrink-0">
              ผลลัพธ์การค้นหา: {matrixPositions.length} บทบาท • {filteredScreens.length} หน้าจอ
            </div>
          )}
        </div>
      </div>

      {viewMode === 'matrix' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600">กรองหมวดหมู่หน้าจอ:</span>
              <div className="inline-flex gap-1">
                {(['ALL', 'master', 'operation', 'passenger', 'report'] as const).map((cat) => {
                  const labelMap = {
                    ALL: 'ทั้งหมด',
                    master: 'Master Data',
                    operation: 'งานเดินรถ',
                    passenger: 'ผู้โดยสาร',
                    report: 'รายงานสถิติ',
                  };
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {labelMap[cat]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <strong>ดู & แก้ไข</strong> (Full Access)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                <strong>ดูอย่างเดียว</strong> (Read Only)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300"></span>
                <strong>ไม่มีสิทธิ์</strong> (No Access)
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/90 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-4 min-w-[240px]">
                      <div className="font-bold text-slate-800">หน้าจอระบบ (Screen Code & Name)</div>
                      <div className="text-[10px] font-normal text-slate-500">สิทธิ์จะถูกบันทึกลงฐานข้อมูลแบบเรียลไทม์</div>
                    </th>
                    {matrixPositions.map((pos) => {
                      const empCount = employees.filter((e) => e.position_id === pos.id).length;
                      return (
                        <th key={pos.id} className="py-3.5 px-4 min-w-[195px] border-l border-slate-200/80">
                          <div className="flex items-center justify-between gap-1">
                            <div>
                              <div className="font-bold text-slate-800">{pos.name}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-mono text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-200">
                                  {pos.id}
                                </span>
                                <span className="text-[10px] text-slate-500 font-normal">
                                  ({empCount} คน)
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-0.5">
                              {!pos.isSystem && canEdit !== false && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditRole(pos)}
                                    className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                                    title="แก้ไขชื่อและคำอธิบายบทบาท"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingRoleId(pos.id)}
                                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                    title="ลบบทบาทนี้"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedRoleId(pos.id);
                                  setViewMode('role_focus');
                                }}
                                className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                                title="เปิดเมนูตั้งค่าละเอียด / Presets"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredScreens.length === 0 || matrixPositions.length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(2, matrixPositions.length + 1)} className="py-10 text-center text-xs text-slate-500">
                        ไม่พบข้อมูลหน้าจอหรือบทบาทที่ตรงกับคำค้นหา "{searchQuery}"
                      </td>
                    </tr>
                  ) : null}
                  {filteredScreens.map((screen) => {
                    const categoryColors = {
                      master: 'bg-purple-50 text-purple-700 border-purple-200',
                      operation: 'bg-amber-50 text-amber-700 border-amber-200',
                      passenger: 'bg-blue-50 text-blue-700 border-blue-200',
                      report: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                    };
                    const catClass = categoryColors[screen.category || 'master'];

                    return (
                      <tr key={screen.code} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                              {screen.code}
                            </span>
                            <span className="font-semibold text-slate-800">{screen.name}</span>
                          </div>
                          {screen.description && (
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                              {screen.description}
                            </p>
                          )}
                          <span className={`inline-block mt-1 px-1.5 py-0.2 rounded text-[9px] font-bold border ${catClass}`}>
                            {screen.category || 'General'}
                          </span>
                        </td>

                        {matrixPositions.map((pos) => {
                          const perm = getPerm(pos.id, screen.code);
                          const canView = perm ? perm.can_view : false;
                          const canEditPerm = perm ? perm.can_edit : false;
                          const isProtectedAdmin =
                            pos.id === 'POS01' && (screen.code === 'SCR02' || screen.code === 'SCR03');

                          return (
                            <td key={pos.id} className="py-3 px-4 border-l border-slate-100 align-middle">
                              {isProtectedAdmin ? (
                                <div className="p-2 rounded-xl bg-emerald-50/80 border border-emerald-200/80 flex items-center justify-between">
                                  <div className="flex items-center gap-1.5 text-emerald-800 text-[11px] font-bold">
                                    <Lock className="w-3 h-3 text-emerald-600" />
                                    <span>สิทธิ์ถาวร (System Safe)</span>
                                  </div>
                                  <span className="text-[10px] font-mono text-emerald-700">ดู & แก้ไข</span>
                                </div>
                              ) : (
                                <div className="flex flex-col gap-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] text-slate-600 flex items-center gap-1">
                                      <Eye className={`w-3 h-3 ${canView ? 'text-indigo-600' : 'text-slate-400'}`} />
                                      <span>เข้าดู</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleView(pos.id, screen.code)}
                                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                        canView ? 'bg-indigo-600' : 'bg-slate-200'
                                      }`}
                                    >
                                      <span
                                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                          canView ? 'translate-x-4' : 'translate-x-0'
                                        }`}
                                      />
                                    </button>
                                  </div>

                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] text-slate-600 flex items-center gap-1">
                                      <span className={`w-3 h-3 font-bold ${canEditPerm ? 'text-emerald-600' : 'text-slate-400'}`}>✎</span>
                                      <span>แก้ไข</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleEdit(pos.id, screen.code)}
                                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                        canEditPerm ? 'bg-emerald-600' : 'bg-slate-200'
                                      }`}
                                    >
                                      <span
                                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                          canEditPerm ? 'translate-x-4' : 'translate-x-0'
                                        }`}
                                      />
                                    </button>
                                  </div>

                                  <div className="pt-1">
                                    {canView && canEditPerm ? (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                        <Check className="w-2.5 h-2.5" /> เต็มรูปแบบ
                                      </span>
                                    ) : canView ? (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                                        <Eye className="w-2.5 h-2.5" /> ดูอย่างเดียว
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-medium text-slate-400">
                                        ไม่มีสิทธิ์
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'role_focus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-800">เลือกบทบาท / ตำแหน่ง</span>
                <span className="text-[11px] text-slate-500 font-mono">{roleFocusPositions.length} รายการ</span>
              </div>

              <div className="space-y-2">
                {roleFocusPositions.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-4">ไม่พบบทบาทที่ตรงกับคำค้นหา</p>
                )}
                {roleFocusPositions.map((pos) => {
                  const isSelected = activeRole ? pos.id === activeRole.id : pos.id === selectedRoleId;
                  const empCount = employees.filter((e) => e.position_id === pos.id).length;

                  return (
                    <div
                      key={pos.id}
                      onClick={() => setSelectedRoleId(pos.id)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50/80 border-indigo-300 shadow-xs'
                          : 'bg-white hover:bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-slate-800">{pos.name}</span>
                            {pos.isSystem && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                System
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                            {pos.description || 'ไม่มีคำอธิบาย'}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200 shrink-0">
                          {pos.id}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 mt-2 border-t border-slate-100 text-[10px] text-slate-500">
                        <span>พนักงานในตำแหน่ง: <strong>{empCount}</strong> คน</span>

                        {!pos.isSystem && canEdit !== false && (
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => openEditRole(pos)}
                              className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                              title="แก้ไขชื่อและคำอธิบาย"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingRoleId(pos.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                              title="ลบบทบาทนี้"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-4">
            {activeRole && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-6">
                <div className="pb-5 border-b border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-bold text-slate-800">{activeRole.name}</h4>
                        <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                          {activeRole.id}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {activeRole.description || 'ไม่มีคำอธิบายบทบาท'}
                      </p>
                    </div>

                    {!activeRole.isSystem && canEdit !== false && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditRole(activeRole)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>แก้ไขบทบาท</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingRoleId(activeRole.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบบทบาท</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <span className="text-xs font-bold text-slate-700 block mb-2">
                      ชุดสิทธิ์สำเร็จรูป (Quick Policy Presets):
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleApplyPreset(activeRole.id, 'full')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold border border-emerald-200 transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Full Access (เปิดสิทธิ์ทั้งหมด)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleApplyPreset(activeRole.id, 'view_only')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold border border-blue-200 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-blue-600" />
                        <span>Read Only (ดูอย่างเดียว)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleApplyPreset(activeRole.id, 'dispatcher')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold border border-indigo-200 transition-colors cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                        <span>เทมเพลตเดินรถ (Dispatcher)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleApplyPreset(activeRole.id, 'driver')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-semibold border border-purple-200 transition-colors cursor-pointer"
                      >
                        <Briefcase className="w-3.5 h-3.5 text-purple-600" />
                        <span>เทมเพลตคนขับ (Driver)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleApplyPreset(activeRole.id, 'none')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-xs font-semibold border border-slate-200 transition-colors cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>ระงับสิทธิ์ทั้งหมด (Revoke All)</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h5 className="text-xs font-bold text-slate-800">
                    กำหนดสิทธิ์รายหน้าจอสำหรับ "{activeRole.name}" ({roleFocusScreens.length} หน้าจอ):
                  </h5>

                  <div className="grid grid-cols-1 gap-3">
                    {roleFocusScreens.map((screen) => {
                      const perm = getPerm(activeRole.id, screen.code);
                      const canView = perm ? perm.can_view : false;
                      const canEdit = perm ? perm.can_edit : false;
                      const isProtectedAdmin =
                        activeRole.id === 'POS01' && (screen.code === 'SCR02' || screen.code === 'SCR03');

                      return (
                        <div
                          key={screen.code}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs text-indigo-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                                {screen.code}
                              </span>
                              <span className="font-bold text-xs text-slate-800">{screen.name}</span>
                            </div>
                            <p className="text-xs text-slate-500">
                              {screen.description || 'ไม่มีคำอธิบาย'}
                            </p>
                          </div>

                          {isProtectedAdmin ? (
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-100/70 text-emerald-800 text-xs font-bold shrink-0">
                              <Lock className="w-3.5 h-3.5" />
                              <span>สิทธิ์ถาวรของ Admin</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-4 shrink-0 bg-white p-2 rounded-xl border border-slate-200 shadow-2xs">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-600 font-medium">เข้าดู</span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleView(activeRole.id, screen.code)}
                                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                    canView ? 'bg-indigo-600' : 'bg-slate-200'
                                  }`}
                                >
                                  <span
                                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                      canView ? 'translate-x-4' : 'translate-x-0'
                                    }`}
                                  />
                                </button>
                              </div>

                              <div className="h-4 w-px bg-slate-200" />

                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-600 font-medium">แก้ไข</span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleEdit(activeRole.id, screen.code)}
                                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                    canEdit ? 'bg-emerald-600' : 'bg-slate-200'
                                  }`}
                                >
                                  <span
                                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                      canEdit ? 'translate-x-4' : 'translate-x-0'
                                    }`}
                                  />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {viewMode === 'simulator' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-indigo-600" />
                  <span>เครื่องมือจำลองสิทธิ์พนักงาน (RBAC Live Simulator)</span>
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  เลือกพนักงานเพื่อตรวจสอบสิทธิ์การเข้าถึงจริงของพนักงานคนนั้นตามตำแหน่งและนโยบาย Dynamic RBAC ล่าสุด
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600 shrink-0">เลือกพนักงาน:</label>
                <select
                  value={simulatorEmpId}
                  onChange={(e) => setSimulatorEmpId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50 focus:bg-white focus:outline-hidden focus:border-indigo-500 cursor-pointer"
                >
                  {employees.map((emp) => {
                    const pos = positions.find((p) => p.id === emp.position_id);
                    return (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.id}) — {pos?.name || emp.position_id}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {activeSimEmp && activeSimRole && (
              <div className="mt-5 p-4 rounded-xl bg-indigo-50/60 border border-indigo-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
                    {activeSimEmp.name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-800">{activeSimEmp.name}</span>
                      <span className="font-mono text-xs text-slate-500">({activeSimEmp.id})</span>
                    </div>
                    <p className="text-xs text-slate-600">
                      ตำแหน่ง: <strong className="text-indigo-700">{activeSimRole.name}</strong> • Username: <span className="font-mono text-slate-800">{activeSimEmp.username}</span>
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white text-indigo-800 border border-indigo-200 shadow-2xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                  <span>บังคับใช้นโยบายของ {activeSimRole.id}</span>
                </span>
              </div>
            )}

            <div className="mt-6">
              <h5 className="text-xs font-bold text-slate-700 mb-3">
                ผลการประเมินสิทธิ์การเข้าถึง {simulatorScreens.length} หน้าจอระบบ:
              </h5>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {simulatorScreens.map((screen) => {
                  const perm = activeSimEmp ? getPerm(activeSimEmp.position_id, screen.code) : null;
                  const canView = perm ? perm.can_view : false;
                  const canEdit = perm ? perm.can_edit : false;

                  return (
                    <div
                      key={screen.code}
                      className={`p-4 rounded-xl border transition-all ${
                        canView
                          ? canEdit
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-blue-50/50 border-blue-200'
                          : 'bg-slate-50/80 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-mono font-bold text-xs text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                          {screen.code}
                        </span>
                        {canView && canEdit ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" />
                            ดู & แก้ไขได้
                          </span>
                        ) : canView ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                            <Eye className="w-3 h-3" />
                            ดูข้อมูลเท่านั้น
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                            <Lock className="w-3 h-3" />
                            ปฏิเสธการเข้าถึง
                          </span>
                        )}
                      </div>

                      <h6 className="font-bold text-xs text-slate-800">{screen.name}</h6>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                        {screen.description}
                      </p>

                      <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">การเข้าถึง:</span>
                        <span className={`font-semibold ${canView ? 'text-slate-800' : 'text-rose-600'}`}>
                          {canView ? (canEdit ? 'สิทธิ์เต็ม (Full)' : 'อ่านอย่างเดียว') : 'ไม่อนุญาต'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {isAddRoleOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">เพิ่มตำแหน่ง/บทบาทใหม่ในระบบ Dynamic RBAC</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsAddRoleOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleAddRoleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ชื่อตำแหน่ง / บทบาทงาน <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="เช่น หัวหน้างานขนส่ง, เจ้าหน้าที่ตรวจตั๋ว"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-hidden text-xs"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  คำอธิบายหน้าที่ความรับผิดชอบ
                </label>
                <textarea
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder="เช่น ตรวจสอบความเรียบร้อยของเที่ยวรถและจัดการข้อร้องเรียน"
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-hidden text-xs resize-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  คัดลอกแม่แบบสิทธิ์เริ่มต้นจากตำแหน่ง:
                </label>
                <select
                  value={newRoleCloneFrom}
                  onChange={(e) => setNewRoleCloneFrom(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-hidden text-xs bg-slate-50 cursor-pointer"
                >
                  <option value="">-- ว่างเปล่า (ไม่มีสิทธิ์ทั้งหมด) --</option>
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  ระบบจะคัดลอกสิทธิ์ตั้งต้นของตำแหน่งนี้มาให้ และคุณสามารถปรับเปลี่ยนเพิ่มเติมได้ทันที
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddRoleOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
                >
                  สร้างบทบาทใหม่
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingRole && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                  ✎
                </div>
                <h4 className="text-sm font-bold text-slate-800">แก้ไขข้อมูลตำแหน่งงาน ({editingRole.id})</h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingRole(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleEditRoleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ชื่อตำแหน่ง / บทบาท <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={editRoleName}
                  onChange={(e) => setEditRoleName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-hidden text-xs"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  คำอธิบายหน้าที่ความรับผิดชอบ
                </label>
                <textarea
                  value={editRoleDesc}
                  onChange={(e) => setEditRoleDesc(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-hidden text-xs resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingRole(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-600/20 transition-all cursor-pointer"
                >
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingRoleId && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4 animate-fadeIn">
            <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <h4 className="text-sm font-bold text-slate-800">ยืนยันการลบบทบาทนี้?</h4>
              <p className="text-xs text-slate-500">
                คุณต้องการลบตำแหน่งนี้ออกจากระบบ Dynamic RBAC หรือไม่? สิทธิ์ที่เกี่ยวข้องทั้งหมดจะถูกถอนออก
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingRoleId(null)}
                className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => handleDeleteRole(deletingRoleId)}
                className="flex-1 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md shadow-rose-600/20 transition-all cursor-pointer"
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4 animate-fadeIn">
            <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <RotateCcw className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <h4 className="text-sm font-bold text-slate-800">ยืนยันการรีเซ็ตสิทธิ์เริ่มต้น?</h4>
              <p className="text-xs text-slate-500">
                ระบบจะคืนค่านโยบายสิทธิ์การเข้าถึงของ POS01 และ POS02 กลับไปเป็นค่าตั้งต้นตาม ER Diagram
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="flex-1 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-md shadow-amber-600/20 transition-all cursor-pointer"
              >
                รีเซ็ตสิทธิ์
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

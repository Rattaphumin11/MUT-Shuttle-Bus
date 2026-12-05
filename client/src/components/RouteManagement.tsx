import React, { useState, useMemo } from 'react';
import {
  Route as RouteIcon,
  Clock,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  ArrowUp,
  ArrowDown,
  ChevronRight,
  AlertTriangle,
  Check,
  X,
  Layers,
} from 'lucide-react';
import { BusRoute, Stop, RouteStop, TripRound, Employee } from '../types';
import {
  getDatabase,
  createRoute,
  updateRoute,
  deleteRoute,
  addStopToRoute,
  removeStopFromRoute,
  updateRouteStopTime,
  reorderRouteStops,
  addNewStopMaster,
} from '../data/mockDatabase';
import { api } from '../services/api';

interface RouteManagementProps {
  canEdit?: boolean;
  currentUser?: Employee;
  onRefresh?: () => void;
}

export const RouteManagement: React.FC<RouteManagementProps> = ({
  canEdit = true,
  currentUser,
  onRefresh,
}) => {
  const [dbState, setDbState] = useState(() => getDatabase());

  // Currently selected route
  const [selectedRouteId, setSelectedRouteId] = useState<string>(() => {
    return dbState.routes[0]?.id || 'RT01';
  });

  // Modal states
  const [isAddRouteModalOpen, setIsAddRouteModalOpen] = useState(false);
  const [newRouteName, setNewRouteName] = useState('');
  const [newRouteStartStopId, setNewRouteStartStopId] = useState('STP01');

  const [isEditRouteModalOpen, setIsEditRouteModalOpen] = useState(false);
  const [editRouteName, setEditRouteName] = useState('');

  const [isDeleteRouteModalOpen, setIsDeleteRouteModalOpen] = useState(false);

  const [isAddStopModalOpen, setIsAddStopModalOpen] = useState(false);
  const [selectedStopIdToAdd, setSelectedStopIdToAdd] = useState('STP02');
  const [newStopTimeFromPrev, setNewStopTimeFromPrev] = useState(5);
  const [isCustomStopMode, setIsCustomStopMode] = useState(false);
  const [customStopName, setCustomStopName] = useState('');

  const [deleteStopTarget, setDeleteStopTarget] = useState<{ id: string; stopName: string } | null>(null);

  // Toast notification
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  const reloadData = () => {
    const fresh = getDatabase();
    setDbState({ ...fresh });
    if (onRefresh) onRefresh();
  };

  // Selected route object
  const currentRoute = useMemo(() => {
    return dbState.routes.find((r) => r.id === selectedRouteId) || dbState.routes[0];
  }, [dbState.routes, selectedRouteId]);

  // Stops of the selected route, sorted by sequence_order
  const currentRouteStops = useMemo(() => {
    if (!currentRoute) return [];
    return dbState.routeStops
      .filter((rs) => rs.route_id === currentRoute.id)
      .sort((a, b) => a.sequence_order - b.sequence_order)
      .map((rs) => {
        const stopObj = dbState.stops.find((s) => s.id === rs.stop_id);
        return {
          ...rs,
          stopName: stopObj?.name || rs.stop_id,
        };
      });
  }, [dbState.routeStops, dbState.stops, currentRoute]);

  // Cumulative time for each stop in sequence
  const cumulativeTimes = useMemo(() => {
    let acc = 0;
    return currentRouteStops.map((rs, idx) => {
      if (idx === 0) {
        acc = 0;
      } else {
        acc += Number(rs.time_from_prev) || 0;
      }
      return acc;
    });
  }, [currentRouteStops]);

  // Map to find trips count per route
  const tripsCountByRoute = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of dbState.trips) {
      map.set(t.route_id, (map.get(t.route_id) || 0) + 1);
    }
    return map;
  }, [dbState.trips]);

  // Map to find stops count per route
  const stopsCountByRoute = useMemo(() => {
    const map = new Map<string, number>();
    for (const rs of dbState.routeStops) {
      map.set(rs.route_id, (map.get(rs.route_id) || 0) + 1);
    }
    return map;
  }, [dbState.routeStops]);

  // Handle Create Route
  const handleCreateRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      showToast('คุณไม่มีสิทธิ์แก้ไขข้อมูลเส้นทาง (โหมดอ่านอย่างเดียว)', 'error');
      return;
    }
    const cleanName = newRouteName.trim();
    if (!cleanName) {
      showToast('กรุณาระบุชื่อเส้นทางเดินรถ', 'error');
      return;
    }

    const res = createRoute(cleanName, newRouteStartStopId);
    if (res.success && res.route) {
      api.createRoute(cleanName, newRouteStartStopId).catch(() => {});
      showToast(res.message, 'success');
      reloadData();
      setSelectedRouteId(res.route.id);
      setIsAddRouteModalOpen(false);
      setNewRouteName('');
    } else {
      showToast(res.message, 'error');
    }
  };

  // Handle Edit Route Name
  const handleOpenEditRouteModal = () => {
    if (!canEdit) {
      showToast('คุณไม่มีสิทธิ์แก้ไขข้อมูลเส้นทาง (โหมดอ่านอย่างเดียว)', 'error');
      return;
    }
    if (currentRoute) {
      setEditRouteName(currentRoute.name);
      setIsEditRouteModalOpen(true);
    }
  };

  const handleSaveRouteName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const cleanName = editRouteName.trim();
    if (!cleanName) {
      showToast('กรุณาระบุชื่อเส้นทางเดินรถ', 'error');
      return;
    }
    if (currentRoute) {
      const res = updateRoute(currentRoute.id, cleanName);
      if (res.success) {
        api.updateRoute(currentRoute.id, cleanName).catch(() => {});
        showToast(res.message, 'success');
        reloadData();
        setIsEditRouteModalOpen(false);
      } else {
        showToast(res.message, 'error');
      }
    }
  };

  // Handle Delete Route
  const handleDeleteRoute = () => {
    if (!canEdit) {
      showToast('คุณไม่มีสิทธิ์ลบข้อมูลเส้นทาง (โหมดอ่านอย่างเดียว)', 'error');
      return;
    }
    if (!currentRoute) return;
    const targetRouteId = currentRoute.id;
    const res = deleteRoute(targetRouteId);
    if (res.success) {
      api.deleteRoute(targetRouteId).catch(() => {});
      showToast(res.message, 'success');
      reloadData();
      setIsDeleteRouteModalOpen(false);
      const remaining = dbState.routes.filter((r) => r.id !== targetRouteId);
      if (remaining.length > 0) {
        setSelectedRouteId(remaining[0].id);
      }
    } else {
      showToast(res.message, 'error');
    }
  };

  // Handle Add Stop to Route
  const handleAddStop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      showToast('คุณไม่มีสิทธิ์แก้ไขข้อมูลเส้นทาง (โหมดอ่านอย่างเดียว)', 'error');
      return;
    }
    if (!currentRoute) return;

    let targetStopId = selectedStopIdToAdd;
    if (isCustomStopMode) {
      const cleanCustom = customStopName.trim();
      if (!cleanCustom) {
        showToast('กรุณาระบุชื่อจุดจอดใหม่', 'error');
        return;
      }
      const newStopRes = addNewStopMaster(cleanCustom);
      if (newStopRes.success && newStopRes.stop) {
        targetStopId = newStopRes.stop.id;
        api.createStop(cleanCustom).catch(() => {});
      } else {
        showToast(newStopRes.message, 'error');
        return;
      }
    }

    const time = Math.max(1, Number(newStopTimeFromPrev) || 5);
    const res = addStopToRoute(currentRoute.id, targetStopId, time);
    if (res.success) {
      api.addRouteStop(currentRoute.id, targetStopId, time).catch(() => {});
      showToast(res.message, 'success');
      reloadData();
      setIsAddStopModalOpen(false);
      setCustomStopName('');
      setIsCustomStopMode(false);
      setNewStopTimeFromPrev(5);
    } else {
      showToast(res.message, 'error');
    }
  };

  // Handle Stop Time Change
  const handleTimeChange = (routeStopId: string, valStr: string) => {
    if (!canEdit) return;
    const val = parseInt(valStr, 10);
    if (isNaN(val) || val < 0) return;
    updateRouteStopTime(routeStopId, val);
    api.updateRouteStopTime(routeStopId, val).catch(() => {});
    reloadData();
  };

  // Handle Reorder Stop
  const handleReorder = (routeStopId: string, direction: 'up' | 'down') => {
    if (!canEdit) return;
    if (!currentRoute) return;
    const res = reorderRouteStops(currentRoute.id, routeStopId, direction);
    if (res.success) {
      api.reorderRouteStops(currentRoute.id, routeStopId, direction).catch(() => {});
      reloadData();
    } else {
      showToast(res.message, 'error');
    }
  };

  // Handle Remove Stop
  const handleConfirmDeleteStop = () => {
    if (!canEdit) return;
    if (!deleteStopTarget) return;
    const targetRsId = deleteStopTarget.id;
    const res = removeStopFromRoute(targetRsId);
    if (res.success) {
      api.removeRouteStop(targetRsId).catch(() => {});
      showToast(res.message, 'success');
      reloadData();
      setDeleteStopTarget(null);
    } else {
      showToast(res.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Read-Only Notice Banner */}
      {!canEdit && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-2xl text-xs font-medium flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>โหมดอ่านอย่างเดียว:</strong> บทบาทของคุณ ({currentUser?.position_id || 'Staff'}) ไม่มีสิทธิ์แก้ไขเส้นทางเดินรถ (SCR07 can_edit = 0)
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/80 text-amber-800">
            Read Only
          </span>
        </div>
      )}

      {/* Header Banner - Matching Image 2 */}
      <div className="bg-gradient-to-r from-[#ba4905] via-[#c85208] to-[#9e3a00] rounded-2xl p-5 md:p-6 text-white shadow-md relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 relative z-10">
          <div className="space-y-2 max-w-3xl">
            {/* Top Badge */}
            <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur-xs text-white text-[11px] font-bold rounded-full tracking-wide">
              การจัดเส้นทางเดินรถ
            </span>

            {/* Title with Route Icon */}
            <h2 className="text-lg md:text-xl font-bold flex items-center gap-2.5 tracking-tight text-white">
              <RouteIcon className="w-5 h-5 text-white shrink-0" />
              <span>ระบบจัดเส้นทางการเดินรถ & คำนวณเวลาอัตโนมัติ (Route Management)</span>
            </h2>

            {/* Subtitle */}
            <p className="text-xs md:text-sm text-orange-100 font-normal leading-relaxed">
              กำหนดเส้นทางเดินรถเป็นจุดจอด ใน 1 เส้นทางมีได้หลายจุดจอด จุดจอดอยู่ได้หลายเส้นทาง และระบบจะคำนวณเวลารวมของแต่ละเส้นทางโดยอัตโนมัติจากทุกจุดจอด
            </p>
          </div>

          {/* "+ เพิ่มเส้นทางใหม่" Button */}
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setNewRouteName('');
                setNewRouteStartStopId('STP01');
                setIsAddRouteModalOpen(true);
              }}
              className="shrink-0 bg-white hover:bg-orange-50 text-[#ba4905] font-bold text-xs md:text-sm px-4 py-2.5 rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer self-start"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มเส้นทางใหม่</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: รายการเส้นทางเดินรถ */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 px-1">
            <RouteIcon className="w-4 h-4 text-orange-600" />
            <span>รายการเส้นทางเดินรถ ({dbState.routes.length} เส้นทาง)</span>
          </div>

          <div className="space-y-2.5">
            {dbState.routes.map((route) => {
              const isSelected = route.id === selectedRouteId;
              const stopsCount = stopsCountByRoute.get(route.id) || 0;
              const tripsCount = tripsCountByRoute.get(route.id) || 0;

              return (
                <div
                  key={route.id}
                  onClick={() => setSelectedRouteId(route.id)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer relative ${
                    isSelected
                      ? 'border-2 border-orange-500 bg-orange-50/30 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="border border-slate-300 bg-white text-slate-800 text-[11px] font-mono font-bold px-2 py-0.5 rounded-md">
                      {route.id}
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 transition-colors ${
                        isSelected ? 'text-orange-600 font-bold' : 'text-slate-300'
                      }`}
                    />
                  </div>

                  <p className="text-xs font-bold text-slate-800 mt-2 leading-snug line-clamp-2">
                    {route.name}
                  </p>

                  <div className="flex items-center justify-between text-xs mt-3 pt-2 border-t border-slate-100">
                    <span className="text-orange-600 font-bold flex items-center gap-1 text-[11px]">
                      <Clock className="w-3.5 h-3.5" />
                      <span>รวม {route.total_time} นาที</span>
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {stopsCount} จุดจอด &bull; {tripsCount} รอบเดินรถ
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: รายละเอียดเส้นทาง & จุดจอด */}
        <div className="lg:col-span-8">
          {currentRoute ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              {/* Header Details */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="border border-slate-300 bg-white text-slate-800 text-[11px] font-mono font-bold px-2 py-0.5 rounded-md">
                      {currentRoute.id}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                      คำนวณเวลารวมอัตโนมัติ
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                    {currentRoute.name}
                  </h3>
                </div>

                {/* Edit & Delete Action Buttons */}
                {canEdit && (
                  <div className="flex items-center gap-2 self-start shrink-0">
                    <button
                      type="button"
                      onClick={handleOpenEditRouteModal}
                      className="border border-slate-200 hover:border-slate-300 bg-white text-slate-700 hover:text-slate-900 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-slate-500" />
                      <span>แก้ไขชื่อ</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsDeleteRouteModalOpen(true)}
                      className="border border-rose-200 hover:border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-600 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ลบเส้นทาง</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Time Summary Banner - Matching Image 2 */}
              <div className="bg-amber-50/70 border border-amber-200/90 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-amber-900/80">
                      เวลารวมทั้งเส้นทาง (คำนวณอัตโนมัติ)
                    </p>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-slate-900">
                        {currentRoute.total_time} นาที
                      </span>
                      <span className="text-xs text-slate-500 font-normal">
                        (จากทั้งหมด {currentRouteStops.length} จุดจอด)
                      </span>
                    </div>
                  </div>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStopIdToAdd('STP02');
                      setNewStopTimeFromPrev(5);
                      setIsCustomStopMode(false);
                      setCustomStopName('');
                      setIsAddStopModalOpen(true);
                    }}
                    className="bg-[#f95700] hover:bg-orange-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer self-start sm:self-center"
                  >
                    <Plus className="w-4 h-4" />
                    <span>เพิ่มจุดจอดในเส้นทาง</span>
                  </button>
                )}
              </div>

              {/* Sequence of Stops List */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 tracking-wide uppercase">
                    <MapPin className="w-4 h-4 text-orange-600" />
                    <span>ลำดับจุดจอดและเวลาเดินทาง (SEQUENCE OF STOPS)</span>
                  </div>
                  <span className="text-[11px] text-slate-500 italic">
                    * จุดแรกเวลาเป็น 0 นาที จุดถัดไปคำนวณเวลาจากจุดก่อนหน้า
                  </span>
                </div>

                <div className="space-y-2">
                  {currentRouteStops.map((rs, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === currentRouteStops.length - 1;

                    return (
                      <div
                        key={rs.id}
                        className="border border-slate-200 rounded-xl p-3 bg-white hover:border-slate-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                      >
                        {/* Stop Sequence & Name */}
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                            {idx + 1}
                          </span>

                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 text-sm">
                                {rs.stopName}
                              </span>

                              {isFirst && (
                                <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold px-2 py-0.5 rounded-md">
                                  จุดเริ่มต้น (0 นาที)
                                </span>
                              )}

                              {isLast && !isFirst && (
                                <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold px-2 py-0.5 rounded-md">
                                  จุดปลายทาง (สะสม {cumulativeTimes[idx]} นาที)
                                </span>
                              )}

                              {!isFirst && !isLast && (
                                <span className="bg-orange-50 text-orange-700 border border-orange-200 text-[10px] font-semibold px-2 py-0.5 rounded-md">
                                  สะสม {cumulativeTimes[idx]} นาที
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                              รหัสจุดจอด: {rs.stop_id}
                            </p>
                          </div>
                        </div>

                        {/* Controls on Right */}
                        <div className="flex items-center gap-2.5 self-end sm:self-center">
                          {isFirst ? (
                            <div className="bg-slate-100 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-semibold">
                              0 นาที
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-slate-500 font-medium">บวก:</span>
                              <input
                                type="number"
                                min="1"
                                max="180"
                                disabled={!canEdit}
                                value={rs.time_from_prev}
                                onChange={(e) => handleTimeChange(rs.id, e.target.value)}
                                className="w-14 text-center font-bold text-sm border border-slate-300 rounded-lg py-1 px-1 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent disabled:bg-slate-50 disabled:text-slate-500"
                              />
                              <span className="text-xs text-slate-500 font-medium">นาที</span>
                            </div>
                          )}

                          {canEdit && (
                            <div className="flex items-center gap-1 pl-1">
                              <button
                                type="button"
                                disabled={isFirst}
                                onClick={() => handleReorder(rs.id, 'up')}
                                title="เลื่อนขึ้น"
                                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer transition-colors"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={isLast}
                                onClick={() => handleReorder(rs.id, 'down')}
                                title="เลื่อนลง"
                                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer transition-colors"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => setDeleteStopTarget({ id: rs.id, stopName: rs.stopName })}
                                title="ลบจุดจอดนี้ออกจากเส้นทาง"
                                className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-400 hover:text-rose-600 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
              <RouteIcon className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-600">ไม่มีข้อมูลเส้นทางเดินรถ</p>
              <p className="text-xs text-slate-400">กดปุ่ม "+ เพิ่มเส้นทางใหม่" เพื่อเริ่มต้นจัดเส้นทาง</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal: เพิ่มเส้นทางใหม่ */}
      {isAddRouteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <RouteIcon className="w-5 h-5 text-orange-600" />
                <span>เพิ่มเส้นทางเดินรถใหม่</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddRouteModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoute} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ชื่อเส้นทางเดินรถ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น เส้นทางที่ 4 (ม.มหานคร - นิคมลาดกระบัง - ม.มหานคร)"
                  value={newRouteName}
                  onChange={(e) => setNewRouteName(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  จุดจอดเริ่มต้น (ลำดับที่ 1)
                </label>
                <select
                  value={newRouteStartStopId}
                  onChange={(e) => setNewRouteStartStopId(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                >
                  {dbState.stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.id})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  * จุดเริ่มต้นเวลาจะถูกตั้งเป็น 0 นาทีอัตโนมัติ คุณสามารถเพิ่มจุดจอดอื่นๆ ต่อท้ายได้
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddRouteModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#f95700] hover:bg-orange-600 text-white cursor-pointer shadow-xs"
                >
                  สร้างเส้นทาง
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: แก้ไขชื่อเส้นทาง */}
      {isEditRouteModalOpen && currentRoute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Pencil className="w-4 h-4 text-orange-600" />
                <span>แก้ไขชื่อเส้นทางเดินรถ ({currentRoute.id})</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsEditRouteModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRouteName} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ชื่อเส้นทางเดินรถ <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={editRouteName}
                  onChange={(e) => setEditRouteName(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditRouteModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#f95700] hover:bg-orange-600 text-white cursor-pointer shadow-xs"
                >
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: ยืนยันลบเส้นทาง */}
      {isDeleteRouteModalOpen && currentRoute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-100">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="font-bold text-slate-900 text-center text-base">
              ยืนยันการลบเส้นทางเดินรถ?
            </h3>
            <p className="text-xs text-slate-500 text-center mt-1.5 leading-relaxed">
              คุณต้องการลบ <strong>"{currentRoute.name}"</strong> ({currentRoute.id}) ออกจากระบบหรือไม่? ข้อมูลจุดจอดในเส้นทางนี้จะถูกลบทั้งหมด
            </p>

            <div className="flex items-center justify-center gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setIsDeleteRouteModalOpen(false)}
                className="flex-1 py-2 px-3 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleDeleteRoute}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: เพิ่มจุดจอดในเส้นทาง */}
      {isAddStopModalOpen && currentRoute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Plus className="w-4 h-4 text-orange-600" />
                <span>เพิ่มจุดจอดในเส้นทาง ({currentRoute.id})</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddStopModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddStop} className="space-y-4 pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCustomStopMode(false)}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    !isCustomStopMode
                      ? 'border-orange-500 bg-orange-50 text-orange-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  เลือกจากจุดจอดที่มีอยู่
                </button>
                <button
                  type="button"
                  onClick={() => setIsCustomStopMode(true)}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    isCustomStopMode
                      ? 'border-orange-500 bg-orange-50 text-orange-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  สร้างจุดจอดใหม่
                </button>
              </div>

              {!isCustomStopMode ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    เลือกจุดจอด
                  </label>
                  <select
                    value={selectedStopIdToAdd}
                    onChange={(e) => setSelectedStopIdToAdd(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  >
                    {dbState.stops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.id})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ชื่อจุดจอดใหม่ <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น ซอยมิตรไมตรี 5 / ตลาดหนองจอก"
                    value={customStopName}
                    onChange={(e) => setCustomStopName(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  เวลาเดินทางจากจุดก่อนหน้า (นาที) <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="180"
                    required
                    value={newStopTimeFromPrev}
                    onChange={(e) => setNewStopTimeFromPrev(Number(e.target.value))}
                    className="w-24 text-center font-bold text-sm px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  <span className="text-xs text-slate-600 font-semibold">นาที</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  * ระบบจะนำเวลานี้ไปบวกรวมในเวลารวมของเส้นทางโดยอัตโนมัติ
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddStopModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#f95700] hover:bg-orange-600 text-white cursor-pointer shadow-xs"
                >
                  เพิ่มจุดจอด
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: ยืนยันลบจุดจอด */}
      {deleteStopTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-100">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="font-bold text-slate-900 text-center text-base">
              นำจุดจอดออกจากเส้นทาง?
            </h3>
            <p className="text-xs text-slate-500 text-center mt-1.5 leading-relaxed">
              ต้องการนำจุดจอด <strong>"{deleteStopTarget.stopName}"</strong> ออกจากเส้นทางนี้หรือไม่? ระบบจะคำนวณเวลารวมและจัดลำดับจุดจอดที่เหลือใหม่โดยอัตโนมัติ
            </p>

            <div className="flex items-center justify-center gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setDeleteStopTarget(null)}
                className="flex-1 py-2 px-3 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStop}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 animate-in slide-in-from-bottom-5 duration-200 ${
            toast.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {toast.type === 'success' ? (
            <Check className="w-4 h-4 text-emerald-600" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};

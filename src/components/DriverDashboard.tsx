import React, { useState, useEffect, useMemo } from 'react';
import {
  CarFront,
  Bus,
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  LogOut,
  Play,
  CheckCheck,
  Search,
  Phone,
  Ticket,
  Calendar,
  Navigation,
  Radio,
  SlidersHorizontal,
  ChevronDown,
  RotateCcw,
  Sparkles,
  FileSpreadsheet,
  UserX,
  QrCode,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { QrScannerModal } from './QrScannerModal';
import {
  Employee,
  BusRoute,
  Bus as BusType,
  TripRound,
} from '../types';
import {
  getTodayDateStr,
  getTomorrowDateStr,
  formatThaiDate,
  useRealtimeClock,
} from '../utils/dateTime';
import {
  getDatabase,
  getTripsWithDetails,
  TripWithDetails,
  startTrip,
  assignTripDriver,
  updateTripCurrentStop,
  completeTrip,
  resetTripStatus,
  checkInPassengerByQr,
  togglePassengerCheckIn,
  getTripPassengers,
  getTripCompletionSummary,
  purgeCancelledBookings,
  PassengerManifestItem,
  TripCompletionSummary,
} from '../data/mockDatabase';
import { TripCompletionSummaryModal } from './TripCompletionSummaryModal';
import { api } from '../services/api';

interface DriverDashboardProps {
  employee: Employee;
  onLogout: () => void;
}

export const DriverDashboard: React.FC<DriverDashboardProps> = ({
  employee,
  onLogout,
}) => {
  const { timeStr } = useRealtimeClock();
  const todayStr = getTodayDateStr();
  const tomorrowStr = getTomorrowDateStr();

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [allDayTrips, setAllDayTrips] = useState<TripWithDetails[]>([]);
  const [tripScope, setTripScope] = useState<'all' | 'assigned'>('all');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('all');
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string>('');
  const [passengers, setPassengers] = useState<PassengerManifestItem[]>([]);
  const [ticketInput, setTicketInput] = useState<string>('');
  const [isQrScannerOpen, setIsQrScannerOpen] = useState<boolean>(false);
  const [passengerViewingQr, setPassengerViewingQr] = useState<PassengerManifestItem | null>(null);
  const [scannerNotice, setScannerNotice] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const [manifestFilter, setManifestFilter] = useState<'all' | 'confirmed' | 'checked_in' | 'passed'>('all');
  const [passengerSearch, setPassengerSearch] = useState<string>('');
  const [isOnDuty, setIsOnDuty] = useState<boolean>(false);

  const loadDriverData = () => {
    const db = getDatabase();
    setRoutes(db.routes || []);
    const allTrips = getTripsWithDetails(selectedDate);
    setAllDayTrips(allTrips);

    if (allTrips.length > 0) {
      if (!selectedTripId || !allTrips.some((t) => t.id === selectedTripId)) {
        const inProg = allTrips.find((t) => t.status === 'in_progress');
        const myFirst = allTrips.find((t) => t.employee_id === employee.id);
        const activeTrip = inProg || myFirst || allTrips[0];
        setSelectedTripId(activeTrip.id);
      }
    }
  };

  useEffect(() => {
    // ล้างข้อมูลตั๋วที่ยกเลิกค้างจากเวอร์ชันเก่าโดยอัตโนมัติ เพื่อไม่ให้ค้างในระบบหรือหน้าคนขับ
    const purgeRes = purgeCancelledBookings();
    if (purgeRes.purgedCount > 0) {
      setScannerNotice({
        type: 'info',
        message: `ระบบได้ตรวจพบและล้างตั๋วที่ยกเลิกจากเวอร์ชันก่อนหน้าออกจากระบบเรียบร้อยแล้ว (${purgeRes.purgedCount} รายการ)`,
      });
    }
  }, []);

  useEffect(() => {
    loadDriverData();
  }, [selectedDate, employee.id]);

  useEffect(() => {
    if (selectedTripId) {
      const pList = getTripPassengers(selectedTripId).filter((p) => p.status !== 'cancelled');
      setPassengers(pList);
    } else {
      setPassengers([]);
    }
  }, [selectedTripId]);

  useEffect(() => {
    const handleDbChange = () => {
      loadDriverData();
      if (selectedTripId) {
        setPassengers(getTripPassengers(selectedTripId).filter((p) => p.status !== 'cancelled'));
      }
    };

    window.addEventListener('storage', handleDbChange);
    window.addEventListener('mut_db_updated', handleDbChange);
    const interval = setInterval(handleDbChange, 2500);

    return () => {
      window.removeEventListener('storage', handleDbChange);
      window.removeEventListener('mut_db_updated', handleDbChange);
      clearInterval(interval);
    };
  }, [selectedTripId, selectedDate, employee.id]);

  const [summaryModalTripId, setSummaryModalTripId] = useState<string | null>(null);
  const [currentSummary, setCurrentSummary] = useState<TripCompletionSummary | null>(null);
  const [confirmCloseTripId, setConfirmCloseTripId] = useState<string | null>(null);

  const myAssignedCount = useMemo(() => {
    return allDayTrips.filter((t) => t.employee_id === employee.id).length;
  }, [allDayTrips, employee.id]);

  const displayedTrips = useMemo(() => {
    return allDayTrips.filter((t) => {
      if (tripScope === 'assigned' && t.employee_id !== employee.id) {
        return false;
      }
      if (selectedRouteId !== 'all' && t.route_id !== selectedRouteId) {
        return false;
      }
      return true;
    });
  }, [allDayTrips, tripScope, selectedRouteId, employee.id]);

  const currentTrip = useMemo(() => {
    return allDayTrips.find((t) => t.id === selectedTripId) || allDayTrips[0] || null;
  }, [allDayTrips, selectedTripId]);

  const handleTakeOverTrip = (tripId: string) => {
    const res = assignTripDriver(tripId, employee.id);
    if (res.success) {
      setScannerNotice({ type: 'success', message: res.message });
      setSelectedTripId(tripId);
      loadDriverData();
      setPassengers(getTripPassengers(tripId));
    } else {
      setScannerNotice({ type: 'error', message: res.message });
    }
  };

  const isAtDestination = useMemo(() => {
    if (!currentTrip || !currentTrip.stops || currentTrip.stops.length === 0) return false;
    const lastStop = currentTrip.stops[currentTrip.stops.length - 1];
    return currentTrip.current_stop_sequence === lastStop.sequence_order;
  }, [currentTrip]);

  const getRouteMeta = (routeId: string) => {
    if (routeId === 'RT01') {
      return {
        badge: 'bg-blue-100 text-blue-800 border-blue-200',
        activePill: 'bg-blue-600 text-white shadow-xs',
        borderAccent: 'border-blue-300',
        bgAccent: 'bg-blue-50/50',
        dotColor: 'bg-blue-600',
        shortTitle: 'สาย 1 (สีน้ำเงิน)',
      };
    }
    if (routeId === 'RT02') {
      return {
        badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        activePill: 'bg-emerald-600 text-white shadow-xs',
        borderAccent: 'border-emerald-300',
        bgAccent: 'bg-emerald-50/50',
        dotColor: 'bg-emerald-600',
        shortTitle: 'สาย 2 (สีเขียว)',
      };
    }
    return {
      badge: 'bg-purple-100 text-purple-800 border-purple-200',
      activePill: 'bg-purple-600 text-white shadow-xs',
      borderAccent: 'border-purple-300',
      bgAccent: 'bg-purple-50/50',
      dotColor: 'bg-purple-600',
      shortTitle: 'สาย 3 (สีม่วง)',
    };
  };

  const handleStartTrip = (tripId: string) => {
    setIsOnDuty(true);
    const res = startTrip(tripId);
    api.updateTripStatus(tripId, 'in_progress').catch(() => {});
    setScannerNotice({ type: 'success', message: res.message });
    loadDriverData();
    setPassengers(getTripPassengers(tripId));
  };

  const handleUpdateStop = (tripId: string, stopId: string, seq: number) => {
    if (!currentTrip || currentTrip.status !== 'in_progress') {
      setScannerNotice({
        type: 'error',
        message: 'ไม่สามารถเลือกจุดจอดได้: รอบรถยังไม่ได้เริ่มออกเดินทาง กรุณากดปุ่ม "เริ่มออกเดินทาง (Start Trip)" ก่อน',
      });
      return;
    }
    const res = updateTripCurrentStop(tripId, stopId, seq);
    if (!res.success) {
      setScannerNotice({ type: 'error', message: res.message });
      return;
    }
    api.updateTripStatus(tripId, 'in_progress', { current_stop_id: stopId, current_stop_sequence: seq }).catch(() => {});
    setScannerNotice({ type: 'info', message: res.message });
    loadDriverData();
    setPassengers(getTripPassengers(tripId));
  };

  const handleRequestCompleteTrip = (tripId: string) => {
    const target = allDayTrips.find((t) => t.id === tripId);
    if (!target || target.status !== 'in_progress') {
      setScannerNotice({
        type: 'error',
        message: 'ไม่สามารถปิดงานได้: รอบรถยังไม่ได้เริ่มออกเดินทาง (ต้องอยู่ในสถานะกำลังเดินทาง In Progress เท่านั้น)',
      });
      return;
    }

    const lastStop = target.stops && target.stops.length > 0 ? target.stops[target.stops.length - 1] : null;
    if (lastStop && target.current_stop_sequence !== lastStop.sequence_order) {
      setScannerNotice({
        type: 'error',
        message: `ไม่สามารถปิดงานได้: รถต้องถึงจุดจอดปลายทาง (${lastStop.stopName}) ก่อนเท่านั้น กรุณาบันทึกตำแหน่งรถให้ถึงจุดปลายทางใน Stop Tracker ก่อนปิดงาน`,
      });
      return;
    }

    setConfirmCloseTripId(tripId);
  };

  const handleConfirmCloseTrip = (tripId: string) => {
    setConfirmCloseTripId(null);
    const target = allDayTrips.find((t) => t.id === tripId);
    if (!target || target.status !== 'in_progress') {
      setScannerNotice({
        type: 'error',
        message: 'ไม่สามารถปิดงานได้: รอบรถยังไม่ได้เริ่มออกเดินทาง',
      });
      return;
    }

    const lastStop = target.stops && target.stops.length > 0 ? target.stops[target.stops.length - 1] : null;
    if (lastStop && target.current_stop_sequence !== lastStop.sequence_order) {
      setScannerNotice({
        type: 'error',
        message: `ไม่สามารถปิดงานได้: รถยังไม่ถึงจุดปลายทาง (${lastStop.stopName})`,
      });
      return;
    }

    const res = completeTrip(tripId);
    if (!res.success) {
      setScannerNotice({ type: 'error', message: res.message });
      return;
    }
    api.updateTripStatus(tripId, 'completed').catch(() => {});
    setScannerNotice({ type: 'success', message: res.message });
    loadDriverData();
    setPassengers(getTripPassengers(tripId));

    if (res.summary) {
      setCurrentSummary(res.summary);
      setSummaryModalTripId(tripId);
    } else {
      const sum = getTripCompletionSummary(tripId);
      setCurrentSummary(sum);
      setSummaryModalTripId(tripId);
    }
  };

  const handleOpenSummary = (tripId: string) => {
    const sum = getTripCompletionSummary(tripId);
    if (sum) {
      setCurrentSummary(sum);
      setSummaryModalTripId(tripId);
    } else {
      setScannerNotice({ type: 'info', message: 'ไม่พบข้อมูลสรุปสำหรับรอบรถนี้' });
    }
  };

  const handleCheckInByTicket = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!ticketInput.trim()) return;

    if (currentTrip && (currentTrip.status === 'completed' || currentTrip.status === 'cancelled')) {
      setScannerNotice({
        type: 'error',
        message: 'ไม่สามารถ Check-in ได้: รอบรถนี้สิ้นสุดการเดินทางหรือถูกยกเลิกแล้ว',
      });
      return;
    }

    const res = checkInPassengerByQr(ticketInput, currentTrip?.id);
    if (res.success) {
      setScannerNotice({ type: 'success', message: res.message });
      setTicketInput('');
      setPassengers(getTripPassengers(selectedTripId).filter((p) => p.status !== 'cancelled'));
      loadDriverData();
    } else {
      setScannerNotice({ type: 'error', message: res.message });
    }
  };

  const handleToggleCheckIn = (detailId: string) => {
    const target = passengers.find((p) => p.bookingDetailId === detailId);
    if (target && target.status === 'cancelled') {
      setScannerNotice({ type: 'error', message: 'ตั๋วนี้ถูกยกเลิกแล้ว ไม่สามารถเช็คอินขึ้นรถได้' });
      return;
    }

    if (currentTrip && (currentTrip.status === 'completed' || currentTrip.status === 'cancelled')) {
      setScannerNotice({
        type: 'error',
        message: 'ไม่สามารถ Check-in ได้: รอบรถนี้สิ้นสุดการเดินทางหรือถูกยกเลิกแล้ว',
      });
      return;
    }

    const res = togglePassengerCheckIn(detailId);
    setScannerNotice({ type: res.success ? 'info' : 'error', message: res.message });
    setPassengers(getTripPassengers(selectedTripId).filter((p) => p.status !== 'cancelled'));
    loadDriverData();
  };

  const passengerStats = useMemo(() => {
    const totalBookedSeats = passengers.reduce((sum, p) => p.status !== 'cancelled' ? sum + p.seatsCount : sum, 0);
    const checkedInSeats = passengers.reduce((sum, p) => p.status === 'checked_in' ? sum + p.seatsCount : sum, 0);
    const passedSeats = passengers.reduce((sum, p) => p.isPassedStop && p.status === 'confirmed' ? sum + p.seatsCount : sum, 0);
    const capacity = currentTrip?.bus.capacity || 9;
    const capacityPercent = Math.min(100, Math.round((totalBookedSeats / capacity) * 100));

    return {
      totalBookedSeats,
      checkedInSeats,
      passedSeats,
      capacity,
      capacityPercent,
      passengersCount: passengers.filter(p => p.status !== 'cancelled').length,
      checkedInCount: passengers.filter(p => p.status === 'checked_in').length,
    };
  }, [passengers, currentTrip]);

  const filteredPassengers = useMemo(() => {
    return passengers.filter((p) => {
      // ตั๋วที่ยกเลิกแล้ว (cancelled) จะไม่แสดงบนหน้าคนขับเด็ดขาด
      if (p.status === 'cancelled') return false;

      if (manifestFilter === 'confirmed' && p.status !== 'confirmed') return false;
      if (manifestFilter === 'checked_in' && p.status !== 'checked_in') return false;
      if (manifestFilter === 'passed' && !p.isPassedStop) return false;

      if (passengerSearch.trim()) {
        const q = passengerSearch.toLowerCase().trim();
        const matchName = p.userName.toLowerCase().includes(q);
        const matchCode = p.bookingCode.toLowerCase().includes(q);
        const matchStop = p.boardingStopName.toLowerCase().includes(q) || p.dropoffStopName.toLowerCase().includes(q);
        const matchPhone = p.userTel.includes(q);
        if (!matchName && !matchCode && !matchStop && !matchPhone) return false;
      }

      return true;
    });
  }, [passengers, manifestFilter, passengerSearch]);

  return (
    <div className="min-h-screen bg-slate-100 font-sans pb-16">
      <header className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white shadow-lg sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-13 h-13 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shrink-0 shadow-inner">
                <CarFront className="w-7 h-7 text-emerald-300" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 text-[11px] font-bold tracking-wider uppercase border border-emerald-400/20">
                    MUT Shuttle Bus • แดชบอร์ดพนักงานขับรถ (Driver Portal)
                  </span>
                  <span className="text-xs text-emerald-100 font-mono bg-white/10 px-2 py-0.5 rounded border border-white/10">
                    รหัสพนักงาน: {employee.id}
                  </span>
                </div>
                <h1 className="text-lg sm:text-xl font-black text-white mt-0.5 flex items-center gap-2">
                  <span>{employee.name}</span>
                  <span className="text-xs font-normal text-emerald-200 hidden sm:inline">
                    (ตำแหน่ง: พนักงานขับรถ • แผนกยานพาหนะ)
                  </span>
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 self-end md:self-auto">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                </span>
                <span className="font-mono font-bold">{timeStr} น.</span>
              </div>

              <div
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                  isOnDuty
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                    : 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOnDuty ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span>{isOnDuty ? 'กำลังปฏิบัติหน้าที่ (On Duty)' : 'รอปฏิบัติหน้าที่ (Off Duty)'}</span>
              </div>

              <button
                onClick={onLogout}
                className="px-3.5 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">ออกจากระบบ</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {scannerNotice && (
          <div
            className={`p-4 rounded-2xl flex items-center justify-between gap-3 shadow-md animate-fadeIn ${
              scannerNotice.type === 'success'
                ? 'bg-emerald-600 text-white'
                : scannerNotice.type === 'error'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-800 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              {scannerNotice.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : scannerNotice.type === 'error' ? (
                <AlertCircle className="w-5 h-5 shrink-0" />
              ) : (
                <Radio className="w-5 h-5 shrink-0" />
              )}
              <span>{scannerNotice.message}</span>
            </div>
            <button
              onClick={() => setScannerNotice(null)}
              className="text-white/80 hover:text-white text-xs font-bold px-2 py-1 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              ปิด
            </button>
          </div>
        )}

        {currentTrip ? (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 sm:p-6 bg-slate-50/80 border-b border-slate-200">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    <span
                      className={`text-xs font-black px-2.5 py-0.5 rounded-lg border ${
                        getRouteMeta(currentTrip.route_id).badge
                      }`}
                    >
                      {getRouteMeta(currentTrip.route_id).shortTitle}
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                      รอบที่ {currentTrip.id}
                    </span>
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      {currentTrip.service_date}
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {currentTrip.route.name}
                  </h2>

                  <div className="mt-2 flex items-center gap-4 text-xs text-slate-600 flex-wrap">
                    <span className="flex items-center gap-1 font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                      เวลาออกเดินทาง: {currentTrip.departure_time} น.
                    </span>
                    <span className="flex items-center gap-1 font-medium bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                      <Bus className="w-3.5 h-3.5 text-slate-500" />
                      ทะเบียน: <strong>{currentTrip.bus.license_plate}</strong> ({currentTrip.bus.bus_type} {currentTrip.bus.capacity} ที่นั่ง)
                    </span>
                    <span className="flex items-center gap-1 font-medium bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                      <Users className="w-3.5 h-3.5 text-slate-500" />
                      จองแล้ว <strong>{passengerStats.totalBookedSeats}</strong> / {passengerStats.capacity} คน ({passengerStats.capacityPercent}%)
                    </span>
                    {currentTrip.employee_id === employee.id ? (
                      <span className="flex items-center gap-1.5 font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-300">
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                        มอบหมายให้คุณ ({employee.name})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 font-medium text-slate-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-300">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                        <span>คนขับที่มอบหมาย: <strong>{currentTrip.driver?.name || 'พนักงานขับรถ'}</strong></span>
                        <button
                          type="button"
                          onClick={() => handleTakeOverTrip(currentTrip.id)}
                          className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] transition-colors cursor-pointer shadow-2xs"
                          title="กดเพื่อสลับมารับหน้าที่ขับรอบนี้"
                        >
                          สลับมารับหน้าที่รอบนี้
                        </button>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  {currentTrip.status === 'scheduled' ? (
                    <button
                      onClick={() => handleStartTrip(currentTrip.id)}
                      className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-all cursor-pointer active:scale-95"
                    >
                      <Play className="w-5 h-5 fill-white" />
                      <span>เริ่มออกเดินทาง (Start Trip)</span>
                    </button>
                  ) : currentTrip.status === 'in_progress' ? (
                    <>
                      <div className="px-3.5 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold flex items-center gap-2 border border-amber-300 animate-pulse">
                        <Radio className="w-4 h-4 text-amber-700" />
                        <span>กำลังเดินทาง (In Progress)</span>
                      </div>
                      <button
                        type="button"
                        disabled={!isAtDestination}
                        onClick={() => handleRequestCompleteTrip(currentTrip.id)}
                        title={
                          !isAtDestination
                            ? `ยังไม่สามารถปิดงานได้: รถต้องถึงจุดจอดปลายทาง (${currentTrip.stops[currentTrip.stops.length - 1]?.stopName || 'ปลายทาง'}) ก่อนเท่านั้น`
                            : 'กดเพื่อปิดงานรอบรถนี้และดูรายงานสรุปผล'
                        }
                        className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
                          isAtDestination
                            ? 'bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 text-white shadow-lg ring-2 ring-emerald-400/40 animate-pulse cursor-pointer active:scale-95'
                            : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-80'
                        }`}
                      >
                        <CheckCheck className={`w-4 h-4 ${isAtDestination ? 'text-emerald-300' : 'text-slate-400'}`} />
                        <span>
                          {isAtDestination
                            ? '🏁 ปิดงานรอบรถนี้ (ดูสรุปผล)'
                            : 'ปิดงาน (ต้องถึงปลายทางก่อน)'}
                        </span>
                      </button>
                    </>
                  ) : currentTrip.status === 'completed' ? (
                    <>
                      <div className="px-3.5 py-2 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center gap-2 border border-emerald-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>รอบรถนี้ปิดงานแล้ว (Completed)</span>
                      </div>
                      <button
                        onClick={() => handleOpenSummary(currentTrip.id)}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-95"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        <span>ดูรายงานสรุปผลรอบรถ</span>
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-6 border-b border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-blue-600" />
                    <span>ลำดับจุดจอดและควบคุมตำแหน่งรถปัจจุบัน (Stop Tracker)</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    * เมื่อกดบันทึกตำแหน่งรถถึงจุดจอดใด ผู้โดยสารที่จองป้ายก่อนหน้าจะเห็นสถานะ <strong>"รถเลยป้ายที่คุณจองไว้แล้ว"</strong> เป็นสีแดงโดยอัตโนมัติ
                  </p>
                </div>

                {isOnDuty && currentTrip.status === 'in_progress' && currentTrip.current_stop_id ? (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold border border-blue-200">
                    <MapPin className="w-3.5 h-3.5 text-blue-600" />
                    <span>จุดปัจจุบัน: ลำดับที่ {currentTrip.current_stop_sequence} ({currentTrip.stops.find(s => s.stop_id === currentTrip.current_stop_id)?.stopName})</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>สถานะ: ยังไม่ออกเดินทาง (กด "เริ่มออกเดินทาง" เพื่อเริ่มนับจุดจอด)</span>
                  </div>
                )}
              </div>

              {(!isOnDuty || currentTrip.status === 'scheduled') && (
                <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex items-center gap-3 shadow-2xs">
                  <div className="w-8 h-8 rounded-xl bg-amber-200/80 text-amber-800 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4 text-amber-700" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-bold text-amber-950">
                      รอบรถนี้ยังไม่ได้เริ่มออกเดินทาง (สถานะ: รอเดินทาง)
                    </p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      ระบบบันทึกจุดจอดและการปิดงานจะปลดล็อคให้ใช้งานได้โดยอัตโนมัติ หลังกดปุ่ม <strong className="text-amber-950 font-black">"เริ่มออกเดินทาง (Start Trip)"</strong> ด้านบน
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                {currentTrip.stops.map((st, idx) => {
                  const isTripRunning = isOnDuty && currentTrip.status === 'in_progress';
                  const currentSeq = isTripRunning ? (currentTrip.current_stop_sequence || 0) : 0;
                  const isCurrent = isTripRunning && st.sequence_order === currentSeq;
                  const isPassed = isTripRunning && currentSeq > st.sequence_order;
                  const isLastStop = idx === currentTrip.stops.length - 1;

                  return (
                    <div
                      key={`${st.route_id}-${st.stop_id}-${idx}`}
                      className={`rounded-2xl p-3.5 border transition-all flex flex-col justify-between ${
                        isCurrent
                          ? isLastStop
                            ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-500/20 shadow-md'
                            : 'bg-blue-50 border-blue-400 ring-2 ring-blue-500/20 shadow-md'
                          : isPassed
                          ? 'bg-slate-50 border-slate-200 opacity-80'
                          : isLastStop
                          ? 'bg-amber-50/50 border-amber-200 hover:border-amber-300'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-2">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                              isCurrent
                                ? isLastStop
                                   ? 'bg-emerald-600 text-white'
                                  : 'bg-blue-600 text-white'
                                : isPassed
                                ? 'bg-emerald-600 text-white'
                                : isLastStop
                                ? 'bg-amber-500 text-white'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isPassed ? <CheckCheck className="w-3.5 h-3.5" /> : st.sequence_order}
                          </span>
                          {isLastStop ? (
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200">
                              🏁 ปลายทาง
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono text-slate-400">
                              {idx === 0 ? '0 นาที' : `+${st.time_from_prev} น.`}
                            </span>
                          )}
                        </div>

                        <h4 className="font-bold text-xs text-slate-800 leading-snug line-clamp-2">
                          {st.stopName}
                        </h4>

                        <div className="mt-1 text-[11px]">
                          {isCurrent ? (
                            isLastStop ? (
                              <span className="text-emerald-700 font-black flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
                                🏁 ถึงจุดปลายทางแล้ว!
                              </span>
                            ) : (
                              <span className="text-blue-700 font-extrabold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping" />
                                รถอยู่ที่ป้ายนี้
                              </span>
                            )
                          ) : isPassed ? (
                            <span className="text-emerald-700 font-semibold">รถวิ่งผ่านแล้ว</span>
                          ) : (
                            <span className="text-slate-400 font-medium">รอรถถึง</span>
                          )}
                        </div>
                      </div>

                      {currentTrip.status === 'completed' ? (
                        <div className="mt-3 w-full py-1.5 px-2 rounded-xl text-[11px] font-semibold bg-slate-100 text-slate-400 border border-slate-200 text-center">
                          สิ้นสุดรอบรถแล้ว
                        </div>
                      ) : !isTripRunning ? (
                        <button
                          type="button"
                          disabled
                          className="mt-3 w-full py-1.5 px-2 rounded-xl text-[11px] font-medium bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed flex items-center justify-center gap-1"
                          title="กรุณากดเริ่มออกเดินทาง (Start Trip) ก่อน จึงจะสามารถเลือกจุดจอดได้"
                        >
                          <Clock className="w-3 bound-3 text-slate-400" />
                          <span>รอเริ่มออกเดินทาง</span>
                        </button>
                      ) : isLastStop && isCurrent && currentTrip.status === 'in_progress' ? (
                        <button
                          type="button"
                          onClick={() => handleRequestCompleteTrip(currentTrip.id)}
                          className="mt-3 w-full py-2 px-2 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 text-white shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <CheckCheck className="w-4 h-4" />
                          <span>ปิดงานรอบรถ</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handleUpdateStop(currentTrip.id, st.stop_id, st.sequence_order)}
                          disabled={isCurrent || !isTripRunning}
                          className={`mt-3 w-full py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-blue-600 text-white shadow-xs cursor-default'
                              : isLastStop
                              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300'
                              : 'bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {isCurrent
                            ? isLastStop
                              ? '● ถึงจุดปลายทาง'
                              : '● รถอยู่จุดนี้'
                            : isLastStop
                            ? '🏁 ถึงจุดปลายทางนี้'
                            : 'ถึงจุดจอดนี้'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              <div className="bg-gradient-to-r from-blue-950 via-indigo-900 to-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-md border border-blue-800/40">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="flex items-center gap-3.5">
                    <div className="w-13 h-13 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0 shadow-inner">
                      <QrCode className="w-7 h-7" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 border border-emerald-400/30">
                          ระบบสแกน QR Code เช็คอิน
                        </span>
                        <span className="text-xs text-blue-200">
                          (QR Check-in Scanner)
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                        ตรวจสอบบัตรขึ้นรถ Shuttle Bus (MUT)
                      </h3>
                      <p className="text-xs text-blue-200">
                        กดปุ่มเปิดระบบสแกน QR Code หรือกรอกรหัสตั๋วโดยสารเพื่อยืนยันการขึ้นรถในรอบนี้
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsQrScannerOpen(true)}
                      className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 shrink-0"
                    >
                      <QrCode className="w-5 h-5 animate-pulse" />
                      <span>เปิดระบบสแกน QR Code</span>
                    </button>

                    <form
                      onSubmit={handleCheckInByTicket}
                      className="flex items-center gap-2"
                    >
                      <div className="relative flex-1 sm:w-56">
                        <input
                          type="text"
                          value={ticketInput}
                          onChange={(e) => setTicketInput(e.target.value)}
                          placeholder="หรือพิมพ์รหัสตั๋ว..."
                          className="w-full pl-3.5 pr-8 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 focus:bg-white text-white focus:text-slate-900 border border-white/20 text-xs sm:text-sm font-mono placeholder:text-blue-200 focus:placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-400 transition-all"
                        />
                        {ticketInput && (
                          <button
                            type="button"
                            onClick={() => setTicketInput('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                      <button
                        type="submit"
                        className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer shrink-0"
                      >
                        ยืนยัน
                      </button>
                    </form>
                  </div>
                </div>

                {currentTrip && currentTrip.status === 'completed' ? (
                  <div className="mt-4 p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>
                      <strong className="text-emerald-100">รอบรถนี้ปิดงานแล้ว (Completed):</strong> ไม่สามารถ Check-in หรือแก้ไขสถานะตั๋วได้เพิ่มเติม
                    </span>
                  </div>
                ) : (
                  <div className="mt-4 p-3 rounded-2xl bg-white/5 border border-white/10 text-emerald-200 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      พร้อมรับผู้โดยสาร: สามารถกดปุ่ม &quot;เช็คอิน&quot; ในตาราง หรือสแกน QR Code / พิมพ์รหัสตั๋วเพื่อตรวจตั๋วขึ้นรถได้ทันที
                    </span>
                  </div>
                )}
              </div>

              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">
                      รายชื่อผู้โดยสารในรอบนี้ (Passenger Manifest)
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                      {passengers.length} รายการ ({passengerStats.totalBookedSeats} ที่นั่ง)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                      <button
                        onClick={() => setManifestFilter('all')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          manifestFilter === 'all'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ทั้งหมด ({passengers.length})
                      </button>
                      <button
                        onClick={() => setManifestFilter('confirmed')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          manifestFilter === 'confirmed'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        รอขึ้นรถ ({passengers.filter(p => p.status === 'confirmed').length})
                      </button>
                      <button
                        onClick={() => setManifestFilter('checked_in')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          manifestFilter === 'checked_in'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ขึ้นรถแล้ว ({passengerStats.checkedInCount})
                      </button>
                      <button
                        onClick={() => setManifestFilter('passed')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer text-rose-700 ${
                          manifestFilter === 'passed'
                            ? 'bg-white text-rose-800 shadow-xs'
                            : 'text-rose-600 hover:text-rose-800'
                        }`}
                      >
                        รถเลยป้าย ({passengers.filter(p => p.isPassedStop).length})
                      </button>
                    </div>

                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={passengerSearch}
                        onChange={(e) => setPassengerSearch(e.target.value)}
                        placeholder="ค้นหาชื่อ / รหัสจอง..."
                        className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>

                {filteredPassengers.length === 0 ? (
                  <div className="py-10 text-center text-slate-400 text-xs">
                    <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-600">ไม่มีรายชื่อผู้โดยสารในรอบนี้ (ยังไม่มีการจองตั๋ว)</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">เมื่อมีผู้โดยสารทำการจองที่นั่ง รายชื่อและตั๋วจะปรากฏในตารางนี้แบบเรียลไทม์</p>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {filteredPassengers.map((p) => {
                      const isCheckedIn = p.status === 'checked_in';
                      const isCancelled = p.status === 'cancelled';
                      const isPassed = p.isPassedStop;

                      return (
                        <div
                          key={p.bookingDetailId}
                          className={`rounded-2xl border p-4 transition-all flex flex-col justify-between ${
                            isCheckedIn
                              ? 'bg-emerald-50/70 border-emerald-300 shadow-2xs'
                              : isPassed
                              ? 'bg-rose-50/60 border-rose-300'
                              : 'bg-white border-slate-200 shadow-2xs'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900 text-sm">
                                    {p.userName}
                                  </span>
                                  <span className="text-[11px] font-mono text-slate-500 bg-white px-1.5 py-0.2 rounded border border-slate-200">
                                    {p.userId}
                                  </span>
                                </div>
                                <span className="text-xs text-slate-500 font-mono">
                                  {p.bookingCode}
                                </span>
                              </div>

                              {isCheckedIn ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                                  <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                                  เช็คอินแล้ว
                                </span>
                              ) : isPassed ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-300 animate-pulse">
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                                  รถเลยป้ายแล้ว
                                </span>
                              ) : isCancelled ? (
                                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200">
                                  ยกเลิกแล้ว
                                </span>
                              ) : (
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                                  รอขึ้นรถ
                                </span>
                              )}
                            </div>

                            <div className="bg-white/80 rounded-xl p-2.5 border border-slate-100 space-y-1 text-xs mb-3">
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500">จุดขึ้นรถ:</span>
                                <span className="font-bold text-slate-800">
                                  {p.boardingStopSequence}. {p.boardingStopName}
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500">จุดลงรถ:</span>
                                <span className="font-bold text-slate-800">
                                  {p.dropoffStopSequence}. {p.dropoffStopName}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                                <span className="text-slate-500">จำนวนที่นั่ง:</span>
                                <span className="font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                                  {p.seatsCount} ที่นั่ง
                                </span>
                              </div>
                              {p.userTel && p.userTel !== '-' && (
                                <div className="flex items-center justify-between text-[11px] text-slate-500">
                                  <span className="flex items-center gap-1">
                                    <Phone className="w-3 h-3 text-slate-400" />
                                    เบอร์โทร:
                                  </span>
                                  <span className="font-mono text-slate-700">{p.userTel}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setPassengerViewingQr(p)}
                              className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 hover:text-blue-700 bg-slate-50 hover:bg-blue-50 px-2 py-1 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                              title="คลิกเพื่อดูและสแกน QR Code ตั๋วนี้"
                            >
                              <QrCode className="w-3.5 h-3.5 text-blue-600" />
                              <span>ดู QR Code</span>
                            </button>

                            {isCancelled ? (
                              <button
                                type="button"
                                onClick={() => {
                                  purgeCancelledBookings();
                                  loadDriverData();
                                  if (selectedTripId) {
                                    setPassengers(getTripPassengers(selectedTripId).filter((p) => p.status !== 'cancelled'));
                                  }
                                  setScannerNotice({
                                    type: 'info',
                                    message: 'ลบตั๋วที่ยกเลิกแล้วนี้ออกจากระบบเรียบร้อยแล้ว',
                                  });
                                }}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white cursor-pointer shadow-xs transition-colors"
                                title="ลบตั๋วที่ยกเลิกแล้วนี้ออกจากระบบถาวร"
                              >
                                <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                <span>ลบตั๋วที่ยกเลิกนี้</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleCheckIn(p.bookingDetailId)}
                                disabled={!isCheckedIn && currentTrip?.status !== 'in_progress'}
                                title={
                                  !isCheckedIn && currentTrip?.status !== 'in_progress'
                                    ? 'ยังไม่สามารถ Check-in ได้ กรุณากดเริ่มงาน (Start Trip) ก่อน'
                                    : undefined
                                }
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs ${
                                  isCheckedIn
                                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer'
                                    : currentTrip?.status !== 'in_progress'
                                    ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-80'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                                }`}
                              >
                                <CheckCheck className="w-3.5 h-3.5" />
                                <span>
                                  {isCheckedIn
                                    ? 'ยกเลิก Check-in'
                                    : currentTrip?.status !== 'in_progress'
                                    ? 'รอเริ่มงาน (Check-in ไม่ได้)'
                                    : 'กดเช็คอินขึ้นรถ'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm">
            <CarFront className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-800">
              ไม่มีรอบรถที่ได้รับมอบหมายในวันที่เลือก
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              กรุณาเลือกวันที่อื่น หรือตรวจสอบการมอบหมายรอบรถในระบบ
            </p>
          </div>
        )}

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span>ตารางงานเดินรถและรอบวิ่งประจำวัน (Bus Operation Schedule)</span>
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                  {allDayTrips.length} รอบทั้งหมด
                </span>
              </div>
              <p className="text-xs text-slate-500">
                เลือกรอบรถที่ต้องการควบคุม หรือสลับดูรอบรถทั้งหมดในระบบให้ตรงกับตารางหน้าผู้จอง
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                วันที่:
              </span>
              <button
                onClick={() => setSelectedDate(todayStr)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedDate === todayStr
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                วันนี้ ({formatThaiDate(todayStr, { shortMonth: true })})
              </button>
              <button
                onClick={() => setSelectedDate(tomorrowStr)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedDate === tomorrowStr
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                พรุ่งนี้ ({formatThaiDate(tomorrowStr, { shortMonth: true })})
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {/* Scope Filters and Route Filters */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setTripScope('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  tripScope === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>ทุกรอบเดินรถในระบบ</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-700">
                  {allDayTrips.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTripScope('assigned')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  tripScope === 'assigned'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>เฉพาะรอบที่มอบหมายให้ฉัน</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  tripScope === 'assigned' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {myAssignedCount}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <span className="text-xs font-bold text-slate-400 mr-1 shrink-0">สาย:</span>
              <button
                type="button"
                onClick={() => setSelectedRouteId('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  selectedRouteId === 'all'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                ทุกสาย
              </button>
              {routes.map((r) => {
                const meta = getRouteMeta(r.id);
                const isSelected = selectedRouteId === r.id;
                const rCount = allDayTrips.filter((t) => t.route_id === r.id).length;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRouteId(r.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 border ${
                      isSelected
                        ? `${meta.activePill} border-transparent`
                        : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-white' : meta.dotColor}`} />
                    <span>{meta.shortTitle}</span>
                    <span className={`px-1.5 py-0.2 rounded-md text-[10px] ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      {rCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {displayedTrips.length === 0 ? (
            <div className="bg-slate-50 rounded-2xl p-8 text-center border border-slate-200/80">
              <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">ไม่พบรอบรถตามเงื่อนไขที่เลือก</p>
              <p className="text-xs text-slate-500 mt-1">ลองเปลี่ยนตัวกรองเป็น "ทุกรอบเดินรถในระบบ" หรือเลือกวันอื่น</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {displayedTrips.map((trip) => {
                const isSelected = trip.id === selectedTripId;
                const meta = getRouteMeta(trip.route_id);
                const bookedSeats = trip.bus.capacity - trip.remaining_seats;
                const isMyTrip = trip.employee_id === employee.id;

                return (
                  <div
                    key={trip.id}
                    onClick={() => setSelectedTripId(trip.id)}
                    className={`rounded-2xl p-4 border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-blue-50/70 border-blue-400 ring-2 ring-blue-500/20 shadow-md'
                        : isMyTrip
                        ? 'bg-white border-emerald-200 hover:border-emerald-300 hover:shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${meta.badge}`}>
                            {meta.shortTitle}
                          </span>
                          <span className="text-xs font-bold font-mono text-slate-500">
                            {trip.id}
                          </span>
                        </div>

                        {trip.status === 'in_progress' ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 animate-pulse">
                            กำลังเดินทาง
                          </span>
                        ) : trip.status === 'completed' ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            สิ้นสุดแล้ว
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            รอเดินทาง
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mb-1.5">
                        <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                        <span className="text-base font-extrabold text-slate-900 font-mono">
                          {trip.departure_time} น.
                        </span>
                      </div>

                      <p className="text-xs font-bold text-slate-800 leading-snug line-clamp-1">
                        {trip.route.name}
                      </p>

                      <div className="mt-2 text-[11px] text-slate-500 space-y-1">
                        <div className="flex justify-between items-center">
                          <span>คนขับประจำรอบ:</span>
                          {isMyTrip ? (
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              ✓ คุณ ({employee.name})
                            </span>
                          ) : (
                            <span className="font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                              {trip.driver?.name || 'พนักงานขับรถ'}
                            </span>
                          )}
                        </div>
                        <div className="flex justify-between items-center">
                          <span>ทะเบียนรถ:</span>
                          <span className="font-semibold text-slate-700">{trip.bus.license_plate} ({trip.bus.bus_type})</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span>ผู้โดยสารจอง:</span>
                          <span className="font-bold text-blue-700">
                            {bookedSeats} / {trip.bus.capacity} ที่นั่ง
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 mt-3 pt-2.5 border-t border-slate-100">
                      {trip.status === 'completed' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenSummary(trip.id);
                          }}
                          className="w-full py-1.5 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                          <span>ดูสรุปผลรอบรถ (Summary)</span>
                        </button>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold flex items-center gap-1 ${isSelected ? 'text-blue-700' : 'text-slate-600'}`}>
                          {isSelected ? '● กำลังเลือกควบคุม' : 'เลือกควบคุม ➔'}
                        </span>

                        {!isMyTrip && trip.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTakeOverTrip(trip.id);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold transition-colors cursor-pointer"
                            title="กดเพื่อสลับมารับหน้าที่เป็นคนขับรอบนี้"
                          >
                            สลับมารับหน้าที่
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {confirmCloseTripId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full border border-slate-200 shadow-2xl space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <CheckCheck className="w-7 h-7 text-amber-600" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 uppercase tracking-wide">
                  ยืนยันการปิดงานรอบรถ (Close Trip)
                </span>
                <h3 className="text-lg font-black text-slate-900 mt-1">
                  ต้องการปิดงานรอบรถ {confirmCloseTripId} หรือไม่?
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  เมื่อปิดงาน ระบบจะบันทึกสถานะสิ้นสุดการเดินรถ และจัดทำ <strong>รายงานสรุปผลการเดินรถ</strong> แสดงสถิติจำนวนผู้ใช้บริการจริง และรายชื่อผู้โดยสารที่ไม่ได้มาใช้บริการตามที่จองไว้ (No-Show)
                </p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 grid grid-cols-2 gap-3 text-center">
              <div className="bg-white rounded-xl p-3 border border-emerald-200">
                <span className="text-xs text-emerald-800 font-bold block">สแกนขึ้นรถแล้ว</span>
                <span className="text-xl font-black text-emerald-900">
                  {passengers.filter(p => p.status === 'checked_in').length} คน
                </span>
              </div>
              <div className="bg-white rounded-xl p-3 border border-rose-200">
                <span className="text-xs text-rose-800 font-bold block">ยังไม่มาขึ้นรถ (No-Show)</span>
                <span className="text-xl font-black text-rose-900">
                  {passengers.filter(p => p.status === 'confirmed').length} คน
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCloseTripId(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-xs cursor-pointer transition-colors"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => handleConfirmCloseTrip(confirmCloseTripId)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer transition-all active:scale-95 flex items-center gap-2"
              >
                <CheckCheck className="w-4 h-4" />
                <span>ยืนยันปิดงานและดูรายงานสรุป</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <TripCompletionSummaryModal
        summary={currentSummary}
        isOpen={!!summaryModalTripId}
        onClose={() => setSummaryModalTripId(null)}
      />

      <QrScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        currentTrip={currentTrip}
        passengers={passengers}
        onCheckInSuccess={(res) => {
          setScannerNotice({ type: 'success', message: res.message });
          setPassengers(getTripPassengers(selectedTripId));
          loadDriverData();
        }}
      />

      {passengerViewingQr && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center animate-fadeIn relative">
            <button
              onClick={() => setPassengerViewingQr(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3 border border-blue-200">
              <QrCode className="w-6 h-6" />
            </div>

            <h3 className="text-base font-bold text-slate-900">
              QR Code ตั๋วผู้โดยสาร
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {passengerViewingQr.userName} • {passengerViewingQr.seatsCount} ที่นั่ง
            </p>

            <div className="my-4 p-4 bg-slate-50 rounded-2xl border border-slate-200 inline-block shadow-inner">
              <QRCodeSVG
                value={passengerViewingQr.qrCode}
                size={160}
                level="M"
              />
              <span className="block mt-2 font-mono font-bold text-xs text-slate-700">
                {passengerViewingQr.bookingCode}
              </span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-left text-xs space-y-1 mb-4">
              <div className="flex justify-between">
                <span className="text-slate-500">ขึ้นที่:</span>
                <span className="font-bold text-slate-800">{passengerViewingQr.boardingStopName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">ลงที่:</span>
                <span className="font-bold text-slate-800">{passengerViewingQr.dropoffStopName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">สถานะ:</span>
                <span className="font-bold text-blue-700">
                  {passengerViewingQr.status === 'checked_in'
                    ? 'เช็คอินแล้ว'
                    : passengerViewingQr.isPassedStop
                    ? 'รถเลยป้ายแล้ว'
                    : 'รอขึ้นรถ'}
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPassengerViewingQr(null)}
                className="flex-1 py-2 px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                ปิด
              </button>
              {passengerViewingQr.status !== 'checked_in' && !passengerViewingQr.isPassedStop && (
                <button
                  type="button"
                  disabled={currentTrip?.status !== 'in_progress'}
                  onClick={() => {
                    if (currentTrip?.status !== 'in_progress') {
                      setScannerNotice({
                        type: 'error',
                        message: 'ไม่สามารถ Check-in ได้: รอบรถยังไม่ได้เริ่มงาน (กรุณากดปุ่ม "เริ่มออกเดินทาง" ก่อน)',
                      });
                      return;
                    }
                    const res = checkInPassengerByQr(passengerViewingQr.qrCode, currentTrip?.id);
                    setScannerNotice({ type: res.success ? 'success' : 'error', message: res.message });
                    setPassengers(getTripPassengers(selectedTripId));
                    loadDriverData();
                    setPassengerViewingQr(null);
                  }}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    currentTrip?.status !== 'in_progress'
                      ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-500/20 cursor-pointer'
                  }`}
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>{currentTrip?.status !== 'in_progress' ? 'ยังไม่เริ่มงาน (Check-in ไม่ได้)' : 'สแกน Check-in'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

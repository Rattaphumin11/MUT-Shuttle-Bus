import React, { useState, useEffect, useMemo } from 'react';
import {
  Bus,
  Calendar,
  Clock,
  MapPin,
  Users,
  Search,
  CheckCircle2,
  Ticket,
  Filter,
  Sparkles,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  LogOut,
  Route as RouteIcon,
  Navigation,
  Eye,
  EyeOff,
  GitMerge,
} from 'lucide-react';
import {
  getTripsWithDetails,
  getUserBookingsWithDetails,
  TripWithDetails,
  BookingWithDetails,
  getDatabase,
} from '../data/mockDatabase';
import { User, BusRoute } from '../types';
import { BookingModal } from './BookingModal';
import { TicketModal } from './TicketModal';
import { UserBookingsList } from './UserBookingsList';
import { ConnectingRoutePlanner } from './ConnectingRoutePlanner';
import {
  getTodayDateStr,
  getTomorrowDateStr,
  formatThaiDate,
  useRealtimeClock,
  isTripDeparted,
} from '../utils/dateTime';

interface UserDashboardProps {
  user: User;
  onLogout: () => void;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({ user, onLogout }) => {
  const { timeStr, shortTimeStr, thaiFullDateTime } = useRealtimeClock();
  const todayStr = getTodayDateStr();
  const tomorrowStr = getTomorrowDateStr();

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | 'morning' | 'afternoon'>('all');
  const [activeTab, setActiveTab] = useState<'schedule' | 'connecting' | 'routes' | 'bookings'>('schedule');
  const [showDepartedTrips, setShowDepartedTrips] = useState<boolean>(false);

  const [bookingTrip, setBookingTrip] = useState<TripWithDetails | null>(null);
  const [activeTicket, setActiveTicket] = useState<BookingWithDetails | null>(null);
  const [bookingSuccessToast, setBookingSuccessToast] = useState<string | null>(null);

  const [trips, setTrips] = useState<TripWithDetails[]>([]);
  const [userBookings, setUserBookings] = useState<BookingWithDetails[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);

  const loadData = () => {
    const db = getDatabase();
    setRoutes(db.routes || []);
    const allTrips = getTripsWithDetails(selectedDate);
    setTrips(allTrips);
    const bkg = getUserBookingsWithDetails(user.id);
    setUserBookings(bkg);
  };

  useEffect(() => {
    loadData();

    const handleSync = () => {
      loadData();
    };
    window.addEventListener('storage', handleSync);
    window.addEventListener('mut_db_updated', handleSync);
    const interval = setInterval(handleSync, 2500);

    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('mut_db_updated', handleSync);
      clearInterval(interval);
    };
  }, [selectedDate, user.id]);

  // ตรวจสอบว่ารอบรถเกินเวลาออกเดินทางแล้วหรือไม่ (ถ้าเป็นวันพรุ่งนี้จะไม่ถือว่าเลยเวลา)
  const isTripPassed = (t: TripWithDetails) => {
    return t.status === 'completed' || isTripDeparted(t.service_date, t.departure_time, shortTimeStr);
  };

  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      // เมื่อเกินเวลาแล้ว นำออกจากหน้า UI (ซ่อนไว้เป็นค่าเริ่มต้น แต่ไม่ลบออกจากระบบ)
      if (!showDepartedTrips && isTripPassed(t)) {
        return false;
      }
      if (selectedRouteId !== 'all' && t.route_id !== selectedRouteId) {
        return false;
      }
      if (timeFilter === 'morning') {
        const hour = parseInt(t.departure_time.split(':')[0], 10);
        if (hour >= 12) return false;
      } else if (timeFilter === 'afternoon') {
        const hour = parseInt(t.departure_time.split(':')[0], 10);
        if (hour < 12) return false;
      }
      return true;
    });
  }, [trips, selectedRouteId, timeFilter, showDepartedTrips, shortTimeStr]);

  const totalTripsCount = trips.length;
  const departedTripsCount = useMemo(() => {
    return trips.filter((t) => isTripPassed(t)).length;
  }, [trips, shortTimeStr]);
  const activeUpcomingTripsCount = Math.max(0, totalTripsCount - departedTripsCount);

  // คำนวณที่นั่งว่างเฉพาะรอบที่ยังเปิดให้บริการ (หรือทุกรอบตามตัวกรอง)
  const totalSeatsAvailable = useMemo(() => {
    const activeTrips = trips.filter((t) => showDepartedTrips || !isTripPassed(t));
    return activeTrips.reduce((acc, t) => acc + t.remaining_seats, 0);
  }, [trips, showDepartedTrips, shortTimeStr]);

  const activeUpcomingCount = userBookings.filter((b) => b.status === 'confirmed' && !b.isPassedStop).length;
  const passedStopsCount = userBookings.filter((b) => b.isPassedStop).length;

  const handleBookingSuccess = (newBooking: BookingWithDetails) => {
    setBookingTrip(null);
    loadData();
    setActiveTicket(newBooking);
    setBookingSuccessToast(`จองที่นั่งเรียบร้อยแล้ว! รหัสการจอง: ${newBooking.bookingCode}`);
  };

  const getRouteMeta = (routeId: string) => {
    if (routeId === 'RT01') {
      return {
        num: 1,
        title: 'เส้นทางที่ 1 (สายสีน้ำเงิน)',
        shortTitle: 'สาย 1',
        subtitle: 'ม.มหานคร ⇄ โลตัส ⇄ รพ.หนองจอก ⇄ Big C ⇄ ม.มหานคร',
        badge: 'bg-blue-100 text-blue-800 border-blue-200',
        activePill: 'bg-blue-600 text-white shadow-xs',
        borderAccent: 'border-blue-400',
        bgAccent: 'bg-blue-50/60',
        dotColor: 'bg-blue-600',
        textColor: 'text-blue-700',
        totalTime: 30,
        stopsCount: 7,
      };
    }
    if (routeId === 'RT02') {
      return {
        num: 2,
        title: 'เส้นทางที่ 2 (สายสีเขียว)',
        shortTitle: 'สาย 2',
        subtitle: 'ม.มหานคร ➔ โลตัส ➔ สวนสาธารณะ ➔ ร้านส้มตำป้านาง',
        badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        activePill: 'bg-emerald-600 text-white shadow-xs',
        borderAccent: 'border-emerald-400',
        bgAccent: 'bg-emerald-50/60',
        dotColor: 'bg-emerald-600',
        textColor: 'text-emerald-700',
        totalTime: 13,
        stopsCount: 4,
      };
    }
    return {
      num: 3,
      title: 'เส้นทางที่ 3 (สายสีม่วง)',
      shortTitle: 'สาย 3',
      subtitle: 'Big C หนองจอก ➔ โลตัส ➔ สวนสาธารณะ ➔ ร้านส้มตำป้านาง ➔ ม.มหานคร',
      badge: 'bg-purple-100 text-purple-800 border-purple-200',
      activePill: 'bg-purple-600 text-white shadow-xs',
      borderAccent: 'border-purple-400',
      bgAccent: 'bg-purple-50/60',
      dotColor: 'bg-purple-600',
      textColor: 'text-purple-700',
      totalTime: 15,
      stopsCount: 5,
    };
  };

  return (
    <div className="min-h-screen bg-slate-50/80 font-sans pb-16">
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-blue-800 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-13 h-13 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shrink-0 shadow-inner">
                <Bus className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/30 text-blue-200 text-[11px] font-semibold tracking-wider uppercase border border-blue-400/20">
                    ระบบจองรถรับส่งนักศึกษาและบุคลากร
                  </span>
                  <span className="text-xs text-blue-200 font-mono bg-blue-500/20 px-2 py-0.5 rounded border border-blue-400/20">
                    รหัสผู้ใช้งาน: {user.id}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold mt-0.5 tracking-tight text-white">
                  MUT Shuttle Bus Dashboard
                </h1>
                <p className="text-xs sm:text-sm text-blue-100/90">
                  ยินดีต้อนรับ, <span className="font-semibold text-white">{user.name}</span> ({user.email})
                </p>
                <div className="inline-flex items-center gap-2 mt-2 px-3 py-1 bg-white/10 backdrop-blur-xs rounded-xl border border-white/15 text-xs text-blue-100">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                  </span>
                  <span className="font-medium">เวลาปัจจุบัน:</span>
                  <span className="font-bold text-white font-mono">{timeStr} น.</span>
                  <span className="text-blue-200 hidden sm:inline">• {thaiFullDateTime.split('เวลา')[0]}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start md:self-auto">
              <button
                onClick={onLogout}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-rose-600/80 text-white transition-colors cursor-pointer border border-white/10 flex items-center gap-1.5 text-xs font-semibold"
              >
                <LogOut className="w-4 h-4" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 pt-5 border-t border-white/10">
            <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-200 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-blue-200">
                  {selectedDate === todayStr ? 'รอบที่พร้อมให้บริการวันนี้' : 'รอบรถที่ให้บริการ'}
                </p>
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-lg font-bold text-white leading-tight">
                    {selectedDate === todayStr ? activeUpcomingTripsCount : totalTripsCount} รอบ
                  </span>
                  {selectedDate === todayStr && departedTripsCount > 0 && (
                    <span className="text-[11px] text-blue-200/80">
                      (จากทั้งหมด {totalTripsCount} รอบ)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-200 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-emerald-200">ที่นั่งว่างคงเหลือที่เปิดรับจอง</p>
                <p className="text-lg font-bold text-emerald-300 leading-tight">
                  {totalSeatsAvailable} ที่นั่ง
                </p>
              </div>
            </div>

            <div
              onClick={() => setActiveTab('bookings')}
              className="bg-white/10 backdrop-blur-xs hover:bg-white/15 cursor-pointer rounded-2xl p-3.5 border border-white/10 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-200 flex items-center justify-center shrink-0">
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] text-amber-200">ตั๋วเดินทางของฉัน</p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-lg font-bold text-white leading-tight">
                      {activeUpcomingCount} รายการ
                    </span>
                    {passedStopsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white shadow-xs animate-pulse">
                        รถเลยป้าย {passedStopsCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-white/60" />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {bookingSuccessToast && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span className="font-semibold">{bookingSuccessToast}</span>
            </div>
            <button
              onClick={() => setBookingSuccessToast(null)}
              className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        <div className="flex items-center justify-between border-b border-slate-200 bg-white p-2 rounded-2xl shadow-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setActiveTab('schedule')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'schedule'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>ตารางรอบรถและจองที่นั่ง</span>
            </button>
            <button
              onClick={() => setActiveTab('connecting')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer relative ${
                activeTab === 'connecting'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <GitMerge className="w-4 h-4 text-emerald-400" />
              <span>จองแบบต่อรถ / เปลี่ยนสาย</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400 text-amber-950 shadow-2xs">
                Multi-Leg
              </span>
            </button>
            <button
              onClick={() => setActiveTab('routes')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'routes'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <RouteIcon className="w-4 h-4" />
              <span>ข้อมูลเส้นทางทั้ง 3 สาย</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-800">
                3 สาย
              </span>
            </button>
            <button
              onClick={() => setActiveTab('bookings')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer relative ${
                activeTab === 'bookings'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Ticket className="w-4 h-4" />
              <span>รายการจองของฉัน</span>
              {activeUpcomingCount > 0 && (
                <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white">
                  {activeUpcomingCount}
                </span>
              )}
              {passedStopsCount > 0 && (
                <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500 text-white animate-pulse">
                  รถเลยป้าย {passedStopsCount}
                </span>
              )}
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 pr-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>เชื่อมต่อฐานข้อมูล MUT Shuttle Bus</span>
          </div>
        </div>

        {activeTab === 'schedule' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mr-1 shrink-0">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    วันที่ให้บริการ:
                  </span>
                  <button
                    onClick={() => setSelectedDate(todayStr)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      selectedDate === todayStr
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    วันนี้ ({formatThaiDate(todayStr, { showYear: true, shortMonth: true })})
                  </button>
                  <button
                    onClick={() => setSelectedDate(tomorrowStr)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      selectedDate === tomorrowStr
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    พรุ่งนี้ ({formatThaiDate(tomorrowStr, { showYear: true, shortMonth: true })})
                  </button>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start lg:self-auto">
                  <button
                    onClick={() => setTimeFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      timeFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ทุกช่วงเวลา
                  </button>
                  <button
                    onClick={() => setTimeFilter('morning')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      timeFilter === 'morning'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ช่วงเช้า (&lt; 12:00)
                  </button>
                  <button
                    onClick={() => setTimeFilter('afternoon')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      timeFilter === 'afternoon'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ช่วงบ่าย (≥ 12:00)
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-xs font-bold text-slate-500 flex items-center gap-1 shrink-0 mr-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  สายเส้นทาง:
                </span>
                <button
                  onClick={() => setSelectedRouteId('all')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    selectedRouteId === 'all'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span>
                    ทุกสาย ({trips.filter((t) => showDepartedTrips || !isTripPassed(t)).length} รอบ)
                  </span>
                </button>
                {routes.map((r) => {
                  const meta = getRouteMeta(r.id);
                  const count = trips.filter(
                    (t) => t.route_id === r.id && (showDepartedTrips || !isTripPassed(t))
                  ).length;
                  const isSelected = selectedRouteId === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => setSelectedRouteId(r.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-2 border ${
                        isSelected
                          ? `${meta.activePill} border-transparent`
                          : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          isSelected ? 'bg-white' : meta.dotColor
                        }`}
                      />
                      <span>{meta.shortTitle}: {r.name.split(' (')[0]}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {count} รอบ
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* แถบแจ้งเตือนการนำรอบที่เลยเวลาออกเดินทางออกจากหน้า UI สำหรับวันปัจจุบัน */}
            {selectedDate === todayStr && departedTripsCount > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50/90 border border-amber-200/90 text-amber-900 shadow-2xs animate-fadeIn">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-800 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold text-amber-950">
                        ระบบนำรอบรถที่เกินเวลาออกเดินทางแล้วออกจากการแสดงผล
                      </p>
                      <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 text-[10px] font-extrabold font-mono">
                        ซ่อน {departedTripsCount} รอบ
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800/90 mt-0.5 leading-relaxed">
                      รอบรถที่เลยเวลาเดินทางแล้วจะไม่แสดงบนหน้าจอเพื่อความสะดวกในการจองรอบที่ยังเปิดให้บริการ โดยรอบรถทั้งหมดยังคงบันทึกอยู่ในระบบ และเมื่อถึงวันถัดไปจะแสดงครบทุกรอบตามปกติ
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    onClick={() => setShowDepartedTrips(!showDepartedTrips)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center gap-1.5 shadow-2xs ${
                      showDepartedTrips
                        ? 'bg-amber-600 text-white border-amber-600 hover:bg-amber-700'
                        : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100/70'
                    }`}
                  >
                    {showDepartedTrips ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>ซ่อนรอบที่เลยเวลาแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>แสดงรอบที่เลยเวลา ({departedTripsCount})</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {filteredTrips.length === 0 ? (
              selectedDate === todayStr && departedTripsCount > 0 && !showDepartedTrips ? (
                <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/80 shadow-xs space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-base font-bold text-slate-800">
                    รอบเดินรถประจำวันนี้ได้ออกเดินทางครบแล้ว ({departedTripsCount} รอบ)
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                    รอบรถของวันนี้ที่เลยเวลาออกเดินทางได้ถูกนำออกจากหน้าจอเรียบร้อยแล้ว โดยข้อมูลรอบรถยังคงอยู่ในระบบครบถ้วน และเมื่อถึงวันถัดไปจะกลับมาแสดงครบทุกรอบตามปกติ
                  </p>
                  <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
                    <button
                      onClick={() => setSelectedDate(tomorrowStr)}
                      className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 cursor-pointer transition-all flex items-center gap-2"
                    >
                      <Calendar className="w-4 h-4" />
                      <span>ดูรอบรถวันพรุ่งนี้ ({formatThaiDate(tomorrowStr, { shortMonth: true })})</span>
                    </button>
                    <button
                      onClick={() => setShowDepartedTrips(true)}
                      className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-all"
                    >
                      ดูรอบที่ออกเดินทางไปแล้ว
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs">
                  <Clock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-slate-800">
                    ไม่พบรอบเดินรถในวันที่หรือเส้นทางที่เลือก
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    กรุณาเลือกวันที่อื่น หรือเปลี่ยนตัวกรองเส้นทางเดินรถ
                  </p>
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredTrips.map((trip) => {
                  const isPassed = isTripPassed(trip);
                  const capacityPercent = Math.round(
                    ((trip.bus.capacity - trip.remaining_seats) / trip.bus.capacity) * 100
                  );
                  const isFull = trip.remaining_seats <= 0;

                  return (
                    <div
                      key={trip.id}
                      className={`bg-white rounded-3xl border ${
                        isPassed
                          ? 'border-slate-200 bg-slate-50/50 opacity-80'
                          : 'border-slate-200/80 hover:shadow-md'
                      } p-5 shadow-xs transition-all flex flex-col justify-between`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex items-center gap-3">
                            <div
                              className={`px-3.5 py-2 rounded-2xl ${
                                isPassed
                                  ? 'bg-slate-100 border border-slate-300 text-slate-600'
                                  : 'bg-blue-50 border border-blue-200 text-blue-800'
                              } flex items-center gap-1.5 shrink-0`}
                            >
                              <Clock className={`w-4 h-4 ${isPassed ? 'text-slate-500' : 'text-blue-600'}`} />
                              <span className="text-base font-extrabold font-mono tracking-tight">
                                {trip.departure_time} น.
                              </span>
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                <span
                                  className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md border ${
                                    getRouteMeta(trip.route_id).badge
                                  }`}
                                >
                                  {getRouteMeta(trip.route_id).shortTitle}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-400 font-mono">
                                  รอบที่ {trip.id}
                                </span>
                              </div>
                              <h3 className="font-bold text-slate-900 text-sm leading-tight line-clamp-1">
                                {trip.route.name}
                              </h3>
                            </div>
                          </div>

                          {isPassed ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700 shrink-0">
                              เลยเวลาออกเดินทางแล้ว
                            </span>
                          ) : isFull ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 shrink-0">
                              ที่นั่งเต็ม
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 shrink-0">
                              ว่าง {trip.remaining_seats} ที่นั่ง
                            </span>
                          )}
                        </div>

                        <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/70 mb-4 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                            <span>จุดจอดในเส้นทาง ({trip.stops.length} จุด)</span>
                            <span>เวลารวม ~{trip.route.total_time} นาที</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            {trip.stops.map((st, i) => (
                              <React.Fragment key={`${trip.id}-${st.stop_id}-${i}`}>
                                <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-medium text-[11px]">
                                  {st.sequence_order}. {st.stopName}
                                </span>
                                {i < trip.stops.length - 1 && (
                                  <ArrowRight className="w-3 h-3 text-slate-300 shrink-0" />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mb-4">
                          <div className="flex items-center gap-1.5">
                            <Bus className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="truncate">
                              <strong>{trip.bus.license_plate}</strong> ({trip.bus.bus_type})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Users className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="truncate">
                              คนขับ: <strong>{trip.driver.name}</strong>
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1 mb-4">
                          <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                            <span>สถานะที่นั่งบนรถ</span>
                            <span>
                              {trip.bus.capacity - trip.remaining_seats} / {trip.bus.capacity} คน ({capacityPercent}%)
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 rounded-full ${
                                isPassed
                                  ? 'bg-slate-400'
                                  : isFull
                                  ? 'bg-rose-500'
                                  : capacityPercent > 70
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${capacityPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                        <span className="text-[11px] text-slate-400">
                          * จองล่วงหน้า ≥ 20 นาที (สูงสุด 4 ที่นั่ง)
                        </span>

                        <button
                          onClick={() => setBookingTrip(trip)}
                          disabled={isFull || isPassed}
                          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                            isPassed
                              ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                              : isFull
                              ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20'
                          }`}
                        >
                          <Ticket className="w-4 h-4" />
                          <span>
                            {isPassed ? 'เลยเวลาเดินทางแล้ว' : isFull ? 'ที่นั่งเต็มแล้ว' : 'กดจองที่นั่ง'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'connecting' && (
          <ConnectingRoutePlanner
            user={user}
            onBookingSuccess={(details) => {
              loadData();
              setBookingSuccessToast(
                `จองการเดินทางสำเร็จเรียบร้อย! ได้รับตั๋ว ${details.length} ช่วง พร้อมแสดงในรายการจอง`
              );
              setTimeout(() => setBookingSuccessToast(null), 5000);
            }}
            onViewTicket={(ticket) => setActiveTicket(ticket)}
          />
        )}

        {activeTab === 'routes' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold mb-2">
                  <Navigation className="w-3.5 h-3.5" />
                  <span>ระบบโครงข่ายเดินรถ 3 เส้นทาง มหาวิทยาลัยเทคโนโลยีมหานคร</span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">
                  ข้อมูลเส้นทางเดินรถและจุดรับส่งผู้โดยสารทั้ง 3 สาย
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
                  บริการรถรับส่งฟรีสำหรับนักศึกษาและบุคลากร เชื่อมต่อวิทยาเขต ม.มหานคร กับศูนย์การค้า สถานพยาบาล สวนสาธารณะ และย่านชุมชนหนองจอก
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveTab('connecting')}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer shadow-md shadow-indigo-500/20 transition-all"
                >
                  <GitMerge className="w-4 h-4 text-emerald-300" />
                  <span>จองแบบต่อรถข้ามสาย</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRouteId('all');
                    setActiveTab('schedule');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer shadow-md shadow-blue-500/20 transition-all"
                >
                  <Clock className="w-4 h-4" />
                  <span>ดูรอบรถทั้งหมด ({trips.length} รอบ)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {routes.map((route) => {
                const meta = getRouteMeta(route.id);
                const routeTrips = trips.filter((t) => t.route_id === route.id);
                const db = getDatabase();
                const routeStops = (db.routeStops || [])
                  .filter((rs) => rs.route_id === route.id)
                  .sort((a, b) => a.sequence_order - b.sequence_order)
                  .map((rs) => {
                    const st = db.stops.find((s) => s.id === rs.stop_id);
                    return {
                      ...rs,
                      stopName: st ? st.name : rs.stop_id,
                    };
                  });

                return (
                  <div
                    key={route.id}
                    className={`bg-white rounded-3xl border-2 ${meta.borderAccent} overflow-hidden shadow-sm flex flex-col justify-between transition-all hover:shadow-lg`}
                  >
                    <div>
                      <div className={`p-5 ${meta.bgAccent} border-b border-slate-100`}>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className={`text-xs font-black px-2.5 py-1 rounded-lg border ${meta.badge}`}>
                            {meta.shortTitle}
                          </span>
                          <span className="text-xs font-mono font-bold text-slate-500 bg-white/80 px-2 py-0.5 rounded-md border border-slate-200">
                            รหัส: {route.id}
                          </span>
                        </div>
                        <h4 className="text-base font-extrabold text-slate-900 leading-snug">
                          {route.name}
                        </h4>
                        <div className="mt-3 flex items-center gap-3 text-xs">
                          <span className="inline-flex items-center gap-1 font-bold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                            <Clock className="w-3.5 h-3.5 text-blue-600" />
                            เวลารวม {route.total_time} นาที
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                            <MapPin className="w-3.5 h-3.5 text-rose-500" />
                            {routeStops.length} จุดจอด
                          </span>
                        </div>
                      </div>

                      <div className="p-5 space-y-4">
                        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                          <span>ลำดับจุดจอด (Stop Timeline)</span>
                          <span className="text-[11px] text-slate-400 font-normal">ระยะเวลาเดินทาง</span>
                        </div>

                        <div className="relative pl-6 space-y-3 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                          {routeStops.map((rs, idx) => (
                            <div key={`${rs.route_id}-${rs.stop_id}-${idx}`} className="relative group">
                              <div
                                className={`absolute -left-6 top-1 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs ${
                                  idx === 0
                                    ? 'bg-blue-600 ring-2 ring-blue-100'
                                    : idx === routeStops.length - 1
                                    ? 'bg-rose-600 ring-2 ring-rose-100'
                                    : 'bg-slate-400'
                                }`}
                              />
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-800">
                                  {rs.sequence_order}. {rs.stopName}
                                </span>
                                <span className="text-[11px] font-mono text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">
                                  {idx === 0 ? 'จุดเริ่มต้น' : `+${rs.time_from_prev} น.`}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="pt-3 border-t border-slate-100">
                          <span className="text-xs font-bold text-slate-700 block mb-2">
                            รอบรถที่ให้บริการวันนี้ ({routeTrips.length} รอบ):
                          </span>
                          {routeTrips.length === 0 ? (
                            <p className="text-xs text-slate-400 italic">ไม่มีรอบเดินรถในวันนี้</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {routeTrips.map((t) => {
                                const isPassed = isTripPassed(t);
                                return (
                                  <button
                                    key={t.id}
                                    onClick={() => {
                                      setSelectedRouteId(route.id);
                                      setActiveTab('schedule');
                                    }}
                                    className={`px-2 py-1 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
                                      isPassed
                                        ? 'bg-slate-100 text-slate-400 border-slate-200'
                                        : 'bg-slate-50 hover:bg-blue-50 hover:text-blue-700 text-slate-700 border-slate-200'
                                    }`}
                                    title={
                                      isPassed
                                        ? `รอบ ${t.departure_time} น. (เลยเวลาเดินทางแล้ว)`
                                        : `รอบ ${t.departure_time} น. ว่าง ${t.remaining_seats} ที่นั่ง`
                                    }
                                  >
                                    <span className={isPassed ? 'line-through' : ''}>{t.departure_time}</span>
                                    {isPassed ? (
                                      <span className="text-slate-400 text-[10px] ml-1 font-sans no-underline inline-block">
                                        (ออกแล้ว)
                                      </span>
                                    ) : (
                                      t.remaining_seats <= 0 && (
                                        <span className="text-rose-600 text-[10px] ml-0.5 font-sans">(เต็ม)</span>
                                      )
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-50 border-t border-slate-100">
                      <button
                        onClick={() => {
                          setSelectedRouteId(route.id);
                          setActiveTab('schedule');
                        }}
                        className={`w-full py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 text-white shadow-sm transition-all cursor-pointer ${meta.activePill}`}
                      >
                        <Bus className="w-4 h-4" />
                        <span>ดูตารางรอบและจอง {meta.shortTitle}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'bookings' && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ประวัติและรายการจองที่นั่งของฉัน
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  กรองดูรายการที่กำลังจะถึง เพื่อดูตั๋วขึ้นรถ หรือยกเลิกการจอง
                </p>
              </div>
              <button
                onClick={() => setActiveTab('schedule')}
                className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>+ จองรอบรถใหม่</span>
              </button>
            </div>

            <UserBookingsList
              userId={user.id}
              bookings={userBookings}
              onRefresh={loadData}
            />
          </div>
        )}
      </div>

      {bookingTrip && (
        <BookingModal
          trip={bookingTrip}
          user={user}
          onClose={() => setBookingTrip(null)}
          onBookingSuccess={handleBookingSuccess}
        />
      )}

      {activeTicket && (
        <TicketModal
          booking={activeTicket}
          onClose={() => setActiveTicket(null)}
        />
      )}
    </div>
  );
};

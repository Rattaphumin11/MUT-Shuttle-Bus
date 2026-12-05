import React, { useState, useMemo } from 'react';
import {
  GitMerge,
  ArrowRight,
  ArrowLeftRight,
  Calendar,
  Clock,
  MapPin,
  Bus,
  Users,
  CheckCircle2,
  AlertCircle,
  Ticket,
  Sparkles,
  Info,
  ChevronRight,
  Search,
  Timer,
  Navigation,
} from 'lucide-react';
import {
  Stop,
  BusRoute,
  User,
  ConnectingRouteOption,
} from '../types';
import {
  getDatabase,
  findConnectingRoutes,
  createConnectingBooking,
  createBooking,
  BookingWithDetails,
  beginBookingMutation,
  endBookingMutation,
  rollbackOptimisticBooking,
} from '../data/mockDatabase';
import { api } from '../services/api';
import {
  getTodayDateStr,
  getTomorrowDateStr,
  formatThaiDate,
  useRealtimeClock,
} from '../utils/dateTime';

interface ConnectingRoutePlannerProps {
  user: User;
  onBookingSuccess: (details: BookingWithDetails[]) => void;
  onViewTicket: (booking: BookingWithDetails) => void;
}

export const ConnectingRoutePlanner: React.FC<ConnectingRoutePlannerProps> = ({
  user,
  onBookingSuccess,
  onViewTicket,
}) => {
  const { timeStr, shortTimeStr } = useRealtimeClock();
  const todayStr = getTodayDateStr();
  const tomorrowStr = getTomorrowDateStr();

  const db = getDatabase();
  const stops: Stop[] = db.stops || [];

  // Default: โรงพยาบาลหนองจอก (STP03) -> ร้านส้มตำป้านาง (STP06) ซึ่งไม่มีสายตรง ต้องต่อรถ!
  const [originStopId, setOriginStopId] = useState<string>('STP03');
  const [destinationStopId, setDestinationStopId] = useState<string>('STP06');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [seatsCount, setSeatsCount] = useState<number>(1);
  const [filterType, setFilterType] = useState<'all' | 'connecting' | 'direct'>('all');

  // Booking confirm modal state
  const [confirmingOption, setConfirmingOption] = useState<ConnectingRouteOption | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successBookingResult, setSuccessBookingResult] = useState<{
    journeyCode: string;
    details: BookingWithDetails[];
  } | null>(null);

  // Swap origin and destination
  const handleSwapStops = () => {
    const temp = originStopId;
    setOriginStopId(destinationStopId);
    setDestinationStopId(temp);
  };

  // Search routes
  const searchResults = useMemo(() => {
    return findConnectingRoutes({
      originStopId,
      destinationStopId,
      serviceDate: selectedDate,
      currentTimeStr: shortTimeStr,
    });
  }, [originStopId, destinationStopId, selectedDate, shortTimeStr]);

  const { directRoutes, connectingRoutes } = searchResults;

  const displayedRoutes = useMemo(() => {
    let list: ConnectingRouteOption[] = [];
    if (filterType === 'all') {
      list = [...directRoutes, ...connectingRoutes];
      list.sort((a, b) => a.departureTime.localeCompare(b.departureTime));
    } else if (filterType === 'direct') {
      list = directRoutes;
    } else {
      list = connectingRoutes;
    }
    const seen = new Set<string>();
    return list.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [directRoutes, connectingRoutes, filterType]);

  const originStop = stops.find((s) => s.id === originStopId);
  const destinationStop = stops.find((s) => s.id === destinationStopId);

  const handleStartBooking = (option: ConnectingRouteOption) => {
    setErrorMessage(null);
    setConfirmingOption(option);
  };

  const handleConfirmBooking = async () => {
    if (!confirmingOption) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    beginBookingMutation();

    try {
      const currentDb = getDatabase();
      const resolveTripMeta = (tId: string) => {
        const tr = (currentDb.trips || []).find((t) => t.id === tId);
        const bus = tr ? (currentDb.buses || []).find((b) => b.id === tr.bus_id) : undefined;
        return {
          routeId: tr?.route_id,
          busId: tr?.bus_id,
          driverId: tr?.employee_id,
          capacity: bus?.capacity,
          departureTime: tr?.departure_time,
          serviceDate: tr?.service_date || selectedDate,
        };
      };

      if (confirmingOption.type === 'connecting' && confirmingOption.legs.length >= 2) {
        const leg1 = confirmingOption.legs[0];
        const leg2 = confirmingOption.legs[1];

        const res = createConnectingBooking({
          userId: user.id,
          leg1: {
            tripId: leg1.tripId,
            boardingStopId: leg1.boardingStopId,
            dropoffStopId: leg1.dropoffStopId,
          },
          leg2: {
            tripId: leg2.tripId,
            boardingStopId: leg2.boardingStopId,
            dropoffStopId: leg2.dropoffStopId,
          },
          seatsCount,
          skipSqlPush: true,
        });

        if (!res.success || !res.details || res.details.length === 0) {
          setErrorMessage(res.message);
          return;
        }

        const leg1Meta = resolveTripMeta(leg1.tripId);
        const leg2Meta = resolveTripMeta(leg2.tripId);

        const apiRes = await api.createConnectingBooking({
          userId: user.id,
          leg1: {
            tripId: leg1.tripId,
            boardingStopId: leg1.boardingStopId,
            dropoffStopId: leg1.dropoffStopId,
            ...leg1Meta,
          },
          leg2: {
            tripId: leg2.tripId,
            boardingStopId: leg2.boardingStopId,
            dropoffStopId: leg2.dropoffStopId,
            ...leg2Meta,
          },
          seatsCount,
          bookingId: res.bookingId || res.details[0]?.booking_id,
          journeyId: res.journeyId || res.details[0]?.journey_id,
          bookingCode: res.journeyCode,
          detail1Id: res.details[0]?.id,
          detail2Id: res.details[1]?.id,
          qr1: res.details[0]?.qr_code,
          qr2: res.details[1]?.qr_code,
          userName: user.name,
          userEmail: user.email,
          userTel: user.tel,
        });

        if (apiRes && apiRes.success === false) {
          rollbackOptimisticBooking(
            res.details.map((d) => d.id),
            res.bookingId || res.details[0]?.booking_id
          );
          setErrorMessage(apiRes.message || 'ไม่สามารถบันทึกการจองต่อรถลงฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง');
          return;
        }

        setConfirmingOption(null);
        setSuccessBookingResult({
          journeyCode: res.journeyCode || 'MUT-CONN',
          details: res.details,
        });
        onBookingSuccess(res.details);
      } else if (confirmingOption.type === 'direct' && confirmingOption.legs.length >= 1) {
        const leg = confirmingOption.legs[0];
        const res = createBooking({
          userId: user.id,
          tripId: leg.tripId,
          boardingStopId: leg.boardingStopId,
          dropoffStopId: leg.dropoffStopId,
          seatsCount,
          skipSqlPush: true,
        });

        if (!res.success || !res.bookingDetail) {
          setErrorMessage(res.message);
          return;
        }

        const legMeta = resolveTripMeta(leg.tripId);
        const apiRes = await api.createBooking({
          userId: user.id,
          tripId: leg.tripId,
          boardingStopId: leg.boardingStopId,
          dropoffStopId: leg.dropoffStopId,
          seatsCount,
          bookingId: res.bookingDetail.booking_id,
          detailId: res.bookingDetail.id,
          qrCode: res.bookingDetail.qr_code,
          bookingCode: res.bookingDetail.bookingCode,
          ...legMeta,
          userName: user.name,
          userEmail: user.email,
          userTel: user.tel,
        });

        if (apiRes && apiRes.success === false) {
          rollbackOptimisticBooking([res.bookingDetail.id], res.bookingDetail.booking_id);
          setErrorMessage(apiRes.message || 'ไม่สามารถบันทึกการจองลงฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง');
          return;
        }

        setConfirmingOption(null);
        setSuccessBookingResult({
          journeyCode: res.bookingDetail.bookingCode || 'MUT-BKG',
          details: [res.bookingDetail],
        });
        onBookingSuccess([res.bookingDetail]);
      } else {
        setErrorMessage('ไม่พบข้อมูลรอบรถที่ต้องการจอง');
      }
    } finally {
      endBookingMutation();
      setIsSubmitting(false);
    }
  };

  const getRouteBadgeStyle = (routeId: string) => {
    if (routeId === 'RT01') return 'bg-blue-100 text-blue-800 border-blue-300';
    if (routeId === 'RT02') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    if (routeId === 'RT03') return 'bg-purple-100 text-purple-800 border-purple-300';
    return 'bg-slate-100 text-slate-800 border-slate-300';
  };

  const getRouteShortName = (routeId: string) => {
    if (routeId === 'RT01') return 'สาย 1 (สีน้ำเงิน)';
    if (routeId === 'RT02') return 'สาย 2 (สีเขียว)';
    if (routeId === 'RT03') return 'สาย 3 (สีม่วง)';
    return routeId;
  };

  return (
    <div className="space-y-6">
      {/* ส่วนหัวแนะนำฟังก์ชัน */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-indigo-800 text-white rounded-3xl p-6 sm:p-8 shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-blue-400/10 to-transparent pointer-events-none" />
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/30 text-blue-200 border border-blue-400/20 text-xs font-bold mb-3">
            <GitMerge className="w-4 h-4 text-emerald-400" />
            <span>ฟังก์ชันใหม่: จองแบบเปลี่ยนสาย / ต่อรถ (Connecting / Multi-Leg Route)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            ระบบค้นหาและจองรถรับส่งแบบต่อรถต่อเนื่อง (Multi-Leg Journey)
          </h2>
          <p className="text-xs sm:text-sm text-blue-100/90 mt-2 leading-relaxed">
            เชื่อมต่อการเดินทางข้ามสายอย่างราบรื่น ไม่ว่าจุดหมายปลายทางจะไม่มีรถวิ่งตรง
            ระบบจะคำนวณรอบรถที่ต่อกัน พร้อมจับคู่เวลาต่อรถ ณ จุดเปลี่ยนสาย (เช่น โลตัสหนองจอก)
            และออกตั๋ว E-Ticket ทั้ง 2 ช่วงให้ในคลิกเดียว
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-blue-200/90">
            <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-xl border border-white/10">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              คำนวณเวลารอต่อรถอัตโนมัติ
            </span>
            <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-xl border border-white/10">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              จองตั๋ว 2 ต่อในครั้งเดียว (One-Click Booking)
            </span>
            <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-xl border border-white/10">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              รองรับ 1 - 4 ที่นั่ง
            </span>
          </div>
        </div>
      </div>

      {/* แผงค้นหาและกำหนดจุดเดินทาง */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-800">
              กำหนดจุดต้นทางและปลายทางที่ต้องการเดินทาง
            </h3>
          </div>
          <span className="text-xs text-slate-500 font-mono hidden sm:inline">
            เวลาปัจจุบัน: {timeStr} น.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* จุดขึ้นรถต้นทาง */}
          <div className="md:col-span-5 space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-blue-100 inline-block" />
              <span>จุดขึ้นรถต้นทาง (Origin)</span>
            </label>
            <select
              value={originStopId}
              onChange={(e) => setOriginStopId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
            >
              {stops.map((s) => (
                <option key={`origin-${s.id}`} value={s.id}>
                  {s.name} ({s.id})
                </option>
              ))}
            </select>
          </div>

          {/* ปุ่มสลับ */}
          <div className="md:col-span-2 flex justify-center pt-2 md:pt-4">
            <button
              type="button"
              onClick={handleSwapStops}
              className="p-3 rounded-2xl bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-600 border border-slate-200 transition-colors cursor-pointer shadow-2xs group flex items-center justify-center gap-1.5 text-xs font-bold"
              title="สลับจุดต้นทางและปลายทาง"
            >
              <ArrowLeftRight className="w-4 h-4 group-hover:rotate-180 transition-transform duration-300" />
              <span className="md:hidden">สลับต้นทาง-ปลายทาง</span>
            </button>
          </div>

          {/* จุดลงรถปลายทาง */}
          <div className="md:col-span-5 space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-rose-100 inline-block" />
              <span>จุดลงรถปลายทาง (Destination)</span>
            </label>
            <select
              value={destinationStopId}
              onChange={(e) => setDestinationStopId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
            >
              {stops.map((s) => (
                <option key={`dest-${s.id}`} value={s.id}>
                  {s.name} ({s.id})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ตัวเลือกวันและจำนวนที่นั่ง */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <span className="text-xs font-bold text-slate-600 flex items-center gap-1 shrink-0 mr-1">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              วันที่:
            </span>
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                selectedDate === todayStr
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              วันนี้ ({formatThaiDate(todayStr, { shortMonth: true })})
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(tomorrowStr)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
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
              className="px-2.5 py-1 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-slate-50"
            />
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <span className="text-xs font-bold text-slate-600 flex items-center gap-1 shrink-0">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              จำนวนที่นั่ง:
            </span>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {[1, 2, 3, 4].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSeatsCount(num)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    seatsCount === num
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* สรุปผลการค้นหา และตัวกรองประเภท */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold text-slate-900">
            ผลการค้นหาเส้นทาง ({displayedRoutes.length} ตัวเลือก)
          </h3>
          <span className="text-xs text-slate-500">
            จาก <strong>{originStop?.name}</strong> ไปยัง <strong>{destinationStop?.name}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-200/80 p-1 rounded-xl self-start sm:self-auto text-xs font-bold">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              filterType === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ทั้งหมด ({directRoutes.length + connectingRoutes.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('connecting')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
              filterType === 'connecting'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GitMerge className="w-3.5 h-3.5 text-blue-600" />
            <span>แบบต่อรถ ({connectingRoutes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterType('direct')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              filterType === 'direct'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            เส้นทางตรง ({directRoutes.length})
          </button>
        </div>
      </div>

      {/* รายการผลลัพธ์การค้นหา */}
      {displayedRoutes.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Timer className="w-8 h-8" />
          </div>
          <h4 className="text-base font-bold text-slate-800">
            ไม่พบเส้นทางหรือรอบรถที่ต่อกันได้ในวันที่และเงื่อนไขที่เลือก
          </h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            อาจเป็นเพราะรอบรถของวันนี้ได้เลยเวลาออกเดินทางไปแล้ว หรือไม่มีรอบต่อรถที่เวลาสัมพันธ์กัน
            ท่านสามารถลองเปลี่ยนวันเป็น "วันพรุ่งนี้" หรือเลือกจุดต้นทาง-ปลายทางอื่น
          </p>
          <button
            type="button"
            onClick={() => setSelectedDate(tomorrowStr)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer"
          >
            ค้นหารอบวันพรุ่งนี้ ({formatThaiDate(tomorrowStr, { shortMonth: true })})
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedRoutes.map((option, idx) => {
            const isConnecting = option.type === 'connecting';
            const leg1 = option.legs[0];
            const leg2 = option.legs[1];

            return (
              <div
                key={`${option.id}-${idx}`}
                className="bg-white rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all overflow-hidden p-5 space-y-4"
              >
                {/* แถบด้านบน: สรุปเวลาและประเภทเส้นทาง */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <div className="px-3.5 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 font-mono font-extrabold text-base flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-blue-600" />
                        <span>{option.departureTime} น.</span>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                      <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono font-extrabold text-sm">
                        <span>{option.arrivalTime} น.</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
                        เวลารวม ~{option.totalDurationMinutes} นาที
                      </span>
                      {isConnecting ? (
                        <span className="inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-800 border border-indigo-200">
                          <GitMerge className="w-3.5 h-3.5 text-indigo-600" />
                          <span>ต่อรถ 2 ช่วง (ผ่าน {option.transferStopName})</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>เส้นทางตรง 1 ช่วง</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        option.availableSeats >= seatsCount
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      ว่าง {option.availableSeats} ที่นั่ง
                    </span>
                  </div>
                </div>

                {/* ผังการเดินทางแสดงช่วงรถและจุดเปลี่ยนสาย */}
                {isConnecting && leg1 && leg2 ? (
                  <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/80 space-y-4">
                    {/* ช่วงที่ 1 (Leg 1) */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-extrabold uppercase">
                            ช่วงที่ 1
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${getRouteBadgeStyle(
                              leg1.routeId
                            )}`}
                          >
                            {getRouteShortName(leg1.routeId)}
                          </span>
                          <span className="text-xs font-mono font-semibold text-slate-500">
                            รอบ {leg1.tripId}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-800">
                          ขึ้นจาก: <strong>{leg1.boardingStopName}</strong> ({leg1.departureTime} น.) ➔ ถึงจุดต่อรถ:{' '}
                          <strong>{leg1.dropoffStopName}</strong> ({leg1.arrivalTime} น.)
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-3">
                          <span>รถ: {leg1.busInfo}</span>
                          <span>•</span>
                          <span>คนขับ: {leg1.driverName}</span>
                          <span>•</span>
                          <span>เวลาเดินทาง ~{leg1.durationMinutes} นาที</span>
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded-lg border border-blue-200">
                          ว่าง {leg1.remainingSeats} ที่
                        </span>
                      </div>
                    </div>

                    {/* จุดเปลี่ยนสาย / เวลารอต่อรถ */}
                    <div className="flex items-center justify-center gap-2 py-1">
                      <div className="h-px bg-slate-300 flex-1" />
                      <div className="px-3.5 py-1.5 rounded-full bg-amber-100/90 border border-amber-300 text-amber-900 text-xs font-extrabold flex items-center gap-2 shadow-2xs">
                        <Timer className="w-3.5 h-3.5 text-amber-700" />
                        <span>
                          จุดเปลี่ยนสาย: {option.transferStopName} (รอต่อรถ {option.transferWaitMinutes} นาที)
                        </span>
                      </div>
                      <div className="h-px bg-slate-300 flex-1" />
                    </div>

                    {/* ช่วงที่ 2 (Leg 2) */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[11px] font-extrabold uppercase">
                            ช่วงที่ 2
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${getRouteBadgeStyle(
                              leg2.routeId
                            )}`}
                          >
                            {getRouteShortName(leg2.routeId)}
                          </span>
                          <span className="text-xs font-mono font-semibold text-slate-500">
                            รอบ {leg2.tripId}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-800">
                          ขึ้นจาก: <strong>{leg2.boardingStopName}</strong> ({leg2.departureTime} น.) ➔ ถึงปลายทาง:{' '}
                          <strong>{leg2.dropoffStopName}</strong> ({leg2.arrivalTime} น.)
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-3">
                          <span>รถ: {leg2.busInfo}</span>
                          <span>•</span>
                          <span>คนขับ: {leg2.driverName}</span>
                          <span>•</span>
                          <span>เวลาเดินทาง ~{leg2.durationMinutes} นาที</span>
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-1 rounded-lg border border-indigo-200">
                          ว่าง {leg2.remainingSeats} ที่
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* เส้นทางตรง 1 ช่วง */
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${getRouteBadgeStyle(
                            leg1.routeId
                          )}`}
                        >
                          {getRouteShortName(leg1.routeId)}
                        </span>
                        <span className="text-xs font-mono font-semibold text-slate-500">
                          รอบ {leg1.tripId}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        จาก <strong>{leg1.boardingStopName}</strong> ({leg1.departureTime} น.) ➔{' '}
                        <strong>{leg1.dropoffStopName}</strong> ({leg1.arrivalTime} น.)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        รถ: {leg1.busInfo} • คนขับ: {leg1.driverName}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                        รถตรงสายเดียวถึง
                      </span>
                    </div>
                  </div>
                )}

                {/* แถบด้านล่าง: ปุ่มกดยืนยันการจอง */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-500">
                    {!option.isValidLeadTime ? (
                      <span className="text-rose-600 font-semibold">
                        * รอบนี้เหลือเวลาน้อยกว่า 20 นาทีก่อนรถถึงจุดจอด (ไม่สามารถจองล่วงหน้าได้)
                      </span>
                    ) : (
                      <span>
                        * เลือกจอง {seatsCount} ที่นั่ง • ระบบจะทำการสำรองที่นั่งและตรวจสอบเงื่อนไขครบทุกช่วง
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartBooking(option)}
                    disabled={option.availableSeats < seatsCount || !option.isValidLeadTime}
                    className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md ${
                      option.availableSeats < seatsCount || !option.isValidLeadTime
                        ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed shadow-none'
                        : isConnecting
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-blue-500/20'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20'
                    }`}
                  >
                    <Ticket className="w-4 h-4" />
                    <span>
                      {option.availableSeats < seatsCount
                        ? 'ที่นั่งไม่เพียงพอ'
                        : !option.isValidLeadTime
                        ? 'ต้องจองล่วงหน้า ≥ 20 นาที'
                        : isConnecting
                        ? `จองการเดินทางแบบต่อรถ (${seatsCount} ที่นั่ง)`
                        : `จองเส้นทางตรง (${seatsCount} ที่นั่ง)`}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal ยืนยันการจอง (Confirmation Modal) */}
      {confirmingOption && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all animate-fadeIn">
            <div
              className={`px-6 py-5 text-white flex items-center justify-between ${
                confirmingOption.type === 'connecting'
                  ? 'bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800'
                  : 'bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white">
                  {confirmingOption.type === 'connecting' ? (
                    <GitMerge className="w-5 h-5" />
                  ) : (
                    <Bus className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-white/80 uppercase tracking-wider">
                    {confirmingOption.type === 'connecting'
                      ? 'Connecting Route Booking'
                      : 'Direct Route Booking'}
                  </span>
                  <h3 className="text-base font-bold leading-tight">
                    {confirmingOption.type === 'connecting'
                      ? 'ยืนยันการจองแบบต่อรถ (2 ช่วง)'
                      : 'ยืนยันการจองที่นั่ง (เส้นทางตรง)'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmingOption(null)}
                className="text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-800 space-y-2">
                <div className="flex items-center justify-between font-bold">
                  <span>ผู้โดยสาร: {user.name}</span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-mono">
                    จำนวน {seatsCount} ที่นั่ง
                  </span>
                </div>
                <div className="text-slate-600 flex items-center justify-between text-[11px]">
                  <span>วันที่เดินทาง: {formatThaiDate(confirmingOption.serviceDate, { showYear: true })}</span>
                  <span>เวลารวม: ~{confirmingOption.totalDurationMinutes} นาที</span>
                </div>
              </div>

              {confirmingOption.type === 'connecting' && confirmingOption.legs.length >= 2 ? (
                /* สรุป 2 ช่วง */
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span className="flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-md bg-blue-600 text-white flex items-center justify-center text-[10px]">
                          1
                        </span>
                        <span>ช่วงที่ 1: {confirmingOption.legs[0].routeName}</span>
                      </span>
                      <span className="font-mono text-blue-700">
                        {confirmingOption.legs[0].departureTime} น. ➔ {confirmingOption.legs[0].arrivalTime} น.
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 pl-6">
                      ขึ้น: {confirmingOption.legs[0].boardingStopName} ➔ ลง: {confirmingOption.legs[0].dropoffStopName}
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-amber-800 bg-amber-50 py-1.5 px-3 rounded-xl border border-amber-200">
                    <Timer className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      เปลี่ยนสายที่ {confirmingOption.transferStopName} (เวลารอต่อรถ {confirmingOption.transferWaitMinutes} นาที)
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span className="flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-md bg-indigo-600 text-white flex items-center justify-center text-[10px]">
                          2
                        </span>
                        <span>ช่วงที่ 2: {confirmingOption.legs[1].routeName}</span>
                      </span>
                      <span className="font-mono text-indigo-700">
                        {confirmingOption.legs[1].departureTime} น. ➔ {confirmingOption.legs[1].arrivalTime} น.
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 pl-6">
                      ขึ้น: {confirmingOption.legs[1].boardingStopName} ➔ ลง: {confirmingOption.legs[1].dropoffStopName}
                    </p>
                  </div>
                </div>
              ) : (
                /* เส้นทางตรง 1 ช่วง */
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span className="flex items-center gap-2">
                      <Bus className="w-4 h-4 text-emerald-600" />
                      <span>{confirmingOption.legs[0].routeName} (รอบ {confirmingOption.legs[0].tripId})</span>
                    </span>
                    <span className="font-mono text-emerald-700">
                      {confirmingOption.legs[0].departureTime} น. ➔ {confirmingOption.legs[0].arrivalTime} น.
                    </span>
                  </div>
                  <div className="space-y-1 text-slate-600 pl-6">
                    <p>• ขึ้นรถ: <strong>{confirmingOption.legs[0].boardingStopName}</strong></p>
                    <p>• ลงรถ: <strong>{confirmingOption.legs[0].dropoffStopName}</strong></p>
                    <p>• ยานพาหนะ: {confirmingOption.legs[0].busInfo} • คนขับ: {confirmingOption.legs[0].driverName}</p>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmingOption(null)}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBooking}
                  disabled={isSubmitting}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-md transition-all cursor-pointer flex items-center gap-2 ${
                    confirmingOption.type === 'connecting'
                      ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20'
                      : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                  }`}
                >
                  <Ticket className="w-4 h-4" />
                  <span>
                    {isSubmitting
                      ? 'กำลังบันทึกการจอง...'
                      : confirmingOption.type === 'connecting'
                      ? 'ยืนยันการจองทั้ง 2 ช่วง'
                      : `ยืนยันการจอง (${seatsCount} ที่นั่ง)`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal ผลลัพธ์การจองสำเร็จพร้อมแสดงตั๋ว 2 ช่วง (Success Modal) */}
      {successBookingResult && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all animate-fadeIn">
            <div className="px-6 py-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-emerald-100 uppercase tracking-wider">
                    Booking Confirmed
                  </span>
                  <h3 className="text-base font-bold leading-tight">
                    จองตั๋วแบบต่อรถ 2 ช่วงสำเร็จแล้ว!
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSuccessBookingResult(null)}
                className="text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center space-y-1">
                <p className="text-xs font-bold text-emerald-900">
                  รหัสการเดินทาง (Journey Code):
                </p>
                <p className="text-lg font-black font-mono text-emerald-800 tracking-wider">
                  {successBookingResult.journeyCode}
                </p>
                <p className="text-[11px] text-emerald-700">
                  ระบบได้ออกตั๋ว E-Ticket จำนวน 2 ใบสำหรับการเดินทางแต่ละช่วงเรียบร้อยแล้ว
                </p>
              </div>

              {/* การ์ดตั๋วทั้ง 2 ช่วง */}
              <div className="space-y-3">
                {successBookingResult.details.map((bkg, bkgIdx) => (
                  <div
                    key={`ticket-${bkg.id}-${bkgIdx}`}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 hover:bg-blue-50/50 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-extrabold font-mono">
                          ช่วงที่ {bkg.leg_index || 1}
                        </span>
                        <span className="text-xs font-bold text-slate-800">
                          {bkg.trip.route.name}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-700">
                        {bkg.boardingStopName} ({bkg.boardingArrivalTime || bkg.trip.departure_time} น.) ➔{' '}
                        {bkg.dropoffStopName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">
                        รหัสตั๋ว: {bkg.bookingCode} • ที่นั่ง: {bkg.seats_count} ที่
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSuccessBookingResult(null);
                        onViewTicket(bkg);
                      }}
                      className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                    >
                      <Ticket className="w-3.5 h-3.5" />
                      <span>ดูตั๋ว</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSuccessBookingResult(null)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all cursor-pointer shadow-sm text-center"
                >
                  เสร็จสิ้นและกลับสู่หน้าค้นหา
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

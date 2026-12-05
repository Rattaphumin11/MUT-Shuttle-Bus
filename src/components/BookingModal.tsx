import React, { useState, useMemo } from 'react';
import {
  X,
  Bus,
  MapPin,
  Calendar,
  Clock,
  Users,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Info,
  ArrowRight,
} from 'lucide-react';
import {
  TripWithDetails,
  createBooking,
  BookingWithDetails,
  addMinutesToTime,
  checkLeadTimeRule,
  getUserBookedSeatsOnTrip,
  findOverlappingUserBooking,
  beginBookingMutation,
  endBookingMutation,
  rollbackOptimisticBooking,
} from '../data/mockDatabase';
import { api } from '../services/api';
import { User } from '../types';
import { formatThaiDate } from '../utils/dateTime';

interface BookingModalProps {
  trip: TripWithDetails | null;
  user: User;
  onClose: () => void;
  onBookingSuccess: (bookingDetail: BookingWithDetails) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  trip,
  user,
  onClose,
  onBookingSuccess,
}) => {
  if (!trip) return null;

  const stops = trip.stops;
  const [boardingStopId, setBoardingStopId] = useState<string>(
    stops.length > 0 ? stops[0].stop_id : ''
  );
  const [dropoffStopId, setDropoffStopId] = useState<string>(
    stops.length > 1 ? stops[stops.length - 1].stop_id : ''
  );

  const alreadyBookedSeats = useMemo(
    () => getUserBookedSeatsOnTrip(user.id, trip.id),
    [user.id, trip.id]
  );
  const remainingUserQuota = Math.max(0, 4 - alreadyBookedSeats);
  const maxSeatsAllowed = Math.min(remainingUserQuota, trip.remaining_seats);

  const [seatsCount, setSeatsCount] = useState<number>(() => Math.max(1, Math.min(1, maxSeatsAllowed || 1)));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    if (maxSeatsAllowed > 0 && seatsCount > maxSeatsAllowed) {
      setSeatsCount(maxSeatsAllowed);
    }
  }, [maxSeatsAllowed, seatsCount]);

  const boardingInfo = useMemo(() => {
    const idx = stops.findIndex((s) => s.stop_id === boardingStopId);
    if (idx === -1) return null;
    const stop = stops[idx];
    const arrivalTime = addMinutesToTime(trip.departure_time, stop.cumulativeMinutes);
    return { idx, stop, arrivalTime, cumulativeMinutes: stop.cumulativeMinutes };
  }, [stops, boardingStopId, trip.departure_time]);

  const validDropoffStops = useMemo(() => {
    if (!boardingInfo) return [];
    return stops.slice(boardingInfo.idx + 1);
  }, [stops, boardingInfo]);

  React.useEffect(() => {
    if (validDropoffStops.length > 0) {
      const isCurrentValid = validDropoffStops.some((s) => s.stop_id === dropoffStopId);
      if (!isCurrentValid) {
        setDropoffStopId(validDropoffStops[validDropoffStops.length - 1].stop_id);
      }
    }
  }, [validDropoffStops, dropoffStopId]);

  const dropoffInfo = useMemo(() => {
    const idx = stops.findIndex((s) => s.stop_id === dropoffStopId);
    if (idx === -1) return null;
    const stop = stops[idx];
    const arrivalTime = addMinutesToTime(trip.departure_time, stop.cumulativeMinutes);
    return { idx, stop, arrivalTime };
  }, [stops, dropoffStopId, trip.departure_time]);

  const leadTimeStatus = useMemo(() => {
    if (!boardingInfo) return null;
    return checkLeadTimeRule(trip.service_date, trip.departure_time, boardingInfo.cumulativeMinutes);
  }, [trip.service_date, trip.departure_time, boardingInfo]);

  const isBusPassedSelectedStop = useMemo(() => {
    if (!boardingInfo) return false;
    return (
      trip.status === 'in_progress' &&
      trip.current_stop_sequence !== undefined &&
      trip.current_stop_sequence > boardingInfo.stop.sequence_order
    );
  }, [trip.status, trip.current_stop_sequence, boardingInfo]);

  const overlapStatus = useMemo(() => {
    if (!boardingInfo || !dropoffInfo) return { overlapped: false };
    return findOverlappingUserBooking(
      user.id,
      trip.service_date,
      boardingInfo.arrivalTime,
      dropoffInfo.arrivalTime,
      [trip.id]
    );
  }, [user.id, trip.service_date, trip.id, boardingInfo, dropoffInfo]);

  const blockingConditionError = useMemo(() => {
    if (trip.status === 'completed' || trip.status === 'cancelled') {
      return 'รอบรถนี้ปิดงานหรือยกเลิกการให้บริการแล้ว ไม่สามารถทำการจองได้';
    }
    if (trip.remaining_seats <= 0) {
      return 'รอบรถนี้ที่นั่งเต็มแล้ว ไม่สามารถจองเพิ่มได้';
    }
    if (remainingUserQuota <= 0) {
      return `คุณจองรอบรถ ${trip.id} ครบโควตาสูงสุด 4 ที่นั่งต่อคนแล้ว`;
    }
    if (isBusPassedSelectedStop) {
      return 'รถในรอบนี้ได้วิ่งผ่านจุดจอดขึ้นรถที่คุณเลือกไปแล้ว กรุณาเลือกจุดจอดถัดไป';
    }
    if (leadTimeStatus && !leadTimeStatus.valid) {
      return `ต้องทำการจองก่อนเวลารถถึงป้ายอย่างน้อย 20 นาที (รถจะถึงป้ายเวลา ${leadTimeStatus.arrivalTimeStr} น.)`;
    }
    if (overlapStatus.overlapped) {
      return `มีเวลาเดินทางซ้อนทับกับตั๋วรอบ ${overlapStatus.conflictTripId} (${overlapStatus.conflictWindow}) ในวันเดียวกัน`;
    }
    return null;
  }, [trip.status, trip.remaining_seats, trip.id, remainingUserQuota, isBusPassedSelectedStop, leadTimeStatus, overlapStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!boardingStopId || !dropoffStopId) {
      setErrorMessage('กรุณาเลือกจุดจอดขึ้นรถและลงรถ');
      return;
    }

    if (boardingStopId === dropoffStopId) {
      setErrorMessage('จุดจอดขึ้นรถและลงรถต้องไม่เป็นจุดเดียวกัน');
      return;
    }

    if (blockingConditionError) {
      setErrorMessage(blockingConditionError);
      return;
    }

    if (seatsCount > maxSeatsAllowed) {
      setErrorMessage(`จำนวนที่นั่งเกินกำหนด (สามารถจองได้สูงสุดอีก ${maxSeatsAllowed} ที่นั่ง)`);
      return;
    }

    setIsSubmitting(true);
    beginBookingMutation();

    try {
      const res = createBooking({
        userId: user.id,
        tripId: trip.id,
        boardingStopId,
        dropoffStopId,
        seatsCount,
        skipSqlPush: true,
      });

      if (!res.success || !res.bookingDetail) {
        setErrorMessage(res.message);
        return;
      }

      const apiRes = await api.createBooking({
        userId: user.id,
        tripId: trip.id,
        boardingStopId,
        dropoffStopId,
        seatsCount,
        bookingId: res.bookingDetail.booking_id,
        detailId: res.bookingDetail.id,
        qrCode: res.bookingDetail.qr_code,
        bookingCode: res.bookingDetail.bookingCode,
        routeId: trip.route_id,
        busId: trip.bus_id,
        driverId: trip.employee_id,
        capacity: trip.bus.capacity,
        departureTime: trip.departure_time,
        serviceDate: trip.service_date,
        userName: user.name,
        userEmail: user.email,
        userTel: user.tel,
      });

      if (apiRes && apiRes.success === false) {
        rollbackOptimisticBooking([res.bookingDetail.id], res.bookingDetail.booking_id);
        setErrorMessage(apiRes.message || 'ไม่สามารถบันทึกการจองลงฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง');
        return;
      }

      onBookingSuccess(res.bookingDetail);
    } finally {
      endBookingMutation();
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all animate-fadeIn">
        <div className="px-6 py-5 bg-gradient-to-r from-blue-700 via-indigo-600 to-blue-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white">
              <Bus className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-blue-100 uppercase tracking-wider">
                MUT Shuttle Bus Booking
              </span>
              <h3 className="text-base font-bold leading-tight">
                จองที่นั่งรถรับส่ง
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                  {trip.id}
                </span>
                <h4 className="font-bold text-slate-800 text-sm mt-1">{trip.route.name}</h4>
              </div>
              <div className="text-right">
                <span className="text-slate-400 text-[10px]">เวลาออกรถ</span>
                <p className="font-bold text-blue-700 text-base">{trip.departure_time} น.</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 font-mono text-[11px]">
              <div>
                <span className="text-slate-400 font-sans">รถ:</span>{' '}
                <strong className="text-slate-700">{trip.bus.license_plate}</strong> ({trip.bus.bus_type})
              </div>
              <div>
                <span className="text-slate-400 font-sans">คนขับ:</span>{' '}
                <span className="text-slate-700">{trip.driver.name}</span>
              </div>
              <div>
                <span className="text-slate-400 font-sans">วันที่:</span>{' '}
                <span className="text-slate-700">{formatThaiDate(trip.service_date, { relative: true, showYear: true })}</span>
              </div>
              <div>
                <span className="text-slate-400 font-sans">ที่นั่งว่างคงเหลือ:</span>{' '}
                <strong className="text-emerald-700 font-bold">{trip.remaining_seats} / {trip.bus.capacity} ที่นั่ง</strong>
              </div>
            </div>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-500" />
              <div>
                <p className="font-semibold">ไม่สามารถทำรายการได้</p>
                <p className="text-rose-600 mt-0.5">{errorMessage}</p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-blue-700 font-bold">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                1. เลือกจุดจอดขึ้นรถ (Boarding Stop)
              </span>
              {boardingInfo && (
                <span className="text-slate-500 font-normal">
                  เวลาที่รถถึง: <strong className="text-blue-700 font-mono">{boardingInfo.arrivalTime} น.</strong>
                </span>
              )}
            </label>
            <select
              value={boardingStopId}
              onChange={(e) => setBoardingStopId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-slate-800 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
            >
              {stops.slice(0, -1).map((s, idx) => {
                const arrival = addMinutesToTime(trip.departure_time, s.cumulativeMinutes);
                return (
                  <option key={`b-${s.stop_id}-${idx}`} value={s.stop_id}>
                    จุดที่ {s.sequence_order}: {s.stopName} (เวลาประมาณ {arrival} น.)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-indigo-700 font-bold">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
                2. เลือกจุดจอดลงรถ (Drop-off Stop)
              </span>
              {dropoffInfo && (
                <span className="text-slate-500 font-normal">
                  เวลาถึงปลายทาง: <strong className="text-indigo-700 font-mono">{dropoffInfo.arrivalTime} น.</strong>
                </span>
              )}
            </label>
            <select
              value={dropoffStopId}
              onChange={(e) => setDropoffStopId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-slate-800 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
            >
              {validDropoffStops.map((s, idx) => {
                const arrival = addMinutesToTime(trip.departure_time, s.cumulativeMinutes);
                return (
                  <option key={`d-${s.stop_id}-${idx}`} value={s.stop_id}>
                    จุดที่ {s.sequence_order}: {s.stopName} (ถึงเวลาประมาณ {arrival} น.)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-slate-500" />
                <span>จำนวนที่นั่งที่ต้องการจอง</span>
              </label>
              <span className="text-[11px] text-slate-500 font-medium">
                {alreadyBookedSeats > 0
                  ? `(คุณจองรอบนี้แล้ว ${alreadyBookedSeats}/4 • จองเพิ่มได้อีก ${remainingUserQuota} ที่นั่ง)`
                  : '(จองได้ไม่เกิน 4 ที่นั่งต่อคน/รอบ)'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((num) => {
                const isAvailable = num <= maxSeatsAllowed;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => setSeatsCount(num)}
                    className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                      seatsCount === num && isAvailable
                        ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/20'
                        : isAvailable
                        ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        : 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                    }`}
                  >
                    {num} ที่นั่ง
                  </button>
                );
              })}
            </div>
            {trip.remaining_seats < 4 && trip.remaining_seats > 0 && (
              <p className="text-[11px] text-amber-600 mt-1.5 font-medium">
                * รอบนี้มีที่นั่งว่างเหลือเพียง {trip.remaining_seats} ที่นั่ง
              </p>
            )}
          </div>

          {blockingConditionError && !errorMessage && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
              <div>
                <p className="font-bold">ตรวจสอบเงื่อนไขการจองอัตโนมัติ:</p>
                <p className="mt-0.5">{blockingConditionError}</p>
              </div>
            </div>
          )}

          <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 text-[11px] text-slate-600 space-y-1">
            <p className="font-semibold text-blue-900 flex items-center justify-between gap-1">
              <span className="flex items-center gap-1">
                <Info className="w-3.5 h-3.5 text-blue-600" />
                เงื่อนไขการจองรถรับส่ง (MUT Shuttle Bus):
              </span>
              {leadTimeStatus && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    leadTimeStatus.valid
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {leadTimeStatus.valid ? 'ผ่านเกณฑ์เวลา ≥ 20 นาที' : 'ไม่ผ่านเกณฑ์ 20 นาที'}
                </span>
              )}
            </p>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
              <li>ต้องจองก่อนเวลาที่รถจะถึงจุดจอดขึ้นรถอย่างน้อย 20 นาที</li>
              <li>จำกัดโควตาการจองสะสมสูงสุดไม่เกิน 4 ที่นั่งต่อผู้ใช้งานต่อรอบรถ</li>
              <li>จุดขึ้นรถต้องอยู่ก่อนจุดลงรถ และไม่ซ้อนทับเวลาเดินทางกับตั๋วรอบอื่น</li>
            </ul>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting || Boolean(blockingConditionError) || maxSeatsAllowed <= 0}
              className="flex-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm font-semibold text-white transition-all shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>ยืนยันการจอง ({seatsCount} ที่นั่ง)</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

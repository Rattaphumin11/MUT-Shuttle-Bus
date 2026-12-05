import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Bus,
  MapPin,
  Calendar,
  Clock,
  User,
  Users,
  CheckCircle2,
  Download,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Ticket,
  BadgeCheck,
  QrCode,
  CheckCheck,
  GitMerge,
  Timer,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  BookingWithDetails,
  getDatabase,
  getUserBookingsWithDetails,
} from '../data/mockDatabase';
import { formatThaiDate } from '../utils/dateTime';

interface TicketModalProps {
  booking: BookingWithDetails | null;
  onClose: () => void;
  onRefresh?: () => void;
}

export const TicketModal: React.FC<TicketModalProps> = ({ booking, onClose }) => {
  const [activeBooking, setActiveBooking] = useState<BookingWithDetails | null>(booking);

  useEffect(() => {
    setActiveBooking(booking);
  }, [booking]);

  const companionBooking = useMemo(() => {
    if (!activeBooking?.is_connecting || !activeBooking.connected_detail_id) return null;
    try {
      const db = getDatabase();
      const parent = db.bookings.find((b) => b.id === activeBooking.booking_id);
      if (!parent) return null;
      const userBookings = getUserBookingsWithDetails(parent.user_id);
      return userBookings.find((b) => b.id === activeBooking.connected_detail_id) || null;
    } catch {
      return null;
    }
  }, [activeBooking]);

  if (!activeBooking) return null;

  const currentBooking = activeBooking;
  const { trip, isPassedStop } = currentBooking;
  const qrValue = currentBooking.qr_code || currentBooking.bookingCode;
  const isCheckedIn = currentBooking.status === 'checked_in';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all animate-fadeIn">
        <div
          className={`p-5 text-white relative transition-colors ${
            isPassedStop
              ? 'bg-gradient-to-r from-rose-700 via-red-600 to-rose-600'
              : isCheckedIn
              ? 'bg-gradient-to-r from-emerald-700 via-teal-600 to-emerald-600'
              : currentBooking.is_connecting
              ? 'bg-gradient-to-r from-indigo-700 via-blue-700 to-indigo-800'
              : 'bg-gradient-to-r from-blue-700 via-indigo-600 to-blue-600'
          }`}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 mb-2 flex-wrap">
            {isPassedStop ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white text-rose-700 tracking-wide shadow-xs">
                <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                รถเลยป้ายที่คุณจองไว้แล้ว
              </span>
            ) : isCheckedIn ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white text-emerald-800 tracking-wide shadow-xs">
                <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                เช็คอินขึ้นรถแล้ว (Checked In)
              </span>
            ) : (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/20 text-white tracking-wide uppercase">
                Digital Boarding Pass
              </span>
            )}

            {currentBooking.is_connecting && (
              <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 tracking-wide shadow-xs">
                <GitMerge className="w-3 h-3 text-amber-900" />
                <span>ต่อรถ ช่วงที่ {currentBooking.leg_index || 1}/{currentBooking.total_legs || 2}</span>
              </span>
            )}

            <span className="text-xs text-white/90 font-mono">
              {currentBooking.bookingCode}
            </span>
          </div>

          <h3 className="text-lg font-bold leading-tight">
            บัตรขึ้นรถ Shuttle Bus (MUT)
          </h3>
          <p className="text-xs text-white/80 mt-0.5">
            {trip.route.name}
          </p>
        </div>

        <div className="p-6 space-y-5">
          {currentBooking.is_connecting && (
            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs space-y-2">
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5">
                  <GitMerge className="w-4 h-4 text-indigo-600" />
                  <span>ตั๋วสำหรับการเดินทางแบบต่อรถ (ช่วงที่ {currentBooking.leg_index || 1})</span>
                </span>
                <span className="text-indigo-700 font-mono text-[11px]">
                  Leg {currentBooking.leg_index} of {currentBooking.total_legs || 2}
                </span>
              </div>
              <p className="text-[11px] text-indigo-800/90 leading-relaxed">
                {currentBooking.leg_index === 1 ? (
                  <>
                    เมื่อถึงจุดจอด <strong>{currentBooking.dropoffStopName}</strong> ให้ลงรถ ณ จุดนี้เพื่อรอต่อรถช่วงที่ 2
                    ไปยังปลายทาง
                  </>
                ) : (
                  <>
                    ขึ้นรถช่วงที่ 2 ณ จุดเปลี่ยนสาย <strong>{currentBooking.boardingStopName}</strong> เพื่อเดินทางต่อไปยัง{' '}
                    <strong>{currentBooking.dropoffStopName}</strong>
                  </>
                )}
              </p>

              {companionBooking && (
                <div className="pt-2 border-t border-indigo-200/80">
                  <button
                    type="button"
                    onClick={() => setActiveBooking(companionBooking)}
                    className="w-full py-2 px-3 rounded-xl bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-300 text-xs font-bold transition-all cursor-pointer flex items-center justify-between shadow-2xs"
                  >
                    <span className="flex items-center gap-1.5">
                      <GitMerge className="w-3.5 h-3.5 text-indigo-600" />
                      <span>สลับไปดูตั๋วช่วงที่ {companionBooking.leg_index || 2} ({companionBooking.trip.route.name})</span>
                    </span>
                    <span className="text-indigo-600 font-mono text-[11px] flex items-center gap-1">
                      {companionBooking.trip.departure_time} น. <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {isPassedStop && (
            <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 text-center space-y-1.5 shadow-xs">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-bold border border-rose-300">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                สถานะ: รถเลยป้ายที่คุณจองไว้แล้ว
              </div>
              <p className="text-xs text-rose-800 font-semibold mt-1">
                รถรับส่งได้เดินทางผ่านจุดขึ้นรถ <strong>{currentBooking.boardingStopName}</strong> ไปแล้ว (เวลา ~{currentBooking.boardingArrivalTime || trip.departure_time} น.)
              </p>
              <p className="text-[11px] text-rose-600">
                * ตั๋วใบนี้หมดอายุและไม่สามารถใช้ขึ้นรถในรอบนี้ได้แล้ว
              </p>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200/90 rounded-3xl p-5 text-center relative overflow-hidden shadow-inner">
            <div className="flex flex-col items-center justify-center">
              <div className="relative p-3.5 bg-white rounded-2xl border-2 border-slate-200/90 shadow-sm transition-all hover:shadow-md">
                <QRCodeSVG
                  value={qrValue}
                  size={168}
                  level="M"
                  includeMargin={false}
                />

                {isPassedStop && (
                  <div className="absolute inset-0 bg-white/90 backdrop-blur-2xs rounded-2xl flex flex-col items-center justify-center p-3 text-center">
                    <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-1.5">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-black text-rose-700 uppercase tracking-wide">
                      QR Code หมดอายุ
                    </span>
                    <span className="text-[10px] text-rose-600 mt-0.5">
                      รถเลยป้ายแล้ว
                    </span>
                  </div>
                )}

                {isCheckedIn && !isPassedStop && (
                  <div className="absolute inset-0 bg-emerald-950/85 backdrop-blur-2xs rounded-2xl flex flex-col items-center justify-center p-3 text-center text-white">
                    <div className="w-11 h-11 rounded-full bg-emerald-500 text-white flex items-center justify-center mb-1.5 shadow-md">
                      <CheckCheck className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-black uppercase tracking-wide text-emerald-200">
                      เช็คอินแล้ว
                    </span>
                    <span className="text-[10px] text-emerald-100 font-mono mt-0.5">
                      Checked In
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-3.5 space-y-1">
                <span className="text-[11px] uppercase tracking-wider font-bold text-slate-500 flex items-center justify-center gap-1">
                  <QrCode className="w-3.5 h-3.5 text-blue-600" />
                  <span>QR Code สำหรับสแกนขึ้นรถ (Check-in)</span>
                </span>
                <div className="text-lg font-black text-slate-800 font-mono tracking-wider px-3.5 py-1 bg-white border border-slate-200 rounded-xl shadow-2xs inline-block">
                  {currentBooking.bookingCode}
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-2 flex-wrap justify-center">
                <span className="px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-xs font-bold font-mono">
                  {currentBooking.seats_count} ที่นั่ง
                </span>
                {isPassedStop ? (
                  <span className="px-3 py-1 bg-rose-100 text-rose-700 border border-rose-300 rounded-full text-xs font-bold">
                    เลยป้ายแล้ว
                  </span>
                ) : isCheckedIn ? (
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full text-xs font-bold inline-flex items-center gap-1">
                    <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                    เช็คอินขึ้นรถแล้ว
                  </span>
                ) : trip.status === 'scheduled' ? (
                  <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-300 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    รอเริ่มงาน (ยัง Check-in ไม่ได้)
                  </span>
                ) : (
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-700 border border-emerald-300 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                    รถเริ่มงานแล้ว • พร้อม Check-in
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-500 mt-2.5 font-medium max-w-xs">
                {isPassedStop
                  ? 'รถเลยจุดขึ้นรถที่จองไว้แล้ว ตั๋วนี้ไม่สามารถใช้งานได้'
                  : isCheckedIn
                  ? 'ตั๋วนี้ได้รับการสแกนและยืนยันการขึ้นรถเรียบร้อยแล้ว'
                  : trip.status === 'scheduled'
                  ? 'รอบรถนี้ยังไม่ได้เริ่มงาน ตั๋วจะสามารถ Check-in ได้เมื่อพนักงานขับรถกดเริ่มงานออกเดินทาง (Start Trip)'
                  : 'รอบรถกำลังเดินทาง ยื่น QR Code นี้ให้พนักงานขับรถสแกนเมื่อขึ้นรถ หรือแจ้งรหัสตั๋ว'}
              </p>
            </div>
          </div>

          <div className="relative py-1">
            <div className="border-t-2 border-dashed border-slate-200"></div>
            <div className="absolute -left-9 -top-3 w-6 h-6 bg-slate-100 rounded-full border border-slate-200"></div>
            <div className="absolute -right-9 -top-3 w-6 h-6 bg-slate-100 rounded-full border border-slate-200"></div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3 text-xs">
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center pt-1">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div>
                <div className="w-0.5 h-7 bg-slate-300 my-0.5"></div>
                <div className="w-2.5 h-2.5 rounded-full bg-blue-600"></div>
              </div>

              <div className="flex-1 space-y-3">
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase">
                    จุดขึ้นรถ (Boarding Stop)
                  </span>
                  <p className="font-bold text-slate-800 text-sm">
                    {currentBooking.boardingStopName}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase">
                    จุดลงรถ (Drop-off Stop)
                  </span>
                  <p className="font-bold text-slate-800 text-sm">
                    {currentBooking.dropoffStopName}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80">
              <div>
                <span className="text-slate-400 text-[11px]">วันที่เดินทาง:</span>
                <p className="font-bold text-slate-800">{formatThaiDate(trip.service_date, { relative: true, showYear: true })}</p>
              </div>
              <div>
                <span className="text-slate-400 text-[11px]">เวลาออกรถ:</span>
                <p className="font-bold text-blue-700 text-sm">{trip.departure_time} น.</p>
              </div>
              <div>
                <span className="text-slate-400 text-[11px]">ยานพาหนะ:</span>
                <p className="font-semibold text-slate-800">{trip.bus.license_plate} ({trip.bus.bus_type})</p>
              </div>
              <div>
                <span className="text-slate-400 text-[11px]">คนขับรถ:</span>
                <p className="font-semibold text-slate-800">{trip.driver.name}</p>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200/80 font-mono text-[11px]">
              <span className="text-slate-500 font-sans">
                ผู้โดยสาร: <strong>{currentBooking.userName}</strong>
              </span>
              <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-md font-bold font-sans">
                {currentBooking.seats_count} ที่นั่ง
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200">
          <button
            onClick={onClose}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white transition-colors cursor-pointer shadow-md shadow-blue-500/20"
          >
            <span>ปิดหน้าต่างตั๋วโดยสาร</span>
          </button>
        </div>
      </div>
    </div>
  );
};

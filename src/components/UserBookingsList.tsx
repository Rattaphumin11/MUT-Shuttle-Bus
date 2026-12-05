import React, { useState } from 'react';
import {
  Ticket,
  Calendar,
  Clock,
  Bus,
  MapPin,
  XCircle,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ArrowRight,
  Filter,
  GitMerge,
  Database,
  Copy,
  Check,
  FileCode,
} from 'lucide-react';
import {
  BookingWithDetails,
  cancelBooking,
  getUserBookingsWithDetails,
  beginBookingMutation,
  endBookingMutation,
} from '../data/mockDatabase';
import { api } from '../services/api';
import { TicketModal } from './TicketModal';
import { formatThaiDate } from '../utils/dateTime';

interface UserBookingsListProps {
  userId: string;
  bookings: BookingWithDetails[];
  onRefresh: () => void;
}

export const UserBookingsList: React.FC<UserBookingsListProps> = ({
  userId,
  bookings,
  onRefresh,
}) => {
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'confirmed' | 'passed' | 'checked_in' | 'cancelled'
  >('all');
  const [selectedTicket, setSelectedTicket] = useState<BookingWithDetails | null>(null);
  const [cancellingDetail, setCancellingDetail] = useState<BookingWithDetails | null>(null);
  const [cancelWholeJourney, setCancelWholeJourney] = useState<boolean>(true);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const confirmedCount = bookings.filter((b) => b.status === 'confirmed' && !b.isPassedStop).length;
  const passedCount = bookings.filter((b) => b.isPassedStop).length;
  const checkedInCount = bookings.filter((b) => b.status === 'checked_in').length;
  const cancelledCount = bookings.filter((b) => b.status === 'cancelled').length;

  const filteredBookings = bookings.filter((b) => {
    if (filterStatus === 'all') return true;
    if (filterStatus === 'passed') return Boolean(b.isPassedStop);
    if (filterStatus === 'confirmed') return b.status === 'confirmed' && !b.isPassedStop;
    return b.status === filterStatus;
  });

  const handleConfirmCancel = () => {
    if (!cancellingDetail) return;
    const targetDetail = cancellingDetail;
    const isSingleLegCancel = Boolean(targetDetail.is_connecting && !cancelWholeJourney);
    beginBookingMutation();
    const res = cancelBooking(targetDetail.id, cancelWholeJourney, true);
    if (res.success) {
      setCancellingDetail(null);
      setActionMessage({ type: 'success', text: res.message });
      onRefresh();

      const deletePromises = [api.deleteBooking(targetDetail.id, isSingleLegCancel)];
      if (cancelWholeJourney && targetDetail.connected_detail_id) {
        deletePromises.push(api.deleteBooking(targetDetail.connected_detail_id, false));
      }
      Promise.all(deletePromises)
        .catch(() => {})
        .finally(() => {
          endBookingMutation();
        });
    } else {
      endBookingMutation();
      setActionMessage({ type: 'error', text: res.message });
    }
  };

  const getStatusBadge = (b: BookingWithDetails) => {
    if (b.isPassedStop) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-300 shadow-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse"></span>
          รถเลยป้ายที่คุณจองไว้แล้ว
        </span>
      );
    }
    switch (b.status) {
      case 'confirmed':
        if (b.trip.status === 'scheduled') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              รอเริ่มงาน (ยัง Check-in ไม่ได้)
            </span>
          );
        }
        if (b.trip.status === 'in_progress') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              รถกำลังเดินทาง (พร้อม Check-in)
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            การเดินทางที่กำลังจะถึง
          </span>
        );
      case 'checked_in':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
            การเดินทางที่เสร็จแล้ว
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <XCircle className="w-3.5 h-3.5 text-slate-400" />
            ยกเลิกการเดินทางแล้ว
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      {actionMessage && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-medium flex items-center justify-between transition-all ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <span>{actionMessage.text}</span>
          <button
            onClick={() => setActionMessage(null)}
            className="text-slate-400 hover:text-slate-600 font-bold ml-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <span className="text-xs font-bold text-slate-500 flex items-center gap-1 mr-1">
          <Filter className="w-3.5 h-3.5" />
          กรองรายการ:
        </span>
        <button
          onClick={() => setFilterStatus('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            filterStatus === 'all'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          ทั้งหมด ({bookings.length})
        </button>
        <button
          onClick={() => setFilterStatus('confirmed')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            filterStatus === 'confirmed'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          กำลังจะถึง ({confirmedCount})
        </button>
        <button
          onClick={() => setFilterStatus('passed')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
            filterStatus === 'passed'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100'
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
          <span>รถเลยป้ายแล้ว ({passedCount})</span>
        </button>
        <button
          onClick={() => setFilterStatus('checked_in')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            filterStatus === 'checked_in'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          เสร็จแล้ว ({checkedInCount})
        </button>
        <button
          onClick={() => setFilterStatus('cancelled')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            filterStatus === 'cancelled'
              ? 'bg-slate-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          ยกเลิกแล้ว ({cancelledCount})
        </button>
      </div>

      {filteredBookings.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <Ticket className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">ไม่พบรายการจองตามเงื่อนไขที่เลือก</p>
          <p className="text-xs text-slate-500 mt-1">
            คุณสามารถดูตารางรอบรถและกดปุ่ม &quot;จองที่นั่ง&quot; เพื่อเริ่มต้นการเดินทางได้ทันที
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBookings.map((b) => {
            const isPassed = Boolean(b.isPassedStop);
            return (
              <div
                key={b.id}
                className={`bg-white rounded-2xl border p-4.5 shadow-xs transition-all hover:shadow-md ${
                  isPassed
                    ? 'border-rose-300 ring-2 ring-rose-500/15 bg-rose-50/15'
                    : b.status === 'confirmed'
                    ? 'border-emerald-300 ring-1 ring-emerald-500/10'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <span className="text-[11px] font-mono font-bold text-slate-500">
                      {b.bookingCode}
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm mt-0.5">
                      {b.trip.route.name}
                    </h4>
                    {b.is_connecting && (
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-indigo-100 text-indigo-900 border border-indigo-200">
                          <GitMerge className="w-3 h-3 text-indigo-600" />
                          <span>ตั๋วต่อรถ ช่วงที่ {b.leg_index || 1}/{b.total_legs || 2}</span>
                        </span>
                        {b.transferStopName && (
                          <span className="text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 font-medium">
                            จุดเปลี่ยนสาย: {b.transferStopName}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {getStatusBadge(b)}
                </div>

                {isPassed && (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 mb-3 flex items-start gap-2.5 text-xs text-rose-800">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <div className="font-bold text-rose-700">
                        รถเลยป้ายที่คุณจองไว้แล้ว
                      </div>
                      <div className="text-[11px] text-rose-600 mt-0.5 leading-relaxed">
                        รถรอบนี้ ({b.trip.departure_time} น.) ได้เดินทางผ่านจุดขึ้นรถ <strong>{b.boardingStopName}</strong> ไปแล้ว (เวลา ~{b.boardingArrivalTime || b.trip.departure_time} น.) จึงไม่สามารถขึ้นรถที่จุดนี้ได้แล้ว
                      </div>
                    </div>
                  </div>
                )}

                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80 mb-3 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                    <span className="text-slate-500">ขึ้นที่:</span>
                    <span className="font-bold text-slate-800 truncate">{b.boardingStopName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0"></span>
                    <span className="text-slate-500">ลงที่:</span>
                    <span className="font-bold text-slate-800 truncate">{b.dropoffStopName}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 mb-3">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatThaiDate(b.trip.service_date, { relative: true })}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-bold text-blue-700">{b.trip.departure_time} น.</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Bus className="w-3.5 h-3.5 text-slate-400" />
                    <span>{b.trip.bus.license_plate}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">
                      จำนวน: {b.seats_count} ที่นั่ง
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                  <button
                    onClick={() => setSelectedTicket(b)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      isPassed
                        ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200'
                        : 'text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200'
                    }`}
                  >
                    <Ticket className="w-3.5 h-3.5" />
                    <span>{isPassed ? 'ดูตั๋ว (รถเลยป้ายแล้ว)' : 'ดูตั๋วโดยสารขึ้นรถ'}</span>
                  </button>

                  {b.status === 'confirmed' && !isPassed && (
                    <button
                      onClick={() => setCancellingDetail(b)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>ยกเลิกการจอง</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TicketModal
        booking={selectedTicket}
        onClose={() => setSelectedTicket(null)}
        onRefresh={onRefresh}
      />

      {cancellingDetail && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center animate-fadeIn">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">
              ยืนยันการยกเลิกการจอง?
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              คุณต้องการยกเลิกรอบรถ <strong>{cancellingDetail.trip.departure_time} น.</strong> ({cancellingDetail.trip.route.name}) ใช่หรือไม่? ระบบจะทำการคืนที่นั่งจำนวน {cancellingDetail.seats_count} ที่นั่งกลับเข้าสู่รอบรถ
            </p>

            {cancellingDetail.is_connecting && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-left text-xs mb-4 space-y-1.5">
                <div className="font-bold text-amber-900 flex items-center gap-1.5">
                  <GitMerge className="w-3.5 h-3.5 text-amber-700" />
                  <span>นี่คือตั๋วต่อรถ (ช่วงที่ {cancellingDetail.leg_index || 1}/{cancellingDetail.total_legs || 2})</span>
                </div>
                <label className="flex items-start gap-2 text-amber-800 cursor-pointer font-medium text-[11px] pt-1">
                  <input
                    type="checkbox"
                    checked={cancelWholeJourney}
                    onChange={(e) => setCancelWholeJourney(e.target.checked)}
                    className="mt-0.5 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                  />
                  <span>ยกเลิกทั้งสองช่วงการเดินทางพร้อมกัน (แนะนำ เพื่อคืนที่นั่งครบทุกช่วง)</span>
                </label>
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => setCancellingDetail(null)}
                className="flex-1 py-2 px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                ไม่ยกเลิก
              </button>
              <button
                onClick={handleConfirmCancel}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white shadow-md shadow-rose-500/20 cursor-pointer"
              >
                ยืนยันยกเลิก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

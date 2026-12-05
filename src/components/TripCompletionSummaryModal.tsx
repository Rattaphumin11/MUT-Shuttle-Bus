import React, { useState } from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Users,
  Bus,
  Clock,
  Calendar,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  Copy,
  Check,
  ShieldCheck,
  Ticket,
  UserX,
  FileSpreadsheet,
} from 'lucide-react';
import { TripCompletionSummary } from '../data/mockDatabase';

interface TripCompletionSummaryModalProps {
  summary: TripCompletionSummary | null;
  isOpen: boolean;
  onClose: () => void;
  onSelectAnotherTrip?: () => void;
}

export const TripCompletionSummaryModal: React.FC<TripCompletionSummaryModalProps> = ({
  summary,
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'no_show' | 'boarded' | 'all'>('no_show');
  const [copied, setCopied] = useState(false);

  if (!isOpen || !summary) return null;

  const handleCopySummary = () => {
    const text = `🚌 สรุปผลการเดินรถและปิดงานประจำรอบ (MUT Shuttle Bus)
──────────────────────────────
• รหัสรอบรถ: ${summary.tripId} | สาย: ${summary.routeName}
• วันที่: ${summary.serviceDate} | เวลาออก: ${summary.departureTime} น.
• รถ: ${summary.busPlate} (${summary.busType} ${summary.busCapacity} ที่นั่ง)
• พนักงานขับรถ: ${summary.driverName} (รหัส ${summary.driverId})
• เวลาปิดงาน: ${summary.completedAt}
──────────────────────────────
📊 ยอดผู้โดยสาร:
✅ มาใช้บริการจริง: ${summary.boardedCount} คน (${summary.boardedSeatsCount} ที่นั่ง)
❌ ไม่ได้มาใช้บริการตามที่จอง (No-Show): ${summary.noShowCount} คน (${summary.noShowSeatsCount} ที่นั่ง)
📋 ยอดจองรวม: ${summary.totalBookings} รายการ (${summary.totalBookedSeats} ที่นั่ง)
🪑 ที่นั่งว่างคงเหลือ: ${summary.emptySeatsCount} ที่นั่ง
──────────────────────────────
${
  summary.noShowCount > 0
    ? `⚠️ รายชื่อผู้ที่ไม่ได้มาใช้บริการตามที่จอง (${summary.noShowCount} คน):\n` +
      summary.noShowPassengers
        .map(
          (p, i) =>
            `${i + 1}. ${p.userName} (${p.seatsCount} ที่) - ${p.boardingStopName} ➔ ${p.dropoffStopName} [โทร: ${p.userTel}]`
        )
        .join('\n')
    : '✨ ทุกคนที่จองมาขึ้นรถครบ 100%'
}
──────────────────────────────`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white px-6 py-5 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 shrink-0">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[11px] font-bold tracking-wide uppercase border border-emerald-400/30">
                  ปิดงานรอบรถสำเร็จ (Trip Completed)
                </span>
                <span className="text-xs text-slate-300 font-mono">
                  รหัสรอบ: {summary.tripId}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white mt-1">
                สรุปผลการเดินรถ — {summary.routeName}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-2 flex-wrap">
                <span>รอบเวลา <strong>{summary.departureTime} น.</strong></span>
                <span>•</span>
                <span>วันที่ {summary.serviceDate}</span>
                <span>•</span>
                <span>รถทะเบียน {summary.busPlate}</span>
                <span>•</span>
                <span>คนขับ: {summary.driverName}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            title="ปิดหน้าต่าง"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-emerald-900">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <strong>ระบบทำการปิดงานรอบรถนี้เรียบร้อยแล้ว:</strong> ข้อมูลตำแหน่งรถได้รับการบันทึกถึงจุดปลายทาง และปรับปรุงสถิติผู้โดยสารในระบบอัตโนมัติ
              </div>
            </div>
            <div className="text-[11px] font-mono text-emerald-800 bg-emerald-100/70 px-2.5 py-1 rounded-lg shrink-0">
              เวลาปิดงาน: {summary.completedAt}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-emerald-50/70 border-2 border-emerald-300 rounded-2xl p-4 flex flex-col justify-between shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-emerald-800">ผู้มาใช้บริการจริง</span>
                <span className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-emerald-950">
                  {summary.boardedCount}{' '}
                  <span className="text-sm font-semibold text-emerald-800">คน</span>
                </div>
                <div className="text-xs text-emerald-700 font-medium mt-1">
                  รวม {summary.boardedSeatsCount} ที่นั่ง ({summary.turnoutPercent}% ของยอดจอง)
                </div>
              </div>
            </div>

            <div className="bg-rose-50/70 border-2 border-rose-300 rounded-2xl p-4 flex flex-col justify-between shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-rose-800">ไม่ได้มาใช้บริการ (No-Show)</span>
                <span className="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center">
                  <UserX className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-rose-950">
                  {summary.noShowCount}{' '}
                  <span className="text-sm font-semibold text-rose-800">คน</span>
                </div>
                <div className="text-xs text-rose-700 font-medium mt-1">
                  รวม {summary.noShowSeatsCount} ที่นั่ง (ไม่ได้สแกนตั๋ว)
                </div>
              </div>
            </div>

            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 flex flex-col justify-between shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-blue-800">ยอดจองทั้งหมดในรอบ</span>
                <span className="w-8 h-8 rounded-xl bg-blue-500 text-white flex items-center justify-center">
                  <Ticket className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-blue-950">
                  {summary.totalBookings}{' '}
                  <span className="text-sm font-semibold text-blue-800">คน</span>
                </div>
                <div className="text-xs text-blue-700 font-medium mt-1">
                  รวม {summary.totalBookedSeats} ที่นั่ง ({summary.turnoutPercent > 0 ? `${summary.turnoutPercent}% มาขึ้นรถ` : 'ไม่มีคนขึ้น'})
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col justify-between shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-slate-700">ที่นั่งว่างที่ไม่ได้ใช้</span>
                <span className="w-8 h-8 rounded-xl bg-slate-700 text-white flex items-center justify-center">
                  <Bus className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900">
                  {summary.emptySeatsCount}{' '}
                  <span className="text-sm font-semibold text-slate-600">ที่นั่ง</span>
                </div>
                <div className="text-xs text-slate-500 font-medium mt-1">
                  จากความจุเต็ม {summary.busCapacity} ที่นั่ง
                </div>
              </div>
            </div>
          </div>

          <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl">
              <button
                type="button"
                onClick={() => setActiveTab('no_show')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'no_show'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-rose-700 hover:bg-rose-100/60'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>ไม่ได้มาใช้บริการตามที่จอง ({summary.noShowCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('boarded')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'boarded'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-700 hover:bg-emerald-100/60'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>ผู้มาใช้บริการจริง ({summary.boardedCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'all'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>ผู้โดยสารทั้งหมด ({summary.totalBookings})</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopySummary}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                  copied
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'คัดลอกสรุปแล้ว!' : 'คัดลอกข้อความสรุป'}</span>
              </button>
            </div>
          </div>

          {activeTab === 'no_show' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <UserX className="w-4 h-4 text-rose-600" />
                  <span>รายชื่อผู้ที่ไม่ได้มาใช้บริการตามที่จองไว้ ({summary.noShowCount} ท่าน)</span>
                </h3>
                <span className="text-xs text-rose-600 font-medium">
                  * ผู้โดยสารที่ทำการจองที่นั่งไว้แต่ไม่ได้มาสแกนตั๋วขึ้นรถ
                </span>
              </div>

              {summary.noShowPassengers.length === 0 ? (
                <div className="p-8 text-center bg-emerald-50/50 rounded-2xl border border-emerald-200 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">ยอดเยี่ยม! ทุกคนที่จองมาขึ้นรถครบ 100%</h4>
                  <p className="text-xs text-slate-500">
                    ไม่มีผู้โดยสารที่ตกหล่นหรือไม่ได้มาใช้บริการในรอบนี้
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {summary.noShowPassengers.map((p, idx) => (
                    <div
                      key={p.bookingDetailId}
                      className="p-4 rounded-2xl bg-white border-2 border-rose-200 hover:border-rose-300 shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-sm shrink-0 mt-0.5">
                          #{idx + 1}
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-slate-900 text-sm">{p.userName}</h4>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              ไม่ได้มาขึ้นรถ (No-Show)
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 text-slate-700">
                              จอง {p.seatsCount} ที่นั่ง
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-xs text-slate-700 pt-1">
                            <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            <span className="font-medium text-slate-900">{p.boardingStopName}</span>
                            <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="font-medium text-slate-700">{p.dropoffStopName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block font-mono">
                            รหัสจอง: {p.bookingCode}
                          </span>
                          <span className="text-[10px] text-slate-500 block">
                            จองเมื่อ: {p.bookingDatetime.slice(11, 16)} น.
                          </span>
                        </div>
                        {p.userTel && p.userTel !== '-' && (
                          <a
                            href={`tel:${p.userTel}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 text-xs font-bold border border-slate-200 transition-colors"
                          >
                            <Phone className="w-3 h-3 text-rose-600" />
                            <span>{p.userTel}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'boarded' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>รายชื่อผู้ที่มาใช้บริการจริง ({summary.boardedCount} ท่าน)</span>
                </h3>
                <span className="text-xs text-emerald-600 font-medium">
                  * ผู้โดยสารที่เช็คชื่อยืนยันการขึ้นรถเรียบร้อยแล้ว
                </span>
              </div>

              {summary.boardedPassengers.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Users className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">ไม่มีผู้โดยสารขึ้นรถในรอบนี้</h4>
                  <p className="text-xs text-slate-500">
                    ในรอบนี้ไม่มีผู้โดยสารที่ทำการเช็คชื่อขึ้นรถ
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {summary.boardedPassengers.map((p, idx) => (
                    <div
                      key={p.bookingDetailId}
                      className="p-4 rounded-2xl bg-white border border-emerald-200 hover:border-emerald-300 shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm shrink-0 mt-0.5">
                          #{idx + 1}
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-slate-900 text-sm">{p.userName}</h4>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              ขึ้นรถแล้ว (Checked-in)
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 text-slate-700">
                              {p.seatsCount} ที่นั่ง
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-xs text-slate-700 pt-1">
                            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="font-medium text-slate-900">{p.boardingStopName}</span>
                            <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="font-medium text-slate-700">{p.dropoffStopName}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                        <span className="text-[10px] text-slate-400 block font-mono">
                          รหัสจอง: {p.bookingCode}
                        </span>
                        <span className="text-xs text-emerald-700 font-bold block mt-0.5">
                          ตรวจสอบตั๋วแล้ว ✓
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'all' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span>รายชื่อผู้โดยสารทั้งหมดในรอบนี้ ({summary.totalBookings} ท่าน / {summary.totalBookedSeats} ที่นั่ง)</span>
              </h3>

              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 font-bold text-[11px] uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">ผู้โดยสาร</th>
                      <th className="py-3 px-4">เส้นทาง (ขึ้น ➔ ลง)</th>
                      <th className="py-3 px-4 text-center">ที่นั่ง</th>
                      <th className="py-3 px-4 text-center">สถานะการใช้บริการ</th>
                      <th className="py-3 px-4">เบอร์โทร</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...summary.boardedPassengers, ...summary.noShowPassengers].map((p) => {
                      const isBoarded = p.status === 'checked_in';
                      return (
                        <tr key={p.bookingDetailId} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-800">{p.userName}</div>
                            <div className="text-[10px] font-mono text-slate-400">{p.bookingCode}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-slate-800 font-medium">{p.boardingStopName}</div>
                            <div className="text-[10px] text-slate-400">➔ {p.dropoffStopName}</div>
                          </td>
                          <td className="py-3 px-4 text-center font-bold text-slate-800 font-mono">
                            {p.seatsCount}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {isBoarded ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                <CheckCircle2 className="w-3 h-3" />
                                มาใช้บริการจริง
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                                <UserX className="w-3 h-3" />
                                ไม่ได้มาใช้บริการ
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {p.userTel || '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500 text-center sm:text-left">
            💡 คุณสามารถเปิดดูรายงานสรุปนี้ได้ตลอดเวลาจากปุ่ม <strong>"ดูสรุปผลรอบรถ"</strong> บนการ์ดรอบรถที่ปิดงานแล้ว
          </p>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold transition-all shadow-md cursor-pointer"
            >
              รับทราบและปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  QrCode,
  Camera,
  CheckCircle2,
  AlertCircle,
  Users,
  Search,
  CheckCheck,
  Sparkles,
  Volume2,
  VolumeX,
  FlipHorizontal,
  RefreshCw,
  Ticket,
  MapPin,
  Clock,
  Bus,
} from 'lucide-react';
import { TripWithDetails, PassengerManifestItem, checkInPassengerByQr } from '../data/mockDatabase';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTrip: TripWithDetails | null;
  passengers: PassengerManifestItem[];
  onCheckInSuccess: (result: { message: string; passengerName?: string; seatsCount?: number }) => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  onClose,
  currentTrip,
  passengers,
  onCheckInSuccess,
}) => {
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [recentScans, setRecentScans] = useState<
    Array<{
      code: string;
      name: string;
      seats: number;
      time: string;
      success: boolean;
      message: string;
    }>
  >([]);
  const [lastScanResult, setLastScanResult] = useState<{
    success: boolean;
    message: string;
    passengerName?: string;
    seatsCount?: number;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const playChime = (isSuccess: boolean) => {
    if (!soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      if (isSuccess) {
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(880, now);
        osc2.frequency.setValueAtTime(1318.51, now + 0.08);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(now);
        osc1.stop(now + 0.08);
        osc2.start(now + 0.08);
        osc2.stop(now + 0.35);
      } else {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.setValueAtTime(200, now + 0.12);

        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.3);
      }
    } catch {
      // ignore
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('เบราว์เซอร์ไม่รองรับการเข้าถึงกล้องจริง สามารถใช้โหมดจำลองสแกนด้านล่างได้');
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });

      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
      setCameraActive(true);
    } catch (err: unknown) {
      console.warn('Camera access unavailable:', err);
      setCameraError('ไม่สามารถเข้าถึงกล้องจริง (ไม่มีกล้องหรือยังไม่ได้รับสิทธิ์) ระบบเปิดโหมดจำลองสแกน QR Code ให้อัตโนมัติ');
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
      setLastScanResult(null);
      setManualCode('');
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const executeScan = (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;

    const res = checkInPassengerByQr(code, currentTrip?.id);
    const nowTimeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    playChime(res.success);

    setLastScanResult({
      success: res.success,
      message: res.message,
      passengerName: res.passengerName,
      seatsCount: res.seatsCount,
    });

    setRecentScans((prev) => [
      {
        code,
        name: res.passengerName || 'ไม่ระบุ',
        seats: res.seatsCount || 1,
        time: nowTimeStr,
        success: res.success,
        message: res.message,
      },
      ...prev.slice(0, 4),
    ]);

    if (res.success) {
      onCheckInSuccess(res);
      setManualCode('');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeScan(manualCode);
  };

  const waitingPassengers = passengers.filter((p) => p.status === 'confirmed' && !p.isPassedStop);
  const checkedInCount = passengers.filter((p) => p.status === 'checked_in').length;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="bg-slate-900 border border-slate-700/80 text-white rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-fadeIn">
        <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 border-b border-slate-700/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0 shadow-inner">
              <QrCode className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 border border-emerald-400/30">
                  MUT QR SCANNER
                </span>
                {currentTrip && (
                  <span className="text-xs text-emerald-100 font-mono">
                    รอบที่ {currentTrip.id} ({currentTrip.departure_time} น.)
                  </span>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-black text-white mt-0.5">
                ระบบสแกน QR Code ตรวจสอบตั๋วโดยสาร
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                soundEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
              }`}
              title={soundEnabled ? 'ปิดเสียงแจ้งเตือน' : 'เปิดเสียงแจ้งเตือน'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {currentTrip && currentTrip.status !== 'in_progress' && (
            <div className="p-4 rounded-2xl bg-amber-500/20 border-2 border-amber-400/50 text-amber-200 text-xs flex items-start gap-3 shadow-md">
              <AlertCircle className="w-5 h-5 text-amber-300 mt-0.5 shrink-0" />
              <div className="space-y-1">
                <p className="font-black text-amber-100 text-sm">
                  ⚠️ ยังไม่สามารถ Check-in หรือสแกนตั๋วโดยสารได้ในขณะนี้
                </p>
                <p className="text-amber-200/90 leading-relaxed">
                  รอบรถนี้ยังไม่ได้เริ่มงาน (สถานะ: รอออกเดินทาง) ระบบจะปลดล็อคให้ Check-in ได้เมื่อพนักงานขับรถกดปุ่ม <strong>&quot;เริ่มออกเดินทาง (Start Trip)&quot;</strong> ที่แผงควบคุมรถแล้วเท่านั้น
                </p>
              </div>
            </div>
          )}

          <div className="relative rounded-3xl overflow-hidden bg-black aspect-video sm:aspect-16/9 flex items-center justify-center border-2 border-slate-700 shadow-2xl group">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
                cameraActive ? 'opacity-90' : 'opacity-0'
              }`}
            />

            {!cameraActive && (
              <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 flex flex-col items-center justify-center p-6 text-center">
                <div className="relative mb-3">
                  <div className="w-20 h-20 rounded-3xl bg-emerald-500/10 border-2 border-dashed border-emerald-400/40 flex items-center justify-center animate-pulse">
                    <Camera className="w-9 h-9 text-emerald-400" />
                  </div>
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 animate-ping"></span>
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500"></span>
                </div>
                <h4 className="text-sm font-bold text-white">
                  โหมดจำลองกล้องสแกนเนอร์ (Simulation Viewfinder)
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  {cameraError || 'หันกล้องไปที่ QR Code บนมือถือของผู้โดยสาร หรือคลิกจำลองสแกนผู้โดยสารจากรายการด้านล่าง'}
                </p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="mt-3 px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-300 text-xs font-bold border border-emerald-400/30 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>ลองเปิดกล้องจริงอีกครั้ง</span>
                </button>
              </div>
            )}

            <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
              <div className="relative w-56 h-56 sm:w-64 sm:h-64 border-2 border-emerald-400/40 rounded-3xl flex items-center justify-center">
                <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-xl" />
                <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-xl" />
                <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-xl" />
                <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-xl" />
                <div className="absolute left-2 right-2 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399] animate-bounce" />
                <QrCode className="w-16 h-16 text-emerald-400/20" />
              </div>

              <div className="absolute top-4 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-xs font-mono font-bold text-emerald-300 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>SCANNER READY • จัดตำแหน่ง QR Code ให้อยู่ในกรอบ</span>
              </div>
            </div>
          </div>

          {lastScanResult && (
            <div
              className={`p-4 rounded-2xl border transition-all animate-fadeIn ${
                lastScanResult.success
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-white shadow-lg shadow-emerald-950/50'
                  : 'bg-rose-950/80 border-rose-500/60 text-white shadow-lg shadow-rose-950/50'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      lastScanResult.success ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {lastScanResult.success ? (
                      <CheckCheck className="w-6 h-6" />
                    ) : (
                      <AlertCircle className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-sm font-black flex items-center gap-2">
                      <span>{lastScanResult.success ? 'สแกน QR Code สำเร็จ!' : 'ไม่สามารถเช็คอินได้'}</span>
                      {lastScanResult.seatsCount && (
                        <span className="px-2 py-0.5 rounded-full bg-white/20 text-xs font-mono font-bold">
                          {lastScanResult.seatsCount} ที่นั่ง
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-slate-200 mt-0.5">
                      {lastScanResult.message}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setLastScanResult(null)}
                  className="text-white/60 hover:text-white text-xs font-bold px-2 py-1 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={handleManualSubmit}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-slate-800/80 p-3 rounded-2xl border border-slate-700"
          >
            <div className="relative flex-1">
              <QrCode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="หรือพิมพ์รหัสตั๋ว / รหัส QR Code เช่น MUT-BKG-... หรือ MUT-TCK-..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs sm:text-sm font-mono placeholder:text-slate-500 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-all shadow-md cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4" />
              <span>ยืนยันสแกน</span>
            </button>
          </form>

          <div className="bg-slate-800/60 rounded-3xl p-4 sm:p-5 border border-slate-700/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" />
                <h4 className="text-xs sm:text-sm font-bold text-white">
                  ผู้โดยสารที่รอขึ้นรถในรอบนี้ (คลิกเพื่อจำลองสแกน QR Code ทันที)
                </h4>
              </div>
              <span className="text-xs text-slate-400">
                รอขึ้นรถ: <strong>{waitingPassengers.length}</strong> คน • เช็คอินแล้ว: <strong>{checkedInCount}</strong> คน
              </span>
            </div>

            {waitingPassengers.length === 0 ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                <CheckCircle2 className="w-8 h-8 text-emerald-400/60 mx-auto mb-1.5" />
                <p className="font-semibold text-slate-300">
                  ผู้โดยสารทุกคนในรอบนี้ได้ทำการ Check-in ขึ้นรถครบเรียบร้อยแล้ว
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
                {waitingPassengers.map((p) => (
                  <button
                    key={p.bookingDetailId}
                    type="button"
                    onClick={() => executeScan(p.qrCode)}
                    className="p-2.5 rounded-2xl bg-slate-900/90 hover:bg-emerald-950/60 hover:border-emerald-500/50 border border-slate-700/80 transition-all text-left flex items-center justify-between gap-2 cursor-pointer group shadow-2xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white group-hover:text-emerald-300 truncate">
                          {p.userName}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {p.seatsCount} ที่
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        จุดขึ้น: {p.boardingStopName}
                      </div>
                      <div className="text-[10px] font-mono text-emerald-400/80 truncate">
                        {p.bookingCode}
                      </div>
                    </div>

                    <div className="px-2.5 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold shrink-0 flex items-center gap-1 group-hover:bg-emerald-500 group-hover:text-white transition-all shadow-xs">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>สแกน QR</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {recentScans.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                ประวัติการสแกนรอบนี้ (Recent Scans)
              </span>
              <div className="space-y-1.5">
                {recentScans.map((item, idx) => (
                  <div
                    key={`${item.code}-${idx}`}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 px-3 rounded-xl bg-slate-800/40 border border-slate-800 font-mono"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${item.success ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                      <span className="font-sans font-bold text-slate-200 truncate">{item.name}</span>
                      <span className="text-slate-400 text-[11px]">({item.code})</span>
                    </div>
                    <span className="text-slate-400 text-[10px] shrink-0">{item.time}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-400 hidden sm:block">
            * ระบบสแกน QR Code ตรวจสอบความถูกต้องและบันทึกผู้โดยสารขึ้นรถอัตโนมัติ
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer border border-slate-700"
          >
            ปิดหน้าต่างสแกน
          </button>
        </div>
      </div>
    </div>
  );
};

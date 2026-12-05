import React from 'react';
import { Bus, Shield, Users, KeyRound, UserPlus, LogIn, Clock } from 'lucide-react';
import { AuthSession } from '../types';
import { useRealtimeClock } from '../utils/dateTime';

interface HeaderProps {
  session: AuthSession | null;
  activeView?: 'login' | 'register' | 'forgot_password';
  onLogout: () => void;
  onNavigateToLogin?: () => void;
  onNavigateToRegister?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  session,
  activeView = 'login',
  onLogout,
  onNavigateToLogin,
  onNavigateToRegister,
}) => {
  const { timeStr, thaiDateShort, thaiDayOfWeek } = useRealtimeClock();

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 sm:h-20 gap-3">
          {/* Logo & Brand */}
          <div className="flex items-center space-x-3 sm:space-x-4 shrink-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-tr from-blue-700 via-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Bus className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  MUT Shuttle Bus
                </span>
                <span className="hidden sm:inline-block text-xs text-slate-500">
                  ม.เทคโนโลยีมหานคร (หนองจอก)
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-800 tracking-tight leading-tight">
                ระบบจัดการรถรับส่งมหาวิทยาลัย
              </h1>
            </div>
          </div>

          {/* Right Actions & Realtime Clock */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Realtime Live Clock */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/90 rounded-xl px-2.5 sm:px-3 py-1.5 shadow-2xs">
              <div className="flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 hidden lg:inline">
                  Realtime
                </span>
              </div>
              <div className="h-3.5 w-px bg-slate-200 hidden sm:block"></div>
              <div className="text-right sm:text-left">
                <div className="text-[10px] text-slate-500 font-medium leading-none hidden sm:block">
                  {thaiDayOfWeek} {thaiDateShort}
                </div>
                <div className="text-xs sm:text-sm font-black font-mono text-slate-800 tracking-tight leading-tight">
                  <span className="text-blue-700">{timeStr}</span>
                  <span className="text-[10px] font-normal text-slate-500 ml-1">น.</span>
                </div>
              </div>
            </div>

            {!session && (
              <div className="hidden sm:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-medium mr-1">
                <button
                  type="button"
                  onClick={onNavigateToLogin}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'login'
                      ? 'bg-white text-blue-700 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>เข้าสู่ระบบ</span>
                </button>
                <button
                  type="button"
                  onClick={onNavigateToRegister}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'register'
                      ? 'bg-blue-600 text-white font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>ลงทะเบียน</span>
                </button>
              </div>
            )}

            {session && (
              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border hidden sm:inline-flex items-center gap-1.5 ${
                  session.role === 'driver'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : session.role === 'admin'
                    ? 'bg-purple-50 text-purple-800 border-purple-200'
                    : 'bg-blue-50 text-blue-800 border-blue-200'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    session.role === 'driver' ? 'bg-emerald-500' : session.role === 'admin' ? 'bg-purple-500' : 'bg-blue-500'
                  }`} />
                  <span>
                    {session.role === 'driver' ? 'คนขับ' : session.role === 'admin' ? 'แอดมิน' : 'ผู้โดยสาร'}:{' '}
                    {session.user?.name || session.employee?.name}
                  </span>
                </span>
                <button
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors border border-rose-200 cursor-pointer"
                >
                  <span>ออกจากระบบ</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

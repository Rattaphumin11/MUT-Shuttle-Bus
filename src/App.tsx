/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { LoginForm } from './components/LoginForm';
import { RegisterForm } from './components/RegisterForm';
import { ForgotPasswordView } from './components/ForgotPasswordView';
import { LoggedInView } from './components/LoggedInView';
import { UserDashboard } from './components/UserDashboard';
import { DriverDashboard } from './components/DriverDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthSession, LoginRole } from './types';
import { getDatabase, resetDatabase } from './data/mockDatabase';

const TAB_SESSION_KEY = 'MUT_SHUTTLE_TAB_SESSION';

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const saved = sessionStorage.getItem(TAB_SESSION_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && (parsed.user || parsed.employee)) {
            const db = getDatabase();
            if (parsed.role === 'user' && parsed.user) {
              const isDeleted = db.deletedUserIds?.includes(parsed.user.id.toLowerCase());
              if (isDeleted) {
                sessionStorage.removeItem(TAB_SESSION_KEY);
                return null;
              }
              const currentU = db.users.find(
                (u) =>
                  u.id.toLowerCase() === parsed.user.id.toLowerCase() ||
                  u.username.toLowerCase() === parsed.user.username.toLowerCase()
              );
              if (currentU) {
                return { ...parsed, user: currentU };
              }
            } else if (parsed.employee) {
              const isDeleted = db.deletedEmployeeIds?.includes(parsed.employee.id.toLowerCase());
              if (isDeleted) {
                sessionStorage.removeItem(TAB_SESSION_KEY);
                return null;
              }
              const currentE = db.employees.find(
                (e) =>
                  e.id.toLowerCase() === parsed.employee.id.toLowerCase() ||
                  e.username.toLowerCase() === parsed.employee.username.toLowerCase()
              );
              if (currentE) {
                return { ...parsed, employee: currentE };
              }
            }
            return parsed;
          }
        }
      } catch {
        // ignore
      }
    }
    return null;
  });

  const [activeView, setActiveView] = useState<'login' | 'register' | 'forgot_password'>('login');
  const [currentRole, setCurrentRole] = useState<LoginRole>('user');
  const [loginCreds, setLoginCreds] = useState<{ username: string; password: string }>({
    username: '',
    password: '',
  });
  const [adminTab, setAdminTab] = useState<'employees' | 'users' | 'permissions'>('employees');
  const [resetNotice, setResetNotice] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem('MUT_SHUTTLE_AUTH_SESSION_V1');
      localStorage.removeItem('MUT_SHUTTLE_AUTH_SESSION');

      if (session) {
        sessionStorage.setItem(TAB_SESSION_KEY, JSON.stringify(session));
      } else {
        sessionStorage.removeItem(TAB_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [session]);

  const handleLoginSuccess = (newSession: AuthSession) => {
    setSession(newSession);
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(TAB_SESSION_KEY);
    } catch {
      // ignore
    }
    setSession(null);
    setActiveView('login');
  };

  const handleForgotPassword = (role: LoginRole) => {
    setCurrentRole(role);
    setActiveView('forgot_password');
  };

  const handleNavigateToRegister = () => {
    setActiveView('register');
  };

  const handleBackToLogin = (role?: LoginRole, username?: string, password?: string) => {
    if (role) setCurrentRole(role);
    if (username !== undefined && password !== undefined) {
      setLoginCreds({ username, password });
    }
    setActiveView('login');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-blue-500 selection:text-white">
      {!session && (
        <Header
          session={session}
          activeView={activeView}
          onLogout={handleLogout}
          onNavigateToLogin={() => setActiveView('login')}
          onNavigateToRegister={handleNavigateToRegister}
        />
      )}

      {resetNotice && (
        <div className="bg-emerald-600 text-white text-xs font-semibold text-center py-2 px-4 shadow-sm animate-fadeIn">
          รีเซ็ตข้อมูลฐานข้อมูล (Database) คืนค่าเริ่มต้นเรียบร้อยแล้ว
        </div>
      )}

      <main className={`flex-1 flex flex-col justify-center ${session ? 'p-0' : 'px-4 sm:px-6 lg:px-8 py-8 sm:py-12'}`}>
        {session ? (
          session.role === 'user' && session.user ? (
            <UserDashboard
              user={session.user}
              onLogout={handleLogout}
            />
          ) : session.role === 'driver' && session.employee ? (
            <DriverDashboard
              employee={session.employee}
              onLogout={handleLogout}
            />
          ) : session.role === 'admin' && session.employee ? (
            <AdminDashboard
              employee={session.employee}
              session={session}
              initialTab={adminTab}
              onLogout={handleLogout}
              onUpdateSession={(updatedEmp) => {
                setSession((prev) => (prev ? { ...prev, employee: updatedEmp } : null));
              }}
            />
          ) : (
            <LoggedInView
              session={session}
              onLogout={handleLogout}
            />
          )
        ) : activeView === 'login' ? (
          <LoginForm
            initialRole={currentRole}
            initialUsername={loginCreds.username}
            initialPassword={loginCreds.password}
            onLoginSuccess={handleLoginSuccess}
            onForgotPassword={handleForgotPassword}
            onNavigateToRegister={handleNavigateToRegister}
          />
        ) : activeView === 'register' ? (
          <RegisterForm
            onBackToLogin={handleBackToLogin}
            onRegisterSuccess={handleLoginSuccess}
          />
        ) : (
          <ForgotPasswordView
            initialRole={currentRole}
            onBackToLogin={handleBackToLogin}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-5 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">
              MINI PROJECT: ระบบ SHUTTLE BUS SYSTEM
            </span>
            <span>•</span>
            <span>มหาวิทยาลัยเทคโนโลยีมหานคร (MUT)</span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-emerald-600 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>ฐานข้อมูล SQL ซิงค์เรียลไทม์</span>
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-400">ระบบจัดการรถรับส่งมหาวิทยาลัย</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

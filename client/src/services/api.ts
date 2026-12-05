/**
 * Client API Service
 * 
 * โมดูลเรียกใช้ REST API จากฝั่ง Frontend ไปยัง Server (Backend)
 */

import { getDatabase } from '../data/mockDatabase';

export const getApiBase = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  return '/api';
};

export const API_BASE = getApiBase();
const hasRemote = true;

const fetchWithTimeout = async (url: string, options: RequestInit = {}, timeoutMs: number = 8000): Promise<Response> => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return res;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
};

const isJsonResponse = (res: Response): boolean => {
  const ct = res.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
};

const fetchApiWithFallback = async (path: string, options: RequestInit = {}, timeoutMs: number = 8000): Promise<Response | null> => {
  const normPath = path.startsWith('/') ? path : '/' + path;
  const targetUrl = `${API_BASE}${normPath}`;

  try {
    const res = await fetchWithTimeout(targetUrl, options, timeoutMs);
    if (res) {
      if (res.ok || isJsonResponse(res)) {
        return res;
      }
    }
  } catch {
    if (normPath !== targetUrl) {
      try {
        const res2 = await fetchWithTimeout(normPath, options, 2000);
        if (res2 && (res2.ok || isJsonResponse(res2))) return res2;
      } catch {}
    }
  }
  return null;
};

export const api = {
  getFullDatabase: async () => {
    try {
      const res = await fetchWithTimeout(`${API_BASE}/database`, {}, 10000);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          return json.data;
        }
      }
    } catch {
      // offline
    }
    return null;
  },
  checkHealth: async () => {
    if (!hasRemote) {
      return {
        status: 'ok',
        service: 'MUT Shuttle System (In-Browser Database)',
        mode: 'standalone',
      };
    }
    try {
      const res = await fetchWithTimeout(`${API_BASE}/health`, {}, 2000);
      return await res.json();
    } catch {
      return { status: 'offline', mode: 'standalone' };
    }
  },

  getRoutes: async () => {
    if (!hasRemote) return getDatabase().routes;
    try {
      const res = await fetchWithTimeout(`${API_BASE}/routes`, {}, 2500);
      return await res.json();
    } catch {
      return getDatabase().routes;
    }
  },

  createRoute: async (name: string, startingStopId = 'STP01') => {
    try {
      const res = await fetchApiWithFallback('/routes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, start_stop_id: startingStopId }),
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {}
    return { success: true, local: true };
  },

  updateRoute: async (id: string, name: string) => {
    try {
      const res = await fetchApiWithFallback(`/routes/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {}
    return { success: true, local: true };
  },

  deleteRoute: async (id: string) => {
    try {
      const res = await fetchApiWithFallback(`/routes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {}
    return { success: true, local: true };
  },

  addRouteStop: async (routeId: string, stopId: string, timeFromPrev = 5) => {
    try {
      const res = await fetchApiWithFallback('/route-stops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ routeId, stopId, timeFromPrev }),
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {}
    return { success: true, local: true };
  },

  updateRouteStopTime: async (routeStopId: string, timeFromPrev: number) => {
    try {
      const res = await fetchApiWithFallback(`/route-stops/${encodeURIComponent(routeStopId)}/time`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeFromPrev }),
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {}
    return { success: true, local: true };
  },

  removeRouteStop: async (routeStopId: string) => {
    try {
      const res = await fetchApiWithFallback(`/route-stops/${encodeURIComponent(routeStopId)}`, {
        method: 'DELETE',
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {}
    return { success: true, local: true };
  },

  reorderRouteStops: async (routeId: string, routeStopId: string, direction: 'up' | 'down') => {
    try {
      const res = await fetchApiWithFallback('/route-stops/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ routeId, routeStopId, direction }),
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {}
    return { success: true, local: true };
  },

  createStop: async (name: string, locationDesc?: string) => {
    try {
      const res = await fetchApiWithFallback('/stops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, location_desc: locationDesc }),
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {}
    return { success: true, local: true };
  },

  getStops: async () => {
    if (!hasRemote) return getDatabase().stops;
    try {
      const res = await fetchWithTimeout(`${API_BASE}/stops`, {}, 2500);
      return await res.json();
    } catch {
      return getDatabase().stops;
    }
  },

  getTrips: async () => {
    if (!hasRemote) return getDatabase().trips;
    try {
      const res = await fetchWithTimeout(`${API_BASE}/trips`, {}, 2500);
      return await res.json();
    } catch {
      return getDatabase().trips;
    }
  },

  getBookings: async (userId?: string, tripId?: string) => {
    if (!hasRemote) {
      const db = getDatabase();
      let list = db.bookings;
      if (userId) list = list.filter((b) => b.user_id === userId);
      if (tripId) {
        const matchedBookingIds = new Set(
          db.bookingDetails.filter((d) => d.trip_id === tripId).map((d) => d.booking_id)
        );
        list = list.filter((b) => matchedBookingIds.has(b.id));
      }
      return list;
    }
    try {
      const params = new URLSearchParams();
      if (userId) params.append('userId', userId);
      if (tripId) params.append('tripId', tripId);
      const res = await fetchWithTimeout(`${API_BASE}/bookings?${params.toString()}`, {}, 2500);
      return await res.json();
    } catch {
      return getDatabase().bookings;
    }
  },

  getEmployees: async () => {
    try {
      const res = await fetchApiWithFallback('/employees', { method: 'GET' }, 8000);
      if (res && res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
        if (data && Array.isArray(data.employees)) return data.employees;
      }
    } catch {
      // fallback
    }
    return null;
  },

  createEmployee: async (empData: any) => {
    try {
      const res = await fetchApiWithFallback('/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(empData),
      }, 10000);
      if (res) {
        const json = await res.json();
        if (!res.ok) {
          return {
            success: false,
            message: json.message || json.error || `ไม่สามารถบันทึกพนักงานลงฐานข้อมูลได้ (HTTP ${res.status})`,
          };
        }
        return json;
      }
    } catch {
      // fallback
    }
    return { success: true, local: true, offline: true };
  },

  updateEmployee: async (id: string, empData: any) => {
    try {
      const res = await fetchApiWithFallback(`/employees/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(empData),
      }, 10000);
      if (res) {
        const json = await res.json();
        if (!res.ok) {
          return {
            success: false,
            message: json.message || json.error || `ไม่สามารถอัปเดตพนักงานลงฐานข้อมูลได้ (HTTP ${res.status})`,
          };
        }
        return json;
      }
    } catch {
      // fallback
    }
    return { success: true, local: true, offline: true };
  },

  deleteEmployee: async (id: string) => {
    try {
      const res = await fetchApiWithFallback(`/employees/${id}`, {
        method: 'DELETE',
      }, 10000);
      if (res) {
        const json = await res.json();
        if (!res.ok) {
          return {
            success: false,
            message: json.message || json.error || `ไม่สามารถลบพนักงานจากฐานข้อมูลได้ (HTTP ${res.status})`,
          };
        }
        return json;
      }
    } catch {
      // fallback
    }
    return { success: true, local: true, offline: true };
  },

  getUsers: async () => {
    try {
      const res = await fetchApiWithFallback('/users', { method: 'GET' }, 8000);
      if (res && res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.users)) return data.users;
        if (Array.isArray(data)) return data;
      }
    } catch {
      // fallback
    }
    return null;
  },

  createUser: async (userData: any) => {
    try {
      const res = await fetchApiWithFallback('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      }, 10000);
      if (res) {
        const json = await res.json();
        if (!res.ok) {
          return {
            success: false,
            message: json.message || json.error || `ไม่สามารถเพิ่มผู้ใช้ลงฐานข้อมูลได้ (HTTP ${res.status})`,
          };
        }
        return json;
      }
    } catch {
      // fallback
    }
    return { success: false, offline: true };
  },

  updateUser: async (id: string, userData: any) => {
    try {
      const res = await fetchApiWithFallback(`/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      }, 10000);
      if (res) {
        const json = await res.json();
        if (!res.ok) {
          return {
            success: false,
            message: json.message || json.error || `ไม่สามารถอัปเดตผู้ใช้ลงฐานข้อมูลได้ (HTTP ${res.status})`,
          };
        }
        return json;
      }
    } catch {
      // fallback
    }
    return { success: true, local: true, offline: true };
  },

  deleteUser: async (id: string) => {
    try {
      const res = await fetchApiWithFallback(`/users/${id}`, {
        method: 'DELETE',
      }, 10000);
      if (res) {
        const json = await res.json();
        if (!res.ok) {
          return {
            success: false,
            message: json.message || json.error || `ไม่สามารถลบผู้ใช้จากฐานข้อมูลได้ (HTTP ${res.status})`,
          };
        }
        return json;
      }
    } catch {
      // fallback
    }
    return { success: true, local: true, offline: true };
  },

  convertUserToEmployee: async (data: {
    userId: string;
    username: string;
    name: string;
    email: string;
    tel?: string;
    password?: string;
    targetRole: 'driver' | 'admin';
    position_id: string;
    department_id: string;
  }) => {
    if (!hasRemote) return { success: true, local: true };
    try {
      const res = await fetchApiWithFallback('/users/convert-to-employee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }, 10000);
      if (res) {
        const json = await res.json();
        if (!res.ok) {
          return { success: false, message: json.message || json.error || 'ไม่สามารถเปลี่ยนสถานะเป็นพนักงานได้' };
        }
        return json;
      }
    } catch {
      // fallback
    }
    return { success: true, local: true, offline: true };
  },

  convertEmployeeToUser: async (data: {
    empId: string;
    username: string;
    name: string;
    email: string;
    tel?: string;
    password?: string;
  }) => {
    if (!hasRemote) return { success: true, local: true };
    try {
      const res = await fetchApiWithFallback('/employees/convert-to-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }, 10000);
      if (res) {
        const json = await res.json();
        if (!res.ok) {
          return { success: false, message: json.message || json.error || 'ไม่สามารถเปลี่ยนสถานะเป็นผู้ใช้งานได้' };
        }
        return json;
      }
    } catch {
      // fallback
    }
    return { success: true, local: true, offline: true };
  },

  getPositions: async () => {
    if (!hasRemote) return getDatabase().positions;
    try {
      const res = await fetch(`${API_BASE}/positions`);
      if (res.ok) return await res.json();
    } catch {
      // fallback
    }
    return getDatabase().positions;
  },

  createPosition: async (posData: { id: string; name: string; description?: string; isSystem?: boolean }) => {
    try {
      const res = await fetchApiWithFallback('/positions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(posData),
      }, 3000);
      if (res && res.ok) return await res.json();
    } catch {
      // offline fallback
    }
    return { success: true, local: true };
  },

  updatePosition: async (id: string, posData: { name: string; description?: string }) => {
    try {
      const res = await fetchApiWithFallback(`/positions/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(posData),
      }, 3000);
      if (res && res.ok) return await res.json();
    } catch {
      // offline fallback
    }
    return { success: true, local: true };
  },

  deletePosition: async (id: string) => {
    try {
      const res = await fetchApiWithFallback(`/positions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }, 3000);
      if (res && res.ok) return await res.json();
    } catch {
      // offline fallback
    }
    return { success: true, local: true };
  },

  getPermissions: async () => {
    if (!hasRemote) return getDatabase().permissions;
    try {
      const res = await fetch(`${API_BASE}/permissions`);
      return await res.json();
    } catch {
      return getDatabase().permissions;
    }
  },

  login: async (creds: { role: string; username: string; password: string }) => {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(creds),
      });
      return await res.json();
    } catch {
      return { success: false, offline: true };
    }
  },

  register: async (userData: {
    username: string;
    password: string;
    name: string;
    email: string;
    tel?: string;
  }) => {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      console.warn('Backend API /auth/register unavailable:', err);
      return { success: false, offline: true, error: err?.message || 'Server connection failed' };
    }
  },

  createBooking: async (bookingData: {
    tripId: string;
    userId: string;
    boardingStopId?: string;
    dropoffStopId?: string;
    seatsCount?: number;
    bookingId?: string;
    detailId?: string;
    qrCode?: string;
    bookingCode?: string;
    routeId?: string;
    busId?: string;
    driverId?: string;
    capacity?: number;
    departureTime?: string;
    serviceDate?: string;
    userName?: string;
    userEmail?: string;
    userTel?: string;
  }) => {
    try {
      const res = await fetch(`${API_BASE}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bookingData),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        return {
          success: false,
          message: json?.message || json?.error || `ไม่สามารถบันทึกการจองลงฐานข้อมูลได้ (HTTP ${res.status})`,
        };
      }
      return { success: true, ...json };
    } catch {
      return { success: true, local: true, offline: true };
    }
  },

  createConnectingBooking: async (data: {
    userId: string;
    leg1: {
      tripId: string;
      boardingStopId: string;
      dropoffStopId: string;
      routeId?: string;
      busId?: string;
      driverId?: string;
      capacity?: number;
      departureTime?: string;
      serviceDate?: string;
    };
    leg2: {
      tripId: string;
      boardingStopId: string;
      dropoffStopId: string;
      routeId?: string;
      busId?: string;
      driverId?: string;
      capacity?: number;
      departureTime?: string;
      serviceDate?: string;
    };
    seatsCount: number;
    bookingId?: string;
    journeyId?: string;
    bookingCode?: string;
    detail1Id?: string;
    detail2Id?: string;
    qr1?: string;
    qr2?: string;
    userName?: string;
    userEmail?: string;
    userTel?: string;
  }) => {
    try {
      const res = await fetch(`${API_BASE}/bookings/connecting`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        return {
          success: false,
          message: json?.message || json?.error || `ไม่สามารถบันทึกการจองต่อรถลงฐานข้อมูลได้ (HTTP ${res.status})`,
        };
      }
      return { success: true, ...json };
    } catch {
      return { success: true, local: true, offline: true };
    }
  },

  deleteBooking: async (bookingId: string, singleLeg = false) => {
    if (!hasRemote) return { success: true, local: true };
    try {
      const query = singleLeg ? '?singleLeg=1' : '';
      const res = await fetch(`${API_BASE}/bookings/${encodeURIComponent(bookingId)}${query}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        return {
          success: false,
          message: json?.message || json?.error || `ไม่สามารถยกเลิกการจองในฐานข้อมูลได้ (HTTP ${res.status})`,
        };
      }
      return { success: true, ...json };
    } catch {
      return { success: true, local: true, offline: true };
    }
  },

  purgeCancelledBookings: async () => {
    if (!hasRemote) return { success: true, purgedCount: 0 };
    try {
      const res = await fetch(`${API_BASE}/bookings/purge-cancelled`, {
        method: 'POST',
      });
      return await res.json();
    } catch {
      return { success: true, purgedCount: 0 };
    }
  },

  updateBoardingStatus: async (bookingId: string, status: string) => {
    try {
      const res = await fetchApiWithFallback(`/bookings/${encodeURIComponent(bookingId)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {
      // offline fallback
    }
    return { success: true, local: true };
  },

  checkInTicket: async (ticketCode: string, tripId?: string) => {
    try {
      const res = await fetchApiWithFallback('/tickets/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrCode: ticketCode, tripId }),
      }, 5000);
      if (res && res.ok) return await res.json();
    } catch {
      // offline fallback
    }
    return { success: false };
  },

  updateTripStatus: async (
    tripId: string,
    status: string,
    meta: { current_stop_id?: string; current_stop_sequence?: number } = {}
  ) => {
    try {
      const res = await fetchApiWithFallback(`/trips/${tripId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, ...meta }),
      }, 1000);
      if (res && res.ok) return await res.json();
    } catch {
      // fallback
    }
    return { success: true, local: true };
  },

  executeOracleQuery: async (sql: string, params: any[] = []) => {
    if (!hasRemote) {
      return { success: false, offline: true, message: 'Oracle DB not connected' };
    }
    try {
      const res = await fetch(`${API_BASE}/oracle/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, params }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  resetDb: async () => {
    if (!hasRemote) return { success: true };
    try {
      const res = await fetch(`${API_BASE}/reset-db`, {
        method: 'POST',
      });
      return await res.json();
    } catch {
      return { success: true };
    }
  },

  updatePermission: async (posId: string, screenCode: string, canView: boolean, canEdit: boolean) => {
    const payload = {
      position_id: posId,
      pos_id: posId,
      posId,
      screen_code: screenCode,
      scr_code: screenCode,
      screenCode,
      can_view: canView,
      canView,
      can_edit: canEdit,
      canEdit,
    };
    try {
      const res = await fetchApiWithFallback('/permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }, 3000);
      if (res && res.ok) {
        return await res.json();
      }
    } catch {
      // offline fallback
    }
    return { success: true, local: true };
  },

  batchUpdatePermissions: async (
    posId: string,
    permissions: { screen_code: string; can_view: boolean; can_edit: boolean }[]
  ) => {
    const payload = {
      position_id: posId,
      pos_id: posId,
      posId,
      permissions: permissions.map((p) => ({
        screen_code: p.screen_code,
        can_view: p.can_view,
        can_edit: p.can_edit,
      })),
    };
    try {
      const res = await fetchApiWithFallback('/permissions/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }, 3500);
      if (res && res.ok) {
        return await res.json();
      }
    } catch {
      // offline fallback
    }
    return { success: true, local: true };
  },

  // ==========================================
  // SQL Database Engine APIs (ซิงค์, แก้ไข, ลบ, เพิ่มตาราง)
  // ==========================================
  getSqlStatus: async () => {
    try {
      const res = await fetch(`${API_BASE}/sql/status`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  getSqlTables: async () => {
    try {
      const res = await fetch(`${API_BASE}/sql/tables`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message, tables: [] };
    }
  },

  getSqlTableData: async (tableName: string, page = 1, limit = 50, search = '') => {
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search) params.append('search', search);
      const res = await fetch(`${API_BASE}/sql/tables/${encodeURIComponent(tableName)}?${params.toString()}`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message, rows: [] };
    }
  },

  createSqlTable: async (
    tableName: string,
    columns: { name: string; type: string; primaryKey?: boolean; notNull?: boolean; defaultValue?: any }[]
  ) => {
    try {
      const res = await fetch(`${API_BASE}/sql/tables`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tableName, columns }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  dropSqlTable: async (tableName: string) => {
    try {
      const res = await fetch(`${API_BASE}/sql/tables/${encodeURIComponent(tableName)}`, {
        method: 'DELETE',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  addSqlColumn: async (
    tableName: string,
    column: { name: string; type: string; notNull?: boolean; defaultValue?: any }
  ) => {
    try {
      const res = await fetch(`${API_BASE}/sql/tables/${encodeURIComponent(tableName)}/columns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ column }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  insertSqlRow: async (tableName: string, data: Record<string, any>) => {
    try {
      const res = await fetch(`${API_BASE}/sql/tables/${encodeURIComponent(tableName)}/rows`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  updateSqlRow: async (tableName: string, primaryKeyCol: string, primaryKeyValue: any, data: Record<string, any>) => {
    try {
      const res = await fetch(`${API_BASE}/sql/tables/${encodeURIComponent(tableName)}/rows`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ primaryKeyCol, primaryKeyValue, data }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  deleteSqlRow: async (tableName: string, primaryKeyCol: string, primaryKeyValue: any) => {
    try {
      const res = await fetch(`${API_BASE}/sql/tables/${encodeURIComponent(tableName)}/rows`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ primaryKeyCol, primaryKeyValue }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  executeSqlQuery: async (sql: string, params: any[] = []) => {
    try {
      const res = await fetch(`${API_BASE}/sql/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, params }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  },

  syncWebToSql: async (payload?: any) => {
    try {
      const dataToSend = payload || getDatabase();
      const res = await fetch(`${API_BASE}/sql/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataToSend),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  },

  pullSqlToWeb: async () => {
    try {
      const res = await fetch(`${API_BASE}/sql/pull`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  exportSqlScript: async (format: 'oracle' | 'sqlite' = 'sqlite') => {
    try {
      const res = await fetch(`${API_BASE}/sql/export?format=${format}`);
      const text = await res.text();
      return { success: true, script: text };
    } catch (err: any) {
      return { success: false, error: err.message, script: '' };
    }
  },
};

/**
 * Database Schema and Application Types
 * ตามโครงสร้าง ER Diagram และข้อกำหนด MINI PROJECT ระบบ SHUTTLE BUS SYSTEM (MUT)
 */

export interface User {
  id: string; // รหัส
  name: string; // ชื่อ
  username: string; // Username
  password: string; // Password
  email: string; // Email
  role?: 'user';
  tel?: string;
}

export interface Department {
  id: string; // รหัส
  name: string; // ชื่อแผนก
}

export interface Position {
  id: string; // รหัส เช่น POS01, POS02
  name: string; // ชื่อตำแหน่ง
  description?: string; // คำอธิบายหน้าที่ความรับผิดชอบ
  isSystem?: boolean; // ตำแหน่งระบบหลัก (ไม่สามารถลบได้)
}

export interface Employee {
  id: string; // รหัส
  name: string; // ชื่อ
  tel: string; // เบอร์โทร
  email: string; // Email
  username: string; // Username
  password: string; // Password
  position_id: string; // FK รหัสตำแหน่ง
  department_id: string; // FK รหัสแผนก
}

export interface Screen {
  code: string; // code เช่น SCR01 - SCR06
  name: string; // ชื่อหน้าจอ
  description?: string; // คำอธิบายการทำงานของหน้าจอ
  category?: 'master' | 'operation' | 'passenger' | 'report'; // หมวดหมู่งาน
}

export interface Permission {
  position_id: string; // FK รหัสตำแหน่ง
  screen_code: string; // FK code หน้าจอ
  can_view: boolean; // สิทธิ์การดู
  can_edit: boolean; // สิทธิ์การแก้ไข
}

// โครงสร้างเพิ่มเติมตาม ER Diagram สำหรับเฟสถัดไป
export interface BusRoute {
  id: string; // รหัส
  name: string; // ชื่อเส้นทาง
  total_time: number; // เวลารวม (นาที)
  code?: string;
  status?: string;
}

export interface Stop {
  id: string; // รหัส
  name: string; // ชื่อจุดจอด
}

export interface RouteStop {
  id: string;
  route_id: string; // FK รหัสเส้นทาง
  stop_id: string; // FK รหัสจุดจอด
  sequence_order: number; // ลำดับจุดจอดในเส้นทาง
  time_from_prev: number; // เวลาที่ใช้จากจุดก่อนหน้า (นาที)
  status: string; // สถานะ
  passenger_count_diff?: number; // จำนวนคนขึ้น-ลง
}

export interface Bus {
  id: string; // รหัส
  license_plate: string; // ป้ายทะเบียน
  bus_type: string; // ประเภทรถ (รถตู้, รถบัส, รถมินิบัส)
  capacity: number; // จำนวนที่นั่ง
}

export interface TripRound {
  id: string; // รหัสรอบรถ
  departure_time: string; // เวลาออก
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled'; // สถานะ
  assigned_bus: string; // จัดรถ
  service_date: string; // วันที่ให้บริการ
  remaining_seats: number; // จำนวนที่นั่งคงเหลือ
  route_id: string; // FK รหัสเส้นทาง
  bus_id: string; // FK รหัสรถ
  employee_id: string; // FK รหัสพนักงาน (คนขับ)
  current_stop_id?: string; // รหัสจุดจอดปัจจุบันที่รถอยู่
  current_stop_sequence?: number; // ลำดับจุดจอดปัจจุบันที่รถอยู่
  completed_at?: string; // วัน-เวลาที่ปิดงานสิ้นสุดรอบรถ
}

export interface Booking {
  id: string; // รหัส
  booking_code: string; // รหัสการจอง
  user_id: string; // รหัสผู้ใช้งาน
  created_at: string;
}

export interface BookingDetail {
  id: string; // รหัส
  booking_id: string; // FK รหัสการจอง
  trip_id: string; // FK รหัสรอบรถ
  boarding_stop_id: string; // FK รหัสจุดจอดขึ้น
  dropoff_stop_id: string; // FK รหัสจุดจอดลง
  status: 'confirmed' | 'checked_in' | 'cancelled' | 'no_show'; // สถานะ
  qr_code: string; // รหัสตั๋วสำหรับ Check-in
  booking_datetime: string; // วัน-เวลาที่จอง
  seats_count: number;
  is_bus_passed?: boolean; // สถานะรถเลยป้ายที่จองไว้แล้วหรือไม่
  // Connecting / Multi-Leg extensions
  is_connecting?: boolean; // ตั๋วสำหรับการเดินทางแบบต่อรถ
  leg_index?: number; // ลำดับช่วง (เช่น 1 หรือ 2)
  total_legs?: number; // จำนวนช่วงทั้งหมด (เช่น 2)
  transfer_stop_id?: string; // จุดจอดสำหรับเปลี่ยนสาย
  connected_detail_id?: string; // รหัสตั๋วอีกช่วงที่เชื่อมโยงกัน
  journey_id?: string; // รหัสอ้างอิงการเดินทางแบบต่อรถ
}

export interface ConnectingLeg {
  tripId: string;
  routeId: string;
  routeName: string;
  departureTime: string; // เวลาออกเดินทางจากต้นทางช่วงนี้
  arrivalTime: string; // เวลาถึงปลายทางช่วงนี้
  boardingStopId: string;
  boardingStopName: string;
  dropoffStopId: string;
  dropoffStopName: string;
  durationMinutes: number;
  remainingSeats: number;
  busInfo: string;
  driverName: string;
}

export interface ConnectingRouteOption {
  id: string;
  type: 'direct' | 'connecting';
  originStopId: string;
  originStopName: string;
  destinationStopId: string;
  destinationStopName: string;
  transferStopId?: string;
  transferStopName?: string;
  serviceDate: string;
  legs: ConnectingLeg[];
  departureTime: string; // เวลาเริ่มต้นออกเดินทางช่วงแรก
  arrivalTime: string; // เวลาถึงปลายทางสุดท้าย
  totalDurationMinutes: number; // เวลารวมทั้งหมดรวมเวลารอต่อรถ
  transferWaitMinutes?: number; // เวลารอต่อรถที่จุดเปลี่ยนสาย
  availableSeats: number;
  isValidLeadTime: boolean;
}

export type LoginRole = 'user' | 'driver' | 'admin';

export interface AuthSession {
  role: LoginRole;
  user?: User;
  employee?: Employee;
  position?: Position;
  department?: Department;
  permissions?: Permission[];
}

import {
  User,
  Employee,
  Position,
  Department,
  Screen,
  Permission,
  LoginRole,
  AuthSession,
  BusRoute,
  Stop,
  RouteStop,
  Bus,
  TripRound,
  Booking,
  BookingDetail,
  ConnectingLeg,
  ConnectingRouteOption,
} from '../types';
import {
  getTodayDateStr,
  getTomorrowDateStr,
  getCurrentDateTimeStr,
  formatThaiDate,
  formatThaiTime,
  isTripDeparted,
} from '../utils/dateTime';

export { getTodayDateStr, getTomorrowDateStr, getCurrentDateTimeStr, formatThaiDate, formatThaiTime, isTripDeparted };

const STORAGE_KEY = 'MUT_SHUTTLE_DB_V25';

// 1. ตำแหน่ง (ตาม ER Diagram)
export const INITIAL_POSITIONS: Position[] = [
  {
    id: 'POS01',
    name: 'ผู้ดูแลระบบ (Admin)',
    description: 'ควบคุมระบบทั้งหมด จัดการพนักงาน ผู้ใช้งาน และนโยบายความปลอดภัย Dynamic RBAC',
    isSystem: true,
  },
  {
    id: 'POS02',
    name: 'พนักงานขับรถ (Driver)',
    description: 'ผู้ปฏิบัติหน้าที่ขับรถรับส่ง และตรวจสอบรายชื่อผู้โดยสาร',
    isSystem: true,
  },
  {
    id: 'POS03',
    name: 'ผู้ช่วย (POS03)',
    description: 'ผู้ช่วยและสนับสนุนการปฏิบัติงานระบบขนส่ง',
    isSystem: false,
  },
];

// 2. แผนก (ตาม ER Diagram)
export const INITIAL_DEPARTMENTS: Department[] = [
  { id: 'DEP01', name: 'ฝ่ายเทคโนโลยีสารสนเทศ (IT)' },
  { id: 'DEP02', name: 'ฝ่ายบริการยานพาหนะและขนส่ง' },
  { id: 'DEP03', name: 'ฝ่ายกิจการนักศึกษา' },
];

// 3. หน้าจอ (ตาม ER Diagram & Architecture: SCR01 - SCR06)
export const INITIAL_SCREENS: Screen[] = [
  {
    code: 'SCR01',
    name: 'ระบบจัดการข้อมูลพนักงาน (Master.1)',
    description: 'เพิ่ม/ลบ/แก้ไขข้อมูลพนักงาน ระบุตำแหน่งและสังกัด',
    category: 'master',
  },
  {
    code: 'SCR02',
    name: 'ระบบจัดการผู้ใช้งาน (Master.2)',
    description: 'จัดการข้อมูลบัญชีนักศึกษา/อาจารย์ แปลงบทบาทผู้ใช้',
    category: 'master',
  },
  {
    code: 'SCR03',
    name: 'ระบบกำหนดสิทธิ์การเข้าถึง (Master.3 Dynamic RBAC)',
    description: 'กำหนดสิทธิ์การดูและแก้ไขหน้าจอตามตำแหน่งแบบ Dynamic',
    category: 'master',
  },
  {
    code: 'SCR04',
    name: 'ระบบการจองรถรับส่ง (Passenger Booking & Multi-Leg)',
    description: 'ค้นหาตารางรถ จองที่นั่ง จองแบบต่อรถข้ามสาย และดูตั๋ว E-Ticket',
    category: 'passenger',
  },
  {
    code: 'SCR05',
    name: 'ระบบแดชบอร์ดคนขับรถ (Driver Operation)',
    description: 'สแกน QR Code ตรวจตั๋วผู้โดยสาร เลื่อนสถานะจุดจอด และปิดงานรอบรถ',
    category: 'operation',
  },
  {
    code: 'SCR06',
    name: 'ระบบรายงานการให้บริการ (Service Reports)',
    description: 'รายงานสถิติผู้โดยสาร การเช็คอินจริงเทียบกับผู้ไม่มาใช้บริการ (No-Show)',
    category: 'report',
  },
  {
    code: 'SCR07',
    name: 'ระบบจัดเส้นทางการเดินรถ (Route Management)',
    description: 'กำหนดเส้นทางเดินรถ จุดจอด และคำนวณเวลาเดินทางอัตโนมัติ',
    category: 'master',
  },
];

// 4. สิทธิ์การเข้าถึงเริ่มต้น (ตามฐานข้อมูลและการแสดงผลใน Dynamic RBAC Manager)
export const INITIAL_PERMISSIONS: Permission[] = [
  // แอดมิน (POS01)
  { position_id: 'POS01', screen_code: 'SCR01', can_view: true, can_edit: true },
  { position_id: 'POS01', screen_code: 'SCR02', can_view: true, can_edit: true },
  { position_id: 'POS01', screen_code: 'SCR03', can_view: true, can_edit: true },
  { position_id: 'POS01', screen_code: 'SCR04', can_view: true, can_edit: true },
  { position_id: 'POS01', screen_code: 'SCR05', can_view: true, can_edit: true },
  { position_id: 'POS01', screen_code: 'SCR06', can_view: true, can_edit: true },
  { position_id: 'POS01', screen_code: 'SCR07', can_view: true, can_edit: true },

  // คนขับรถ (POS02)
  { position_id: 'POS02', screen_code: 'SCR01', can_view: false, can_edit: false },
  { position_id: 'POS02', screen_code: 'SCR02', can_view: false, can_edit: false },
  { position_id: 'POS02', screen_code: 'SCR03', can_view: false, can_edit: false },
  { position_id: 'POS02', screen_code: 'SCR04', can_view: false, can_edit: false },
  { position_id: 'POS02', screen_code: 'SCR05', can_view: true, can_edit: true },
  { position_id: 'POS02', screen_code: 'SCR06', can_view: true, can_edit: false },
  { position_id: 'POS02', screen_code: 'SCR07', can_view: false, can_edit: false },

  // ผู้ช่วย / เจ้าหน้าที่ (POS03)
  { position_id: 'POS03', screen_code: 'SCR01', can_view: true, can_edit: true },
  { position_id: 'POS03', screen_code: 'SCR02', can_view: false, can_edit: false },
  { position_id: 'POS03', screen_code: 'SCR03', can_view: false, can_edit: false },
  { position_id: 'POS03', screen_code: 'SCR04', can_view: false, can_edit: false },
  { position_id: 'POS03', screen_code: 'SCR05', can_view: false, can_edit: false },
  { position_id: 'POS03', screen_code: 'SCR06', can_view: false, can_edit: false },
  { position_id: 'POS03', screen_code: 'SCR07', can_view: false, can_edit: false },
];

// 5. ผู้ใช้งานทั่วไป (ตรงตาม Oracle Database ตาราง APP_USERS)
export const INITIAL_USERS: User[] = [
  {
    id: 'user0001',
    name: 'นายธนกฤต ใจมั่น',
    username: 'student.mut',
    password: 'password123',
    email: 'student.mut@mut.ac.th',
    tel: '0819998888',
    role: 'user',
  },
  {
    id: 'user0002',
    name: 'athai kan',
    username: 'athai',
    password: 'wasdl23',
    email: 'athai@gmail.com',
    tel: '0123456789',
    role: 'user',
  },
];

// 6. พนักงาน (ตรงตาม Oracle Database ตาราง EMPLOYEES)
export const INITIAL_EMPLOYEES: Employee[] = [
  {
    id: 'EMP001',
    name: 'อาจารย์ สุรศักดิ์ ผู้ดูแลระบบ',
    tel: '0829883655',
    email: 'admin.mut@mut.ac.th',
    username: 'admin',
    password: 'password123',
    position_id: 'POS01', // ผู้ดูแลระบบ
    department_id: 'DEP01', // IT
  },
  {
    id: 'EMP002',
    name: 'นายวิชัย ใจซื่อ',
    tel: '0823334444',
    email: 'driver.wichai@mut.ac.th',
    username: 'driver.wichai',
    password: 'password123',
    position_id: 'POS02', // พนักงานขับรถ
    department_id: 'DEP02', // ขนส่ง
  },
  {
    id: 'EMP003',
    name: 'นายสมเกียรติ มั่นคง',
    tel: '0867778888',
    email: 'driver.somkiat@mut.ac.th',
    username: 'driver.somkiat',
    password: 'password123',
    position_id: 'POS02', // พนักงานขับรถ
    department_id: 'DEP02', // ขนส่ง
  },
];

// 7. จุดจอด (ตามโจทย์ PDF หน้า 2)
export const INITIAL_STOPS: Stop[] = [
  { id: 'STP01', name: 'มหาวิทยาลัยเทคโนโลยีมหานคร (MUT)' },
  { id: 'STP02', name: 'โลตัสหนองจอก' },
  { id: 'STP03', name: 'โรงพยาบาลหนองจอก' },
  { id: 'STP04', name: 'Big C หนองจอก' },
  { id: 'STP05', name: 'สวนสาธารณะหนองจอก' },
  { id: 'STP06', name: 'ร้านส้มตำป้านาง' },
];

// 8. เส้นทางเดินรถ (ตามโจทย์ PDF หน้า 2)
export const INITIAL_ROUTES: BusRoute[] = [
  {
    id: 'RT01',
    name: 'เส้นทางที่ 1 (ม.มหานคร - โลตัส - รพ.หนองจอก - Big C หนองจอก - ม.มหานคร)',
    total_time: 30, // เวลารวม 30 นาที (คำนวณ)
  },
  {
    id: 'RT02',
    name: 'เส้นทางที่ 2 (ม.มหานคร - โลตัส - สวนสาธารณะ - ร้านส้มตำป้านาง)',
    total_time: 13, // เวลารวม 13 นาที (คำนวณ)
  },
  {
    id: 'RT03',
    name: 'เส้นทางที่ 3 (Big C หนองจอก - โลตัส - สวนสาธารณะ - ร้านส้มตำป้านาง - ม.มหานคร)',
    total_time: 15, // เวลารวม 15 นาที (คำนวณ)
  },
];

// 9. จุดจอดในเส้นทาง (ตามโจทย์ PDF หน้า 2)
export const INITIAL_ROUTE_STOPS: RouteStop[] = [
  // เส้นทางที่ 1 (30 นาที: ม.มหานคร -> โลตัส -> รพ.หนองจอก -> Big C -> รพ.หนองจอก -> โลตัส -> ม.มหานคร)
  { id: 'RS01', route_id: 'RT01', stop_id: 'STP01', sequence_order: 1, time_from_prev: 0, status: 'active' },
  { id: 'RS02', route_id: 'RT01', stop_id: 'STP02', sequence_order: 2, time_from_prev: 5, status: 'active' },
  { id: 'RS03', route_id: 'RT01', stop_id: 'STP03', sequence_order: 3, time_from_prev: 3, status: 'active' },
  { id: 'RS04', route_id: 'RT01', stop_id: 'STP04', sequence_order: 4, time_from_prev: 6, status: 'active' },
  { id: 'RS05', route_id: 'RT01', stop_id: 'STP03', sequence_order: 5, time_from_prev: 3, status: 'active' },
  { id: 'RS06', route_id: 'RT01', stop_id: 'STP02', sequence_order: 6, time_from_prev: 3, status: 'active' },
  { id: 'RS07', route_id: 'RT01', stop_id: 'STP01', sequence_order: 7, time_from_prev: 10, status: 'active' },

  // เส้นทางที่ 2 (13 นาที: ม.มหานคร -> โลตัส -> สวนสาธารณะ -> ร้านส้มตำป้านาง)
  { id: 'RS08', route_id: 'RT02', stop_id: 'STP01', sequence_order: 1, time_from_prev: 0, status: 'active' },
  { id: 'RS09', route_id: 'RT02', stop_id: 'STP02', sequence_order: 2, time_from_prev: 5, status: 'active' },
  { id: 'RS10', route_id: 'RT02', stop_id: 'STP05', sequence_order: 3, time_from_prev: 3, status: 'active' },
  { id: 'RS11', route_id: 'RT02', stop_id: 'STP06', sequence_order: 4, time_from_prev: 5, status: 'active' },

  // เส้นทางที่ 3 (15 นาที: Big C หนองจอก -> โลตัส -> สวนสาธารณะ -> ร้านส้มตำป้านาง -> ม.มหานคร)
  { id: 'RS12', route_id: 'RT03', stop_id: 'STP04', sequence_order: 1, time_from_prev: 0, status: 'active' },
  { id: 'RS13', route_id: 'RT03', stop_id: 'STP02', sequence_order: 2, time_from_prev: 5, status: 'active' },
  { id: 'RS14', route_id: 'RT03', stop_id: 'STP05', sequence_order: 3, time_from_prev: 3, status: 'active' },
  { id: 'RS15', route_id: 'RT03', stop_id: 'STP06', sequence_order: 4, time_from_prev: 4, status: 'active' },
  { id: 'RS16', route_id: 'RT03', stop_id: 'STP01', sequence_order: 5, time_from_prev: 3, status: 'active' },
];

// 10. รถ (ตามโจทย์ PDF หน้า 3 & 10)
export const INITIAL_BUSES: Bus[] = [
  { id: 'BUS01', license_plate: 'สย 2591', bus_type: 'รถตู้ 9 ที่นั่ง', capacity: 9 },
  { id: 'BUS02', license_plate: 'สย 2599', bus_type: 'รถตู้ 9 ที่นั่ง', capacity: 9 },
  { id: 'BUS03', license_plate: 'บก 1130', bus_type: 'รถบัส 20 ที่นั่ง', capacity: 20 },
  { id: 'BUS04', license_plate: 'กข 4455', bus_type: 'รถบัส 20 ที่นั่ง', capacity: 20 },
  { id: 'BUS05', license_plate: 'นม 8899', bus_type: 'รถมินิบัส 15 ที่นั่ง', capacity: 15 },
];

// 11. รอบรถประจำวัน (Dynamic Real-time Date)
const TODAY_STR = getTodayDateStr();
const TOMORROW_STR = getTomorrowDateStr();

export const INITIAL_TRIPS: TripRound[] = [
  // ==================== เส้นทางที่ 1 (วันนี้) ====================
  {
    id: 'TRP001',
    departure_time: '09:30',
    status: 'scheduled',
    assigned_bus: 'สย 2591 รถตู้ 9 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 9,
    route_id: 'RT01',
    bus_id: 'BUS01',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },
  {
    id: 'TRP002',
    departure_time: '11:00',
    status: 'scheduled',
    assigned_bus: 'สย 2591 รถตู้ 9 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 9,
    route_id: 'RT01',
    bus_id: 'BUS01',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },
  {
    id: 'TRP003',
    departure_time: '13:00',
    status: 'scheduled',
    assigned_bus: 'บก 1130 รถบัส 20 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 20,
    route_id: 'RT01',
    bus_id: 'BUS03',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },
  {
    id: 'TRP004',
    departure_time: '15:00',
    status: 'scheduled',
    assigned_bus: 'บก 1130 รถบัส 20 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 20,
    route_id: 'RT01',
    bus_id: 'BUS03',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },
  {
    id: 'TRP014',
    departure_time: '17:00',
    status: 'scheduled',
    assigned_bus: 'บก 1130 รถบัส 20 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 20,
    route_id: 'RT01',
    bus_id: 'BUS03',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },

  // ==================== เส้นทางที่ 2 (วันนี้) ====================
  {
    id: 'TRP005',
    departure_time: '08:30',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },
  {
    id: 'TRP006',
    departure_time: '10:00',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },
  {
    id: 'TRP007',
    departure_time: '12:30',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },
  {
    id: 'TRP008',
    departure_time: '14:30',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },
  {
    id: 'TRP015',
    departure_time: '16:30',
    status: 'scheduled',
    assigned_bus: 'กข 4455 รถบัส 20 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 20,
    route_id: 'RT02',
    bus_id: 'BUS04',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },
  {
    id: 'TRP016',
    departure_time: '18:00',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },

  // ==================== เส้นทางที่ 3 (วันนี้) ====================
  {
    id: 'TRP009',
    departure_time: '08:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },
  {
    id: 'TRP010',
    departure_time: '10:30',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },
  {
    id: 'TRP017',
    departure_time: '12:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },
  {
    id: 'TRP018',
    departure_time: '14:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },
  {
    id: 'TRP019',
    departure_time: '16:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },
  {
    id: 'TRP020',
    departure_time: '17:30',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TODAY_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },

  // ==================== เส้นทางที่ 1 (พรุ่งนี้) ====================
  {
    id: 'TRP011',
    departure_time: '09:30',
    status: 'scheduled',
    assigned_bus: 'สย 2591 รถตู้ 9 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 9,
    route_id: 'RT01',
    bus_id: 'BUS01',
    employee_id: 'EMP002',
  },
  {
    id: 'TRP012',
    departure_time: '11:00',
    status: 'scheduled',
    assigned_bus: 'สย 2591 รถตู้ 9 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 9,
    route_id: 'RT01',
    bus_id: 'BUS01',
    employee_id: 'EMP002',
  },
  {
    id: 'TRP013',
    departure_time: '13:00',
    status: 'scheduled',
    assigned_bus: 'บก 1130 รถบัส 20 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 20,
    route_id: 'RT01',
    bus_id: 'BUS03',
    employee_id: 'EMP002',
  },
  {
    id: 'TRP021',
    departure_time: '15:00',
    status: 'scheduled',
    assigned_bus: 'บก 1130 รถบัส 20 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 20,
    route_id: 'RT01',
    bus_id: 'BUS03',
    employee_id: 'EMP002',
  },
  {
    id: 'TRP029',
    departure_time: '17:00',
    status: 'scheduled',
    assigned_bus: 'บก 1130 รถบัส 20 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 20,
    route_id: 'RT01',
    bus_id: 'BUS03',
    employee_id: 'EMP002',
  },

  // ==================== เส้นทางที่ 2 (พรุ่งนี้) ====================
  {
    id: 'TRP022',
    departure_time: '08:30',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003',
  },
  {
    id: 'TRP023',
    departure_time: '10:00',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003',
  },
  {
    id: 'TRP024',
    departure_time: '12:30',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003',
  },
  {
    id: 'TRP030',
    departure_time: '14:30',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003',
  },
  {
    id: 'TRP031',
    departure_time: '16:30',
    status: 'scheduled',
    assigned_bus: 'กข 4455 รถบัส 20 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 20,
    route_id: 'RT02',
    bus_id: 'BUS04',
    employee_id: 'EMP003',
  },
  {
    id: 'TRP032',
    departure_time: '18:00',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 9,
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003',
  },

  // ==================== เส้นทางที่ 3 (พรุ่งนี้) ====================
  {
    id: 'TRP025',
    departure_time: '08:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002',
  },
  {
    id: 'TRP026',
    departure_time: '10:30',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002',
  },
  {
    id: 'TRP027',
    departure_time: '12:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP003',
  },
  {
    id: 'TRP028',
    departure_time: '14:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002',
  },
  {
    id: 'TRP033',
    departure_time: '16:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP003',
  },
  {
    id: 'TRP034',
    departure_time: '17:30',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    service_date: TOMORROW_STR,
    remaining_seats: 15,
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002',
  },
];

// 12. ข้อมูลการจองตั้งต้น (เริ่มต้นเป็นว่างเพื่อให้ผู้โดยสารจองจริง)
export const INITIAL_BOOKINGS: Booking[] = [];
export const INITIAL_BOOKING_DETAILS: BookingDetail[] = [];

export interface DatabaseState {
  users: User[];
  employees: Employee[];
  positions: Position[];
  departments: Department[];
  screens: Screen[];
  permissions: Permission[];
  routes: BusRoute[];
  stops: Stop[];
  routeStops: RouteStop[];
  buses: Bus[];
  trips: TripRound[];
  bookings: Booking[];
  bookingDetails: BookingDetail[];
  deletedUserIds?: string[];
  deletedUsernames?: string[];
  deletedEmployeeIds?: string[];
  deletedBookingIds?: string[];
  deletedDetailIds?: string[];
  deletedPositionIds?: string[];
}

export function sanitizeUsers(users: User[]): User[] {
  if (!Array.isArray(users)) return [];
  const seenUsernames = new Set<string>();
  const seenIds = new Set<string>();
  const cleaned: User[] = [];

  for (const u of users) {
    if (!u || !u.username) continue;
    const normUser = u.username.trim().toLowerCase();
    if (seenUsernames.has(normUser)) continue;
    seenUsernames.add(normUser);

    let id = u.id ? u.id.trim() : '';
    if (!id || seenIds.has(id.toLowerCase())) {
      let counter = 1;
      while (seenIds.has(`user${String(counter).padStart(4, '0')}`)) {
        counter++;
      }
      id = `user${String(counter).padStart(4, '0')}`;
    }
    seenIds.add(id.toLowerCase());

    cleaned.push({
      ...u,
      id,
      name: u.name ? u.name.trim() : u.username.trim(),
      username: u.username.trim(),
      email: u.email ? u.email.trim().toLowerCase() : `${u.username.trim()}@mut.ac.th`,
      tel: u.tel ? u.tel.replace(/\D/g, '') : '',
      role: 'user',
    });
  }
  return cleaned;
}

function loadDatabase(): DatabaseState {
  if (typeof window === 'undefined') {
    return {
      users: [...INITIAL_USERS],
      employees: [...INITIAL_EMPLOYEES],
      positions: [...INITIAL_POSITIONS],
      departments: [...INITIAL_DEPARTMENTS],
      screens: [...INITIAL_SCREENS],
      permissions: [...INITIAL_PERMISSIONS],
      routes: [...INITIAL_ROUTES],
      stops: [...INITIAL_STOPS],
      routeStops: [...INITIAL_ROUTE_STOPS],
      buses: [...INITIAL_BUSES],
      trips: [...INITIAL_TRIPS],
      bookings: [...INITIAL_BOOKINGS],
      bookingDetails: [...INITIAL_BOOKING_DETAILS],
      deletedUserIds: [],
      deletedUsernames: [],
      deletedEmployeeIds: [],
    };
  }

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed.routes && parsed.trips) {
        const deletedUserIds = new Set((parsed.deletedUserIds || []).map((id: string) => id.trim().toLowerCase()));
        const deletedUsernames = new Set((parsed.deletedUsernames || []).map((un: string) => un.trim().toLowerCase()));
        const deletedEmpIds = new Set((parsed.deletedEmployeeIds || []).map((id: string) => id.trim().toLowerCase()));

        const currentToday = getTodayDateStr();
        const currentTomorrow = getTomorrowDateStr();

        const todayTripIdSet = new Set([
          'TRP001', 'TRP002', 'TRP003', 'TRP004', 'TRP014',
          'TRP005', 'TRP006', 'TRP007', 'TRP008', 'TRP015', 'TRP016',
          'TRP009', 'TRP010', 'TRP017', 'TRP018', 'TRP019', 'TRP020',
        ]);
        const tomorrowTripIdSet = new Set([
          'TRP011', 'TRP012', 'TRP013', 'TRP021', 'TRP029',
          'TRP022', 'TRP023', 'TRP024', 'TRP030', 'TRP031', 'TRP032',
          'TRP025', 'TRP026', 'TRP027', 'TRP028', 'TRP033', 'TRP034',
        ]);

        parsed.trips.forEach((t: TripRound) => {
          if (todayTripIdSet.has(t.id)) {
            t.service_date = currentToday;
          } else if (tomorrowTripIdSet.has(t.id)) {
            t.service_date = currentTomorrow;
          } else if (!t.service_date || t.service_date < currentToday) {
            t.service_date = currentToday;
          }
        });

        // Clear any ID from deletedEmployeeIds that is actively present in employees
        if (Array.isArray(parsed.employees)) {
          const activeEmpIdSet = new Set(parsed.employees.filter(Boolean).map((e: Employee) => e.id.trim().toLowerCase()));
          parsed.deletedEmployeeIds = (parsed.deletedEmployeeIds || []).filter(
            (id: string) => !activeEmpIdSet.has(id.trim().toLowerCase())
          );
        }

        parsed.employees = (parsed.employees || [])
          .filter(
            (e: Employee) => e && e.id && !(parsed.deletedEmployeeIds || []).includes(e.id.trim().toLowerCase())
          )
          .map((e: Employee) => ({
            ...e,
            tel: e.tel ? e.tel.replace(/\D/g, '') : '',
          }));

        const employeeUsernames = new Set(
          (parsed.employees || []).map((e: Employee) => e.username.trim().toLowerCase())
        );
        const employeeEmails = new Set(
          (parsed.employees || []).map((e: Employee) => e.email.trim().toLowerCase())
        );

        if (!parsed.users || parsed.users.length === 0) {
          parsed.users = INITIAL_USERS.filter(
            (u) =>
              !employeeUsernames.has(u.username.trim().toLowerCase()) &&
              !employeeEmails.has(u.email.trim().toLowerCase()) &&
              !deletedUserIds.has(u.id.trim().toLowerCase()) &&
              !deletedUsernames.has(u.username.trim().toLowerCase())
          );
        } else {
          parsed.users = parsed.users.filter(
            (u: User) =>
              u &&
              u.id &&
              u.username &&
              !employeeUsernames.has(u.username.trim().toLowerCase()) &&
              !employeeEmails.has(u.email.trim().toLowerCase()) &&
              !deletedUserIds.has(u.id.trim().toLowerCase()) &&
              !deletedUsernames.has(u.username.trim().toLowerCase())
          );
        }

        parsed.users = sanitizeUsers(parsed.users);

        INITIAL_ROUTES.forEach((initRoute) => {
          const existingIdx = parsed.routes.findIndex((r: BusRoute) => r.id === initRoute.id);
          if (existingIdx === -1) {
            parsed.routes.push(initRoute);
          } else {
            parsed.routes[existingIdx] = initRoute;
          }
        });

        INITIAL_STOPS.forEach((initStop) => {
          if (!parsed.stops?.some((s: Stop) => s.id === initStop.id)) {
            parsed.stops = parsed.stops || [];
            parsed.stops.push(initStop);
          }
        });

        INITIAL_ROUTE_STOPS.forEach((initRs) => {
          const rsIdx = parsed.routeStops?.findIndex((rs: RouteStop) => rs.id === initRs.id);
          if (rsIdx === -1 || rsIdx === undefined) {
            parsed.routeStops = parsed.routeStops || [];
            parsed.routeStops.push(initRs);
          } else {
            parsed.routeStops[rsIdx] = initRs;
          }
        });

        INITIAL_BUSES.forEach((initBus) => {
          if (!parsed.buses?.some((b: Bus) => b.id === initBus.id)) {
            parsed.buses = parsed.buses || [];
            parsed.buses.push(initBus);
          }
        });

        INITIAL_TRIPS.forEach((initTrip) => {
          const tripIdx = parsed.trips.findIndex((t: TripRound) => t.id === initTrip.id);
          if (tripIdx === -1) {
            parsed.trips.push({ ...initTrip });
          } else {
            const existing = parsed.trips[tripIdx];
            existing.service_date = initTrip.service_date;
            existing.departure_time = initTrip.departure_time;
            existing.route_id = initTrip.route_id;
            existing.bus_id = initTrip.bus_id;
            existing.assigned_bus = initTrip.assigned_bus;
            if (!existing.employee_id) {
              existing.employee_id = initTrip.employee_id;
            }
          }
        });

        parsed.bookings = parsed.bookings || [];
        parsed.bookingDetails = parsed.bookingDetails || [];

        // ล้างข้อมูลตั๋วที่ยกเลิกแล้ว (cancelled) ค้างจากระบบเวอร์ชันเก่าทันที เพื่อไม่ให้ค้างในระบบหรือหน้าคนขับ
        const legacyCancelledDetails = (parsed.bookingDetails as BookingDetail[]).filter(
          (d) => d.status === 'cancelled'
        );
        if (legacyCancelledDetails.length > 0) {
          const legacyCancelledIds = legacyCancelledDetails.map((d) => d.id);
          const legacyBookingIds = legacyCancelledDetails.map((d) => d.booking_id);

          parsed.bookingDetails = (parsed.bookingDetails as BookingDetail[]).filter(
            (d) => d.status !== 'cancelled'
          );

          if (!parsed.deletedDetailIds) parsed.deletedDetailIds = [];
          if (!parsed.deletedBookingIds) parsed.deletedBookingIds = [];

          legacyCancelledIds.forEach((id: string) => {
            if (!parsed.deletedDetailIds.includes(id)) parsed.deletedDetailIds.push(id);
          });

          // ลบ bookings ที่ไม่มี details หลงเหลือ
          const remainingBookingIds = new Set(
            (parsed.bookingDetails as BookingDetail[]).map((d) => d.booking_id)
          );
          parsed.bookings = (parsed.bookings as Booking[]).filter((b) => remainingBookingIds.has(b.id));
          legacyBookingIds.forEach((bId: string) => {
            if (!remainingBookingIds.has(bId) && !parsed.deletedBookingIds.includes(bId)) {
              parsed.deletedBookingIds.push(bId);
            }
          });

          if (typeof window !== 'undefined' && window.localStorage) {
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
            } catch {}
          }
        }

        parsed.trips.forEach((t: TripRound) => {
          const bus = (parsed.buses || INITIAL_BUSES).find((b: Bus) => b.id === t.bus_id);
          const activeBooked = (parsed.bookingDetails || []).filter(
            (d: BookingDetail) => d.trip_id === t.id && d.status !== 'cancelled'
          );
          const seatsTaken = activeBooked.reduce((sum: number, d: BookingDetail) => sum + (d.seats_count || 1), 0);
          t.remaining_seats = bus ? bus.capacity - seatsTaken : t.remaining_seats;
        });

        const deletedPosSet = new Set((parsed.deletedPositionIds || []).map((id: string) => id.trim().toUpperCase()));
        if (!parsed.positions || parsed.positions.length === 0) {
          parsed.positions = INITIAL_POSITIONS.filter((p) => p.isSystem || !deletedPosSet.has(p.id.toUpperCase()));
        } else {
          parsed.positions = parsed.positions.filter(
            (p: Position) => p && p.id && (p.isSystem || !deletedPosSet.has(p.id.toUpperCase()))
          );
          INITIAL_POSITIONS.forEach((initPos) => {
            if (!initPos.isSystem && deletedPosSet.has(initPos.id.toUpperCase())) {
              return;
            }
            const posIdx = parsed.positions.findIndex((p: Position) => p.id === initPos.id);
            if (posIdx === -1) {
              parsed.positions.push(initPos);
            } else {
              parsed.positions[posIdx] = { ...initPos, ...parsed.positions[posIdx] };
            }
          });
        }

        if (!parsed.screens || parsed.screens.length === 0) {
          parsed.screens = [...INITIAL_SCREENS];
        } else {
          INITIAL_SCREENS.forEach((initScreen) => {
            const scIdx = parsed.screens.findIndex((s: Screen) => s.code === initScreen.code);
            if (scIdx === -1) {
              parsed.screens.push(initScreen);
            } else {
              parsed.screens[scIdx] = { ...initScreen, ...parsed.screens[scIdx] };
            }
          });
        }

        if (!parsed.permissions || parsed.permissions.length === 0) {
          parsed.permissions = [...INITIAL_PERMISSIONS];
        } else {
          parsed.positions.forEach((pos: Position) => {
            parsed.screens.forEach((screen: Screen) => {
              const permExists = parsed.permissions.some(
                (p: Permission) => p.position_id === pos.id && p.screen_code === screen.code
              );
              if (!permExists) {
                const initPerm = INITIAL_PERMISSIONS.find(
                  (ip) => ip.position_id === pos.id && ip.screen_code === screen.code
                );
                parsed.permissions.push(
                  initPerm || {
                    position_id: pos.id,
                    screen_code: screen.code,
                    can_view: false,
                    can_edit: false,
                  }
                );
              }
            });
          });
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        return parsed;
      }
    } catch {
      // ignore
    }
  }

  const initial: DatabaseState = {
    users: INITIAL_USERS,
    employees: INITIAL_EMPLOYEES,
    positions: INITIAL_POSITIONS,
    departments: INITIAL_DEPARTMENTS,
    screens: INITIAL_SCREENS,
    permissions: INITIAL_PERMISSIONS,
    routes: INITIAL_ROUTES,
    stops: INITIAL_STOPS,
    routeStops: INITIAL_ROUTE_STOPS,
    buses: INITIAL_BUSES,
    trips: INITIAL_TRIPS,
    bookings: INITIAL_BOOKINGS,
    bookingDetails: INITIAL_BOOKING_DETAILS,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

let db = loadDatabase();

export function syncDatabase(): DatabaseState {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.bookings) && Array.isArray(parsed.bookingDetails)) {
          // กรองตั๋วที่ยกเลิกแล้ว (cancelled) ออกเสมอ เพื่อไม่ให้ตั๋วที่ถูกยกเลิกแล้วค้างในระบบหรือหน้าคนขับ
          const hasCancelled = parsed.bookingDetails.some((d: any) => d.status === 'cancelled');
          if (hasCancelled) {
            parsed.bookingDetails = parsed.bookingDetails.filter((d: any) => d.status !== 'cancelled');
            const validBIds = new Set(parsed.bookingDetails.map((d: any) => d.booking_id));
            parsed.bookings = parsed.bookings.filter((b: any) => validBIds.has(b.id));
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
            } catch {}
          }
          db = parsed;
        }
      }
    } catch {
      // ignore
    }
  }
  return db;
}

let lastPermissionUpdateTime = 0;
let lastPositionUpdateTime = 0;
let lastEmployeeUpdateTime = 0;
let lastUserUpdateTime = 0;
let lastBookingUpdateTime = 0;
let lastRouteUpdateTime = 0;
let pendingBookingMutations = 0;
let syncToSqlTimeout: any = null;

export function beginBookingMutation(): void {
  pendingBookingMutations++;
  lastBookingUpdateTime = Date.now();
}

export function endBookingMutation(): void {
  pendingBookingMutations = Math.max(0, pendingBookingMutations - 1);
  lastBookingUpdateTime = Date.now();
}

export function rollbackOptimisticBooking(detailIds: string[], bookingId?: string): void {
  syncDatabase();
  const detailSet = new Set(detailIds.filter(Boolean));
  const affectedDetails = (db.bookingDetails || []).filter((d) => detailSet.has(d.id));
  for (const d of affectedDetails) {
    const tIdx = db.trips.findIndex((t) => t.id === d.trip_id);
    if (tIdx !== -1) {
      const bus = db.buses.find((b) => b.id === db.trips[tIdx].bus_id);
      const maxCap = bus?.capacity || 20;
      db.trips[tIdx].remaining_seats = Math.min(maxCap, db.trips[tIdx].remaining_seats + (Number(d.seats_count) || 1));
    }
  }
  db.bookingDetails = (db.bookingDetails || []).filter((d) => !detailSet.has(d.id));
  if (bookingId) {
    const stillHas = db.bookingDetails.some((d) => d.booking_id === bookingId);
    if (!stillHas) {
      db.bookings = (db.bookings || []).filter((b) => b.id !== bookingId);
    }
  }
  saveDatabase(undefined, true);
}

// บันทึกสถานะรอบรถล่าสุดที่คนขับกดเริ่มงาน/เปลี่ยนจุดจอด เพื่อป้องกันไม่ให้การ Polling จาก SQL ทับสถานะรอบรถที่กำลังเดินทาง
export const lastTripStatusUpdates: Record<
  string,
  { status: string; timestamp: number; current_stop_id?: string; current_stop_sequence?: number }
> = {};

// บันทึกสถานะตั๋ว/เช็คอินล่าสุดที่คนขับกด เพื่อป้องกันไม่ให้การ Polling จาก SQL ทับสถานะเช็คอิน
export const lastBookingStatusUpdates: Record<string, { status: 'checked_in' | 'confirmed'; timestamp: number }> = {};

export function syncStateToSql(payload?: any, immediate = false): void {
  if (typeof window === 'undefined') return;
  const doSync = async () => {
    try {
      await fetch('/api/sql/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || db),
      });
    } catch {
      // offline / transient
    }
  };

  if (immediate) {
    if (syncToSqlTimeout) clearTimeout(syncToSqlTimeout);
    doSync();
    return;
  }

  if (syncToSqlTimeout) clearTimeout(syncToSqlTimeout);
  syncToSqlTimeout = setTimeout(doSync, 150);
}

export async function pullDatabaseFromSql(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch('/api/database', { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return false;
    const json = await res.json();
    if (json.success && json.data) {
      const serverData = json.data;
      if (
        Array.isArray(serverData.users) &&
        Array.isArray(serverData.employees) &&
        Array.isArray(serverData.trips)
      ) {
        const now = Date.now();
        const isBookingRecentlyUpdated = pendingBookingMutations > 0 || (now - lastBookingUpdateTime) < 15000;
        const isEmpRecentlyUpdated = (now - lastEmployeeUpdateTime) < 6000;
        const isUserRecentlyUpdated = (now - lastUserUpdateTime) < 6000;
        const isPosRecentlyUpdated = (now - lastPositionUpdateTime) < 6000;
        const isPermRecentlyUpdated = (now - lastPermissionUpdateTime) < 6000;
        const isRouteRecentlyUpdated = (now - lastRouteUpdateTime) < 15000;

        // 1. Bookings & BookingDetails: SQL/Oracle เป็น Single Source of Truth
        const deletedBookingIds = isBookingRecentlyUpdated ? new Set(db.deletedBookingIds || []) : new Set<string>();
        const deletedDetailIds = isBookingRecentlyUpdated ? new Set(db.deletedDetailIds || []) : new Set<string>();

        const serverBookings = (Array.isArray(serverData.bookings) ? serverData.bookings : []).filter(
          (b: any) => !deletedBookingIds.has(b.id)
        );
        const serverBookingIds = new Set(serverBookings.map((b: any) => b.id));
        const mergedBookings = isBookingRecentlyUpdated
          ? [
              ...serverBookings,
              ...(db.bookings || []).filter((b) => !serverBookingIds.has(b.id) && !deletedBookingIds.has(b.id)),
            ]
          : serverBookings;

        const serverDetails = (Array.isArray(serverData.bookingDetails) ? serverData.bookingDetails : []).filter(
          (d: any) => !deletedDetailIds.has(d.id) && d.status !== 'cancelled'
        );
        const serverDetailIds = new Set(serverDetails.map((d: any) => d.id));
        
        // ผสานสถานะ check-in ล่าสุด ไม่ให้การ poll ทับสถานะเช็คอินที่คนขับกด
        const mergedDetails = serverDetails.map((sd: any) => {
          const recentStatus = lastBookingStatusUpdates[sd.id];
          if (recentStatus && (now - recentStatus.timestamp < 60000)) {
            return { ...sd, status: recentStatus.status };
          }
          const localDetail = (db.bookingDetails || []).find((ld) => ld.id === sd.id);
          if (localDetail && localDetail.status === 'checked_in' && sd.status === 'confirmed' && (now - lastBookingUpdateTime < 30000)) {
            return { ...sd, status: 'checked_in' };
          }
          return sd;
        });

        if (isBookingRecentlyUpdated) {
          for (const ld of (db.bookingDetails || [])) {
            if (!serverDetailIds.has(ld.id) && !deletedDetailIds.has(ld.id) && ld.status !== 'cancelled') {
              mergedDetails.push(ld);
            }
          }
        }

        const finalBookingIds = new Set(mergedBookings.map((b: any) => b.id));
        const validDetails = mergedDetails.filter((d: any) => finalBookingIds.has(d.booking_id));
        const validDetailBookingIds = new Set(validDetails.map((d: any) => d.booking_id));
        const validBookings = mergedBookings.filter((b: any) => validDetailBookingIds.has(b.id));

        // 2. Employees & Users: ยึดข้อมูลจริงจาก SQL/Oracle เพื่อไม่ให้ข้อมูลเก่าใน localStorage ค้างหลังรัน schema.sql
        const serverEmps = (Array.isArray(serverData.employees) ? serverData.employees : []).map((e: any) => ({
          ...e,
          tel: e.tel ? String(e.tel).replace(/\D/g, '') : '',
        }));
        const deletedEmpSet = isEmpRecentlyUpdated
          ? new Set((db.deletedEmployeeIds || []).map((id) => id.toLowerCase()))
          : new Set<string>();
        const activeServerEmps = serverEmps.filter((e: any) => !deletedEmpSet.has(String(e.id).toLowerCase()));
        const serverEmpIds = new Set(activeServerEmps.map((e: any) => String(e.id).toLowerCase()));
        const mergedEmployees = isEmpRecentlyUpdated
          ? [
              ...activeServerEmps,
              ...(db.employees || []).filter(
                (e) => !serverEmpIds.has(e.id.toLowerCase()) && !deletedEmpSet.has(e.id.toLowerCase())
              ),
            ]
          : activeServerEmps;

        const serverUsers = sanitizeUsers(Array.isArray(serverData.users) ? serverData.users : []);
        const deletedUserSet = isUserRecentlyUpdated
          ? new Set((db.deletedUserIds || []).map((id) => id.toLowerCase()))
          : new Set<string>();
        const activeServerUsers = serverUsers.filter((u) => !deletedUserSet.has(u.id.toLowerCase()));
        const serverUserIds = new Set(activeServerUsers.map((u) => u.id.toLowerCase()));
        const mergedUsers = isUserRecentlyUpdated
          ? [
              ...activeServerUsers,
              ...(db.users || []).filter(
                (u) => !serverUserIds.has(u.id.toLowerCase()) && !deletedUserSet.has(u.id.toLowerCase())
              ),
            ]
          : activeServerUsers;

        // 3. Positions & Permissions
        const deletedPosIds = isPosRecentlyUpdated
          ? new Set((db.deletedPositionIds || []).map((id) => id.toUpperCase()))
          : new Set<string>();
        const serverPositions = (Array.isArray(serverData.positions) ? serverData.positions : []).filter(
          (p: Position) => p && p.id && (p.isSystem || !deletedPosIds.has(p.id.toUpperCase()))
        );
        const mergedPositions = (isPosRecentlyUpdated && db.positions && db.positions.length > 0)
          ? db.positions
          : (serverPositions.length > 0 ? serverPositions : db.positions);

        const activePosIds = new Set((mergedPositions || []).map((p: Position) => p.id));
        const rawMergedPermissions = (isPermRecentlyUpdated && db.permissions && db.permissions.length > 0)
          ? db.permissions
          : (Array.isArray(serverData.permissions) && serverData.permissions.length > 0 ? serverData.permissions : db.permissions);
        const mergedPermissions = (rawMergedPermissions || []).filter((pm: Permission) => activePosIds.has(pm.position_id));

        // 4. Trips & Remaining Seats (เก็บรักษารอบรถวันล่วงหน้า TRP_YYYYMMDD_XX และคำนวณที่นั่งว่างให้ตรงกับตั๋วจริงเสมอ)
        const rawServerTrips = Array.isArray(serverData.trips) ? serverData.trips : [];
        const serverTripIdSet = new Set(rawServerTrips.map((st: TripRound) => st.id));
        const preservedDynamicTrips = (db.trips || []).filter(
          (lt) => !serverTripIdSet.has(lt.id) && String(lt.id).startsWith('TRP_')
        );
        const activeBuses = Array.isArray(serverData.buses) && serverData.buses.length > 0 ? serverData.buses : db.buses;
        const bookedSeatsByTrip = new Map<string, number>();
        for (const vd of validDetails) {
          if (vd.status !== 'cancelled' && vd.trip_id) {
            bookedSeatsByTrip.set(vd.trip_id, (bookedSeatsByTrip.get(vd.trip_id) || 0) + (Number(vd.seats_count) || 1));
          }
        }

        const mergedTrips = [...rawServerTrips, ...preservedDynamicTrips].map((st: TripRound) => {
          let updatedTrip: TripRound = st;
          const recentUpdate = lastTripStatusUpdates[st.id];
          if (recentUpdate && (now - recentUpdate.timestamp < 30000)) {
            updatedTrip = {
              ...st,
              status: recentUpdate.status as any,
              ...(recentUpdate.current_stop_id ? { current_stop_id: recentUpdate.current_stop_id, current_stop_sequence: recentUpdate.current_stop_sequence } : {}),
            };
          } else {
            const localTrip = (db.trips || []).find((lt) => lt.id === st.id);
            if (localTrip && localTrip.status === 'in_progress' && st.status === 'scheduled') {
              updatedTrip = {
                ...st,
                status: 'in_progress' as const,
                current_stop_id: localTrip.current_stop_id || st.current_stop_id,
                current_stop_sequence: localTrip.current_stop_sequence || st.current_stop_sequence,
              };
            }
          }

          if (isBookingRecentlyUpdated || !serverTripIdSet.has(st.id)) {
            const busObj = (activeBuses || []).find((b: any) => b.id === updatedTrip.bus_id);
            const cap = busObj?.capacity ? Number(busObj.capacity) : (updatedTrip.bus_id === 'BUS03' || updatedTrip.bus_id === 'BUS04' ? 20 : updatedTrip.bus_id === 'BUS05' ? 15 : 9);
            const seatsTaken = bookedSeatsByTrip.get(updatedTrip.id) || 0;
            updatedTrip = {
              ...updatedTrip,
              remaining_seats: Math.max(0, Math.min(cap, cap - seatsTaken)),
            };
          }
          return updatedTrip;
        });

        const mergedRoutes = isRouteRecentlyUpdated && db.routes && db.routes.length > 0
          ? db.routes
          : (Array.isArray(serverData.routes) && serverData.routes.length > 0 ? serverData.routes : db.routes);

        const mergedStops = isRouteRecentlyUpdated && db.stops && db.stops.length > 0
          ? db.stops
          : (Array.isArray(serverData.stops) && serverData.stops.length > 0 ? serverData.stops : db.stops);

        const mergedRouteStops = isRouteRecentlyUpdated && db.routeStops && db.routeStops.length > 0
          ? db.routeStops
          : (Array.isArray(serverData.routeStops) && serverData.routeStops.length > 0 ? serverData.routeStops : db.routeStops);

        db = {
          ...db,
          ...serverData,
          users: mergedUsers,
          employees: mergedEmployees,
          positions: mergedPositions,
          trips: mergedTrips,
          permissions: mergedPermissions,
          routes: mergedRoutes,
          stops: mergedStops,
          routeStops: mergedRouteStops,
          bookings: validBookings,
          bookingDetails: validDetails,
          deletedEmployeeIds: isEmpRecentlyUpdated ? db.deletedEmployeeIds : [],
          deletedUserIds: isUserRecentlyUpdated ? db.deletedUserIds : [],
          deletedUsernames: isUserRecentlyUpdated ? db.deletedUsernames : [],
          deletedPositionIds: isPosRecentlyUpdated ? db.deletedPositionIds : [],
          deletedBookingIds: isBookingRecentlyUpdated ? db.deletedBookingIds : [],
          deletedDetailIds: isBookingRecentlyUpdated ? db.deletedDetailIds : [],
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
          window.dispatchEvent(
            new CustomEvent('mut_db_updated', {
              detail: { fromServer: true, timestamp: now },
            })
          );
        } catch {
          // ignore
        }
        return true;
      }
    }
  } catch {
    // offline
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      syncDatabase();
    }
  });
  window.addEventListener('mut_db_updated', (e: any) => {
    if (!e?.detail?.fromServer) {
      syncDatabase();
    }
  });

  // Real-time synchronization loop with SQL database
  pullDatabaseFromSql();
  setInterval(() => {
    pullDatabaseFromSql();
  }, 5000);

  window.addEventListener('focus', () => {
    pullDatabaseFromSql();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      pullDatabaseFromSql();
    }
  });
}

export function saveDatabase(newDb?: Partial<DatabaseState>, skipSqlPush = false): void {
  if (newDb) {
    db = { ...db, ...newDb };
  }
  if (db && db.employees && db.users) {
    const empUsers = new Set(db.employees.map((e) => e.username.trim().toLowerCase()));
    const empEmails = new Set(db.employees.map((e) => e.email.trim().toLowerCase()));
    db.users = db.users.filter(
      (u) =>
        !empUsers.has(u.username.trim().toLowerCase()) &&
        !empEmails.has(u.email.trim().toLowerCase())
    );
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    try {
      window.dispatchEvent(new CustomEvent('mut_db_updated', { detail: { timestamp: Date.now() } }));
    } catch {
      // ignore
    }
    if (!skipSqlPush) {
      syncStateToSql(db, true);
    }
  }
}

export function setUsers(users: User[], skipSqlPush = false): void {
  db.users = sanitizeUsers(users);
  saveDatabase(undefined, skipSqlPush);
}

export function setEmployees(employees: Employee[], skipSqlPush = false): void {
  db.employees = employees;
  saveDatabase(undefined, skipSqlPush);
}

export function resetDatabase(): void {
  const realToday = getTodayDateStr();
  const realTomorrow = getTomorrowDateStr();
  const freshTrips = INITIAL_TRIPS.map((t, idx) => ({
    ...t,
    service_date: idx < 17 ? realToday : realTomorrow,
  }));
  db = {
    users: INITIAL_USERS.map((u) => ({ ...u, tel: (u.tel || '').replace(/\D/g, '') })),
    employees: INITIAL_EMPLOYEES.map((e) => ({ ...e, tel: (e.tel || '').replace(/\D/g, '') })),
    positions: [...INITIAL_POSITIONS],
    departments: [...INITIAL_DEPARTMENTS],
    screens: [...INITIAL_SCREENS],
    permissions: [...INITIAL_PERMISSIONS],
    routes: [...INITIAL_ROUTES],
    stops: [...INITIAL_STOPS],
    routeStops: [...INITIAL_ROUTE_STOPS],
    buses: [...INITIAL_BUSES],
    trips: freshTrips,
    bookings: [...INITIAL_BOOKINGS],
    bookingDetails: [...INITIAL_BOOKING_DETAILS],
  };
  saveDatabase();
}

export function reloadDatabaseFromStorage(): DatabaseState {
  db = loadDatabase();
  return getDatabase();
}

export function syncAuthenticatedSession(session: AuthSession): void {
  if (!session) return;
  if (session.role === 'user' && session.user) {
    const idx = db.users.findIndex(
      (u) => u.id === session.user!.id || u.username.toLowerCase() === session.user!.username.toLowerCase()
    );
    if (idx === -1) {
      db.users.unshift(session.user);
    } else {
      db.users[idx] = { ...db.users[idx], ...session.user };
    }
    saveDatabase();
  } else if (session.employee) {
    const idx = db.employees.findIndex(
      (e) => e.id === session.employee!.id || e.username.toLowerCase() === session.employee!.username.toLowerCase()
    );
    if (idx === -1) {
      db.employees.unshift(session.employee);
    } else {
      db.employees[idx] = { ...db.employees[idx], ...session.employee };
    }
    saveDatabase();
  }
}

export function getDatabase(forceReload = false): DatabaseState {
  if (forceReload && typeof window !== 'undefined') {
    db = loadDatabase();
  } else {
    syncDatabase();
  }
  const empUsers = new Set(db.employees.map((e) => e.username.trim().toLowerCase()));
  const empEmails = new Set(db.employees.map((e) => e.email.trim().toLowerCase()));
  const cleanUsers = db.users.filter(
    (u) =>
      !empUsers.has(u.username.trim().toLowerCase()) &&
      !empEmails.has(u.email.trim().toLowerCase())
  );
  db.users = cleanUsers;

  return {
    ...db,
    users: [...cleanUsers],
    employees: [...db.employees],
    positions: [...db.positions],
    departments: [...db.departments],
    screens: [...db.screens],
    permissions: [...db.permissions],
    routes: [...db.routes],
    stops: [...db.stops],
    routeStops: [...db.routeStops],
    buses: [...db.buses],
    trips: [...db.trips],
    bookings: [...db.bookings],
    bookingDetails: [...db.bookingDetails],
  };
}

export function authenticate(
  role: LoginRole,
  username: string,
  pass: string
): { success: boolean; session?: AuthSession; message?: string } {
  syncDatabase();
  const trimmedUser = username.trim().toLowerCase();
  const trimmedPass = pass.trim();

  if (role === 'user') {
    // 1. ตรวจสอบในตารางผู้ใช้งานทั่วไป (db.users) ก่อน
    const foundUser = db.users.find(
      (u) =>
        u.username.trim().toLowerCase() === trimmedUser &&
        u.password.trim() === trimmedPass
    );

    if (foundUser) {
      return {
        success: true,
        session: {
          role: 'user',
          user: foundUser,
        },
      };
    }

    // 2. ถ้าไม่พบในตารางผู้ใช้ ให้ตรวจสอบในตารางพนักงาน (db.employees) ว่ามีสิทธิ์ SCR04 (ระบบการจองรถรับส่ง) หรือไม่ (Dynamic RBAC)
    const foundEmp = db.employees.find(
      (e) =>
        e.username.trim().toLowerCase() === trimmedUser &&
        e.password.trim() === trimmedPass
    );

    if (foundEmp) {
      const pos = db.positions.find((p) => p.id === foundEmp.position_id);
      const posName = pos?.name || foundEmp.position_id;
      const hasBookingPermission = canViewScreen(foundEmp.position_id, 'SCR04');

      if (hasBookingPermission) {
        // อนุญาตให้พนักงานที่ได้รับสิทธิ์ SCR04 เข้าใช้งานระบบการจองตั๋วในฐานะผู้โดยสารได้จริง
        const empUserEquivalent: User = {
          id: foundEmp.id,
          name: foundEmp.name,
          username: foundEmp.username,
          email: foundEmp.email,
          tel: foundEmp.tel,
          password: foundEmp.password,
          role: 'user',
        };

        // ตรวจสอบและลงทะเบียนเข้า db.users ชั่วคราวเพื่อให้ระบบจองตั๋วเชื่อมโยง FK ได้สมบูรณ์
        const existingIdx = db.users.findIndex((u) => u.id === foundEmp.id);
        if (existingIdx === -1) {
          db.users.push(empUserEquivalent);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
          } catch {}
        }

        return {
          success: true,
          session: {
            role: 'user',
            user: empUserEquivalent,
          },
        };
      } else {
        return {
          success: false,
          message: `ตำแหน่งงาน "${posName}" ยังไม่ได้รับสิทธิ์เข้าใช้งาน "ระบบการจองรถรับส่ง (SCR04)" ในระบบ Dynamic RBAC กรุณาให้ผู้ดูแลระบบเปิดสิทธิ์ก่อน หรือสลับเข้าสู่ระบบตามบทบาทงาน`,
        };
      }
    }

    if (db.users.length === 0) {
      return {
        success: false,
        message: 'ยังไม่มีข้อมูลผู้ใช้งานในระบบ กรุณากด "ลงทะเบียนสมาชิกใหม่" ด้านล่าง เพื่อสมัครคนแรก',
      };
    }
    return {
      success: false,
      message: 'Username หรือ รหัสผ่านของผู้ใช้งานไม่ถูกต้อง',
    };
  }

  if (role === 'driver') {
    const foundEmp = db.employees.find(
      (e) =>
        e.username.trim().toLowerCase() === trimmedUser &&
        e.password.trim() === trimmedPass
    );

    if (!foundEmp) {
      return {
        success: false,
        message: 'Username หรือ รหัสผ่านของพนักงานไม่ถูกต้อง',
      };
    }

    const pos = db.positions.find((p) => p.id === foundEmp.position_id) || {
      id: foundEmp.position_id,
      name: foundEmp.position_id === 'POS02' ? 'พนักงานขับรถ (Driver)' : `เจ้าหน้าที่ (${foundEmp.position_id})`,
    };

    // Dynamic RBAC: ตรวจสอบว่าตำแหน่งของพนักงานคนนี้ได้รับสิทธิ์ SCR05 (ระบบแดชบอร์ดคนขับรถ) หรือไม่
    const hasDriverPermission = canViewScreen(foundEmp.position_id, 'SCR05') || foundEmp.position_id === 'POS02';

    if (!hasDriverPermission) {
      return {
        success: false,
        message: `ตำแหน่ง "${pos.name}" ยังไม่ได้รับสิทธิ์เข้าใช้งาน "ระบบแดชบอร์ดคนขับรถ (SCR05)" ในระบบ Dynamic RBAC กรุณาเข้าสู่ระบบผ่านแท็บที่ได้รับสิทธิ์`,
      };
    }

    const dept = db.departments.find((d) => d.id === foundEmp.department_id) || {
      id: foundEmp.department_id,
      name: 'ฝ่ายบริการยานพาหนะและขนส่ง',
    };
    const perms = db.permissions.filter((p) => p.position_id === foundEmp.position_id);

    return {
      success: true,
      session: {
        role: 'driver',
        employee: foundEmp,
        position: pos,
        department: dept,
        permissions: perms,
      },
    };
  }

  if (role === 'admin') {
    const foundAdmin = db.employees.find(
      (e) =>
        e.username.trim().toLowerCase() === trimmedUser &&
        e.password.trim() === trimmedPass
    );

    if (!foundAdmin) {
      return {
        success: false,
        message: 'Username หรือ รหัสผ่านของเจ้าหน้าที่/ผู้ดูแลระบบไม่ถูกต้อง',
      };
    }

    const pos = db.positions.find((p) => p.id === foundAdmin.position_id) || {
      id: foundAdmin.position_id,
      name: foundAdmin.position_id === 'POS01' ? 'ผู้ดูแลระบบ (Admin)' : (foundAdmin.position_id === 'POS03' ? 'ผู้ช่วย (POS03)' : `เจ้าหน้าที่ (${foundAdmin.position_id})`),
    };

    // Dynamic RBAC: ตรวจสอบว่ามีสิทธิ์ในหน้าจอ Master ฝั่ง Admin หรือไม่ (SCR01, SCR02, SCR03 หรือเป็น POS01)
    const hasAdminPermission =
      foundAdmin.position_id === 'POS01' ||
      canViewScreen(foundAdmin.position_id, 'SCR01') ||
      canViewScreen(foundAdmin.position_id, 'SCR02') ||
      canViewScreen(foundAdmin.position_id, 'SCR03');

    if (!hasAdminPermission) {
      return {
        success: false,
        message: `ตำแหน่ง "${pos.name}" ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบจัดการข้อมูลส่วนกลาง (SCR01-SCR03) ในระบบ Dynamic RBAC กรุณาเข้าสู่ระบบผ่านแท็บตามสิทธิ์ที่ได้รับ`,
      };
    }

    const dept = db.departments.find((d) => d.id === foundAdmin.department_id) || {
      id: foundAdmin.department_id,
      name: 'ฝ่ายบริการยานพาหนะและขนส่ง',
    };
    const perms = db.permissions.filter((p) => p.position_id === foundAdmin.position_id);

    return {
      success: true,
      session: {
        role: 'admin',
        employee: foundAdmin,
        position: pos,
        department: dept,
        permissions: perms,
      },
    };
  }

  return { success: false, message: 'บทบาทไม่ถูกต้อง' };
}

export function findAccountByEmailOrUsername(
  role: LoginRole,
  query: string
): { found: boolean; email?: string; name?: string; username?: string; role: LoginRole; message?: string } {
  const q = query.trim().toLowerCase();

  if (role === 'user') {
    const user = db.users.find(
      (u) =>
        u.email.toLowerCase() === q ||
        u.username.toLowerCase() === q ||
        u.id.toLowerCase() === q
    );
    if (user) {
      return {
        found: true,
        email: user.email,
        name: user.name,
        username: user.username,
        role: 'user',
      };
    }
  } else if (role === 'driver') {
    const driver = db.employees.find(
      (e) =>
        (e.email.toLowerCase() === q ||
          e.username.toLowerCase() === q ||
          e.id.toLowerCase() === q) &&
        e.position_id === 'POS02'
    );
    if (driver) {
      return {
        found: true,
        email: driver.email,
        name: driver.name,
        username: driver.username,
        role: 'driver',
      };
    }
  } else if (role === 'admin') {
    const admin = db.employees.find(
      (e) =>
        (e.email.toLowerCase() === q ||
          e.username.toLowerCase() === q ||
          e.id.toLowerCase() === q) &&
        e.position_id === 'POS01'
    );
    if (admin) {
      return {
        found: true,
        email: admin.email,
        name: admin.name,
        username: admin.username,
        role: 'admin',
      };
    }
  }

  return {
    found: false,
    role,
    message: `ไม่พบข้อมูลบัญชี (${role === 'user' ? 'ผู้ใช้งาน' : role === 'driver' ? 'คนขับรถ' : 'แอดมิน'}) ที่ตรงกับ "${query}" ในฐานข้อมูล`,
  };
}

export function updatePassword(
  role: LoginRole,
  emailOrUsername: string,
  newPass: string
): { success: boolean; message: string } {
  syncDatabase();
  const q = emailOrUsername.trim().toLowerCase();

  if (role === 'user') {
    const userIdx = db.users.findIndex(
      (u) =>
        u.email.toLowerCase() === q ||
        u.username.toLowerCase() === q ||
        u.id.toLowerCase() === q
    );
    if (userIdx !== -1) {
      db.users[userIdx].password = newPass;
      saveDatabase();
      return {
        success: true,
        message: `รีเซ็ตรหัสผ่านของผู้ใช้งาน ${db.users[userIdx].username} (${db.users[userIdx].name}) สำเร็จแล้ว!`,
      };
    }
  } else {
    const targetPos = role === 'admin' ? 'POS01' : 'POS02';
    const empIdx = db.employees.findIndex(
      (e) =>
        (e.email.toLowerCase() === q ||
          e.username.toLowerCase() === q ||
          e.id.toLowerCase() === q) &&
        e.position_id === targetPos
    );
    if (empIdx !== -1) {
      db.employees[empIdx].password = newPass;
      saveDatabase();
      return {
        success: true,
        message: `รีเซ็ตรหัสผ่านของพนักงาน ${db.employees[empIdx].username} (${db.employees[empIdx].name}) สำเร็จแล้ว!`,
      };
    }
  }

  return { success: false, message: 'ไม่พบผู้ใช้ที่ต้องการเปลี่ยนรหัสผ่าน' };
}

export function checkUsernameAvailable(username: string): boolean {
  const clean = username.trim().toLowerCase();
  if (!clean) return false;
  const userExists = db.users.some((u) => u.username.toLowerCase() === clean);
  const empExists = db.employees.some((e) => e.username.toLowerCase() === clean);
  return !userExists && !empExists;
}

export function checkEmailAvailable(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  const userExists = db.users.some((u) => u.email.toLowerCase() === clean);
  const empExists = db.employees.some((e) => e.email.toLowerCase() === clean);
  return !userExists && !empExists;
}

export function checkUserIdAvailable(id: string): boolean {
  const clean = id.trim().toLowerCase();
  if (!clean) return false;
  return !db.users.some((u) => u.id.toLowerCase() === clean);
}

export function getNextUserId(): string {
  if (!db || !db.users || db.users.length === 0) {
    return 'user0001';
  }

  const numbers = db.users
    .map((u) => {
      const match = u.id.match(/^user(\d+)$/i);
      if (match) return parseInt(match[1], 10);
      const digits = u.id.replace(/\D/g, '');
      return digits ? parseInt(digits, 10) : 0;
    })
    .filter((n) => n > 0);

  const maxNum = numbers.length > 0 ? Math.max(...numbers) : db.users.length;
  const nextNum = maxNum + 1;
  return `user${String(nextNum).padStart(4, '0')}`;
}

export function registerNewUser(data: {
  username: string;
  password: string;
  name: string;
  email: string;
  tel?: string;
  id?: string;
}): { success: boolean; user?: User; message: string } {
  syncDatabase();
  const cleanUser = data.username.trim();
  const cleanEmail = data.email.trim();
  const cleanName = data.name.trim();
  const cleanTel = data.tel ? data.tel.trim() : '';

  if (!cleanUser || !data.password || !cleanName || !cleanEmail || !cleanTel) {
    return { success: false, message: 'กรุณากรอกข้อมูลให้ครบถ้วนทุกช่อง รวมถึงเบอร์โทรศัพท์' };
  }

  const telDigits = cleanTel.replace(/\D/g, '');
  if (telDigits.length !== 10) {
    return { success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' };
  }

  const existingIdx = db.users.findIndex(
    (u) =>
      u.username.toLowerCase() === cleanUser.toLowerCase() ||
      (data.id && u.id.toLowerCase() === data.id.trim().toLowerCase())
  );

  const assignedId = data.id?.trim().toLowerCase() || (existingIdx !== -1 ? db.users[existingIdx].id : getNextUserId());

  if (db.deletedUsernames) {
    db.deletedUsernames = db.deletedUsernames.filter((un) => un.toLowerCase() !== cleanUser.toLowerCase());
  }
  if (db.deletedUserIds) {
    db.deletedUserIds = db.deletedUserIds.filter((uid) => uid.toLowerCase() !== assignedId.toLowerCase());
  }

  const cleanPassword = data.password.trim();

  const newUser: User = {
    id: assignedId,
    name: cleanName,
    username: cleanUser,
    password: cleanPassword,
    email: cleanEmail.toLowerCase(),
    tel: telDigits,
    role: 'user',
  };

  if (existingIdx !== -1) {
    db.users[existingIdx] = { ...db.users[existingIdx], ...newUser };
  } else {
    db.users.push(newUser);
  }

  lastUserUpdateTime = Date.now();
  saveDatabase();

  return {
    success: true,
    user: newUser,
    message: `ลงทะเบียนผู้ใช้งานสำเร็จ! รหัสผู้ใช้งานคือ ${assignedId}`,
  };
}

export function registerNewEmployee(data: {
  name: string;
  tel: string;
  email: string;
  username: string;
  password: string;
  position_id: string;
  department_id: string;
  id?: string;
}): { success: boolean; employee?: Employee; message: string } {
  syncDatabase();
  const cleanUser = data.username.trim();
  const cleanEmail = data.email.trim();
  const cleanTel = data.tel ? data.tel.trim() : '';
  const telDigits = cleanTel.replace(/\D/g, '');

  if (!cleanUser || !data.password || !data.name.trim() || !cleanEmail || !cleanTel) {
    return { success: false, message: 'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน' };
  }

  if (telDigits.length !== 10) {
    return { success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' };
  }

  let maxEmpNum = 0;
  db.employees.forEach((e) => {
    const m = e.id.match(/^EMP(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > maxEmpNum) maxEmpNum = n;
    }
  });
  const newId = data.id || `EMP${String(maxEmpNum + 1).padStart(3, '0')}`;

  // Clear from deleted tracking
  if (db.deletedEmployeeIds) {
    db.deletedEmployeeIds = db.deletedEmployeeIds.filter((id) => id.toLowerCase() !== newId.toLowerCase());
  }
  if (db.deletedUsernames) {
    db.deletedUsernames = db.deletedUsernames.filter((u) => u.toLowerCase() !== cleanUser.toLowerCase());
  }

  // Remove duplicate/convert user if any exists in app_users
  db.users = db.users.filter(
    (u) => u.username.toLowerCase() !== cleanUser.toLowerCase() && u.email.toLowerCase() !== cleanEmail.toLowerCase()
  );

  const existingIdx = db.employees.findIndex(
    (e) => e.id.toLowerCase() === newId.toLowerCase() || e.username.toLowerCase() === cleanUser.toLowerCase()
  );

  const newEmp: Employee = {
    id: newId,
    name: data.name.trim(),
    tel: telDigits,
    email: cleanEmail.toLowerCase(),
    username: cleanUser,
    password: data.password,
    position_id: data.position_id,
    department_id: data.department_id,
  };

  if (existingIdx !== -1) {
    db.employees[existingIdx] = { ...db.employees[existingIdx], ...newEmp };
  } else {
    db.employees.push(newEmp);
  }

  lastEmployeeUpdateTime = Date.now();
  saveDatabase();

  return {
    success: true,
    employee: newEmp,
    message: 'ลงทะเบียนพนักงานสำเร็จเรียบร้อยแล้ว!',
  };
}

export function updateEmployee(
  empId: string,
  data: {
    name: string;
    tel: string;
    email: string;
    username: string;
    password?: string;
    position_id: string;
    department_id: string;
  }
): { success: boolean; employee?: Employee; message: string } {
  const empIdx = db.employees.findIndex((e) => e.id === empId);
  if (empIdx === -1) {
    return { success: false, message: `ไม่พบพนักงานรหัส ${empId} ในระบบ` };
  }

  const cleanUser = data.username.trim();
  const cleanEmail = data.email.trim();
  const cleanName = data.name.trim();
  const cleanTel = data.tel ? data.tel.trim() : '';

  if (!cleanUser || !cleanName || !cleanEmail || !cleanTel) {
    return { success: false, message: 'กรุณากรอกข้อมูล ชื่อ-นามสกุล, Username, Email และเบอร์โทรศัพท์ ให้ครบถ้วน' };
  }

  const telDigits = cleanTel.replace(/\D/g, '');
  if (telDigits.length !== 10) {
    return { success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' };
  }

  const dupEmpUser = db.employees.some(
    (e) => e.id !== empId && e.username.toLowerCase() === cleanUser.toLowerCase()
  );
  const dupAppUser = db.users.some(
    (u) => u.username.toLowerCase() === cleanUser.toLowerCase()
  );
  if (dupEmpUser || dupAppUser) {
    return { success: false, message: `Username "${cleanUser}" มีผู้ใช้งานแล้วในระบบ กรุณาใช้ชื่ออื่น` };
  }

  const dupEmpEmail = db.employees.some(
    (e) => e.id !== empId && e.email.toLowerCase() === cleanEmail.toLowerCase()
  );
  const dupAppEmail = db.users.some(
    (u) => u.email.toLowerCase() === cleanEmail.toLowerCase()
  );
  if (dupEmpEmail || dupAppEmail) {
    return { success: false, message: `อีเมล "${cleanEmail}" มีการลงทะเบียนในระบบแล้ว กรุณาใช้อีเมลอื่น` };
  }

  const currentEmp = db.employees[empIdx];
  const updatedEmp: Employee = {
    ...currentEmp,
    name: cleanName,
    tel: telDigits,
    email: cleanEmail.toLowerCase(),
    username: cleanUser,
    password: data.password && data.password.trim() ? data.password.trim() : currentEmp.password,
    position_id: data.position_id,
    department_id: data.department_id,
  };

  db.employees[empIdx] = updatedEmp;
  lastEmployeeUpdateTime = Date.now();
  saveDatabase();

  return {
    success: true,
    employee: updatedEmp,
    message: `บันทึกการแก้ไขข้อมูลพนักงาน "${updatedEmp.name}" (${updatedEmp.id}) เรียบร้อยแล้ว`,
  };
}

export function deleteEmployee(empId: string): { success: boolean; message: string } {
  const normId = empId.trim().toLowerCase();
  const empIdx = db.employees.findIndex((e) => e.id.toLowerCase() === normId);
  if (empIdx === -1) {
    return { success: false, message: `ไม่พบพนักงานรหัส ${empId} ในระบบ` };
  }
  const emp = db.employees[empIdx];

  const admins = db.employees.filter((e) => e.position_id === 'POS01');
  if (emp.position_id === 'POS01' && admins.length <= 1) {
    return { success: false, message: 'ไม่สามารถลบผู้ดูแลระบบคนสุดท้ายของระบบได้' };
  }

  const activeAssignedTrips = db.trips.filter((t) => t.employee_id.toLowerCase() === normId && t.status !== 'completed');
  if (activeAssignedTrips.length > 0) {
    const otherDriver = db.employees.find((e) => e.id.toLowerCase() !== normId && e.position_id === 'POS02');
    if (otherDriver) {
      activeAssignedTrips.forEach((t) => {
        t.employee_id = otherDriver.id;
      });
    }
  }

  db.employees.splice(empIdx, 1);

  if (!db.deletedEmployeeIds) db.deletedEmployeeIds = [];
  if (!db.deletedEmployeeIds.includes(normId)) db.deletedEmployeeIds.push(normId);

  lastEmployeeUpdateTime = Date.now();
  saveDatabase();

  return {
    success: true,
    message: `ลบข้อมูลพนักงาน "${emp.name}" (${empId}) ออกจากระบบเรียบร้อยแล้ว`,
  };
}

export function updateUser(
  userId: string,
  data: {
    name: string;
    username: string;
    email: string;
    password?: string;
    tel?: string;
  }
): { success: boolean; user?: User; message: string } {
  const userIdx = db.users.findIndex((u) => u.id === userId);
  if (userIdx === -1) {
    return { success: false, message: `ไม่พบผู้ใช้งานรหัส ${userId} ในระบบ` };
  }

  const cleanUser = data.username.trim();
  const cleanEmail = data.email.trim();
  const cleanName = data.name.trim();
  const cleanTel = data.tel ? data.tel.trim() : '';

  if (!cleanUser || !cleanName || !cleanEmail || !cleanTel) {
    return { success: false, message: 'กรุณากรอกข้อมูล ชื่อ-นามสกุล, Username, Email และเบอร์โทรศัพท์ ให้ครบถ้วน' };
  }

  const telDigits = cleanTel.replace(/\D/g, '');
  if (telDigits.length !== 10) {
    return { success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' };
  }

  const dupUser = db.users.some(
    (u) => u.id !== userId && u.username.toLowerCase() === cleanUser.toLowerCase()
  );
  const dupEmp = db.employees.some(
    (e) => e.username.toLowerCase() === cleanUser.toLowerCase()
  );
  if (dupUser || dupEmp) {
    return { success: false, message: `Username "${cleanUser}" มีผู้ใช้งานแล้วในระบบ กรุณาใช้ชื่ออื่น` };
  }

  const dupEmailUser = db.users.some(
    (u) => u.id !== userId && u.email.toLowerCase() === cleanEmail.toLowerCase()
  );
  const dupEmailEmp = db.employees.some(
    (e) => e.email.toLowerCase() === cleanEmail.toLowerCase()
  );
  if (dupEmailUser || dupEmailEmp) {
    return { success: false, message: `อีเมล "${cleanEmail}" มีการลงทะเบียนในระบบแล้ว กรุณาใช้อีเมลอื่น` };
  }

  const currentUser = db.users[userIdx];
  const updatedUser: User = {
    ...currentUser,
    name: cleanName,
    username: cleanUser,
    email: cleanEmail.toLowerCase(),
    password: data.password && data.password.trim() ? data.password.trim() : currentUser.password,
    tel: telDigits,
  };

  db.users[userIdx] = updatedUser;
  lastUserUpdateTime = Date.now();
  saveDatabase();

  return {
    success: true,
    user: updatedUser,
    message: `บันทึกการแก้ไขข้อมูลผู้ใช้งาน "${updatedUser.name}" (${updatedUser.id}) เรียบร้อยแล้ว`,
  };
}

export function deleteUser(userId: string): { success: boolean; message: string } {
  const normId = userId.trim().toLowerCase();
  const userIdx = db.users.findIndex((u) => u.id.toLowerCase() === normId);
  if (userIdx === -1) {
    return { success: false, message: `ไม่พบผู้ใช้งานรหัส ${userId} ในระบบ` };
  }
  const user = db.users[userIdx];

  if (!db.deletedUserIds) db.deletedUserIds = [];
  if (!db.deletedUserIds.includes(normId)) db.deletedUserIds.push(normId);
  if (!db.deletedUsernames) db.deletedUsernames = [];
  if (!db.deletedUsernames.includes(user.username.trim().toLowerCase())) {
    db.deletedUsernames.push(user.username.trim().toLowerCase());
  }

  db.users.splice(userIdx, 1);

  db.bookings = db.bookings.filter((b) => b.user_id.toLowerCase() !== normId);
  const remainingBookingIds = new Set(db.bookings.map((b) => b.id));
  db.bookingDetails = db.bookingDetails.filter((bd) => remainingBookingIds.has(bd.booking_id));

  lastUserUpdateTime = Date.now();
  lastBookingUpdateTime = Date.now();
  saveDatabase();

  return {
    success: true,
    message: `ลบข้อมูลผู้ใช้งาน "${user.name}" (${userId}) ออกจากระบบเรียบร้อยแล้ว`,
  };
}

export function convertUserToEmployee(
  userId: string,
  targetRole: 'driver' | 'admin',
  data?: {
    name?: string;
    username?: string;
    email?: string;
    password?: string;
    tel?: string;
    position_id?: string;
    department_id?: string;
  }
): { success: boolean; employee?: Employee; message: string } {
  const userIdx = db.users.findIndex((u) => u.id === userId);
  if (userIdx === -1) {
    return { success: false, message: `ไม่พบผู้ใช้งานรหัส ${userId} ในระบบ` };
  }
  const user = db.users[userIdx];

  const cleanName = (data?.name && data.name.trim()) ? data.name.trim() : user.name;
  const cleanUser = (data?.username && data.username.trim()) ? data.username.trim() : user.username;
  const cleanEmail = (data?.email && data.email.trim()) ? data.email.trim().toLowerCase() : user.email.toLowerCase();
  const cleanPass = (data?.password && data.password.trim()) ? data.password.trim() : user.password;
  const rawTel = (data?.tel && data.tel.trim()) ? data.tel.trim() : (user.tel || '0810000000');
  const cleanTel = rawTel.replace(/\D/g, '') || '0810000000';

  const dupUser = db.users.some(
    (u) => u.id !== userId && u.username.toLowerCase() === cleanUser.toLowerCase()
  );
  if (dupUser) {
    return { success: false, message: `Username "${cleanUser}" มีผู้ใช้งานแล้วในระบบ กรุณาใช้ชื่ออื่น` };
  }

  let position_id = data?.position_id;
  if (!position_id) {
    if (targetRole === 'admin') {
      const pos = db.positions.find((p) => p.name.includes('ผู้ดูแลระบบ') || p.id === 'POS01');
      position_id = pos?.id || 'POS01';
    } else {
      const pos = db.positions.find((p) => p.name.includes('พนักงานขับรถ') || p.id === 'POS02');
      position_id = pos?.id || 'POS02';
    }
  }

  let department_id = data?.department_id;
  if (!department_id) {
    if (targetRole === 'admin') {
      department_id = 'DEP01';
    } else {
      department_id = 'DEP02';
    }
  }

  const existingEmpIdx = db.employees.findIndex(
    (e) =>
      e.username.toLowerCase() === cleanUser.toLowerCase() ||
      e.email.toLowerCase() === cleanEmail.toLowerCase()
  );

  let newEmp: Employee;
  if (existingEmpIdx !== -1) {
    db.employees[existingEmpIdx] = {
      ...db.employees[existingEmpIdx],
      name: cleanName,
      tel: cleanTel,
      email: cleanEmail,
      username: cleanUser,
      password: cleanPass,
      position_id,
      department_id,
    };
    newEmp = db.employees[existingEmpIdx];
  } else {
    let maxNum = 0;
    db.employees.forEach((e) => {
      const match = e.id.match(/^EMP(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    });
    const newEmpId = `EMP${String(maxNum + 1).padStart(3, '0')}`;

    newEmp = {
      id: newEmpId,
      name: cleanName,
      tel: cleanTel,
      email: cleanEmail,
      username: cleanUser,
      password: cleanPass,
      position_id,
      department_id,
    };
    db.employees.push(newEmp);
  }

  // Remove from deletedEmployeeIds if present so they are active again
  if (db.deletedEmployeeIds) {
    db.deletedEmployeeIds = db.deletedEmployeeIds.filter(
      (id) => id.toLowerCase() !== newEmp.id.toLowerCase()
    );
  }

  db.users = db.users.filter(
    (u) =>
      u.id.toLowerCase() !== userId.toLowerCase() &&
      u.username.toLowerCase() !== cleanUser.toLowerCase() &&
      u.email.toLowerCase() !== cleanEmail.toLowerCase()
  );

  lastEmployeeUpdateTime = Date.now();
  lastUserUpdateTime = Date.now();
  saveDatabase();

  const roleName = targetRole === 'admin' ? 'ผู้ดูแลระบบ (Admin)' : 'พนักงานขับรถ (Driver)';
  return {
    success: true,
    employee: newEmp,
    message: `เปลี่ยนสถานะคุณ "${newEmp.name}" จากผู้ใช้งานทั่วไป เป็น "${roleName}" สำเร็จเรียบร้อยแล้ว (รหัสพนักงานใหม่: ${newEmp.id})`,
  };
}

export function convertEmployeeToUser(
  empId: string,
  data?: {
    name?: string;
    username?: string;
    email?: string;
    password?: string;
    tel?: string;
  }
): { success: boolean; user?: User; message: string } {
  const empIdx = db.employees.findIndex((e) => e.id.toLowerCase() === empId.toLowerCase());
  if (empIdx === -1) {
    return { success: false, message: `ไม่พบพนักงานรหัส ${empId} ในระบบ` };
  }
  const emp = db.employees[empIdx];

  const admins = db.employees.filter((e) => e.position_id === 'POS01');
  if (emp.position_id === 'POS01' && admins.length <= 1) {
    return { success: false, message: 'ไม่สามารถเปลี่ยนสถานะผู้ดูแลระบบคนสุดท้ายของระบบเป็นผู้ใช้งานทั่วไปได้' };
  }

  const activeAssignedTrips = db.trips.filter((t) => t.employee_id.toLowerCase() === empId.toLowerCase() && t.status !== 'completed');
  if (activeAssignedTrips.length > 0) {
    const otherDriver = db.employees.find((e) => e.id.toLowerCase() !== empId.toLowerCase() && e.position_id === 'POS02');
    if (otherDriver) {
      activeAssignedTrips.forEach((t) => {
        t.employee_id = otherDriver.id;
      });
    }
  }

  const cleanName = (data?.name && data.name.trim()) ? data.name.trim() : emp.name;
  const cleanUser = (data?.username && data.username.trim()) ? data.username.trim() : emp.username;
  const cleanEmail = (data?.email && data.email.trim()) ? data.email.trim().toLowerCase() : emp.email.toLowerCase();
  const cleanPass = (data?.password && data.password.trim()) ? data.password.trim() : emp.password;
  const rawTel = (data?.tel && data.tel.trim()) ? data.tel.trim() : emp.tel;
  const cleanTel = (rawTel || '').replace(/\D/g, '');

  // Check if user already exists in db.users (by username or email)
  const existingUserIdx = db.users.findIndex(
    (u) =>
      u.username.toLowerCase() === cleanUser.toLowerCase() ||
      (cleanEmail && u.email.toLowerCase() === cleanEmail.toLowerCase())
  );

  let finalUser: User;
  if (existingUserIdx !== -1) {
    db.users[existingUserIdx] = {
      ...db.users[existingUserIdx],
      name: cleanName,
      username: cleanUser,
      password: cleanPass,
      email: cleanEmail,
      tel: cleanTel || db.users[existingUserIdx].tel,
      role: 'user',
    };
    finalUser = db.users[existingUserIdx];
  } else {
    let maxNum = 0;
    db.users.forEach((u) => {
      const match = u.id.match(/^user(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    });
    const newUserId = `user${String(maxNum + 1).padStart(4, '0')}`;
    finalUser = {
      id: newUserId,
      name: cleanName,
      username: cleanUser,
      password: cleanPass,
      email: cleanEmail,
      tel: cleanTel || undefined,
      role: 'user',
    };
    db.users.push(finalUser);
  }

  // Remove from employees list
  db.employees.splice(empIdx, 1);

  if (!db.deletedEmployeeIds) {
    db.deletedEmployeeIds = [];
  }
  const cleanEmpIdLower = empId.toLowerCase();
  if (!db.deletedEmployeeIds.includes(cleanEmpIdLower)) {
    db.deletedEmployeeIds.push(cleanEmpIdLower);
  }

  lastEmployeeUpdateTime = Date.now();
  lastUserUpdateTime = Date.now();
  saveDatabase();

  return {
    success: true,
    user: finalUser,
    message: `เปลี่ยนสถานะคุณ "${finalUser.name}" เป็น "ผู้ใช้งานทั่วไป (User)" เรียบร้อยแล้ว (รหัสผู้ใช้: ${finalUser.id})`,
  };
}

export function getUserBookingCount(userId: string): number {
  return db.bookings.filter((b) => b.user_id === userId).length;
}

export function getEmployeeTripCount(empId: string): number {
  return db.trips.filter((t) => t.employee_id === empId).length;
}

export function updatePermission(
  positionId: string,
  screenCode: string,
  can_view: boolean,
  can_edit: boolean
): { success: boolean; message: string; permission?: Permission } {
  if (positionId === 'POS01' && (screenCode === 'SCR02' || screenCode === 'SCR03')) {
    if (!can_view || !can_edit) {
      return {
        success: false,
        message: `ความปลอดภัยระบบ: ไม่สามารถปิดสิทธิ์หน้าจอหลัก (${screenCode}) ของผู้ดูแลระบบ (Admin) ได้ เพื่อป้องกันการล็อกตัวเองออกจากระบบ`,
      };
    }
  }

  let finalView = can_view;
  let finalEdit = can_edit;

  if (finalEdit) {
    finalView = true;
  }
  if (!finalView) {
    finalEdit = false;
  }

  lastPermissionUpdateTime = Date.now();

  const permIdx = db.permissions.findIndex(
    (p) => p.position_id === positionId && p.screen_code === screenCode
  );

  const updatedPerm: Permission = {
    position_id: positionId,
    screen_code: screenCode,
    can_view: finalView,
    can_edit: finalEdit,
  };

  if (permIdx !== -1) {
    db.permissions[permIdx] = updatedPerm;
  } else {
    db.permissions.push(updatedPerm);
  }

  saveDatabase();

  // Send update directly to SQL API
  if (typeof window !== 'undefined') {
    fetch('/api/permissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        position_id: positionId,
        pos_id: positionId,
        posId: positionId,
        screen_code: screenCode,
        scr_code: screenCode,
        screenCode: screenCode,
        can_view: finalView,
        canView: finalView,
        can_edit: finalEdit,
        canEdit: finalEdit,
      }),
    }).catch((err) => {
      console.warn('API /api/permissions sync error:', err);
    });
  }

  const pos = db.positions.find((p) => p.id === positionId);
  const scr = db.screens.find((s) => s.code === screenCode);

  return {
    success: true,
    message: `อัปเดตสิทธิ์หน้าจอ ${scr?.name || screenCode} สำหรับบทบาท ${pos?.name || positionId} เรียบร้อยแล้ว`,
    permission: updatedPerm,
  };
}

export function batchUpdatePermissions(
  positionId: string,
  newPermissions: { screen_code: string; can_view: boolean; can_edit: boolean }[]
): { success: boolean; message: string } {
  const pos = db.positions.find((p) => p.id === positionId);
  lastPermissionUpdateTime = Date.now();

  newPermissions.forEach((item) => {
    let finalView = item.can_view;
    let finalEdit = item.can_edit;

    if (positionId === 'POS01' && (item.screen_code === 'SCR02' || item.screen_code === 'SCR03')) {
      finalView = true;
      finalEdit = true;
    } else {
      if (finalEdit) finalView = true;
      if (!finalView) finalEdit = false;
    }

    const idx = db.permissions.findIndex(
      (p) => p.position_id === positionId && p.screen_code === item.screen_code
    );

    const updated: Permission = {
      position_id: positionId,
      screen_code: item.screen_code,
      can_view: finalView,
      can_edit: finalEdit,
    };

    if (idx !== -1) {
      db.permissions[idx] = updated;
    } else {
      db.permissions.push(updated);
    }
  });

  saveDatabase();

  if (typeof window !== 'undefined') {
    fetch('/api/permissions/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        position_id: positionId,
        permissions: newPermissions.map((p) => ({
          screen_code: p.screen_code,
          can_view: p.can_view,
          can_edit: p.can_edit,
        })),
      }),
    }).catch(() => {});
  }

  return {
    success: true,
    message: `บันทึกนโยบายสิทธิ์แบบ Dynamic RBAC ของตำแหน่ง "${pos?.name || positionId}" เรียบร้อยแล้ว`,
  };
}

export function applyRolePreset(
  positionId: string,
  preset: 'full' | 'view_only' | 'none' | 'dispatcher' | 'driver'
): { success: boolean; message: string } {
  const pos = db.positions.find((p) => p.id === positionId);
  if (!pos) {
    return { success: false, message: `ไม่พบบทบาทรหัส ${positionId}` };
  }

  lastPermissionUpdateTime = Date.now();
  const updatedList: { screen_code: string; can_view: boolean; can_edit: boolean }[] = [];

  db.screens.forEach((screen) => {
    let canView = false;
    let canEdit = false;

    if (preset === 'full') {
      canView = true;
      canEdit = true;
    } else if (preset === 'view_only') {
      canView = true;
      canEdit = false;
    } else if (preset === 'none') {
      canView = false;
      canEdit = false;
    } else if (preset === 'dispatcher') {
      if (screen.code === 'SCR01') {
        canView = true;
        canEdit = false;
      } else if (['SCR03', 'SCR04', 'SCR06'].includes(screen.code)) {
        canView = true;
        canEdit = true;
      } else if (screen.code === 'SCR05') {
        canView = true;
        canEdit = false;
      }
    } else if (preset === 'driver') {
      if (screen.code === 'SCR03' || screen.code === 'SCR06') {
        canView = true;
        canEdit = false;
      } else if (screen.code === 'SCR05') {
        canView = true;
        canEdit = true;
      }
    }

    if (positionId === 'POS01' && (screen.code === 'SCR02' || screen.code === 'SCR03')) {
      canView = true;
      canEdit = true;
    }

    const idx = db.permissions.findIndex(
      (p) => p.position_id === positionId && p.screen_code === screen.code
    );

    const record: Permission = {
      position_id: positionId,
      screen_code: screen.code,
      can_view: canView,
      can_edit: canEdit,
    };

    if (idx !== -1) {
      db.permissions[idx] = record;
    } else {
      db.permissions.push(record);
    }

    updatedList.push({
      screen_code: screen.code,
      can_view: canView,
      can_edit: canEdit,
    });
  });

  saveDatabase();

  if (typeof window !== 'undefined') {
    fetch('/api/permissions/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        position_id: positionId,
        permissions: updatedList,
      }),
    }).catch(() => {});
  }

  const presetNames = {
    full: 'สิทธิ์เต็มขั้น (Full Access - ดูและแก้ไขทั้งหมด)',
    view_only: 'สิทธิ์ดูอย่างเดียว (Read Only)',
    none: 'ระงับสิทธิ์ทั้งหมด (No Access)',
    dispatcher: 'ชุดสิทธิ์เจ้าหน้าที่จัดการเดินรถ (Dispatcher)',
    driver: 'ชุดสิทธิ์พนักงานขับรถ (Driver)',
  };

  return {
    success: true,
    message: `ปรับใช้เทมเพลตสิทธิ์ "${presetNames[preset]}" สำหรับตำแหน่ง ${pos.name} เรียบร้อยแล้ว`,
  };
}

export function canViewScreen(positionId: string, screenCode: string): boolean {
  if (positionId === 'POS01' && (screenCode === 'SCR03' || screenCode === 'SCR02')) {
    return true;
  }
  const perm = db.permissions.find((p) => p.position_id === positionId && p.screen_code === screenCode);
  if (!perm) {
    const init = INITIAL_PERMISSIONS.find((ip) => ip.position_id === positionId && ip.screen_code === screenCode);
    return Boolean(init ? init.can_view : false);
  }
  return Boolean(perm.can_view);
}

export function canEditScreen(positionId: string, screenCode: string): boolean {
  if (positionId === 'POS01' && (screenCode === 'SCR03' || screenCode === 'SCR02')) {
    return true;
  }
  const perm = db.permissions.find((p) => p.position_id === positionId && p.screen_code === screenCode);
  if (!perm) {
    const init = INITIAL_PERMISSIONS.find((ip) => ip.position_id === positionId && ip.screen_code === screenCode);
    return Boolean(init ? init.can_edit : false);
  }
  return Boolean(perm.can_edit);
}

export function addRole(
  name: string,
  description?: string,
  cloneFromPositionId?: string
): { success: boolean; position?: Position; message: string } {
  const cleanName = name.trim();
  if (!cleanName) {
    return { success: false, message: 'กรุณาระบุชื่อบทบาท/ตำแหน่งงาน' };
  }

  if (db.positions.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())) {
    return { success: false, message: `มีตำแหน่งงาน "${cleanName}" อยู่แล้วในระบบ` };
  }

  const numbers = db.positions
    .map((p) => {
      const match = p.id.match(/^POS(\d+)$/i);
      return match ? parseInt(match[1], 10) : 0;
    })
    .filter((n) => n > 0);

  const maxNum = numbers.length > 0 ? Math.max(...numbers) : db.positions.length;
  const newId = `POS${String(maxNum + 1).padStart(2, '0')}`;

  const newPosition: Position = {
    id: newId,
    name: cleanName,
    description: description?.trim() || `ตำแหน่งงาน ${cleanName}`,
    isSystem: false,
  };

  lastPositionUpdateTime = Date.now();
  lastPermissionUpdateTime = Date.now();

  if (db.deletedPositionIds) {
    db.deletedPositionIds = db.deletedPositionIds.filter((id) => id.toUpperCase() !== newId.toUpperCase());
  }

  db.positions.push(newPosition);

  const createdPerms: { screen_code: string; can_view: boolean; can_edit: boolean }[] = [];
  db.screens.forEach((screen) => {
    let canView = false;
    let canEdit = false;

    if (cloneFromPositionId) {
      const sourcePerm = db.permissions.find(
        (p) => p.position_id === cloneFromPositionId && p.screen_code === screen.code
      );
      if (sourcePerm) {
        canView = sourcePerm.can_view;
        canEdit = sourcePerm.can_edit;
      }
    }

    const permRow: Permission = {
      position_id: newId,
      screen_code: screen.code,
      can_view: canView,
      can_edit: canEdit,
    };
    const existingIdx = db.permissions.findIndex((p) => p.position_id === newId && p.screen_code === screen.code);
    if (existingIdx !== -1) {
      db.permissions[existingIdx] = permRow;
    } else {
      db.permissions.push(permRow);
    }
    createdPerms.push({ screen_code: screen.code, can_view: canView, can_edit: canEdit });
  });

  saveDatabase();
  syncStateToSql(db, true);

  if (typeof window !== 'undefined') {
    fetch('/api/positions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: newPosition.id,
        name: newPosition.name,
        description: newPosition.description,
        isSystem: false,
      }),
    })
      .then(() =>
        fetch('/api/permissions/batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ position_id: newPosition.id, permissions: createdPerms }),
        })
      )
      .catch(() => {});
  }

  return {
    success: true,
    position: newPosition,
    message: `สร้างบทบาทใหม่ "${newPosition.name}" (${newPosition.id}) ในระบบ Dynamic RBAC เรียบร้อยแล้ว`,
  };
}

export function updateRole(
  id: string,
  name: string,
  description?: string
): { success: boolean; position?: Position; message: string } {
  const posIdx = db.positions.findIndex((p) => p.id === id);
  if (posIdx === -1) {
    return { success: false, message: `ไม่พบบทบาทรหัส ${id}` };
  }

  const cleanName = name.trim();
  if (!cleanName) {
    return { success: false, message: 'กรุณาระบุชื่อบทบาท/ตำแหน่งงาน' };
  }

  const dupName = db.positions.some(
    (p) => p.id !== id && p.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (dupName) {
    return { success: false, message: `มีตำแหน่งงาน "${cleanName}" อยู่แล้วในระบบ` };
  }

  const current = db.positions[posIdx];
  const updated: Position = {
    ...current,
    name: cleanName,
    description: description !== undefined ? description.trim() : current.description,
  };

  lastPositionUpdateTime = Date.now();
  db.positions[posIdx] = updated;
  saveDatabase();
  syncStateToSql(db, true);

  if (typeof window !== 'undefined') {
    fetch(`/api/positions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: updated.name,
        description: updated.description || '',
      }),
    }).catch(() => {});
  }

  return {
    success: true,
    position: updated,
    message: `แก้ไขข้อมูลตำแหน่ง "${updated.name}" (${id}) เรียบร้อยแล้ว`,
  };
}

export function deleteRole(id: string): { success: boolean; message: string } {
  const posIdx = db.positions.findIndex((p) => p.id === id);
  if (posIdx === -1) {
    return { success: false, message: `ไม่พบบทบาทรหัส ${id}` };
  }

  const pos = db.positions[posIdx];

  if (pos.isSystem || ['POS01', 'POS02'].includes(id)) {
    return {
      success: false,
      message: `ไม่สามารถลบตำแหน่งระบบหลัก "${pos.name}" (${id}) ได้ เพื่อรักษาเสถียรภาพของระบบ`,
    };
  }

  const assignedEmployees = db.employees.filter((e) => e.position_id === id);
  if (assignedEmployees.length > 0) {
    return {
      success: false,
      message: `ไม่สามารถลบได้เนื่องจากมีพนักงาน ${assignedEmployees.length} คนยังคงดำรงตำแหน่งนี้ (เช่น ${assignedEmployees[0].name}) กรุณาย้ายตำแหน่งพนักงานก่อนลบ`,
    };
  }

  lastPositionUpdateTime = Date.now();
  lastPermissionUpdateTime = Date.now();

  if (!db.deletedPositionIds) db.deletedPositionIds = [];
  if (!db.deletedPositionIds.some((d) => d.toUpperCase() === id.toUpperCase())) {
    db.deletedPositionIds.push(id.toUpperCase());
  }

  db.positions.splice(posIdx, 1);
  db.permissions = db.permissions.filter((p) => p.position_id !== id);

  saveDatabase();
  syncStateToSql(db, true);

  if (typeof window !== 'undefined') {
    fetch(`/api/positions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }).catch(() => {});
  }

  return {
    success: true,
    message: `ลบบทบาท "${pos.name}" (${id}) ออกจากระบบ Dynamic RBAC เรียบร้อยแล้ว`,
  };
}

export function resetPermissionsToDefault(): { success: boolean; message: string } {
  lastPositionUpdateTime = Date.now();
  lastPermissionUpdateTime = Date.now();
  db.deletedPositionIds = [];

  INITIAL_POSITIONS.forEach((initPos) => {
    const idx = db.positions.findIndex((p) => p.id === initPos.id);
    if (idx === -1) {
      db.positions.push({ ...initPos });
    }
  });

  db.permissions = [...INITIAL_PERMISSIONS];

  db.positions.forEach((pos) => {
    db.screens.forEach((screen) => {
      const exists = db.permissions.some(
        (p) => p.position_id === pos.id && p.screen_code === screen.code
      );
      if (!exists) {
        db.permissions.push({
          position_id: pos.id,
          screen_code: screen.code,
          can_view: false,
          can_edit: false,
        });
      }
    });
  });

  saveDatabase();
  syncStateToSql(db, true);

  if (typeof window !== 'undefined') {
    db.positions.forEach((pos) => {
      fetch('/api/positions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: pos.id,
          name: pos.name,
          description: pos.description || '',
          isSystem: Boolean(pos.isSystem),
        }),
      }).catch(() => {});

      const posPerms = db.permissions
        .filter((p) => p.position_id === pos.id)
        .map((p) => ({
          screen_code: p.screen_code,
          can_view: p.can_view,
          can_edit: p.can_edit,
        }));
      fetch('/api/permissions/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ position_id: pos.id, permissions: posPerms }),
      }).catch(() => {});
    });
  }

  return {
    success: true,
    message: 'รีเซ็ตสิทธิ์ Dynamic RBAC กลับเป็นค่าเริ่มต้นของระบบเรียบร้อยแล้ว',
  };
}

export function hasPermission(
  positionId: string,
  screenCode: string,
  action: 'view' | 'edit' = 'view'
): boolean {
  const perm = db.permissions.find(
    (p) => p.position_id === positionId && p.screen_code === screenCode
  );
  if (!perm) return false;
  return action === 'edit' ? perm.can_edit : perm.can_view;
}

// ==========================================
// Route Management Functions (SCR07)
// ==========================================

export function calculateRouteTotalTime(routeId: string): number {
  const stops = (db.routeStops || [])
    .filter((rs) => rs.route_id === routeId)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  let total = 0;
  stops.forEach((s, idx) => {
    if (idx === 0) {
      s.time_from_prev = 0;
    } else {
      total += Number(s.time_from_prev) || 0;
    }
  });

  const rIdx = db.routes.findIndex((r) => r.id === routeId);
  if (rIdx !== -1) {
    db.routes[rIdx].total_time = total;
  }
  return total;
}

export function createRoute(
  name: string,
  startingStopId = 'STP01'
): { success: boolean; route?: BusRoute; message: string } {
  syncDatabase();
  const cleanName = name.trim();
  if (!cleanName) {
    return { success: false, message: 'กรุณาระบุชื่อเส้นทางเดินรถ' };
  }

  let maxNum = 0;
  db.routes.forEach((r) => {
    const match = r.id.match(/^RT(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
  });
  const newRouteId = `RT${String(maxNum + 1).padStart(2, '0')}`;

  const newRoute: BusRoute = {
    id: newRouteId,
    name: cleanName,
    total_time: 0,
    code: newRouteId,
    status: 'active',
  };

  db.routes.push(newRoute);

  let maxRsNum = 0;
  db.routeStops.forEach((rs) => {
    const m = rs.id.match(/^RS(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > maxRsNum) maxRsNum = n;
    }
  });
  const newRsId = `RS${String(maxRsNum + 1).padStart(2, '0')}`;

  const initialRs: RouteStop = {
    id: newRsId,
    route_id: newRouteId,
    stop_id: startingStopId,
    sequence_order: 1,
    time_from_prev: 0,
    status: 'active',
  };
  db.routeStops.push(initialRs);

  calculateRouteTotalTime(newRouteId);
  lastRouteUpdateTime = Date.now();
  saveDatabase(undefined, true);
  syncStateToSql(db, true);

  return {
    success: true,
    route: newRoute,
    message: `สร้างเส้นทางเดินรถ "${cleanName}" (${newRouteId}) เรียบร้อยแล้ว`,
  };
}

export function updateRoute(
  routeId: string,
  name: string
): { success: boolean; route?: BusRoute; message: string } {
  syncDatabase();
  const cleanName = name.trim();
  if (!cleanName) {
    return { success: false, message: 'กรุณาระบุชื่อเส้นทางเดินรถ' };
  }

  const rIdx = db.routes.findIndex((r) => r.id === routeId);
  if (rIdx === -1) {
    return { success: false, message: `ไม่พบเส้นทางรหัส ${routeId}` };
  }

  db.routes[rIdx].name = cleanName;
  lastRouteUpdateTime = Date.now();
  saveDatabase(undefined, true);
  syncStateToSql(db, true);

  return {
    success: true,
    route: db.routes[rIdx],
    message: `บันทึกการแก้ไขชื่อเส้นทาง ${routeId} เรียบร้อยแล้ว`,
  };
}

export function deleteRoute(routeId: string): { success: boolean; message: string } {
  syncDatabase();
  const rIdx = db.routes.findIndex((r) => r.id === routeId);
  if (rIdx === -1) {
    return { success: false, message: `ไม่พบเส้นทางรหัส ${routeId}` };
  }

  const routeName = db.routes[rIdx].name;

  db.routeStops = db.routeStops.filter((rs) => rs.route_id !== routeId);

  const affectedTripIds = new Set(db.trips.filter((t) => t.route_id === routeId).map((t) => t.id));
  db.trips = db.trips.filter((t) => t.route_id !== routeId);

  db.bookingDetails = db.bookingDetails.filter((bd) => !affectedTripIds.has(bd.trip_id));
  const remainingDetailBIds = new Set(db.bookingDetails.map((bd) => bd.booking_id));
  db.bookings = db.bookings.filter((b) => remainingDetailBIds.has(b.id));

  db.routes.splice(rIdx, 1);

  lastRouteUpdateTime = Date.now();
  saveDatabase(undefined, true);
  syncStateToSql(db, true);

  return {
    success: true,
    message: `ลบเส้นทางเดินรถ "${routeName}" (${routeId}) ออกจากระบบเรียบร้อยแล้ว`,
  };
}

export function addStopToRoute(
  routeId: string,
  stopId: string,
  timeFromPrev = 5
): { success: boolean; routeStop?: RouteStop; message: string } {
  syncDatabase();
  const route = db.routes.find((r) => r.id === routeId);
  if (!route) {
    return { success: false, message: `ไม่พบเส้นทางรหัส ${routeId}` };
  }

  const existingStops = db.routeStops
    .filter((rs) => rs.route_id === routeId)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  const nextSeq = existingStops.length + 1;
  const isFirst = nextSeq === 1;

  let maxRsNum = 0;
  db.routeStops.forEach((rs) => {
    const m = rs.id.match(/^RS(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > maxRsNum) maxRsNum = n;
    }
  });
  const newRsId = `RS${String(maxRsNum + 1).padStart(2, '0')}`;

  const newRs: RouteStop = {
    id: newRsId,
    route_id: routeId,
    stop_id: stopId,
    sequence_order: nextSeq,
    time_from_prev: isFirst ? 0 : Math.max(1, timeFromPrev),
    status: 'active',
  };

  db.routeStops.push(newRs);
  calculateRouteTotalTime(routeId);
  lastRouteUpdateTime = Date.now();
  saveDatabase(undefined, true);
  syncStateToSql(db, true);

  const stopObj = db.stops.find((s) => s.id === stopId);
  return {
    success: true,
    routeStop: newRs,
    message: `เพิ่มจุดจอด "${stopObj?.name || stopId}" ในเส้นทางเรียบร้อยแล้ว`,
  };
}

export function removeStopFromRoute(routeStopId: string): { success: boolean; message: string } {
  syncDatabase();
  const rsIdx = db.routeStops.findIndex((rs) => rs.id === routeStopId);
  if (rsIdx === -1) {
    return { success: false, message: 'ไม่พบจุดจอดที่ต้องการลบ' };
  }

  const target = db.routeStops[rsIdx];
  const routeId = target.route_id;

  db.routeStops.splice(rsIdx, 1);

  const remaining = db.routeStops
    .filter((rs) => rs.route_id === routeId)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  remaining.forEach((rs, index) => {
    rs.sequence_order = index + 1;
    if (index === 0) {
      rs.time_from_prev = 0;
    }
  });

  calculateRouteTotalTime(routeId);
  lastRouteUpdateTime = Date.now();
  saveDatabase(undefined, true);
  syncStateToSql(db, true);

  return {
    success: true,
    message: 'นำจุดจอดออกจากเส้นทางและจัดลำดับเวลาใหม่เรียบร้อยแล้ว',
  };
}

export function updateRouteStopTime(
  routeStopId: string,
  timeFromPrev: number
): { success: boolean; message: string } {
  syncDatabase();
  const rs = db.routeStops.find((item) => item.id === routeStopId);
  if (!rs) {
    return { success: false, message: 'ไม่พบจุดจอด' };
  }

  if (rs.sequence_order === 1) {
    rs.time_from_prev = 0;
  } else {
    rs.time_from_prev = Math.max(0, timeFromPrev);
  }

  calculateRouteTotalTime(rs.route_id);
  lastRouteUpdateTime = Date.now();
  saveDatabase(undefined, true);
  syncStateToSql(db, true);

  return {
    success: true,
    message: 'อัปเดตเวลาเดินทางเรียบร้อยแล้ว',
  };
}

export function reorderRouteStops(
  routeId: string,
  routeStopId: string,
  direction: 'up' | 'down'
): { success: boolean; message: string } {
  syncDatabase();
  const stops = db.routeStops
    .filter((rs) => rs.route_id === routeId)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  const curIdx = stops.findIndex((rs) => rs.id === routeStopId);
  if (curIdx === -1) {
    return { success: false, message: 'ไม่พบจุดจอดในเส้นทาง' };
  }

  const targetIdx = direction === 'up' ? curIdx - 1 : curIdx + 1;
  if (targetIdx < 0 || targetIdx >= stops.length) {
    return { success: false, message: 'ไม่สามารถเปลี่ยนลำดับได้' };
  }

  const temp = stops[curIdx];
  stops[curIdx] = stops[targetIdx];
  stops[targetIdx] = temp;

  stops.forEach((rs, index) => {
    rs.sequence_order = index + 1;
    if (index === 0) {
      rs.time_from_prev = 0;
    }
  });

  calculateRouteTotalTime(routeId);
  lastRouteUpdateTime = Date.now();
  saveDatabase(undefined, true);
  syncStateToSql(db, true);

  return {
    success: true,
    message: 'สลับลำดับจุดจอดเรียบร้อยแล้ว',
  };
}

export function addNewStopMaster(
  name: string,
  locationDesc?: string
): { success: boolean; stop?: Stop; message: string } {
  syncDatabase();
  const cleanName = name.trim();
  if (!cleanName) {
    return { success: false, message: 'กรุณาระบุชื่อจุดจอด' };
  }

  const existing = db.stops.find((s) => s.name.toLowerCase() === cleanName.toLowerCase());
  if (existing) {
    return { success: true, stop: existing, message: `จุดจอด "${cleanName}" มีอยู่ในระบบแล้ว` };
  }

  let maxNum = 0;
  db.stops.forEach((s) => {
    const m = s.id.match(/^STP(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  const newStopId = `STP${String(maxNum + 1).padStart(2, '0')}`;

  const newStop: Stop = {
    id: newStopId,
    name: cleanName,
  };

  db.stops.push(newStop);
  lastRouteUpdateTime = Date.now();
  saveDatabase(undefined, true);
  syncStateToSql(db, true);

  return {
    success: true,
    stop: newStop,
    message: `สร้างจุดจอดใหม่ "${cleanName}" (${newStopId}) เรียบร้อยแล้ว`,
  };
}

export interface TripWithDetails extends TripRound {
  route: BusRoute;
  bus: Bus;
  driver: Employee;
  stops: (RouteStop & { stopName: string; cumulativeMinutes: number })[];
}

export interface BookingWithDetails extends BookingDetail {
  bookingCode: string;
  trip: TripWithDetails;
  boardingStopName: string;
  dropoffStopName: string;
  userName: string;
  userEmail: string;
  isPassedStop?: boolean;
  boardingArrivalTime?: string;
  boardingStopSequence?: number;
  transferStopName?: string;
  companionBooking?: BookingWithDetails;
}

export function getTimeDiffInMinutes(time1: string, time2: string): number {
  const [h1, m1] = time1.split(':').map(Number);
  const [h2, m2] = time2.split(':').map(Number);
  return (h2 * 60 + m2) - (h1 * 60 + m1);
}

export function getStopCumulativeMinutes(routeId: string, targetStopId: string): number {
  const routeStops = db.routeStops
    .filter((rs) => rs.route_id === routeId)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  let cumulative = 0;
  for (const rs of routeStops) {
    cumulative += rs.time_from_prev;
    if (rs.stop_id === targetStopId) {
      return cumulative;
    }
  }
  return cumulative;
}

export function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  const [hStr, mStr] = timeStr.split(':');
  const totalMin = parseInt(hStr, 10) * 60 + parseInt(mStr, 10) + minutesToAdd;
  const newH = Math.floor(totalMin / 60) % 24;
  const newM = totalMin % 60;
  return `${newH.toString().padStart(2, '0')}:${newM.toString().padStart(2, '0')}`;
}

/**
 * มาตรฐานรอบรถประจำวันทั้ง 3 เส้นทาง รวม 17 รอบต่อวัน
 * ใช้สำหรับรับประกันว่าไม่ว่าจะถึงวันถัดไปหรือเลือกวันใดๆ รอบรถจะยังคงอยู่ครบทุกรอบเสมอ
 */
export const STANDARD_DAILY_SCHEDULE: Omit<TripRound, 'id' | 'service_date' | 'remaining_seats'>[] = [
  // ==================== เส้นทางที่ 1 (RT01) ====================
  {
    departure_time: '09:30',
    status: 'scheduled',
    assigned_bus: 'สย 2591 รถตู้ 9 ที่นั่ง',
    route_id: 'RT01',
    bus_id: 'BUS01',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },
  {
    departure_time: '11:00',
    status: 'scheduled',
    assigned_bus: 'สย 2591 รถตู้ 9 ที่นั่ง',
    route_id: 'RT01',
    bus_id: 'BUS01',
    employee_id: 'EMP002',
  },
  {
    departure_time: '13:00',
    status: 'scheduled',
    assigned_bus: 'บก 1130 รถบัส 20 ที่นั่ง',
    route_id: 'RT01',
    bus_id: 'BUS03',
    employee_id: 'EMP002',
  },
  {
    departure_time: '15:00',
    status: 'scheduled',
    assigned_bus: 'บก 1130 รถบัส 20 ที่นั่ง',
    route_id: 'RT01',
    bus_id: 'BUS03',
    employee_id: 'EMP002',
  },
  {
    departure_time: '17:00',
    status: 'scheduled',
    assigned_bus: 'บก 1130 รถบัส 20 ที่นั่ง',
    route_id: 'RT01',
    bus_id: 'BUS03',
    employee_id: 'EMP002',
  },

  // ==================== เส้นทางที่ 2 (RT02) ====================
  {
    departure_time: '08:30',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },
  {
    departure_time: '10:00',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003',
  },
  {
    departure_time: '12:30',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003',
  },
  {
    departure_time: '14:30',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003',
  },
  {
    departure_time: '16:30',
    status: 'scheduled',
    assigned_bus: 'กข 4455 รถบัส 20 ที่นั่ง',
    route_id: 'RT02',
    bus_id: 'BUS04',
    employee_id: 'EMP003',
  },
  {
    departure_time: '18:00',
    status: 'scheduled',
    assigned_bus: 'สย 2599 รถตู้ 9 ที่นั่ง',
    route_id: 'RT02',
    bus_id: 'BUS02',
    employee_id: 'EMP003',
  },

  // ==================== เส้นทางที่ 3 (RT03) ====================
  {
    departure_time: '08:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002', // นายวิชัย ใจซื่อ
  },
  {
    departure_time: '10:30',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002',
  },
  {
    departure_time: '12:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP003', // นายสมเกียรติ มั่นคง
  },
  {
    departure_time: '14:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002',
  },
  {
    departure_time: '16:00',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP003',
  },
  {
    departure_time: '17:30',
    status: 'scheduled',
    assigned_bus: 'นม 8899 รถมินิบัส 15 ที่นั่ง',
    route_id: 'RT03',
    bus_id: 'BUS05',
    employee_id: 'EMP002',
  },
];

/**
 * รับประกันว่าในวันที่กำหนด จะมีรอบรถครบทั้ง 17 รอบเสมอ ไม่สูญหายเมื่อถึงวันถัดไป
 */
export function ensureTripsForDate(targetDate: string): TripRound[] {
  if (!targetDate) return [];
  syncDatabase();

  const existingForDate = (db.trips || []).filter((t) => t.service_date === targetDate);
  if (existingForDate.length >= 17) {
    return existingForDate;
  }

  let modified = false;
  const cleanDateStr = targetDate.replace(/[^0-9]/g, '');

  STANDARD_DAILY_SCHEDULE.forEach((template, index) => {
    const exists = existingForDate.some(
      (t) => t.route_id === template.route_id && t.departure_time === template.departure_time
    );
    if (!exists) {
      const bus = (db.buses || INITIAL_BUSES).find((b) => b.id === template.bus_id);
      const capacity = bus ? bus.capacity : 9;
      const tripId = `TRP_${cleanDateStr}_${(index + 1).toString().padStart(2, '0')}`;

      const activeBooked = (db.bookingDetails || []).filter(
        (d) => d.trip_id === tripId && d.status !== 'cancelled'
      );
      const seatsTaken = activeBooked.reduce((sum, d) => sum + (d.seats_count || 1), 0);

      const newTrip: TripRound = {
        id: tripId,
        departure_time: template.departure_time,
        status: 'scheduled',
        assigned_bus: template.assigned_bus,
        service_date: targetDate,
        remaining_seats: Math.max(0, capacity - seatsTaken),
        route_id: template.route_id,
        bus_id: template.bus_id,
        employee_id: template.employee_id,
      };
      db.trips.push(newTrip);
      modified = true;
    }
  });

  if (modified) {
    saveDatabase(undefined, true);
  }

  return db.trips.filter((t) => t.service_date === targetDate);
}

export function getTripsWithDetails(serviceDate?: string, routeId?: string): TripWithDetails[] {
  syncDatabase();
  const currentToday = getTodayDateStr();
  const currentTomorrow = getTomorrowDateStr();

  // รับประกันว่ารอบรถของวันนี้ วันพรุ่งนี้ และวันที่เลือก จะมีครบทุกรอบในระบบเสมอ
  ensureTripsForDate(currentToday);
  ensureTripsForDate(currentTomorrow);
  if (serviceDate && serviceDate !== currentToday && serviceDate !== currentTomorrow) {
    ensureTripsForDate(serviceDate);
  }

  let filtered = [...db.trips];
  if (serviceDate) {
    filtered = filtered.filter((t) => t.service_date === serviceDate);
  }
  if (routeId) {
    filtered = filtered.filter((t) => t.route_id === routeId);
  }

  filtered.sort((a, b) => a.departure_time.localeCompare(b.departure_time));

  return filtered.map((t) => {
    const route = db.routes.find((r) => r.id === t.route_id) || {
      id: t.route_id,
      name: 'เส้นทางเดินรถ',
      total_time: 0,
    };
    const bus = db.buses.find((b) => b.id === t.bus_id) || {
      id: t.bus_id,
      license_plate: 'มุท-0000',
      bus_type: 'รถตู้',
      capacity: 9,
    };
    const driver = db.employees.find((e) => e.id === t.employee_id) || {
      id: t.employee_id,
      name: 'พนักงานขับรถ',
      tel: '-',
      email: '-',
      username: '-',
      password: '-',
      position_id: 'POS02',
      department_id: 'DEP02',
    };

    const routeStops = db.routeStops
      .filter((rs) => rs.route_id === t.route_id)
      .sort((a, b) => a.sequence_order - b.sequence_order);

    let cumulative = 0;
    const stopsWithInfo = routeStops.map((rs) => {
      cumulative += rs.time_from_prev;
      const stopObj = db.stops.find((s) => s.id === rs.stop_id);
      return {
        ...rs,
        stopName: stopObj ? stopObj.name : `จุดจอด ${rs.stop_id}`,
        cumulativeMinutes: cumulative,
      };
    });

    return {
      ...t,
      route,
      bus,
      driver,
      stops: stopsWithInfo,
    };
  });
}

export function checkLeadTimeRule(
  serviceDate: string,
  departureTime: string,
  boardingCumulativeMinutes: number,
  simulatedCurrentTime?: string
): { valid: boolean; minutesUntilArrival: number; arrivalTimeStr: string } {
  const arrivalTimeStr = addMinutesToTime(departureTime, boardingCumulativeMinutes);
  const now = simulatedCurrentTime ? new Date(simulatedCurrentTime) : new Date();
  const tripDateTime = new Date(`${serviceDate}T${arrivalTimeStr}:00`);

  const diffMs = tripDateTime.getTime() - now.getTime();
  const minutesUntilArrival = Math.floor(diffMs / 60000);

  const currentToday = getTodayDateStr();
  const isFutureDay = serviceDate > currentToday;
  const valid = isFutureDay || minutesUntilArrival >= 20;

  return {
    valid,
    minutesUntilArrival,
    arrivalTimeStr,
  };
}

function resolvePassengerProfile(userId: string): { id: string; name: string; email: string; tel: string } {
  const usr = db.users.find((u) => u.id === userId);
  if (usr) {
    return { id: usr.id, name: usr.name, email: usr.email || '', tel: usr.tel || '' };
  }
  const emp = db.employees.find((e) => e.id === userId);
  if (emp) {
    return { id: emp.id, name: emp.name, email: emp.email || '', tel: emp.tel || '' };
  }
  return { id: userId, name: 'ผู้โดยสาร', email: '', tel: '' };
}

function parseTimeStrToMinutes(timeStr: string): number {
  const [h, m] = (timeStr || '00:00').split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
}

export function getUserBookedSeatsOnTrip(userId: string, tripId: string): number {
  if (!userId || !tripId) return 0;
  syncDatabase();
  const normUser = userId.trim().toLowerCase();
  const userBookingIds = new Set(
    db.bookings.filter((b) => String(b.user_id || '').trim().toLowerCase() === normUser).map((b) => b.id)
  );
  return db.bookingDetails
    .filter((d) => userBookingIds.has(d.booking_id) && d.trip_id === tripId && d.status !== 'cancelled')
    .reduce((sum, d) => sum + (Number(d.seats_count) || 1), 0);
}

export function findOverlappingUserBooking(
  userId: string,
  serviceDate: string,
  boardingTimeStr: string,
  dropoffTimeStr: string,
  excludeTripIds: string[] = []
): { overlapped: boolean; conflictTripId?: string; conflictWindow?: string } {
  if (!userId || !serviceDate) return { overlapped: false };
  const startMin = parseTimeStrToMinutes(boardingTimeStr);
  const endMin = parseTimeStrToMinutes(dropoffTimeStr);
  const excludeSet = new Set(excludeTripIds);
  const normUser = userId.trim().toLowerCase();

  const userBookingIds = new Set(
    db.bookings.filter((b) => String(b.user_id || '').trim().toLowerCase() === normUser).map((b) => b.id)
  );

  for (const d of db.bookingDetails) {
    if (!userBookingIds.has(d.booking_id)) continue;
    if (d.status === 'cancelled' || d.status === 'no_show') continue;
    if (excludeSet.has(d.trip_id)) continue;

    const existingTrip = db.trips.find((t) => t.id === d.trip_id);
    if (!existingTrip || existingTrip.service_date !== serviceDate) continue;
    if (existingTrip.status === 'completed' || existingTrip.status === 'cancelled') continue;

    const rStops = db.routeStops
      .filter((rs) => rs.route_id === existingTrip.route_id)
      .sort((a, b) => a.sequence_order - b.sequence_order);

    let bCum = 0;
    let dCum = 0;
    let foundB = false;
    let foundD = false;
    let running = 0;
    for (const rs of rStops) {
      running += rs.time_from_prev;
      if (!foundB && rs.stop_id === d.boarding_stop_id) {
        bCum = running;
        foundB = true;
      } else if (foundB && !foundD && rs.stop_id === d.dropoff_stop_id) {
        dCum = running;
        foundD = true;
        break;
      }
    }
    if (!foundB || !foundD) continue;

    const exStartStr = addMinutesToTime(existingTrip.departure_time, bCum);
    const exEndStr = addMinutesToTime(existingTrip.departure_time, dCum);
    const exStart = parseTimeStrToMinutes(exStartStr);
    const exEnd = parseTimeStrToMinutes(exEndStr);

    if (startMin < exEnd && exStart < endMin) {
      return {
        overlapped: true,
        conflictTripId: existingTrip.id,
        conflictWindow: `${exStartStr} - ${exEndStr} น.`,
      };
    }
  }

  return { overlapped: false };
}

export function createBooking(params: {
  userId: string;
  tripId: string;
  boardingStopId: string;
  dropoffStopId: string;
  seatsCount: number;
  skipSqlPush?: boolean;
}): { success: boolean; message: string; bookingDetail?: BookingWithDetails } {
  syncDatabase();
  const { userId, tripId, boardingStopId, dropoffStopId, seatsCount } = params;

  // เงื่อนไขที่ 1: ตรวจสอบผู้ใช้งาน
  if (!userId || !userId.trim()) {
    return { success: false, message: 'ไม่พบข้อมูลบัญชีผู้ใช้งาน กรุณาเข้าสู่ระบบใหม่อีกครั้ง' };
  }

  // เงื่อนไขที่ 2: จำนวนที่นั่งต้องเป็นจำนวนเต็ม 1 - 4 ที่นั่งต่อครั้ง
  if (!Number.isInteger(seatsCount) || seatsCount < 1 || seatsCount > 4) {
    return {
      success: false,
      message: 'ผู้ใช้บริการสามารถเลือกจำนวนที่นั่งได้เป็นจำนวนเต็ม 1 - 4 ที่นั่งต่อครั้งเท่านั้น',
    };
  }

  // เงื่อนไขที่ 3: ตรวจสอบรอบรถ วันเดินทาง และสถานะรอบรถ
  const tripIdx = db.trips.findIndex((t) => t.id === tripId);
  if (tripIdx === -1) {
    return { success: false, message: 'ไม่พบข้อมูลรอบรถที่เลือกในระบบ' };
  }
  const trip = db.trips[tripIdx];
  const todayStr = getTodayDateStr();

  if (trip.service_date < todayStr) {
    return {
      success: false,
      message: 'ไม่สามารถจองรอบรถย้อนหลังได้ กรุณาเลือกวันเดินทางปัจจุบันหรือล่วงหน้า',
    };
  }
  if (trip.status === 'completed') {
    return {
      success: false,
      message: 'ไม่สามารถจองได้: รอบรถนี้ได้เดินทางถึงปลายทางและปิดงานเรียบร้อยแล้ว',
    };
  }
  if (trip.status === 'cancelled') {
    return {
      success: false,
      message: 'ไม่สามารถจองได้: รอบรถนี้ถูกยกเลิกการให้บริการ',
    };
  }

  // เงื่อนไขที่ 4: จุดขึ้นรถและจุดลงรถต้องไม่ซ้ำกัน และเรียงตามลำดับเส้นทางเดินรถ
  if (!boardingStopId || !dropoffStopId || boardingStopId === dropoffStopId) {
    return {
      success: false,
      message: 'จุดจอดขึ้นรถและจุดจอดลงรถต้องไม่เป็นจุดเดียวกัน',
    };
  }

  const routeStops = db.routeStops
    .filter((rs) => rs.route_id === trip.route_id)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  const boardingIdx = routeStops.findIndex((rs) => rs.stop_id === boardingStopId);
  const dropoffIdx = routeStops.findIndex((rs) => rs.stop_id === dropoffStopId);

  if (boardingIdx === -1 || dropoffIdx === -1) {
    return { success: false, message: 'จุดจอดที่เลือกไม่อยู่ในเส้นทางเดินรถของรอบนี้' };
  }
  if (boardingIdx >= dropoffIdx) {
    return {
      success: false,
      message: 'จุดจอดขึ้นรถต้องอยู่ก่อนจุดจอดลงรถตามลำดับเส้นทางเดินรถ',
    };
  }

  // เงื่อนไขที่ 5: หากรอบรถกำลังวิ่งอยู่ (in_progress) ต้องยังไม่วิ่งเลยป้ายขึ้นรถที่เลือก
  const boardingRouteStop = routeStops[boardingIdx];
  if (
    trip.status === 'in_progress' &&
    trip.current_stop_sequence !== undefined &&
    trip.current_stop_sequence > boardingRouteStop.sequence_order
  ) {
    return {
      success: false,
      message: 'ไม่สามารถจองได้: รถในรอบนี้ได้วิ่งผ่านจุดจอดขึ้นรถที่คุณเลือกไปแล้ว',
    };
  }

  // เงื่อนไขที่ 6: กฎการจองล่วงหน้าอย่างน้อย 20 นาทีก่อนรถถึงจุดจอดขึ้นรถ (Lead-Time Rule)
  let cumMinutes = 0;
  for (let i = 0; i <= boardingIdx; i++) {
    cumMinutes += routeStops[i].time_from_prev;
  }
  let dropoffCumMinutes = 0;
  for (let i = 0; i <= dropoffIdx; i++) {
    dropoffCumMinutes += routeStops[i].time_from_prev;
  }

  const leadTimeCheck = checkLeadTimeRule(trip.service_date, trip.departure_time, cumMinutes);
  if (!leadTimeCheck.valid) {
    return {
      success: false,
      message: `ไม่สามารถจองได้: ต้องทำการจองก่อนเวลาที่รถจะถึงจุดจอดอย่างน้อย 20 นาที (รถจะถึงป้ายเวลา ${leadTimeCheck.arrivalTimeStr} น.)`,
    };
  }

  // เงื่อนไขที่ 7: ตรวจสอบจำนวนที่นั่งว่างคงเหลือในรอบรถ
  if (trip.remaining_seats < seatsCount) {
    return {
      success: false,
      message: `ที่นั่งว่างไม่เพียงพอ (คงเหลือว่าง ${trip.remaining_seats} ที่นั่ง แต่เลือกจอง ${seatsCount} ที่นั่ง)`,
    };
  }

  // เงื่อนไขที่ 8: ตรวจสอบโควตาสะสมต่อผู้ใช้งานในรอบรถเดียวกัน (สูงสุดไม่เกิน 4 ที่นั่ง/คน/รอบ)
  const alreadyBookedSeats = getUserBookedSeatsOnTrip(userId, tripId);
  if (alreadyBookedSeats + seatsCount > 4) {
    const remainingQuota = Math.max(0, 4 - alreadyBookedSeats);
    return {
      success: false,
      message:
        remainingQuota === 0
          ? `ไม่สามารถจองเพิ่มได้: คุณได้จองรอบรถ ${tripId} ครบโควตาสูงสุด 4 ที่นั่งแล้ว`
          : `เกินโควตาที่กำหนด: คุณจองรอบรถ ${tripId} ไปแล้ว ${alreadyBookedSeats} ที่นั่ง สามารถจองเพิ่มได้อีกไม่เกิน ${remainingQuota} ที่นั่ง (จำกัดสูงสุด 4 ที่นั่ง/คน/รอบ)`,
    };
  }

  // เงื่อนไขที่ 9: ป้องกันการจองซ้อนทับเวลาเดินทางกับรอบรถอื่นในวันเดียวกัน
  const boardingArrivalStr = addMinutesToTime(trip.departure_time, cumMinutes);
  const dropoffArrivalStr = addMinutesToTime(trip.departure_time, dropoffCumMinutes);
  const overlapCheck = findOverlappingUserBooking(
    userId,
    trip.service_date,
    boardingArrivalStr,
    dropoffArrivalStr,
    [tripId]
  );
  if (overlapCheck.overlapped) {
    return {
      success: false,
      message: `ไม่สามารถจองซ้อนเวลาเดินทางได้: คุณมีตั๋วรอบ ${overlapCheck.conflictTripId} ในช่วงเวลา ${overlapCheck.conflictWindow} ของวันเดียวกันอยู่แล้ว`,
    };
  }

  const nowStr = getCurrentDateTimeStr();
  const bookingCode = `MUT-BKG-${Date.now().toString().slice(-6)}`;
  const bookingId = `BKG-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  const detailId = `BKD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  const qrCode = `MUT-TCK-${trip.id}-${userId.slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`;

  const newBooking: Booking = {
    id: bookingId,
    booking_code: bookingCode,
    user_id: userId,
    created_at: nowStr,
  };

  const newDetail: BookingDetail = {
    id: detailId,
    booking_id: bookingId,
    trip_id: tripId,
    boarding_stop_id: boardingStopId,
    dropoff_stop_id: dropoffStopId,
    status: 'confirmed',
    qr_code: qrCode,
    booking_datetime: nowStr,
    seats_count: seatsCount,
  };

  db.trips[tripIdx].remaining_seats -= seatsCount;
  db.bookings.push(newBooking);
  db.bookingDetails.push(newDetail);
  lastBookingUpdateTime = Date.now();
  saveDatabase(undefined, Boolean(params.skipSqlPush));

  const passenger = resolvePassengerProfile(userId);
  const fullTrips = getTripsWithDetails();
  const tripDetail = fullTrips.find((t) => t.id === tripId)!;
  const bStop = db.stops.find((s) => s.id === boardingStopId)?.name || boardingStopId;
  const dStop = db.stops.find((s) => s.id === dropoffStopId)?.name || dropoffStopId;

  return {
    success: true,
    message: `จองที่นั่งสำเร็จจำนวน ${seatsCount} ที่นั่ง! ออกตั๋วโดยสารสำหรับ Check-in เรียบร้อยแล้ว`,
    bookingDetail: {
      ...newDetail,
      bookingCode,
      trip: tripDetail,
      boardingStopName: bStop,
      dropoffStopName: dStop,
      userName: passenger.name,
      userEmail: passenger.email,
    },
  };
}

/**
 * ค้นหาเส้นทางและรอบรถ ทั้งแบบเส้นทางตรง และแบบต่อรถ/เปลี่ยนสาย (Connecting Route)
 */
export function findConnectingRoutes(params: {
  originStopId: string;
  destinationStopId: string;
  serviceDate: string;
  currentTimeStr?: string;
}): {
  directRoutes: ConnectingRouteOption[];
  connectingRoutes: ConnectingRouteOption[];
} {
  syncDatabase();
  const { originStopId, destinationStopId, serviceDate, currentTimeStr } = params;

  if (!originStopId || !destinationStopId || originStopId === destinationStopId) {
    return { directRoutes: [], connectingRoutes: [] };
  }

  const originStop = db.stops.find((s) => s.id === originStopId);
  const destinationStop = db.stops.find((s) => s.id === destinationStopId);
  if (!originStop || !destinationStop) {
    return { directRoutes: [], connectingRoutes: [] };
  }

  const allTrips = getTripsWithDetails(serviceDate);
  const today = getTodayDateStr();
  const isToday = serviceDate === today;

  const directRoutes: ConnectingRouteOption[] = [];
  const connectingRoutes: ConnectingRouteOption[] = [];

  // 1. ค้นหาเส้นทางตรง (Direct Routes)
  for (const trip of allTrips) {
    const routeStops = trip.stops;
    for (let i = 0; i < routeStops.length; i++) {
      if (routeStops[i].stop_id !== originStopId) continue;
      for (let j = i + 1; j < routeStops.length; j++) {
        if (routeStops[j].stop_id !== destinationStopId) continue;

        const depTime = addMinutesToTime(trip.departure_time, routeStops[i].cumulativeMinutes);
        const arrTime = addMinutesToTime(trip.departure_time, routeStops[j].cumulativeMinutes);
        const duration = getTimeDiffInMinutes(depTime, arrTime);

        // ถ้าเป็นวันนี้ ตรวจสอบว่ารอบนี้เลยเวลาออกเดินทางแล้วหรือไม่
        if (isToday && isTripDeparted(trip.service_date, depTime, currentTimeStr)) {
          continue;
        }

        const leadTime = checkLeadTimeRule(trip.service_date, trip.departure_time, routeStops[i].cumulativeMinutes);

        directRoutes.push({
          id: `DIR-${trip.id}-${routeStops[i].sequence_order}-${routeStops[j].sequence_order}`,
          type: 'direct',
          originStopId,
          originStopName: originStop.name,
          destinationStopId,
          destinationStopName: destinationStop.name,
          serviceDate,
          legs: [
            {
              tripId: trip.id,
              routeId: trip.route_id,
              routeName: trip.route.name,
              departureTime: depTime,
              arrivalTime: arrTime,
              boardingStopId: originStopId,
              boardingStopName: originStop.name,
              dropoffStopId: destinationStopId,
              dropoffStopName: destinationStop.name,
              durationMinutes: duration,
              remainingSeats: trip.remaining_seats,
              busInfo: `${trip.bus.license_plate} (${trip.bus.bus_type})`,
              driverName: trip.driver.name,
            },
          ],
          departureTime: depTime,
          arrivalTime: arrTime,
          totalDurationMinutes: duration,
          availableSeats: trip.remaining_seats,
          isValidLeadTime: leadTime.valid,
        });
      }
    }
  }

  // 2. ค้นหาเส้นทางแบบเปลี่ยนสาย / ต่อรถ (Connecting Multi-Leg Routes: Leg 1 -> Transfer Stop -> Leg 2)
  for (const transferStop of db.stops) {
    if (transferStop.id === originStopId || transferStop.id === destinationStopId) {
      continue;
    }

    // หา Leg 1 (originStopId -> transferStop.id)
    const leg1Candidates: {
      trip: TripWithDetails;
      depTime: string;
      arrTime: string;
      duration: number;
      leadValid: boolean;
      boardingStopOrder: number;
      dropoffStopOrder: number;
    }[] = [];

    for (const trip of allTrips) {
      if (trip.remaining_seats <= 0) continue;
      const stops = trip.stops;
      for (let i = 0; i < stops.length; i++) {
        if (stops[i].stop_id !== originStopId) continue;
        for (let j = i + 1; j < stops.length; j++) {
          if (stops[j].stop_id !== transferStop.id) continue;

          const depTime = addMinutesToTime(trip.departure_time, stops[i].cumulativeMinutes);
          const arrTime = addMinutesToTime(trip.departure_time, stops[j].cumulativeMinutes);
          const duration = getTimeDiffInMinutes(depTime, arrTime);

          if (isToday && isTripDeparted(trip.service_date, depTime, currentTimeStr)) {
            continue;
          }

          const lead = checkLeadTimeRule(trip.service_date, trip.departure_time, stops[i].cumulativeMinutes);

          leg1Candidates.push({
            trip,
            depTime,
            arrTime,
            duration,
            leadValid: lead.valid,
            boardingStopOrder: stops[i].sequence_order,
            dropoffStopOrder: stops[j].sequence_order,
          });
        }
      }
    }

    // หา Leg 2 (transferStop.id -> destinationStopId)
    const leg2Candidates: {
      trip: TripWithDetails;
      depTime: string;
      arrTime: string;
      duration: number;
      leadValid: boolean;
      boardingStopOrder: number;
      dropoffStopOrder: number;
    }[] = [];

    for (const trip of allTrips) {
      if (trip.remaining_seats <= 0) continue;
      const stops = trip.stops;
      for (let i = 0; i < stops.length; i++) {
        if (stops[i].stop_id !== transferStop.id) continue;
        for (let j = i + 1; j < stops.length; j++) {
          if (stops[j].stop_id !== destinationStopId) continue;

          const depTime = addMinutesToTime(trip.departure_time, stops[i].cumulativeMinutes);
          const arrTime = addMinutesToTime(trip.departure_time, stops[j].cumulativeMinutes);
          const duration = getTimeDiffInMinutes(depTime, arrTime);

          if (isToday && isTripDeparted(trip.service_date, depTime, currentTimeStr)) {
            continue;
          }

          const lead = checkLeadTimeRule(trip.service_date, trip.departure_time, stops[i].cumulativeMinutes);

          leg2Candidates.push({
            trip,
            depTime,
            arrTime,
            duration,
            leadValid: lead.valid,
            boardingStopOrder: stops[i].sequence_order,
            dropoffStopOrder: stops[j].sequence_order,
          });
        }
      }
    }

    // จับคู่ Leg 1 และ Leg 2 ที่มีช่วงเวลาต่อรถเหมาะสม
    for (const l1 of leg1Candidates) {
      for (const l2 of leg2Candidates) {
        if (l1.trip.id === l2.trip.id) continue;

        // เวลารอต่อรถ = เวลาขึ้นรถช่วงที่ 2 - เวลาถึงจุดต่อรถช่วงที่ 1
        const waitMinutes = getTimeDiffInMinutes(l1.arrTime, l2.depTime);

        // เวลาต่อรถต้องไม่น้อยกว่า 2 นาที (มีเวลาลงรถและรอ) และไม่เกิน 90 นาที
        if (waitMinutes >= 2 && waitMinutes <= 90) {
          const totalDuration = getTimeDiffInMinutes(l1.depTime, l2.arrTime);
          const availableSeats = Math.min(l1.trip.remaining_seats, l2.trip.remaining_seats);
          const cleanT1 = l1.depTime.replace(/[^0-9]/g, '');
          const cleanT2 = l2.depTime.replace(/[^0-9]/g, '');
          const connId = `CONN-${l1.trip.id}-${l2.trip.id}-${transferStop.id}-${cleanT1}-${cleanT2}-${l1.boardingStopOrder}-${l1.dropoffStopOrder}-${l2.boardingStopOrder}-${l2.dropoffStopOrder}`;

          if (connectingRoutes.some((c) => c.id === connId)) {
            continue;
          }

          connectingRoutes.push({
            id: connId,
            type: 'connecting',
            originStopId,
            originStopName: originStop.name,
            destinationStopId,
            destinationStopName: destinationStop.name,
            transferStopId: transferStop.id,
            transferStopName: transferStop.name,
            serviceDate,
            legs: [
              {
                tripId: l1.trip.id,
                routeId: l1.trip.route_id,
                routeName: l1.trip.route.name,
                departureTime: l1.depTime,
                arrivalTime: l1.arrTime,
                boardingStopId: originStopId,
                boardingStopName: originStop.name,
                dropoffStopId: transferStop.id,
                dropoffStopName: transferStop.name,
                durationMinutes: l1.duration,
                remainingSeats: l1.trip.remaining_seats,
                busInfo: `${l1.trip.bus.license_plate} (${l1.trip.bus.bus_type})`,
                driverName: l1.trip.driver.name,
              },
              {
                tripId: l2.trip.id,
                routeId: l2.trip.route_id,
                routeName: l2.trip.route.name,
                departureTime: l2.depTime,
                arrivalTime: l2.arrTime,
                boardingStopId: transferStop.id,
                boardingStopName: transferStop.name,
                dropoffStopId: destinationStopId,
                dropoffStopName: destinationStop.name,
                durationMinutes: l2.duration,
                remainingSeats: l2.trip.remaining_seats,
                busInfo: `${l2.trip.bus.license_plate} (${l2.trip.bus.bus_type})`,
                driverName: l2.trip.driver.name,
              },
            ],
            departureTime: l1.depTime,
            arrivalTime: l2.arrTime,
            totalDurationMinutes: totalDuration,
            transferWaitMinutes: waitMinutes,
            availableSeats,
            isValidLeadTime: l1.leadValid && l2.leadValid,
          });
        }
      }
    }
  }

  // จัดเรียงผลลัพธ์
  directRoutes.sort((a, b) => a.departureTime.localeCompare(b.departureTime));
  connectingRoutes.sort((a, b) => {
    const timeCmp = a.departureTime.localeCompare(b.departureTime);
    if (timeCmp !== 0) return timeCmp;
    return a.totalDurationMinutes - b.totalDurationMinutes;
  });

  return { directRoutes, connectingRoutes };
}

/**
 * สร้างการจองแบบต่อรถ / เปลี่ยนสาย (Multi-Leg Connecting Booking)
 * จองตั๋ว 2 ช่วงพร้อมกันในคลิกเดียว
 */
export function createConnectingBooking(params: {
  userId: string;
  leg1: {
    tripId: string;
    boardingStopId: string;
    dropoffStopId: string;
  };
  leg2: {
    tripId: string;
    boardingStopId: string;
    dropoffStopId: string;
  };
  seatsCount: number;
  skipSqlPush?: boolean;
}): {
  success: boolean;
  message: string;
  bookingId?: string;
  journeyId?: string;
  journeyCode?: string;
  details?: BookingWithDetails[];
} {
  syncDatabase();
  const { userId, leg1, leg2, seatsCount } = params;

  if (!userId || !userId.trim()) {
    return { success: false, message: 'ไม่พบข้อมูลบัญชีผู้ใช้งาน กรุณาเข้าสู่ระบบใหม่อีกครั้ง' };
  }

  if (!Number.isInteger(seatsCount) || seatsCount < 1 || seatsCount > 4) {
    return {
      success: false,
      message: 'ผู้ใช้บริการสามารถเลือกจำนวนที่นั่งได้เป็นจำนวนเต็ม 1 - 4 ที่นั่งต่อครั้งเท่านั้น',
    };
  }

  if (!leg1?.tripId || !leg2?.tripId || leg1.tripId === leg2.tripId) {
    return { success: false, message: 'รอบรถช่วงที่ 1 และช่วงที่ 2 ต้องเป็นคนละรอบเดินรถกัน' };
  }

  if (!leg1.dropoffStopId || leg1.dropoffStopId !== leg2.boardingStopId) {
    return {
      success: false,
      message: 'จุดลงรถของช่วงที่ 1 ต้องตรงกับจุดเปลี่ยนสายขึ้นรถของช่วงที่ 2',
    };
  }

  if (leg1.boardingStopId === leg1.dropoffStopId || leg2.boardingStopId === leg2.dropoffStopId) {
    return {
      success: false,
      message: 'จุดขึ้นรถและจุดลงรถในแต่ละช่วงต้องไม่เป็นจุดเดียวกัน',
    };
  }

  const trip1Idx = db.trips.findIndex((t) => t.id === leg1.tripId);
  const trip2Idx = db.trips.findIndex((t) => t.id === leg2.tripId);
  if (trip1Idx === -1 || trip2Idx === -1) {
    return { success: false, message: 'ไม่พบข้อมูลรอบรถที่เลือกสำหรับช่วงใดช่วงหนึ่ง' };
  }

  const trip1 = db.trips[trip1Idx];
  const trip2 = db.trips[trip2Idx];
  const todayStr = getTodayDateStr();

  if (trip1.service_date < todayStr || trip2.service_date < todayStr) {
    return { success: false, message: 'ไม่สามารถจองรอบรถย้อนหลังได้' };
  }
  if (trip1.service_date !== trip2.service_date) {
    return { success: false, message: 'การจองแบบต่อรถต้องอยู่ในวันเดินทางเดียวกันทั้ง 2 ช่วง' };
  }
  if (trip1.status === 'completed' || trip1.status === 'cancelled') {
    return { success: false, message: `ไม่สามารถจองได้: รอบรถช่วงที่ 1 (${trip1.id}) ปิดงานหรือถูกยกเลิกแล้ว` };
  }
  if (trip2.status === 'completed' || trip2.status === 'cancelled') {
    return { success: false, message: `ไม่สามารถจองได้: รอบรถช่วงที่ 2 (${trip2.id}) ปิดงานหรือถูกยกเลิกแล้ว` };
  }

  const rs1 = db.routeStops
    .filter((rs) => rs.route_id === trip1.route_id)
    .sort((a, b) => a.sequence_order - b.sequence_order);
  const rs2 = db.routeStops
    .filter((rs) => rs.route_id === trip2.route_id)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  const l1BIdx = rs1.findIndex((r) => r.stop_id === leg1.boardingStopId);
  const l1DIdx = rs1.findIndex((r) => r.stop_id === leg1.dropoffStopId);
  const l2BIdx = rs2.findIndex((r) => r.stop_id === leg2.boardingStopId);
  const l2DIdx = rs2.findIndex((r) => r.stop_id === leg2.dropoffStopId);

  if (l1BIdx === -1 || l1DIdx === -1 || l1BIdx >= l1DIdx) {
    return { success: false, message: 'ลำดับจุดขึ้น-ลงของช่วงที่ 1 ไม่ถูกต้องตามเส้นทางเดินรถ' };
  }
  if (l2BIdx === -1 || l2DIdx === -1 || l2BIdx >= l2DIdx) {
    return { success: false, message: 'ลำดับจุดขึ้น-ลงของช่วงที่ 2 ไม่ถูกต้องตามเส้นทางเดินรถ' };
  }

  if (
    trip1.status === 'in_progress' &&
    trip1.current_stop_sequence !== undefined &&
    trip1.current_stop_sequence > rs1[l1BIdx].sequence_order
  ) {
    return { success: false, message: `ไม่สามารถจองได้: รถช่วงที่ 1 (${trip1.id}) วิ่งผ่านจุดขึ้นรถไปแล้ว` };
  }
  if (
    trip2.status === 'in_progress' &&
    trip2.current_stop_sequence !== undefined &&
    trip2.current_stop_sequence > rs2[l2BIdx].sequence_order
  ) {
    return { success: false, message: `ไม่สามารถจองได้: รถช่วงที่ 2 (${trip2.id}) วิ่งผ่านจุดเปลี่ยนสายไปแล้ว` };
  }

  let l1BCum = 0;
  for (let i = 0; i <= l1BIdx; i++) l1BCum += rs1[i].time_from_prev;
  let l1DCum = 0;
  for (let i = 0; i <= l1DIdx; i++) l1DCum += rs1[i].time_from_prev;

  let l2BCum = 0;
  for (let i = 0; i <= l2BIdx; i++) l2BCum += rs2[i].time_from_prev;
  let l2DCum = 0;
  for (let i = 0; i <= l2DIdx; i++) l2DCum += rs2[i].time_from_prev;

  const lead1 = checkLeadTimeRule(trip1.service_date, trip1.departure_time, l1BCum);
  if (!lead1.valid) {
    return {
      success: false,
      message: `ไม่สามารถจองได้: ช่วงที่ 1 ต้องจองก่อนเวลารถถึงป้ายอย่างน้อย 20 นาที (รถถึงป้ายเวลา ${lead1.arrivalTimeStr} น.)`,
    };
  }
  const lead2 = checkLeadTimeRule(trip2.service_date, trip2.departure_time, l2BCum);
  if (!lead2.valid) {
    return {
      success: false,
      message: `ไม่สามารถจองได้: ช่วงที่ 2 ต้องจองก่อนเวลารถถึงจุดต่อรถอย่างน้อย 20 นาที (รถถึงจุดต่อรถเวลา ${lead2.arrivalTimeStr} น.)`,
    };
  }

  const l1ArrTime = addMinutesToTime(trip1.departure_time, l1DCum);
  const l2DepTime = addMinutesToTime(trip2.departure_time, l2BCum);
  const waitMinutes = getTimeDiffInMinutes(l1ArrTime, l2DepTime);
  if (waitMinutes < 2 || waitMinutes > 90) {
    return {
      success: false,
      message: `ระยะเวลารอเปลี่ยนสายไม่เหมาะสม (${waitMinutes} นาที) ระบบอนุญาตเวลารอต่อรถระหว่าง 2 ถึง 90 นาที`,
    };
  }

  if (trip1.remaining_seats < seatsCount) {
    return {
      success: false,
      message: `ที่นั่งรอบแรก (${trip1.id}) ไม่เพียงพอ (เหลือว่าง ${trip1.remaining_seats} ที่นั่ง)`,
    };
  }
  if (trip2.remaining_seats < seatsCount) {
    return {
      success: false,
      message: `ที่นั่งรอบต่อ (${trip2.id}) ไม่เพียงพอ (เหลือว่าง ${trip2.remaining_seats} ที่นั่ง)`,
    };
  }

  const bookedTrip1 = getUserBookedSeatsOnTrip(userId, trip1.id);
  if (bookedTrip1 + seatsCount > 4) {
    return {
      success: false,
      message: `เกินโควตา 4 ที่นั่ง/คน ในรอบช่วงที่ 1 (${trip1.id}): คุณจองไปแล้ว ${bookedTrip1} ที่นั่ง`,
    };
  }
  const bookedTrip2 = getUserBookedSeatsOnTrip(userId, trip2.id);
  if (bookedTrip2 + seatsCount > 4) {
    return {
      success: false,
      message: `เกินโควตา 4 ที่นั่ง/คน ในรอบช่วงที่ 2 (${trip2.id}): คุณจองไปแล้ว ${bookedTrip2} ที่นั่ง`,
    };
  }

  const l1DepTime = addMinutesToTime(trip1.departure_time, l1BCum);
  const l2ArrTime = addMinutesToTime(trip2.departure_time, l2DCum);
  const overlap = findOverlappingUserBooking(
    userId,
    trip1.service_date,
    l1DepTime,
    l2ArrTime,
    [trip1.id, trip2.id]
  );
  if (overlap.overlapped) {
    return {
      success: false,
      message: `ไม่สามารถจองซ้อนเวลาเดินทางได้: คุณมีตั๋วรอบ ${overlap.conflictTripId} ในช่วงเวลา ${overlap.conflictWindow} อยู่แล้ว`,
    };
  }

  const nowStr = getCurrentDateTimeStr();
  const journeyId = `JRN-${Date.now()}`;
  const bookingCode = `MUT-CONN-${Date.now().toString().slice(-6)}`;
  const bookingId = `BKG-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  const detail1Id = `BKD-${Date.now()}-L1`;
  const detail2Id = `BKD-${Date.now()}-L2`;

  const qr1 = `MUT-TCK-${trip1.id}-L1-${userId.slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`;
  const qr2 = `MUT-TCK-${trip2.id}-L2-${userId.slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`;

  const newBooking: Booking = {
    id: bookingId,
    booking_code: bookingCode,
    user_id: userId,
    created_at: nowStr,
  };

  const detail1: BookingDetail = {
    id: detail1Id,
    booking_id: bookingId,
    trip_id: leg1.tripId,
    boarding_stop_id: leg1.boardingStopId,
    dropoff_stop_id: leg1.dropoffStopId,
    status: 'confirmed',
    qr_code: qr1,
    booking_datetime: nowStr,
    seats_count: seatsCount,
    is_connecting: true,
    leg_index: 1,
    total_legs: 2,
    transfer_stop_id: leg1.dropoffStopId,
    connected_detail_id: detail2Id,
    journey_id: journeyId,
  };

  const detail2: BookingDetail = {
    id: detail2Id,
    booking_id: bookingId,
    trip_id: leg2.tripId,
    boarding_stop_id: leg2.boardingStopId,
    dropoff_stop_id: leg2.dropoffStopId,
    status: 'confirmed',
    qr_code: qr2,
    booking_datetime: nowStr,
    seats_count: seatsCount,
    is_connecting: true,
    leg_index: 2,
    total_legs: 2,
    transfer_stop_id: leg2.boardingStopId,
    connected_detail_id: detail1Id,
    journey_id: journeyId,
  };

  trip1.remaining_seats -= seatsCount;
  trip2.remaining_seats -= seatsCount;

  db.bookings.push(newBooking);
  db.bookingDetails.push(detail1, detail2);
  lastBookingUpdateTime = Date.now();

  saveDatabase(undefined, Boolean(params.skipSqlPush));

  const userBookings = getUserBookingsWithDetails(userId);
  const createdDetails = userBookings.filter((b) => b.id === detail1Id || b.id === detail2Id);

  return {
    success: true,
    message: `จองการเดินทางแบบต่อรถสำเร็จเรียบร้อยแล้ว! ได้รับตั๋ว 2 ช่วง (รหัส: ${bookingCode})`,
    bookingId,
    journeyId,
    journeyCode: bookingCode,
    details: createdDetails,
  };
}

export function cancelBooking(
  bookingDetailId: string,
  cancelWholeJourney = false,
  skipApiDelete = false
): { success: boolean; message: string } {
  const detailIdx = db.bookingDetails.findIndex((d) => d.id === bookingDetailId);
  if (detailIdx === -1) {
    return { success: false, message: 'ไม่พบรายการจองนี้' };
  }

  const detail = db.bookingDetails[detailIdx];
  if (detail.status === 'cancelled') {
    return { success: false, message: 'รายการจองนี้ถูกยกเลิกไปแล้ว' };
  }
  if (detail.status === 'checked_in') {
    return { success: false, message: 'ไม่สามารถยกเลิกการเดินทางที่เสร็จสิ้นแล้ว' };
  }

  const tripIdx = db.trips.findIndex((t) => t.id === detail.trip_id);
  if (tripIdx !== -1) {
    db.trips[tripIdx].remaining_seats += detail.seats_count;
  }

  const deletedDetailIds = [detail.id];
  const targetBookingIds = [detail.booking_id];

  // ถ้าเป็นการจองแบบต่อรถ และผู้ใช้เลือกยกเลิกทั้งทริป
  if (cancelWholeJourney && detail.is_connecting && detail.connected_detail_id) {
    const companionIdx = db.bookingDetails.findIndex((d) => d.id === detail.connected_detail_id);
    if (companionIdx !== -1) {
      const comp = db.bookingDetails[companionIdx];
      const compTripIdx = db.trips.findIndex((t) => t.id === comp.trip_id);
      if (compTripIdx !== -1) {
        db.trips[compTripIdx].remaining_seats += comp.seats_count;
      }
      deletedDetailIds.push(comp.id);
      targetBookingIds.push(comp.booking_id);
    }
  } else if (!cancelWholeJourney && detail.is_connecting && detail.connected_detail_id) {
    const companionIdx = db.bookingDetails.findIndex((d) => d.id === detail.connected_detail_id);
    if (companionIdx !== -1) {
      db.bookingDetails[companionIdx] = {
        ...db.bookingDetails[companionIdx],
        is_connecting: false,
        leg_index: 1,
        total_legs: 1,
        connected_detail_id: undefined,
      };
    }
  }

  // ลบออกจาก db.bookingDetails
  const delSet = new Set(deletedDetailIds);
  db.bookingDetails = db.bookingDetails.filter((d) => !delSet.has(d.id));

  // ลบออกจาก db.bookings เฉพาะกรณีที่ไม่มี details ผูกอยู่คงเหลือแล้ว
  const actuallyDeletedBookingIds: string[] = [];
  for (const bId of targetBookingIds) {
    const hasOtherDetails = db.bookingDetails.some((d) => d.booking_id === bId);
    if (!hasOtherDetails) {
      db.bookings = db.bookings.filter((b) => b.id !== bId);
      if (!actuallyDeletedBookingIds.includes(bId)) actuallyDeletedBookingIds.push(bId);
    }
  }

  if (!db.deletedBookingIds) db.deletedBookingIds = [];
  if (!db.deletedDetailIds) db.deletedDetailIds = [];
  deletedDetailIds.forEach((id) => {
    if (!db.deletedDetailIds!.includes(id)) db.deletedDetailIds!.push(id);
  });
  actuallyDeletedBookingIds.forEach((id) => {
    if (!db.deletedBookingIds!.includes(id)) db.deletedBookingIds!.push(id);
  });

  lastBookingUpdateTime = Date.now();
  saveDatabase(undefined, skipApiDelete);

  // ส่งคำขอลบไปยัง Backend API เมื่อผู้เรียกไม่ได้จัดการส่งเอง
  if (!skipApiDelete && typeof window !== 'undefined') {
    const suffix = !cancelWholeJourney && detail.is_connecting ? '?singleLeg=1' : '';
    deletedDetailIds.forEach((id) => {
      fetch(`/api/bookings/${id}${suffix}`, { method: 'DELETE' }).catch(() => {});
    });
    actuallyDeletedBookingIds.forEach((bId) => {
      fetch(`/api/bookings/${bId}`, { method: 'DELETE' }).catch(() => {});
    });
  }

  return {
    success: true,
    message:
      cancelWholeJourney && detail.is_connecting
        ? `ยกเลิกและนำข้อมูลการเดินทางทั้ง 2 ช่วงออกจากระบบเรียบร้อยแล้ว คืนที่นั่งกลับสู่รอบรถ`
        : `ยกเลิกและนำข้อมูลการจองออกจากระบบเรียบร้อยแล้ว คืนที่นั่งจำนวน ${detail.seats_count} ที่นั่ง`,
  };
}

export function purgeCancelledBookings(): { purgedCount: number; message: string } {
  syncDatabase();
  const cancelledDetails = (db.bookingDetails || []).filter((d) => d.status === 'cancelled');
  const count = cancelledDetails.length;

  if (count === 0) {
    return { purgedCount: 0, message: 'ไม่พบตั๋วที่ยกเลิกค้างในระบบ' };
  }

  const cancelledDetailIds = cancelledDetails.map((d) => d.id);
  const cancelledBookingIds = cancelledDetails.map((d) => d.booking_id);

  // คืนที่นั่งให้รอบรถที่เกี่ยวข้อง (หากรอบรถยังเปิดอยู่)
  cancelledDetails.forEach((cd) => {
    const trip = db.trips.find((t) => t.id === cd.trip_id);
    if (trip && trip.status !== 'completed' && trip.status !== 'cancelled') {
      const bus = db.buses.find((b) => b.id === trip.bus_id);
      const maxCap = bus?.capacity || 9;
      trip.remaining_seats = Math.min(maxCap, trip.remaining_seats + (cd.seats_count || 1));
    }
  });

  // นำตั๋วที่ยกเลิกแล้วออกจาก db.bookingDetails ทั้งหมด
  const delSet = new Set(cancelledDetailIds);
  db.bookingDetails = db.bookingDetails.filter((d) => !delSet.has(d.id) && d.status !== 'cancelled');

  if (!db.deletedDetailIds) db.deletedDetailIds = [];
  if (!db.deletedBookingIds) db.deletedBookingIds = [];

  cancelledDetailIds.forEach((id) => {
    if (!db.deletedDetailIds!.includes(id)) db.deletedDetailIds!.push(id);
  });

  // ตรวจสอบและลบ parent bookings ที่ไม่มี details หลงเหลือ
  const remainingBookingIds = new Set(db.bookingDetails.map((d) => d.booking_id));
  db.bookings = db.bookings.filter((b) => remainingBookingIds.has(b.id));

  cancelledBookingIds.forEach((bId) => {
    if (!remainingBookingIds.has(bId) && !db.deletedBookingIds!.includes(bId)) {
      db.deletedBookingIds!.push(bId);
    }
  });

  lastBookingUpdateTime = Date.now();
  saveDatabase();

  // ส่งคำขอลบไปยัง Backend API เพื่อลบออกจาก SQLite ให้ตรงกัน
  if (typeof window !== 'undefined') {
    fetch('/api/bookings/purge-cancelled', { method: 'POST' }).catch(() => {});
    cancelledDetailIds.forEach((id) => {
      fetch(`/api/bookings/${id}`, { method: 'DELETE' }).catch(() => {});
    });
  }

  return {
    purgedCount: count,
    message: `ล้างตั๋วที่ยกเลิกค้างในระบบออกเรียบร้อยแล้ว จำนวน ${count} รายการ`,
  };
}

export function getUserBookingsWithDetails(userId: string): BookingWithDetails[] {
  syncDatabase();
  const normUser = String(userId || '').trim().toLowerCase();
  const userBookings = db.bookings.filter((b) => String(b.user_id || '').trim().toLowerCase() === normUser);
  const bookingIds = new Set(userBookings.map((b) => b.id));

  const details = db.bookingDetails.filter((d) => bookingIds.has(d.booking_id));
  for (const d of details) {
    const dynMatch = String(d.trip_id || '').match(/^TRP_(\d{4})(\d{2})(\d{2})_(\d{2})$/);
    if (dynMatch) {
      ensureTripsForDate(`${dynMatch[1]}-${dynMatch[2]}-${dynMatch[3]}`);
    }
  }
  const fullTrips = getTripsWithDetails();
  const passenger = resolvePassengerProfile(userId);

  return details
    .map((d) => {
      const parentBooking = userBookings.find((b) => b.id === d.booking_id);
      const trip = fullTrips.find((t) => t.id === d.trip_id);
      const bStop = db.stops.find((s) => s.id === d.boarding_stop_id)?.name || d.boarding_stop_id;
      const dStop = db.stops.find((s) => s.id === d.dropoff_stop_id)?.name || d.dropoff_stop_id;

      if (!trip) return null;

      const routeStops = db.routeStops
        .filter((rs) => rs.route_id === trip.route_id)
        .sort((a, b) => a.sequence_order - b.sequence_order);

      let cumulative = 0;
      let boardingStopSequence = 1;
      for (const rs of routeStops) {
        cumulative += rs.time_from_prev;
        if (rs.stop_id === d.boarding_stop_id) {
          boardingStopSequence = rs.sequence_order;
          break;
        }
      }
      const boardingArrivalTime = addMinutesToTime(trip.departure_time, cumulative);

      let isPassedStop = false;
      if (d.status === 'confirmed') {
        if (d.is_bus_passed === true) {
          isPassedStop = true;
        } else if (d.is_bus_passed === false) {
          isPassedStop = false;
        } else if (trip.status === 'completed') {
          isPassedStop = true;
        } else if (
          trip.current_stop_sequence !== undefined &&
          trip.current_stop_sequence > boardingStopSequence
        ) {
          isPassedStop = true;
        } else {
          const now = new Date();
          const scheduledDate = new Date(`${trip.service_date}T${boardingArrivalTime}:00`);
          if (!isNaN(scheduledDate.getTime())) {
            if (now.getTime() > scheduledDate.getTime()) {
              isPassedStop = true;
            }
          }
        }
      }

      const transferStopName = d.transfer_stop_id
        ? db.stops.find((s) => s.id === d.transfer_stop_id)?.name
        : undefined;

      return {
        ...d,
        bookingCode: parentBooking?.booking_code || 'MUT-BKG',
        trip,
        boardingStopName: bStop,
        dropoffStopName: dStop,
        userName: passenger.name,
        userEmail: passenger.email,
        isPassedStop,
        boardingArrivalTime,
        boardingStopSequence,
        transferStopName,
      };
    })
    .filter(Boolean) as BookingWithDetails[];
}

export function toggleBookingPassedStop(detailId: string): {
  success: boolean;
  isPassed: boolean;
  message: string;
} {
  const detail = db.bookingDetails.find((d) => d.id === detailId);
  if (!detail) {
    return { success: false, isPassed: false, message: 'ไม่พบรายการจอง' };
  }

  const nextVal = !detail.is_bus_passed;
  detail.is_bus_passed = nextVal;
  saveDatabase();

  return {
    success: true,
    isPassed: nextVal,
    message: nextVal
      ? 'จำลองสถานะ: "รถเลยป้ายที่คุณจองไว้แล้ว" (แสดงผลสถานะสีแดง)'
      : 'คืนค่าสถานะเป็น: รถยังไม่ถึงป้าย (แสดงผลสถานะสีเขียว)',
  };
}

export interface PassengerManifestItem {
  bookingDetailId: string;
  bookingCode: string;
  userId: string;
  userName: string;
  userTel: string;
  userEmail: string;
  boardingStopId: string;
  boardingStopName: string;
  boardingStopSequence: number;
  dropoffStopId: string;
  dropoffStopName: string;
  dropoffStopSequence: number;
  seatsCount: number;
  status: 'confirmed' | 'checked_in' | 'cancelled' | 'no_show';
  qrCode: string;
  bookingDatetime: string;
  isPassedStop: boolean;
}

export interface TripCompletionSummary {
  tripId: string;
  routeId: string;
  routeName: string;
  departureTime: string;
  serviceDate: string;
  busPlate: string;
  busType: string;
  busCapacity: number;
  driverName: string;
  driverId: string;
  driverTel: string;
  completedAt: string;
  totalBookings: number;
  totalBookedSeats: number;
  boardedCount: number;
  boardedSeatsCount: number;
  noShowCount: number;
  noShowSeatsCount: number;
  emptySeatsCount: number;
  turnoutPercent: number;
  boardedPassengers: PassengerManifestItem[];
  noShowPassengers: PassengerManifestItem[];
}

export function assignTripDriver(tripId: string, employeeId: string): { success: boolean; message: string } {
  syncDatabase();
  const tripIdx = db.trips.findIndex((t) => t.id === tripId);
  if (tripIdx === -1) {
    return { success: false, message: 'ไม่พบรอบรถ' };
  }
  const emp = db.employees.find((e) => e.id === employeeId);
  if (!emp) {
    return { success: false, message: 'ไม่พบข้อมูลพนักงานขับรถ' };
  }
  db.trips[tripIdx].employee_id = employeeId;
  saveDatabase();
  return {
    success: true,
    message: `สลับมารับหน้าที่ควบคุมรอบนี้เรียบร้อยแล้ว (พนักงานขับรถ: ${emp.name})`,
  };
}

export function startTrip(tripId: string): { success: boolean; message: string } {
  const tripIdx = db.trips.findIndex((t) => t.id === tripId);
  if (tripIdx === -1) {
    return { success: false, message: 'ไม่พบรอบรถ' };
  }
  const trip = db.trips[tripIdx];
  trip.status = 'in_progress';
  const routeStops = db.routeStops
    .filter((rs) => rs.route_id === trip.route_id)
    .sort((a, b) => a.sequence_order - b.sequence_order);
  if (routeStops.length > 0) {
    trip.current_stop_id = routeStops[0].stop_id;
    trip.current_stop_sequence = routeStops[0].sequence_order;
  }

  lastTripStatusUpdates[tripId] = {
    status: 'in_progress',
    timestamp: Date.now(),
    current_stop_id: trip.current_stop_id,
    current_stop_sequence: trip.current_stop_sequence,
  };

  saveDatabase();

  if (typeof window !== 'undefined') {
    fetch(`/api/trips/${tripId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'in_progress',
        current_stop_id: trip.current_stop_id,
        current_stop_sequence: trip.current_stop_sequence,
      }),
    }).catch(() => {});
  }

  return {
    success: true,
    message: 'เริ่มออกเดินทางในรอบนี้แล้ว สถานะเปลี่ยนเป็น: กำลังเดินทาง (In Progress)',
  };
}

export function updateTripCurrentStop(
  tripId: string,
  stopId: string,
  stopSequence: number
): { success: boolean; message: string; stopName: string } {
  const tripIdx = db.trips.findIndex((t) => t.id === tripId);
  if (tripIdx === -1) {
    return { success: false, message: 'ไม่พบรอบรถนี้', stopName: '' };
  }

  const trip = db.trips[tripIdx];
  if (trip.status !== 'in_progress') {
    return {
      success: false,
      message: 'ไม่สามารถบันทึกจุดจอดได้ เนื่องจากรอบรถยังไม่ได้เริ่มออกเดินทาง (กรุณากด "เริ่มออกเดินทาง" ก่อน)',
      stopName: '',
    };
  }

  trip.current_stop_id = stopId;
  trip.current_stop_sequence = stopSequence;

  lastTripStatusUpdates[tripId] = {
    status: 'in_progress',
    timestamp: Date.now(),
    current_stop_id: stopId,
    current_stop_sequence: stopSequence,
  };

  const stopObj = db.stops.find((s) => s.id === stopId);
  const stopName = stopObj ? stopObj.name : stopId;

  const routeStops = db.routeStops
    .filter((rs) => rs.route_id === trip.route_id)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  const tripBookingDetails = db.bookingDetails.filter((d) => d.trip_id === tripId);
  tripBookingDetails.forEach((bkd) => {
    const bStopRs = routeStops.find((rs) => rs.stop_id === bkd.boarding_stop_id);
    if (bStopRs && bStopRs.sequence_order < stopSequence) {
      if (bkd.status === 'confirmed') {
        bkd.is_bus_passed = true;
      }
    }
  });

  saveDatabase();

  if (typeof window !== 'undefined') {
    fetch(`/api/trips/${tripId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'in_progress',
        current_stop_id: stopId,
        current_stop_sequence: stopSequence,
      }),
    }).catch(() => {});
  }

  return {
    success: true,
    message: `ถึง ${stopName} เรียบร้อยแล้ว`,
    stopName,
  };
}

export function getTripCompletionSummary(tripId: string): TripCompletionSummary | null {
  const fullTrips = getTripsWithDetails();
  const trip = fullTrips.find((t) => t.id === tripId);
  if (!trip) return null;

  const passengers = getTripPassengers(tripId);
  const validBookings = passengers.filter((p) => p.status !== 'cancelled');
  const boarded = validBookings.filter((p) => p.status === 'checked_in');
  const noShow = validBookings.filter(
    (p) => p.status === 'no_show' || (p.status === 'confirmed' && (trip.status === 'completed' || p.isPassedStop))
  );

  const totalBookedSeats = validBookings.reduce((sum, p) => sum + p.seatsCount, 0);
  const boardedSeatsCount = boarded.reduce((sum, p) => sum + p.seatsCount, 0);
  const noShowSeatsCount = noShow.reduce((sum, p) => sum + p.seatsCount, 0);
  const capacity = trip.bus?.capacity || 9;
  const emptySeatsCount = Math.max(0, capacity - boardedSeatsCount);
  const turnoutPercent = totalBookedSeats > 0 ? Math.round((boardedSeatsCount / totalBookedSeats) * 100) : 0;

  return {
    tripId: trip.id,
    routeId: trip.route_id,
    routeName: trip.route?.name || 'เส้นทางเดินรถ',
    departureTime: trip.departure_time,
    serviceDate: trip.service_date,
    busPlate: trip.bus?.license_plate || 'มุท-0000',
    busType: trip.bus?.bus_type || 'รถตู้',
    busCapacity: capacity,
    driverName: trip.driver?.name || 'พนักงานขับรถ',
    driverId: trip.driver?.id || trip.employee_id,
    driverTel: trip.driver?.tel || '-',
    completedAt: trip.completed_at || new Date().toISOString().replace('T', ' ').substring(0, 19),
    totalBookings: validBookings.length,
    totalBookedSeats,
    boardedCount: boarded.length,
    boardedSeatsCount,
    noShowCount: noShow.length,
    noShowSeatsCount,
    emptySeatsCount,
    turnoutPercent,
    boardedPassengers: boarded,
    noShowPassengers: noShow,
  };
}

export function completeTrip(tripId: string): {
  success: boolean;
  message: string;
  summary?: TripCompletionSummary | null;
} {
  const tripIdx = db.trips.findIndex((t) => t.id === tripId);
  if (tripIdx === -1) {
    return { success: false, message: 'ไม่พบรอบรถ' };
  }
  const trip = db.trips[tripIdx];
  if (trip.status !== 'in_progress') {
    return {
      success: false,
      message: 'ไม่สามารถปิดงานได้ เนื่องจากรอบรถยังไม่ได้เริ่มออกเดินทาง (ต้องอยู่ในสถานะ In Progress เท่านั้น)',
    };
  }

  const routeStops = db.routeStops
    .filter((rs) => rs.route_id === trip.route_id)
    .sort((a, b) => a.sequence_order - b.sequence_order);
  const lastStop = routeStops.length > 0 ? routeStops[routeStops.length - 1] : null;
  if (lastStop && trip.current_stop_sequence !== lastStop.sequence_order) {
    const stopObj = db.stops.find((s) => s.id === lastStop.stop_id);
    return {
      success: false,
      message: `ไม่สามารถปิดงานได้: รถต้องถึงจุดจอดปลายทาง (${stopObj?.name || 'ปลายทาง'}) ก่อนเท่านั้น กรุณาบันทึกตำแหน่งรถให้ถึงจุดปลายทางก่อน`,
    };
  }

  trip.status = 'completed';
  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
  trip.completed_at = nowStr;

  if (lastStop) {
    trip.current_stop_id = lastStop.stop_id;
    trip.current_stop_sequence = lastStop.sequence_order;
  }

  lastTripStatusUpdates[tripId] = {
    status: 'completed',
    timestamp: Date.now(),
    current_stop_id: trip.current_stop_id,
    current_stop_sequence: trip.current_stop_sequence,
  };

  const tripBookingDetails = db.bookingDetails.filter((d) => d.trip_id === tripId);
  tripBookingDetails.forEach((bkd) => {
    bkd.is_bus_passed = true;
    if (bkd.status === 'confirmed') {
      bkd.status = 'no_show';
    }
  });

  saveDatabase();

  if (typeof window !== 'undefined') {
    fetch(`/api/trips/${tripId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'completed',
        completed_at: nowStr,
        current_stop_id: trip.current_stop_id,
        current_stop_sequence: trip.current_stop_sequence,
      }),
    }).catch(() => {});
  }

  saveDatabase();

  const summary = getTripCompletionSummary(tripId);
  return {
    success: true,
    message: `ปิดงานรอบรถ ${trip.id} สำเร็จเรียบร้อยแล้ว! สรุปผล: มีผู้ใช้บริการ ${summary?.boardedCount || 0} คน และไม่ได้มาใช้บริการ ${summary?.noShowCount || 0} คน`,
    summary,
  };
}

export function resetTripStatus(tripId: string): { success: boolean; message: string } {
  const tripIdx = db.trips.findIndex((t) => t.id === tripId);
  if (tripIdx === -1) {
    return { success: false, message: 'ไม่พบรอบรถ' };
  }
  const trip = db.trips[tripIdx];
  trip.status = 'scheduled';
  trip.current_stop_id = undefined;
  trip.current_stop_sequence = 0;
  trip.completed_at = undefined;

  const tripBookingDetails = db.bookingDetails.filter((d) => d.trip_id === tripId);
  tripBookingDetails.forEach((bkd) => {
    bkd.is_bus_passed = false;
    if (bkd.status === 'no_show') {
      bkd.status = 'confirmed';
    }
  });

  saveDatabase();
  return { success: true, message: 'รีเซ็ตสถานะรอบรถกลับเป็น: รอออกเดินทาง (Scheduled)' };
}

export function checkInPassengerByQr(
  qrCode: string,
  targetTripId?: string
): { success: boolean; message: string; passengerName?: string; seatsCount?: number } {
  const cleanQr = qrCode.trim().toLowerCase();
  if (!cleanQr) {
    return { success: false, message: 'กรุณากรอกรหัสตั๋วโดยสาร หรือ สแกน QR Code' };
  }

  // ค้นหาตั๋วโดยให้ความสำคัญกับรอบรถปัจจุบันก่อน (กรณีตั๋วต่อรถที่ใช้ booking_code เดียวกัน)
  let bkd = db.bookingDetails.find((d) => {
    if (d.status === 'cancelled') return false;
    if (targetTripId && d.trip_id !== targetTripId) return false;
    if (d.qr_code && d.qr_code.toLowerCase() === cleanQr) return true;
    if (d.id && d.id.toLowerCase() === cleanQr) return true;
    const parent = db.bookings.find((b) => b.id === d.booking_id);
    if (parent && parent.booking_code && parent.booking_code.toLowerCase() === cleanQr) return true;
    if (parent && parent.id && parent.id.toLowerCase() === cleanQr) return true;
    return false;
  });

  if (!bkd) {
    bkd = db.bookingDetails.find((d) => {
      if (d.status === 'cancelled') return false;
      if (d.qr_code && d.qr_code.toLowerCase() === cleanQr) return true;
      if (d.id && d.id.toLowerCase() === cleanQr) return true;
      const parent = db.bookings.find((b) => b.id === d.booking_id);
      if (parent && parent.booking_code && parent.booking_code.toLowerCase() === cleanQr) return true;
      if (parent && parent.id && parent.id.toLowerCase() === cleanQr) return true;
      return false;
    });
  }

  // ค้นหาแบบบางส่วน (partial match เช่น พิมพ์เฉพาะเลขท้ายตั๋วหรือรหัส)
  if (!bkd && cleanQr.length >= 4) {
    bkd = db.bookingDetails.find((d) => {
      if (d.status === 'cancelled') return false;
      if (targetTripId && d.trip_id !== targetTripId) return false;
      if (d.qr_code && d.qr_code.toLowerCase().includes(cleanQr)) return true;
      if (d.id && d.id.toLowerCase().includes(cleanQr)) return true;
      const parent = db.bookings.find((b) => b.id === d.booking_id);
      if (parent && parent.booking_code && parent.booking_code.toLowerCase().includes(cleanQr)) return true;
      return false;
    });
  }

  if (!bkd) {
    return { success: false, message: `ไม่พบข้อมูลตั๋ว "${qrCode.trim()}" ในระบบ` };
  }

  if (targetTripId && bkd.trip_id !== targetTripId) {
    return {
      success: false,
      message: `ตั๋วนี้เป็นของรอบรถอื่น (${bkd.trip_id}) ไม่ตรงกับรอบรถที่กำลังให้บริการ (${targetTripId})`,
    };
  }

  // อนุญาตให้ Check-in ได้ทั้งเมื่อรอบรถอยู่ในสถานะ scheduled (รอออกเดินทาง/เตรียมขึ้นรถ) และ in_progress (กำลังเดินทาง)
  const trip = db.trips.find((t) => t.id === bkd.trip_id);
  if (trip && trip.status === 'completed') {
    return {
      success: false,
      message: 'ไม่สามารถ Check-in ได้: รอบรถนี้สิ้นสุดการเดินทาง (ปิดงาน) ไปแล้ว',
    };
  }
  if (trip && trip.status === 'cancelled') {
    return {
      success: false,
      message: 'ไม่สามารถ Check-in ได้: รอบรถนี้ถูกยกเลิกการให้บริการ',
    };
  }

  if (bkd.status === 'checked_in') {
    return {
      success: false,
      message: 'ผู้โดยสารท่านนี้ได้ทำการ Check-in ขึ้นรถไปเรียบร้อยแล้ว',
    };
  }

  if (bkd.status === 'cancelled') {
    return {
      success: false,
      message: 'รายการจองนี้ถูกยกเลิกแล้ว ไม่สามารถใช้ขึ้นรถได้',
    };
  }

  if (bkd.is_bus_passed || bkd.status === 'no_show') {
    return {
      success: false,
      message: 'ไม่สามารถเช็คอินได้: รถได้วิ่งเลยจุดขึ้นรถของผู้โดยสารท่านนี้ไปแล้ว',
    };
  }

  bkd.status = 'checked_in';
  lastBookingUpdateTime = Date.now();
  lastBookingStatusUpdates[bkd.id] = { status: 'checked_in', timestamp: Date.now() };
  saveDatabase();

  // ส่งบันทึกสถานะ Check-in ไปยัง API ทันที
  if (typeof window !== 'undefined') {
    fetch(`/api/bookings/${encodeURIComponent(bkd.id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'checked_in' }),
    }).catch(() => {});
    fetch('/api/tickets/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ detailId: bkd.id, qrCode: bkd.qr_code, tripId: bkd.trip_id }),
    }).catch(() => {});
  }

  const bkg = db.bookings.find((b) => b.id === bkd.booking_id);
  const pInfo = bkg ? resolvePassengerProfile(bkg.user_id) : null;
  const pName = pInfo?.name || 'ผู้โดยสาร';

  return {
    success: true,
    message: `สแกน QR Code สำเร็จ! ตรวจสอบตั๋วเรียบร้อย: คุณ ${pName} (${bkd.seats_count} ที่นั่ง)`,
    passengerName: pName,
    seatsCount: bkd.seats_count,
  };
}

export function togglePassengerCheckIn(bookingDetailId: string): {
  success: boolean;
  newStatus: 'checked_in' | 'confirmed';
  message: string;
} {
  const bkd = db.bookingDetails.find((d) => d.id === bookingDetailId);
  if (!bkd) {
    return { success: false, newStatus: 'confirmed', message: 'ไม่พบรายการจอง' };
  }
  if (bkd.status === 'cancelled') {
    return {
      success: false,
      newStatus: 'confirmed',
      message: 'รายการจองนี้ถูกยกเลิกแล้ว ไม่สามารถทำรายการเช็คอินได้',
    };
  }

  const trip = db.trips.find((t) => t.id === bkd.trip_id);
  if (trip && trip.status === 'completed') {
    return {
      success: false,
      newStatus: bkd.status === 'checked_in' ? 'checked_in' : 'confirmed',
      message: 'ไม่สามารถ Check-in ได้: รอบรถนี้สิ้นสุดการเดินทาง (ปิดงาน) ไปแล้ว',
    };
  }
  if (trip && trip.status === 'cancelled') {
    return {
      success: false,
      newStatus: bkd.status === 'checked_in' ? 'checked_in' : 'confirmed',
      message: 'ไม่สามารถ Check-in ได้: รอบรถนี้ถูกยกเลิกการให้บริการ',
    };
  }

  const nextStatus = bkd.status === 'checked_in' ? 'confirmed' : 'checked_in';
  bkd.status = nextStatus;
  lastBookingUpdateTime = Date.now();
  lastBookingStatusUpdates[bkd.id] = { status: nextStatus, timestamp: Date.now() };
  saveDatabase();

  // ส่งบันทึกสถานะ Check-in ไปยัง API ทันที
  if (typeof window !== 'undefined') {
    fetch(`/api/bookings/${encodeURIComponent(bkd.id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    }).catch(() => {});
    if (nextStatus === 'checked_in') {
      fetch('/api/tickets/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ detailId: bkd.id, qrCode: bkd.qr_code, tripId: bkd.trip_id }),
      }).catch(() => {});
    }
  }

  return {
    success: true,
    newStatus: nextStatus,
    message:
      nextStatus === 'checked_in'
        ? 'บันทึกผู้โดยสาร: ขึ้นรถและ Check-in เรียบร้อยแล้ว'
        : 'ยกเลิกสถานะ Check-in คืนสถานะเป็นรอขึ้นรถ (Confirmed)',
  };
}

export function getTripPassengers(tripId: string): PassengerManifestItem[] {
  syncDatabase();
  // คัดกรองเฉพาะตั๋วที่ยังใช้งานได้จริง โดยตัดตั๋วที่ถูกยกเลิกแล้ว (cancelled) ออกเสมอ
  // ตั๋วที่ยกเลิกแล้วจะต้องไม่ปรากฏในหน้ารายชื่อผู้โดยสารของคนขับเด็ดขาด
  const tripDetails = db.bookingDetails.filter(
    (d) => d.trip_id === tripId && d.status !== 'cancelled'
  );
  const fullTrips = getTripsWithDetails();
  const trip = fullTrips.find((t) => t.id === tripId);

  return tripDetails
    .map((d) => {
      const parentBooking = db.bookings.find((b) => b.id === d.booking_id);
      const passenger = parentBooking ? resolvePassengerProfile(parentBooking.user_id) : null;
      const bStop = db.stops.find((s) => s.id === d.boarding_stop_id);
      const dStop = db.stops.find((s) => s.id === d.dropoff_stop_id);

      const routeStops = trip ? trip.stops : [];
      const bStopRs = routeStops.find((rs) => rs.stop_id === d.boarding_stop_id);
      const dStopRs = routeStops.find((rs) => rs.stop_id === d.dropoff_stop_id);

      const bSeq = bStopRs ? bStopRs.sequence_order : 1;
      const dSeq = dStopRs ? dStopRs.sequence_order : 2;

      const isPassed =
        d.is_bus_passed === true ||
        (trip?.status === 'completed') ||
        (trip?.current_stop_sequence !== undefined && trip.current_stop_sequence > bSeq);

      return {
        bookingDetailId: d.id,
        bookingCode: parentBooking?.booking_code || 'MUT-BKG',
        userId: passenger?.id || '-',
        userName: passenger?.name || 'ผู้โดยสาร',
        userTel: passenger?.tel || '-',
        userEmail: passenger?.email || '-',
        boardingStopId: d.boarding_stop_id,
        boardingStopName: bStop ? bStop.name : d.boarding_stop_id,
        boardingStopSequence: bSeq,
        dropoffStopId: d.dropoff_stop_id,
        dropoffStopName: dStop ? dStop.name : d.dropoff_stop_id,
        dropoffStopSequence: dSeq,
        seatsCount: d.seats_count,
        status: d.status,
        qrCode: d.qr_code,
        bookingDatetime: d.booking_datetime,
        isPassedStop: isPassed,
      };
    })
    .filter((p) => p.status !== 'cancelled');
}

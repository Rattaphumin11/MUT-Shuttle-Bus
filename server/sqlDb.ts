import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getRealTodayDateStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getRealTomorrowDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const TODAY_TRIP_IDS = new Set([
  'TRP001', 'TRP002', 'TRP003', 'TRP004', 'TRP014',
  'TRP005', 'TRP006', 'TRP007', 'TRP008', 'TRP015', 'TRP016',
  'TRP009', 'TRP010', 'TRP017', 'TRP018', 'TRP019', 'TRP020',
]);

export const TOMORROW_TRIP_IDS = new Set([
  'TRP011', 'TRP012', 'TRP013', 'TRP021', 'TRP029',
  'TRP022', 'TRP023', 'TRP024', 'TRP030', 'TRP031', 'TRP032',
  'TRP025', 'TRP026', 'TRP027', 'TRP028', 'TRP033', 'TRP034',
]);

export function sanitizePhoneDigits(tel?: string | null): string {
  if (!tel) return '';
  return String(tel).replace(/\D/g, '');
}

export interface ColumnDefinition {
  name: string;
  type: string;
  primaryKey?: boolean;
  notNull?: boolean;
  defaultValue?: any;
}

export interface TableInfo {
  name: string;
  rowCount: number;
  columns: {
    cid: number;
    name: string;
    type: string;
    notnull: number;
    dflt_value: any;
    pk: number;
  }[];
  primaryKey: string | null;
  isSystem: boolean;
}

let dbInstance: DatabaseSync | null = null;
const DB_FILE_PATH = path.resolve(__dirname, 'mut_shuttle.db');

export const CORE_TABLES = [
  'departments',
  'positions',
  'employees',
  'screens',
  'permissions',
  'app_users',
  'buses',
  'bus_routes',
  'stops',
  'route_stops',
  'trips',
  'bookings',
  'booking_details',
];

export function getSqlDb(): DatabaseSync {
  if (!dbInstance) {
    const dbDir = path.dirname(DB_FILE_PATH);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    dbInstance = new DatabaseSync(DB_FILE_PATH);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    initCoreTables();
  }
  return dbInstance;
}

export function initCoreTables() {
  const db = dbInstance!;

  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      dept_id TEXT PRIMARY KEY,
      dept_name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS positions (
      pos_id TEXT PRIMARY KEY,
      pos_name TEXT NOT NULL,
      description TEXT,
      is_system INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS employees (
      emp_id TEXT PRIMARY KEY,
      emp_name TEXT NOT NULL,
      tel TEXT,
      email TEXT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      pos_id TEXT,
      dept_id TEXT,
      status TEXT DEFAULT 'active',
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS screens (
      screen_code TEXT PRIMARY KEY,
      screen_name TEXT NOT NULL,
      description TEXT,
      category TEXT
    );

    CREATE TABLE IF NOT EXISTS permissions (
      pos_id TEXT NOT NULL,
      screen_code TEXT NOT NULL,
      can_view INTEGER DEFAULT 0,
      can_edit INTEGER DEFAULT 0,
      PRIMARY KEY (pos_id, screen_code)
    );

    CREATE TABLE IF NOT EXISTS app_users (
      user_id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      email TEXT,
      tel TEXT,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS buses (
      bus_id TEXT PRIMARY KEY,
      license_plate TEXT NOT NULL,
      bus_type TEXT,
      capacity INTEGER DEFAULT 15,
      status TEXT DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS bus_routes (
      route_id TEXT PRIMARY KEY,
      route_code TEXT UNIQUE NOT NULL,
      route_name TEXT NOT NULL,
      total_time_mins INTEGER DEFAULT 30,
      status TEXT DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS stops (
      stop_id TEXT PRIMARY KEY,
      stop_name TEXT NOT NULL,
      location_desc TEXT
    );

    CREATE TABLE IF NOT EXISTS route_stops (
      rs_id TEXT PRIMARY KEY,
      route_id TEXT NOT NULL,
      stop_id TEXT NOT NULL,
      sequence_order INTEGER NOT NULL,
      time_from_prev INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS trips (
      trip_id TEXT PRIMARY KEY,
      route_id TEXT NOT NULL,
      bus_id TEXT NOT NULL,
      driver_emp_id TEXT NOT NULL,
      service_date TEXT NOT NULL,
      departure_time TEXT NOT NULL,
      total_capacity INTEGER DEFAULT 15,
      remaining_seats INTEGER DEFAULT 15,
      trip_status TEXT DEFAULT 'scheduled',
      current_stop_id TEXT,
      current_stop_sequence INTEGER DEFAULT 1,
      completed_at TEXT,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS bookings (
      booking_id TEXT PRIMARY KEY,
      booking_code TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS booking_details (
      detail_id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL,
      trip_id TEXT NOT NULL,
      boarding_stop_id TEXT NOT NULL,
      dropoff_stop_id TEXT NOT NULL,
      seats_count INTEGER DEFAULT 1,
      status TEXT DEFAULT 'confirmed',
      qr_code TEXT UNIQUE NOT NULL,
      booking_datetime TEXT,
      is_bus_passed INTEGER DEFAULT 0,
      is_connecting INTEGER DEFAULT 0,
      leg_index INTEGER DEFAULT 1,
      total_legs INTEGER DEFAULT 1,
      transfer_stop_id TEXT,
      connected_detail_id TEXT,
      journey_id TEXT
    );
  `);

  try {
    db.exec('ALTER TABLE booking_details ADD COLUMN transfer_stop_id TEXT;');
  } catch {
    // column already exists
  }
  try {
    db.exec('ALTER TABLE booking_details ADD COLUMN connected_detail_id TEXT;');
  } catch {
    // column already exists
  }
  try {
    db.exec('ALTER TABLE booking_details ADD COLUMN journey_id TEXT;');
  } catch {
    // column already exists
  }
}

function sanitizeIdentifier(name: string): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
    throw new Error(`ชื่อ "${name}" ไม่ถูกต้องตามกฎชื่อใน SQL (ต้องประกอบด้วยตัวอักษร ตัวเลข หรือ _)`);
  }
  return name;
}

export function listAllTables(): TableInfo[] {
  const db = getSqlDb();
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC")
    .all() as { name: string }[];

  return tables.map((t) => {
    const tableName = t.name;
    const columns = db.prepare(`PRAGMA table_info("${tableName}")`).all() as any[];
    const countRow = db.prepare(`SELECT COUNT(*) as count FROM "${tableName}"`).all()[0] as any;
    const pkCol = columns.find((c) => c.pk === 1)?.name || null;

    return {
      name: tableName,
      rowCount: countRow ? Number(countRow.count) : 0,
      columns: columns.map((c) => ({
        cid: c.cid,
        name: c.name,
        type: c.type || 'TEXT',
        notnull: c.notnull,
        dflt_value: c.dflt_value,
        pk: c.pk,
      })),
      primaryKey: pkCol,
      isSystem: CORE_TABLES.includes(tableName.toLowerCase()),
    };
  });
}

export function getTableData(
  tableName: string,
  options: { page?: number; limit?: number; search?: string } = {}
) {
  const db = getSqlDb();
  const safeName = sanitizeIdentifier(tableName);
  const columns = db.prepare(`PRAGMA table_info("${safeName}")`).all() as any[];
  const pkCol = columns.find((c) => c.pk === 1)?.name || columns[0]?.name || 'rowid';

  const page = Math.max(1, options.page || 1);
  const limit = Math.min(500, Math.max(1, options.limit || 100));
  const offset = (page - 1) * limit;

  let whereClause = '';
  const params: any[] = [];

  if (options.search && columns.length > 0) {
    const textCols = columns.filter((c) => !c.type || c.type.toUpperCase().includes('CHAR') || c.type.toUpperCase().includes('TEXT'));
    if (textCols.length > 0) {
      whereClause = ' WHERE ' + textCols.map((c) => `LOWER("${c.name}") LIKE ?`).join(' OR ');
      const searchPattern = `%${options.search.toLowerCase()}%`;
      for (let i = 0; i < textCols.length; i++) {
        params.push(searchPattern);
      }
    }
  }

  const countQuery = `SELECT COUNT(*) as total FROM "${safeName}"${whereClause}`;
  const totalCountRow = db.prepare(countQuery).all(...params)[0] as any;
  const total = totalCountRow ? Number(totalCountRow.total) : 0;

  const dataQuery = `SELECT * FROM "${safeName}"${whereClause} ORDER BY "${pkCol}" DESC LIMIT ? OFFSET ?`;
  const rows = db.prepare(dataQuery).all(...params, limit, offset);

  return {
    tableName: safeName,
    primaryKey: pkCol,
    columns: columns.map((c) => ({
      name: c.name,
      type: c.type || 'TEXT',
      pk: c.pk === 1,
      notNull: c.notnull === 1,
      defaultValue: c.dflt_value,
    })),
    total,
    page,
    limit,
    rows,
  };
}

export function createNewTable(tableName: string, columns: ColumnDefinition[]): { success: boolean; message: string } {
  const db = getSqlDb();
  const safeName = sanitizeIdentifier(tableName.trim());

  if (!columns || columns.length === 0) {
    throw new Error('ต้องระบุอย่างน้อย 1 คอลัมน์สำหรับตารางใหม่');
  }

  const existing = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").all(safeName);
  if (existing.length > 0) {
    throw new Error(`ตาราง "${safeName}" มีอยู่ในฐานข้อมูลแล้ว`);
  }

  const colDefs = columns.map((col) => {
    const cName = sanitizeIdentifier(col.name.trim());
    const cType = (col.type || 'TEXT').toUpperCase();
    const parts = [`"${cName}"`, cType];
    if (col.primaryKey) parts.push('PRIMARY KEY');
    if (col.notNull) parts.push('NOT NULL');
    if (col.defaultValue !== undefined && col.defaultValue !== null && col.defaultValue !== '') {
      if (typeof col.defaultValue === 'number') {
        parts.push(`DEFAULT ${col.defaultValue}`);
      } else {
        parts.push(`DEFAULT '${String(col.defaultValue).replace(/'/g, "''")}'`);
      }
    }
    return parts.join(' ');
  });

  const sql = `CREATE TABLE "${safeName}" (\n  ${colDefs.join(',\n  ')}\n);`;
  db.exec(sql);

  return {
    success: true,
    message: `สร้างตาราง "${safeName}" สำเร็จ (${columns.length} คอลัมน์)`,
  };
}

export function dropTable(tableName: string): { success: boolean; message: string } {
  const db = getSqlDb();
  const safeName = sanitizeIdentifier(tableName.trim());

  db.exec(`DROP TABLE IF EXISTS "${safeName}"`);
  return {
    success: true,
    message: `ลบตาราง "${safeName}" สำเร็จ`,
  };
}

export function addColumnToTable(tableName: string, column: ColumnDefinition): { success: boolean; message: string } {
  const db = getSqlDb();
  const safeTableName = sanitizeIdentifier(tableName);
  const colName = sanitizeIdentifier(column.name.trim());
  const colType = (column.type || 'TEXT').toUpperCase();

  const parts = [`ALTER TABLE "${safeTableName}" ADD COLUMN "${colName}"`, colType];
  if (column.notNull) parts.push('NOT NULL');
  if (column.defaultValue !== undefined && column.defaultValue !== null && column.defaultValue !== '') {
    if (typeof column.defaultValue === 'number') {
      parts.push(`DEFAULT ${column.defaultValue}`);
    } else {
      parts.push(`DEFAULT '${String(column.defaultValue).replace(/'/g, "''")}'`);
    }
  }

  db.exec(parts.join(' ') + ';');
  return {
    success: true,
    message: `เพิ่มคอลัมน์ "${colName}" ในตาราง "${safeTableName}" สำเร็จ`,
  };
}

export function insertRow(tableName: string, data: Record<string, any>): { success: boolean; message: string; row: any } {
  const db = getSqlDb();
  const safeName = sanitizeIdentifier(tableName);
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);

  if (keys.length === 0) {
    throw new Error('ต้องระบุข้อมูลอย่างน้อย 1 ฟิลด์');
  }

  const sanitizedKeys = keys.map(sanitizeIdentifier);
  const placeholders = sanitizedKeys.map(() => '?').join(', ');
  const sql = `INSERT INTO "${safeName}" (${sanitizedKeys.map((k) => `"${k}"`).join(', ')}) VALUES (${placeholders})`;

  const values = keys.map((k) => data[k]);
  const stmt = db.prepare(sql);
  stmt.run(...values);

  return {
    success: true,
    message: `เพิ่มข้อมูลในตาราง "${safeName}" สำเร็จ`,
    row: data,
  };
}

export function updateRow(
  tableName: string,
  primaryKeyCol: string,
  primaryKeyValue: any,
  data: Record<string, any>
): { success: boolean; message: string; affected: number } {
  const db = getSqlDb();
  const safeName = sanitizeIdentifier(tableName);
  const safePk = sanitizeIdentifier(primaryKeyCol);

  const keys = Object.keys(data).filter((k) => k !== primaryKeyCol && data[k] !== undefined);
  if (keys.length === 0) {
    throw new Error('ไม่มีข้อมูลที่เปลี่ยนแปลง');
  }

  const setClauses = keys.map((k) => `"${sanitizeIdentifier(k)}" = ?`).join(', ');
  const sql = `UPDATE "${safeName}" SET ${setClauses} WHERE "${safePk}" = ?`;
  const values = [...keys.map((k) => data[k]), primaryKeyValue];

  const stmt = db.prepare(sql);
  const result: any = stmt.run(...values);

  return {
    success: true,
    message: `อัปเดตข้อมูลในตาราง "${safeName}" สำเร็จ`,
    affected: result?.changes || 1,
  };
}

export function deleteRow(
  tableName: string,
  primaryKeyCol: string,
  primaryKeyValue: any
): { success: boolean; message: string; affected: number } {
  const db = getSqlDb();
  const safeName = sanitizeIdentifier(tableName);
  const safePk = sanitizeIdentifier(primaryKeyCol);

  const sql = `DELETE FROM "${safeName}" WHERE "${safePk}" = ?`;
  const stmt = db.prepare(sql);
  const result: any = stmt.run(primaryKeyValue);

  return {
    success: true,
    message: `ลบข้อมูลจากตาราง "${safeName}" สำเร็จ`,
    affected: result?.changes || 1,
  };
}

export function executeCustomQuery(sqlQuery: string, params: any[] = []): {
  success: boolean;
  type: 'select' | 'mutate' | 'ddl';
  columns?: string[];
  rows?: any[];
  rowCount?: number;
  changes?: number;
  message?: string;
  executionTimeMs: number;
} {
  const db = getSqlDb();
  const startTime = Date.now();
  const trimmed = sqlQuery.trim();

  try {
    const firstWord = trimmed.split(/\s+/)[0].toUpperCase();

    if (firstWord === 'SELECT' || firstWord === 'PRAGMA' || firstWord === 'EXPLAIN') {
      const stmt = db.prepare(trimmed);
      const rows = stmt.all(...params);
      const columns = rows.length > 0 ? Object.keys(rows[0] as object) : [];
      return {
        success: true,
        type: 'select',
        columns,
        rows,
        rowCount: rows.length,
        executionTimeMs: Date.now() - startTime,
      };
    } else {
      let changes = 0;
      if (trimmed.includes(';') && trimmed.split(';').filter((s) => s.trim().length > 0).length > 1) {
        db.exec(trimmed);
      } else {
        const stmt = db.prepare(trimmed);
        const res: any = stmt.run(...params);
        changes = res?.changes || 0;
      }

      return {
        success: true,
        type: firstWord === 'CREATE' || firstWord === 'DROP' || firstWord === 'ALTER' ? 'ddl' : 'mutate',
        changes,
        message: `ดำเนินการคำสั่ง SQL สำเร็จ (${firstWord})`,
        executionTimeMs: Date.now() - startTime,
      };
    }
  } catch (err: any) {
    return {
      success: false,
      type: 'mutate',
      message: err.message || 'เกิดข้อผิดพลาดในการประมวลผลคำสั่ง SQL',
      executionTimeMs: Date.now() - startTime,
    };
  }
}

export function syncFromWebPayload(payload: {
  users?: any[];
  employees?: any[];
  positions?: any[];
  departments?: any[];
  screens?: any[];
  permissions?: any[];
  routes?: any[];
  stops?: any[];
  routeStops?: any[];
  buses?: any[];
  trips?: any[];
  bookings?: any[];
  bookingDetails?: any[];
  deletedPositionIds?: string[];
}): { success: boolean; syncedCounts: Record<string, number>; timestamp: string } {
  const db = getSqlDb();
  const counts: Record<string, number> = {};

  db.exec('BEGIN TRANSACTION;');

  try {
    // 1. Departments
    if (payload.departments && Array.isArray(payload.departments)) {
      db.exec('DELETE FROM departments;');
      const stmt = db.prepare('INSERT OR REPLACE INTO departments (dept_id, dept_name) VALUES (?, ?)');
      for (const d of payload.departments) {
        stmt.run(d.id || d.dept_id, d.name || d.dept_name);
      }
      counts['departments'] = payload.departments.length;
    }

    // 2. Positions
    if (payload.positions && Array.isArray(payload.positions)) {
      db.exec('DELETE FROM positions;');
      const stmt = db.prepare('INSERT OR REPLACE INTO positions (pos_id, pos_name, description, is_system) VALUES (?, ?, ?, ?)');
      const deletedSet = new Set(Array.isArray(payload.deletedPositionIds) ? payload.deletedPositionIds : []);
      let insertedPosCount = 0;
      for (const p of payload.positions) {
        const pid = p.id || p.pos_id;
        if (!p.isSystem && pid !== 'POS01' && pid !== 'POS02' && deletedSet.has(pid)) {
          continue;
        }
        stmt.run(pid, p.name || p.pos_name, p.description || '', p.isSystem || pid === 'POS01' || pid === 'POS02' ? 1 : 0);
        insertedPosCount++;
      }
      counts['positions'] = insertedPosCount;
    }

    // 3. Employees
    if (payload.employees && Array.isArray(payload.employees)) {
      db.exec('DELETE FROM employees;');
      const stmt = db.prepare(
        'INSERT OR REPLACE INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const e of payload.employees) {
        stmt.run(
          e.id || e.emp_id,
          e.name || e.emp_name,
          sanitizePhoneDigits(e.tel),
          e.email || '',
          e.username,
          e.password || e.password_hash || 'password123',
          e.position_id || e.pos_id || 'POS01',
          e.department_id || e.dept_id || 'DEP01',
          e.status || 'active',
          e.created_at || new Date().toISOString()
        );
      }
      counts['employees'] = payload.employees.length;
    }

    // 4. Screens
    if (payload.screens && Array.isArray(payload.screens)) {
      db.exec('DELETE FROM screens;');
      const stmt = db.prepare('INSERT OR REPLACE INTO screens (screen_code, screen_name, description, category) VALUES (?, ?, ?, ?)');
      for (const s of payload.screens) {
        stmt.run(s.code || s.screen_code, s.name || s.screen_name, s.description || '', s.category || 'general');
      }
      counts['screens'] = payload.screens.length;
    }

    // 5. Permissions
    if (payload.permissions && Array.isArray(payload.permissions)) {
      db.exec('DELETE FROM permissions;');
      const stmt = db.prepare('INSERT OR REPLACE INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (?, ?, ?, ?)');
      for (const p of payload.permissions) {
        stmt.run(p.position_id || p.pos_id, p.screen_code, p.can_view ? 1 : 0, p.can_edit ? 1 : 0);
      }
      counts['permissions'] = payload.permissions.length;
    }

    // 6. App Users
    if (payload.users && Array.isArray(payload.users)) {
      db.exec('DELETE FROM app_users;');
      const stmt = db.prepare(
        'INSERT OR REPLACE INTO app_users (user_id, full_name, username, password_hash, email, tel, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );
      for (const u of payload.users) {
        stmt.run(
          u.id || u.user_id,
          u.name || u.full_name,
          u.username,
          u.password || u.password_hash || 'password123',
          u.email || '',
          sanitizePhoneDigits(u.tel),
          u.created_at || new Date().toISOString()
        );
      }
      counts['app_users'] = payload.users.length;
    }

    // 7. Buses
    if (payload.buses && Array.isArray(payload.buses)) {
      db.exec('DELETE FROM buses;');
      const stmt = db.prepare('INSERT OR REPLACE INTO buses (bus_id, license_plate, bus_type, capacity, status) VALUES (?, ?, ?, ?, ?)');
      for (const b of payload.buses) {
        stmt.run(b.id || b.bus_id, b.license_plate || b.plate || '', b.bus_type || b.type || 'รถตู้โดยสารปรับอากาศ', b.capacity || 15, b.status || 'active');
      }
      counts['buses'] = payload.buses.length;
    }

    // 8. Bus Routes
    if (payload.routes && Array.isArray(payload.routes)) {
      db.exec('DELETE FROM bus_routes;');
      const stmt = db.prepare('INSERT OR REPLACE INTO bus_routes (route_id, route_code, route_name, total_time_mins, status) VALUES (?, ?, ?, ?, ?)');
      for (const r of payload.routes) {
        const mins = r.total_time ?? r.total_time_mins ?? 30;
        stmt.run(r.id || r.route_id, r.code || r.route_code || r.id, r.name || r.route_name, mins, r.status || 'active');
      }
      counts['bus_routes'] = payload.routes.length;
    }

    // 9. Stops
    if (payload.stops && Array.isArray(payload.stops)) {
      db.exec('DELETE FROM stops;');
      const stmt = db.prepare('INSERT OR REPLACE INTO stops (stop_id, stop_name, location_desc) VALUES (?, ?, ?)');
      for (const s of payload.stops) {
        stmt.run(s.id || s.stop_id, s.name || s.stop_name, s.location_desc || s.location || '');
      }
      counts['stops'] = payload.stops.length;
    }

    // 10. Route Stops
    if (payload.routeStops && Array.isArray(payload.routeStops)) {
      db.exec('DELETE FROM route_stops;');
      const stmt = db.prepare('INSERT OR REPLACE INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES (?, ?, ?, ?, ?, ?)');
      for (const rs of payload.routeStops) {
        stmt.run(rs.id || rs.rs_id, rs.route_id, rs.stop_id, rs.sequence_order || rs.sequence || 1, rs.time_from_prev || 0, rs.status || 'active');
      }
      counts['route_stops'] = payload.routeStops.length;
    }

    // 11. Trips
    if (payload.trips && Array.isArray(payload.trips)) {
      const busCapRows = db.prepare('SELECT bus_id, capacity FROM buses').all() as { bus_id: string; capacity: number }[];
      const busCapMap: Record<string, number> = {};
      for (const b of busCapRows) {
        busCapMap[b.bus_id] = Number(b.capacity);
      }

      const firstStopRows = db.prepare('SELECT route_id, stop_id FROM route_stops WHERE sequence_order = 1').all() as { route_id: string; stop_id: string }[];
      const firstStopMap: Record<string, string> = {};
      for (const fs of firstStopRows) {
        firstStopMap[fs.route_id] = fs.stop_id;
      }

      const validDrivers = db.prepare("SELECT emp_id FROM employees WHERE pos_id = 'POS02' ORDER BY emp_id ASC").all() as { emp_id: string }[];
      const allEmps = db.prepare('SELECT emp_id FROM employees ORDER BY emp_id ASC').all() as { emp_id: string }[];
      const validEmpSet = new Set(allEmps.map((e) => e.emp_id));
      const fallbackDriverId = validDrivers[0]?.emp_id || allEmps[0]?.emp_id || 'EMP002';

      const todayStr = getRealTodayDateStr();
      const tomorrowStr = getRealTomorrowDateStr();

      db.exec('DELETE FROM trips;');
      const stmt = db.prepare(
        'INSERT OR REPLACE INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence, completed_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const t of payload.trips) {
        const tripId = t.id || t.trip_id;
        const routeId = t.route_id || 'RT01';
        const busId = t.bus_id || 'BUS01';
        const rawDriver = t.employee_id || t.driver_emp_id || 'EMP002';
        const driverId = validEmpSet.has(rawDriver) ? rawDriver : fallbackDriverId;

        const actualCap = busCapMap[busId] || t.total_capacity || (busId === 'BUS01' || busId === 'BUS02' ? 9 : busId === 'BUS03' || busId === 'BUS04' ? 20 : 15);
        const defaultStopId = firstStopMap[routeId] || (routeId === 'RT03' ? 'STP04' : 'STP01');

        let sDate = t.service_date || todayStr;
        if (TODAY_TRIP_IDS.has(tripId)) {
          sDate = todayStr;
        } else if (TOMORROW_TRIP_IDS.has(tripId)) {
          sDate = tomorrowStr;
        } else if (sDate < todayStr) {
          sDate = todayStr;
        }

        const remSeats = t.remaining_seats !== undefined ? Math.max(0, Math.min(actualCap, Number(t.remaining_seats))) : actualCap;

        stmt.run(
          tripId,
          routeId,
          busId,
          driverId,
          sDate,
          t.departure_time || '',
          actualCap,
          remSeats,
          t.status || t.trip_status || 'scheduled',
          t.current_stop_id || defaultStopId,
          t.current_stop_sequence || 1,
          t.completed_at || null,
          t.created_at || new Date().toISOString()
        );
      }
      counts['trips'] = payload.trips.length;
    }

    // 12. Delete removed child booking_details & parent bookings first
    if (payload.bookingDetails && Array.isArray(payload.bookingDetails)) {
      const activeDetailIds = new Set(payload.bookingDetails.map((bd: any) => bd.id || bd.detail_id));
      const existingDetails = db.prepare('SELECT detail_id FROM booking_details').all() as any[];
      for (const ed of existingDetails) {
        if (!activeDetailIds.has(ed.detail_id)) {
          db.prepare('DELETE FROM booking_details WHERE detail_id = ?').run(ed.detail_id);
        }
      }
    }
    if (payload.bookings && Array.isArray(payload.bookings)) {
      const activeBookingIds = new Set(payload.bookings.map((b: any) => b.id || b.booking_id));
      const existingBookings = db.prepare('SELECT booking_id FROM bookings').all() as any[];
      for (const eb of existingBookings) {
        if (!activeBookingIds.has(eb.booking_id)) {
          db.prepare('DELETE FROM bookings WHERE booking_id = ?').run(eb.booking_id);
        }
      }
      if (payload.bookings.length > 0) {
        const stmt = db.prepare('INSERT OR REPLACE INTO bookings (booking_id, booking_code, user_id, created_at) VALUES (?, ?, ?, ?)');
        for (const b of payload.bookings) {
          stmt.run(b.id || b.booking_id, b.booking_code || b.code || b.id, b.user_id, b.created_at || new Date().toISOString());
        }
      }
      counts['bookings'] = payload.bookings.length;
    }

    // 13. Insert/Update Booking Details after parent Bookings exist
    if (payload.bookingDetails && Array.isArray(payload.bookingDetails)) {
      if (payload.bookingDetails.length > 0) {
        const stmt = db.prepare(
          'INSERT OR REPLACE INTO booking_details (detail_id, booking_id, trip_id, boarding_stop_id, dropoff_stop_id, seats_count, status, qr_code, booking_datetime, is_bus_passed, is_connecting, leg_index, total_legs, transfer_stop_id, connected_detail_id, journey_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        for (const bd of payload.bookingDetails) {
          stmt.run(
            bd.id || bd.detail_id,
            bd.booking_id,
            bd.trip_id,
            bd.boarding_stop_id || 'STP01',
            bd.dropoff_stop_id || 'STP02',
            bd.seats_count || 1,
            bd.status || 'confirmed',
            bd.qr_code || bd.id,
            bd.booking_datetime || new Date().toISOString(),
            bd.is_bus_passed ? 1 : 0,
            bd.is_connecting ? 1 : 0,
            bd.leg_index || 1,
            bd.total_legs || 1,
            bd.transfer_stop_id || null,
            bd.connected_detail_id || null,
            bd.journey_id || null
          );
        }
      }
      counts['booking_details'] = payload.bookingDetails.length;
    }

    // Clean up any orphaned booking_details or bookings
    db.prepare('DELETE FROM booking_details WHERE booking_id NOT IN (SELECT booking_id FROM bookings)').run();
    db.prepare('DELETE FROM bookings WHERE booking_id NOT IN (SELECT DISTINCT booking_id FROM booking_details)').run();

    // Strictly reconcile remaining_seats on every trip from actual active bookings
    db.prepare(`
      UPDATE trips
      SET remaining_seats = MAX(0, MIN(total_capacity, total_capacity - (
        SELECT COALESCE(SUM(seats_count), 0)
        FROM booking_details
        WHERE booking_details.trip_id = trips.trip_id AND booking_details.status != 'cancelled'
      )))
    `).run();

    db.exec('COMMIT;');
    return {
      success: true,
      syncedCounts: counts,
      timestamp: new Date().toISOString(),
    };
  } catch (err: any) {
    db.exec('ROLLBACK;');
    throw new Error(`เกิดข้อผิดพลาดในการซิงค์ข้อมูลลง SQL: ${err.message}`);
  }
}

/**
 * Reconciles and repairs SQLite database in real-time:
 * - Updates standard trip service_date to real-time Today / Tomorrow
 * - Syncs trips.total_capacity with buses.capacity
 * - Populates missing trips.current_stop_id from route_stops sequence 1
 * - Strips hyphens from tel in app_users and employees
 * - Reconciles remaining_seats = total_capacity - active booked seats
 * - Ensures POS03 and SCR01-SCR06 exist
 */
export function reconcileDatabaseIntegrity(seedData?: {
  positions?: any[];
  screens?: any[];
  permissions?: any[];
  routes?: any[];
  routeStops?: any[];
}): void {
  const db = getSqlDb();
  const todayStr = getRealTodayDateStr();
  const tomorrowStr = getRealTomorrowDateStr();

  try {
    // 1. Clean phone numbers (strip hyphens & non-digits) in app_users and employees
    const users = db.prepare('SELECT user_id, tel FROM app_users').all() as { user_id: string; tel: string }[];
    const updUserTel = db.prepare('UPDATE app_users SET tel = ? WHERE user_id = ?');
    for (const u of users) {
      const cleaned = sanitizePhoneDigits(u.tel);
      if (u.tel !== cleaned) {
        updUserTel.run(cleaned, u.user_id);
      }
    }

    const emps = db.prepare('SELECT emp_id, tel FROM employees').all() as { emp_id: string; tel: string }[];
    const updEmpTel = db.prepare('UPDATE employees SET tel = ? WHERE emp_id = ?');
    for (const e of emps) {
      const cleaned = sanitizePhoneDigits(e.tel);
      if (e.tel !== cleaned) {
        updEmpTel.run(cleaned, e.emp_id);
      }
    }

    // 2. Ensure core positions and screens (SCR01-SCR06) are complete without resurrecting deleted custom roles
    if (seedData?.positions) {
      const existingPosCountRow = db.prepare('SELECT COUNT(*) as c FROM positions').get() as { c: number } | undefined;
      const hasExistingPositions = Number(existingPosCountRow?.c || 0) > 0;
      const insPos = db.prepare('INSERT OR IGNORE INTO positions (pos_id, pos_name, description, is_system) VALUES (?, ?, ?, ?)');
      for (const p of seedData.positions) {
        if (!hasExistingPositions || p.isSystem || p.id === 'POS01' || p.id === 'POS02') {
          insPos.run(p.id, p.name, p.description || '', p.isSystem || p.id === 'POS01' || p.id === 'POS02' ? 1 : 0);
        }
      }
    }
    if (seedData?.screens) {
      const upsertScr = db.prepare('INSERT OR REPLACE INTO screens (screen_code, screen_name, description, category) VALUES (?, ?, ?, ?)');
      for (const s of seedData.screens) {
        upsertScr.run(s.code, s.name, s.description || '', s.category || 'general');
      }
    }
    const activePosIds = new Set(
      (db.prepare('SELECT pos_id FROM positions').all() as { pos_id: string }[]).map((r) => r.pos_id)
    );
    db.prepare('DELETE FROM permissions WHERE pos_id NOT IN (SELECT pos_id FROM positions)').run();
    if (seedData?.permissions) {
      const insPerm = db.prepare('INSERT OR IGNORE INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (?, ?, ?, ?)');
      for (const pm of seedData.permissions) {
        if (activePosIds.has(pm.position_id)) {
          insPerm.run(pm.position_id, pm.screen_code, pm.can_view ? 1 : 0, pm.can_edit ? 1 : 0);
        }
      }
    }
    // Guarantee POS01 retains full access to SCR02 & SCR03
    if (activePosIds.has('POS01')) {
      const lockPerm = db.prepare('INSERT OR REPLACE INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (?, ?, 1, 1)');
      lockPerm.run('POS01', 'SCR02');
      lockPerm.run('POS01', 'SCR03');
    }
    if (seedData?.routes) {
      const updRoute = db.prepare('UPDATE bus_routes SET total_time_mins = ?, route_name = ? WHERE route_id = ?');
      for (const r of seedData.routes) {
        updRoute.run(r.total_time ?? 30, r.name, r.id);
      }
    }

    // 3. Real-time dates for trips (Today & Tomorrow)
    const allTrips = db.prepare('SELECT trip_id, route_id, bus_id, driver_emp_id, service_date, current_stop_id FROM trips').all() as any[];
    const updTripDate = db.prepare('UPDATE trips SET service_date = ? WHERE trip_id = ?');
    for (const t of allTrips) {
      let targetDate = t.service_date;
      if (TODAY_TRIP_IDS.has(t.trip_id)) {
        targetDate = todayStr;
      } else if (TOMORROW_TRIP_IDS.has(t.trip_id)) {
        targetDate = tomorrowStr;
      } else if (!targetDate || targetDate < todayStr) {
        targetDate = todayStr;
      }
      if (targetDate !== t.service_date) {
        updTripDate.run(targetDate, t.trip_id);
      }
    }

    // 4. Fix trips.total_capacity to match buses.capacity
    db.prepare(`
      UPDATE trips
      SET total_capacity = COALESCE(
        (SELECT capacity FROM buses WHERE buses.bus_id = trips.bus_id),
        total_capacity
      )
    `).run();

    // 5. Fix missing current_stop_id to first stop of route
    db.prepare(`
      UPDATE trips
      SET current_stop_id = (
        SELECT stop_id FROM route_stops
        WHERE route_stops.route_id = trips.route_id AND route_stops.sequence_order = 1
        LIMIT 1
      ),
      current_stop_sequence = COALESCE(current_stop_sequence, 1)
      WHERE current_stop_id IS NULL OR current_stop_id = ''
    `).run();

    // 6. Ensure driver_emp_id points to an existing employee
    const validDrivers = db.prepare("SELECT emp_id FROM employees WHERE pos_id = 'POS02' ORDER BY emp_id ASC").all() as { emp_id: string }[];
    const allLiveEmps = db.prepare('SELECT emp_id FROM employees ORDER BY emp_id ASC').all() as { emp_id: string }[];
    const fallbackDriver = validDrivers[0]?.emp_id || allLiveEmps[0]?.emp_id;
    if (fallbackDriver) {
      db.prepare(`
        UPDATE trips
        SET driver_emp_id = ?
        WHERE driver_emp_id NOT IN (SELECT emp_id FROM employees)
      `).run(fallbackDriver);
    }

    // 7. Clean cancelled / orphaned bookings and strictly recalculate remaining_seats
    db.prepare("DELETE FROM booking_details WHERE status = 'cancelled'").run();
    db.prepare('DELETE FROM booking_details WHERE booking_id NOT IN (SELECT booking_id FROM bookings)').run();
    db.prepare('DELETE FROM bookings WHERE booking_id NOT IN (SELECT DISTINCT booking_id FROM booking_details)').run();

    db.prepare(`
      UPDATE trips
      SET remaining_seats = MAX(0, MIN(total_capacity, total_capacity - (
        SELECT COALESCE(SUM(seats_count), 0)
        FROM booking_details
        WHERE booking_details.trip_id = trips.trip_id AND booking_details.status != 'cancelled'
      )))
    `).run();
  } catch (err: any) {
    console.warn('[SQLite Reconcile Warning]:', err?.message);
  }
}

export function getAllTablesDataDump(): Record<string, any[]> {
  const db = getSqlDb();
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .all() as { name: string }[];

  const dump: Record<string, any[]> = {};
  for (const t of tables) {
    dump[t.name] = db.prepare(`SELECT * FROM "${t.name}"`).all();
  }
  return dump;
}

export function exportFullSqlScript(format: 'oracle' | 'sqlite' = 'sqlite'): string {
  const db = getSqlDb();
  const tables = listAllTables();
  const lines: string[] = [];

  const timestamp = new Date().toISOString();

  if (format === 'oracle') {
    lines.push('-- ====================================================================');
    lines.push('-- MUT SHUTTLE BUS SYSTEM - ORACLE DATABASE SCRIPT');
    lines.push(`-- Generated: ${timestamp}`);
    lines.push('-- มหาวิทยาลัยเทคโนโลยีมหานคร (MUT)');
    lines.push('-- ====================================================================');
    lines.push('SET DEFINE OFF;');
    lines.push('');

    // Drop tables
    for (const t of [...tables].reverse()) {
      lines.push(`BEGIN EXECUTE IMMEDIATE 'DROP TABLE ${t.name.toUpperCase()} CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;\n/`);
    }
    lines.push('');

    // Create and Insert
    for (const t of tables) {
      lines.push(`-- ----------------------------------------------------`);
      lines.push(`-- Table: ${t.name.toUpperCase()}`);
      lines.push(`-- ----------------------------------------------------`);

      const colDefs = t.columns.map((col) => {
        let type = 'VARCHAR2(255 CHAR)';
        const uType = (col.type || '').toUpperCase();
        if (uType.includes('INT')) type = 'NUMBER';
        else if (uType.includes('REAL') || uType.includes('FLOAT') || uType.includes('NUMERIC')) type = 'NUMBER';
        else if (uType.includes('TIMESTAMP') || uType.includes('DATE')) type = 'TIMESTAMP';
        else if (uType.includes('TEXT') || uType.includes('CHAR')) type = 'VARCHAR2(500 CHAR)';

        const parts = [`    ${col.name.toUpperCase()} ${type}`];
        if (col.pk === 1) parts.push('PRIMARY KEY');
        else if (col.notnull === 1) parts.push('NOT NULL');
        return parts.join(' ');
      });

      lines.push(`CREATE TABLE ${t.name.toUpperCase()} (\n${colDefs.join(',\n')}\n);`);
      lines.push('');

      // Inserts
      const rows = db.prepare(`SELECT * FROM "${t.name}"`).all();
      for (const row of rows) {
        const colNames = Object.keys(row as object);
        const colVals = colNames.map((col) => {
          const val = (row as any)[col];
          if (val === null || val === undefined) return 'NULL';
          if (typeof val === 'number') return String(val);
          return `'${String(val).replace(/'/g, "''")}'`;
        });
        lines.push(`INSERT INTO ${t.name.toUpperCase()} (${colNames.map((c) => c.toUpperCase()).join(', ')}) VALUES (${colVals.join(', ')});`);
      }
      lines.push('COMMIT;');
      lines.push('');
    }
  } else {
    // SQLite
    lines.push('-- ====================================================================');
    lines.push('-- MUT SHUTTLE BUS SYSTEM - SQLITE DUMP SCRIPT');
    lines.push(`-- Generated: ${timestamp}`);
    lines.push('-- ====================================================================');
    lines.push('PRAGMA foreign_keys = OFF;');
    lines.push('BEGIN TRANSACTION;');
    lines.push('');

    for (const t of tables) {
      lines.push(`DROP TABLE IF EXISTS "${t.name}";`);
      const schemaRow = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name = ?").all(t.name)[0] as any;
      if (schemaRow && schemaRow.sql) {
        lines.push(schemaRow.sql + ';');
      }

      const rows = db.prepare(`SELECT * FROM "${t.name}"`).all();
      for (const row of rows) {
        const colNames = Object.keys(row as object);
        const colVals = colNames.map((col) => {
          const val = (row as any)[col];
          if (val === null || val === undefined) return 'NULL';
          if (typeof val === 'number') return String(val);
          return `'${String(val).replace(/'/g, "''")}'`;
        });
        lines.push(`INSERT INTO "${t.name}" (${colNames.map((c) => `"${c}"`).join(', ')}) VALUES (${colVals.join(', ')});`);
      }
      lines.push('');
    }

    lines.push('COMMIT;');
    lines.push('PRAGMA foreign_keys = ON;');
  }

  return lines.join('\n');
}

import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import fs from 'fs';
import {
  getDatabase,
  authenticate,
  registerNewUser,
  registerNewEmployee,
  syncAuthenticatedSession,
  createBooking,
  createConnectingBooking,
  deleteEmployee,
  deleteUser,
  updateUser,
  updateEmployee,
  convertUserToEmployee,
  convertEmployeeToUser,
  resetDatabase,
  createRoute,
  updateRoute,
  deleteRoute,
  addNewStopMaster,
  addStopToRoute,
  updateRouteStopTime,
  removeStopFromRoute,
  reorderRouteStops,
} from './src/data/mockDatabase.ts';
import { executeOracleQuery, testOracleConnection, initOracleIfReachable, isOracleLive } from './server/db.ts';
import {
  getSqlDb,
  listAllTables,
  getTableData,
  createNewTable,
  dropTable,
  addColumnToTable,
  insertRow,
  updateRow,
  deleteRow,
  executeCustomQuery,
  syncFromWebPayload,
  reconcileDatabaseIntegrity,
  sanitizePhoneDigits,
  getRealTodayDateStr,
  getAllTablesDataDump,
  exportFullSqlScript,
} from './server/sqlDb.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
if (fs.existsSync(path.resolve(__dirname, '.env.example'))) {
  dotenv.config({ path: path.resolve(__dirname, '.env.example') });
}

function updateTripStatus(tripId: string, status: any, meta: any = {}): boolean {
  const db = getDatabase();
  const trip = db.trips.find((t) => t.id === tripId);
  if (trip) {
    trip.status = status;
    if (meta.current_stop_id) trip.current_stop_id = meta.current_stop_id;
    if (meta.current_stop_sequence) trip.current_stop_sequence = meta.current_stop_sequence;
    if (meta.completed_at) trip.completed_at = meta.completed_at;
  }
  try {
    getSqlDb()
      .prepare(`
        UPDATE trips 
        SET trip_status = ?,
            current_stop_id = COALESCE(?, current_stop_id),
            current_stop_sequence = COALESCE(?, current_stop_sequence),
            completed_at = COALESCE(?, completed_at)
        WHERE trip_id = ?
      `)
      .run(status, meta.current_stop_id || null, meta.current_stop_sequence || null, meta.completed_at || null, tripId);
  } catch {
    // ignore
  }

  // Sync to Oracle DB in background
  try {
    executeOracleQuery(
      `UPDATE trips 
       SET trip_status = :p_status,
           current_stop_id = NVL(:p_stop_id, current_stop_id),
           current_stop_sequence = NVL(:p_stop_seq, current_stop_sequence),
           completed_at = CASE WHEN :p_is_completed = 1 THEN CURRENT_TIMESTAMP ELSE completed_at END
       WHERE trip_id = :p_trip_id`,
      {
        p_status: status,
        p_stop_id: meta.current_stop_id || null,
        p_stop_seq: meta.current_stop_sequence !== undefined ? Number(meta.current_stop_sequence) : null,
        p_is_completed: status === 'completed' ? 1 : 0,
        p_trip_id: tripId,
      }
    ).catch(() => {});
  } catch {
    // ignore
  }
  return true;
}

function updateBoardingStatus(bookingId: string, status: any): boolean {
  let updated = false;
  try {
    const res: any = getSqlDb()
      .prepare(`
        UPDATE booking_details 
        SET status = ? 
        WHERE LOWER(detail_id) = LOWER(?) 
           OR LOWER(booking_id) = LOWER(?) 
           OR LOWER(qr_code) = LOWER(?)
           OR booking_id IN (SELECT booking_id FROM bookings WHERE LOWER(booking_code) = LOWER(?))
      `)
      .run(status, bookingId, bookingId, bookingId, bookingId);
    if (res && res.changes > 0) updated = true;
  } catch (err: any) {
    console.warn('[updateBoardingStatus SQLite error]:', err?.message);
  }

  try {
    const db = getDatabase();
    const cleanId = (bookingId || '').trim().toLowerCase();
    const details = db.bookingDetails.filter(
      (b) =>
        (b.id && b.id.toLowerCase() === cleanId) ||
        (b.booking_id && b.booking_id.toLowerCase() === cleanId) ||
        (b.qr_code && b.qr_code.toLowerCase() === cleanId)
    );
    for (const d of details) {
      d.status = status;
      updated = true;
    }
  } catch {
    // ignore
  }

  // Sync to Oracle in background
  try {
    executeOracleQuery(
      `UPDATE booking_details 
       SET status = :status 
       WHERE LOWER(detail_id) = LOWER(:id) 
          OR LOWER(booking_id) = LOWER(:id) 
          OR LOWER(qr_code) = LOWER(:id)
          OR booking_id IN (SELECT booking_id FROM bookings WHERE LOWER(booking_code) = LOWER(:id))`,
      { status, id: bookingId }
    ).catch(() => {});
  } catch {
    // ignore
  }
  return updated;
}

let lastOraclePullAt = 0;
let oracleMutationCount = 0;

const DAILY_SCHEDULE_TEMPLATES_SERVER = [
  { r: 'RT01', b: 'BUS01', d: 'EMP002', t: '09:30', c: 9 },
  { r: 'RT01', b: 'BUS01', d: 'EMP002', t: '11:00', c: 9 },
  { r: 'RT01', b: 'BUS03', d: 'EMP002', t: '13:00', c: 20 },
  { r: 'RT01', b: 'BUS03', d: 'EMP002', t: '15:00', c: 20 },
  { r: 'RT01', b: 'BUS03', d: 'EMP002', t: '17:00', c: 20 },
  { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '08:30', c: 9 },
  { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '10:00', c: 9 },
  { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '12:30', c: 9 },
  { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '14:30', c: 9 },
  { r: 'RT02', b: 'BUS04', d: 'EMP003', t: '16:30', c: 20 },
  { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '18:00', c: 9 },
  { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '08:00', c: 15 },
  { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '10:30', c: 15 },
  { r: 'RT03', b: 'BUS05', d: 'EMP003', t: '12:00', c: 15 },
  { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '14:00', c: 15 },
  { r: 'RT03', b: 'BUS05', d: 'EMP003', t: '16:00', c: 15 },
  { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '17:30', c: 15 },
];

function resolveTripSeedMeta(tripId: string, meta: any = {}) {
  let routeId = meta.routeId || meta.route_id || (tripId.includes('RT02') ? 'RT02' : tripId.includes('RT03') ? 'RT03' : 'RT01');
  let busId = meta.busId || meta.bus_id || (routeId === 'RT02' ? 'BUS02' : routeId === 'RT03' ? 'BUS05' : 'BUS01');
  let driverId = meta.driverId || meta.employee_id || meta.driver_emp_id || (routeId === 'RT02' ? 'EMP003' : 'EMP002');
  let depTime = meta.departureTime || meta.departure_time || '09:30';
  let sDate = meta.serviceDate || meta.service_date || getRealTodayDateStr();
  let capacity = Number(meta.capacity || meta.total_capacity || 0) || (busId === 'BUS01' || busId === 'BUS02' ? 9 : busId === 'BUS03' || busId === 'BUS04' ? 20 : 15);

  const dynMatch = String(tripId).match(/^TRP_(\d{4})(\d{2})(\d{2})_(\d{2})$/);
  if (dynMatch) {
    sDate = meta.serviceDate || meta.service_date || `${dynMatch[1]}-${dynMatch[2]}-${dynMatch[3]}`;
    const tplIdx = parseInt(dynMatch[4], 10) - 1;
    if (DAILY_SCHEDULE_TEMPLATES_SERVER[tplIdx]) {
      const tpl = DAILY_SCHEDULE_TEMPLATES_SERVER[tplIdx];
      routeId = meta.routeId || meta.route_id || tpl.r;
      busId = meta.busId || meta.bus_id || tpl.b;
      driverId = meta.driverId || meta.employee_id || meta.driver_emp_id || tpl.d;
      depTime = meta.departureTime || meta.departure_time || tpl.t;
      capacity = Number(meta.capacity || meta.total_capacity || 0) || tpl.c;
    }
  }
  return { routeId, busId, driverId, depTime, sDate, capacity };
}

async function ensureOracleTripExists(tripId: string, meta: any = {}): Promise<void> {
  if (!tripId || !isOracleLive()) return;
  const chk = await executeOracleQuery(`SELECT trip_id FROM trips WHERE trip_id = :p_trip_id`, { p_trip_id: tripId });
  if (chk.success && Array.isArray(chk.rows) && chk.rows.length > 0) return;

  const resolved = resolveTripSeedMeta(tripId, meta);
  let driverId = resolved.driverId;
  const drvChk = await executeOracleQuery(`SELECT emp_id FROM employees WHERE emp_id = :p_driver_id`, { p_driver_id: driverId });
  if (!drvChk.rows || drvChk.rows.length === 0) {
    const fbDrv = await executeOracleQuery(
      `SELECT emp_id FROM employees ORDER BY CASE WHEN pos_id = 'POS02' THEN 0 ELSE 1 END, emp_id ASC`
    );
    if (fbDrv.rows && fbDrv.rows.length > 0) {
      driverId = fbDrv.rows[0].EMP_ID || fbDrv.rows[0].emp_id;
    }
  }

  const firstStopId = resolved.routeId === 'RT03' ? 'STP04' : 'STP01';
  await executeOracleQuery(
    `MERGE INTO trips t
     USING (SELECT :p_trip_id AS trip_id FROM DUAL) src
     ON (t.trip_id = src.trip_id)
     WHEN NOT MATCHED THEN
       INSERT (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
       VALUES (src.trip_id, :p_route_id, :p_bus_id, :p_driver_id, :p_service_date, :p_dep_time, :p_cap, :p_rem, 'scheduled', :p_cur_stop, 1)`,
    {
      p_trip_id: tripId,
      p_route_id: resolved.routeId,
      p_bus_id: resolved.busId,
      p_driver_id: driverId,
      p_service_date: resolved.sDate,
      p_dep_time: resolved.depTime,
      p_cap: resolved.capacity,
      p_rem: resolved.capacity,
      p_cur_stop: firstStopId,
    }
  );
}

async function upsertOracleBookingHeader(bookingId: string, bookingCode: string, userId: string): Promise<void> {
  if (!isOracleLive()) return;
  const sql = `MERGE INTO bookings b
               USING (SELECT :p_booking_id AS booking_id, :p_booking_code AS booking_code, :p_user_id AS user_id FROM DUAL) src
               ON (b.booking_id = src.booking_id)
               WHEN MATCHED THEN
                 UPDATE SET b.booking_code = src.booking_code, b.user_id = src.user_id
               WHEN NOT MATCHED THEN
                 INSERT (booking_id, booking_code, user_id, created_at)
                 VALUES (src.booking_id, src.booking_code, src.user_id, CURRENT_TIMESTAMP)`;
  const binds = { p_booking_id: bookingId, p_booking_code: bookingCode, p_user_id: userId };
  try {
    await executeOracleQuery(sql, binds);
  } catch (err: any) {
    if (String(err?.message || '').includes('ORA-02291')) {
      try {
        const fkRes = await executeOracleQuery(
          `SELECT constraint_name FROM user_constraints WHERE table_name = 'BOOKINGS' AND constraint_type = 'R'`
        );
        for (const r of fkRes.rows || []) {
          const cName = r.CONSTRAINT_NAME || r.constraint_name;
          if (cName && /^[A-Za-z0-9_]+$/.test(cName)) {
            await executeOracleQuery(`ALTER TABLE bookings DROP CONSTRAINT ${cName}`);
          }
        }
      } catch {}
      await executeOracleQuery(sql, binds);
      return;
    }
    throw err;
  }
}

async function syncOracleToSqliteIfLive(force = false): Promise<void> {
  if (!isOracleLive()) return;
  if (!force && oracleMutationCount > 0) return;
  const now = Date.now();
  if (!force && now - lastOraclePullAt < 2500) return;
  lastOraclePullAt = now;

  try {
    const [empRes, userRes, posRes, permRes, bkgRes, bkdRes] = await Promise.all([
      executeOracleQuery('SELECT * FROM employees ORDER BY emp_id ASC'),
      executeOracleQuery('SELECT * FROM app_users ORDER BY user_id ASC'),
      executeOracleQuery('SELECT * FROM positions ORDER BY pos_id ASC'),
      executeOracleQuery('SELECT * FROM permissions ORDER BY pos_id ASC, screen_code ASC'),
      executeOracleQuery('SELECT * FROM bookings ORDER BY created_at DESC'),
      executeOracleQuery("SELECT * FROM booking_details WHERE status != 'cancelled' ORDER BY booking_datetime DESC"),
    ]);

    const sqlDb = getSqlDb();

    if (posRes.success && Array.isArray(posRes.rows) && posRes.rows.length > 0) {
      sqlDb.prepare('DELETE FROM positions').run();
      const insPos = sqlDb.prepare('INSERT OR REPLACE INTO positions (pos_id, pos_name, description, is_system) VALUES (?, ?, ?, ?)');
      for (const r of posRes.rows) {
        insPos.run(r.POS_ID || r.pos_id, r.POS_NAME || r.pos_name, r.DESCRIPTION || r.description || '', Number(r.IS_SYSTEM ?? r.is_system ?? 0) ? 1 : 0);
      }
    }

    if (permRes.success && Array.isArray(permRes.rows) && permRes.rows.length > 0) {
      sqlDb.prepare('DELETE FROM permissions').run();
      const insPerm = sqlDb.prepare('INSERT OR REPLACE INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (?, ?, ?, ?)');
      for (const r of permRes.rows) {
        insPerm.run(r.POS_ID || r.pos_id, r.SCREEN_CODE || r.screen_code, Number(r.CAN_VIEW ?? r.can_view ?? 0) ? 1 : 0, Number(r.CAN_EDIT ?? r.can_edit ?? 0) ? 1 : 0);
      }
    }

    if (empRes.success && Array.isArray(empRes.rows)) {
      sqlDb.prepare('DELETE FROM employees').run();
      const insEmp = sqlDb.prepare(
        'INSERT OR REPLACE INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const r of empRes.rows) {
        insEmp.run(
          r.EMP_ID || r.emp_id,
          r.EMP_NAME || r.emp_name,
          sanitizePhoneDigits(r.TEL || r.tel || ''),
          r.EMAIL || r.email || '',
          r.USERNAME || r.username,
          r.PASSWORD_HASH || r.password_hash || 'password123',
          r.POS_ID || r.pos_id || 'POS02',
          r.DEPT_ID || r.dept_id || 'DEP02',
          r.STATUS || r.status || 'active',
          String(r.CREATED_AT || r.created_at || new Date().toISOString())
        );
      }
    }

    if (userRes.success && Array.isArray(userRes.rows)) {
      sqlDb.prepare('DELETE FROM app_users').run();
      const insUsr = sqlDb.prepare(
        'INSERT OR REPLACE INTO app_users (user_id, full_name, username, password_hash, email, tel, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );
      for (const r of userRes.rows) {
        insUsr.run(
          r.USER_ID || r.user_id,
          r.FULL_NAME || r.full_name,
          r.USERNAME || r.username,
          r.PASSWORD_HASH || r.password_hash || 'password123',
          r.EMAIL || r.email || '',
          sanitizePhoneDigits(r.TEL || r.tel || ''),
          String(r.CREATED_AT || r.created_at || new Date().toISOString())
        );
      }
    }

    if (bkgRes.success && Array.isArray(bkgRes.rows) && bkdRes.success && Array.isArray(bkdRes.rows)) {
      sqlDb.prepare('DELETE FROM booking_details').run();
      sqlDb.prepare('DELETE FROM bookings').run();
      const insBkg = sqlDb.prepare('INSERT OR REPLACE INTO bookings (booking_id, booking_code, user_id, created_at) VALUES (?, ?, ?, ?)');
      for (const r of bkgRes.rows) {
        insBkg.run(r.BOOKING_ID || r.booking_id, r.BOOKING_CODE || r.booking_code, r.USER_ID || r.user_id, String(r.CREATED_AT || r.created_at || new Date().toISOString()));
      }
      const insBkd = sqlDb.prepare(
        'INSERT OR REPLACE INTO booking_details (detail_id, booking_id, trip_id, boarding_stop_id, dropoff_stop_id, seats_count, status, qr_code, booking_datetime, is_bus_passed, is_connecting, leg_index, total_legs, transfer_stop_id, connected_detail_id, journey_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const r of bkdRes.rows) {
        insBkd.run(
          r.DETAIL_ID || r.detail_id,
          r.BOOKING_ID || r.booking_id,
          r.TRIP_ID || r.trip_id,
          r.BOARDING_STOP_ID || r.boarding_stop_id,
          r.DROPOFF_STOP_ID || r.dropoff_stop_id,
          Number(r.SEATS_COUNT ?? r.seats_count ?? 1),
          r.STATUS || r.status || 'confirmed',
          r.QR_CODE || r.qr_code,
          String(r.BOOKING_DATETIME || r.booking_datetime || new Date().toISOString()),
          Number(r.IS_BUS_PASSED ?? r.is_bus_passed ?? 0) ? 1 : 0,
          Number(r.IS_CONNECTING ?? r.is_connecting ?? 0) ? 1 : 0,
          Number(r.LEG_INDEX ?? r.leg_index ?? 1),
          Number(r.TOTAL_LEGS ?? r.total_legs ?? 1),
          r.TRANSFER_STOP_ID || r.transfer_stop_id || null,
          r.CONNECTED_DETAIL_ID || r.connected_detail_id || null,
          r.JOURNEY_ID || r.journey_id || null
        );
      }
      sqlDb.prepare(`
        UPDATE trips 
        SET remaining_seats = MAX(0, MIN(total_capacity, total_capacity - (
          SELECT COALESCE(SUM(seats_count), 0) FROM booking_details WHERE trip_id = trips.trip_id AND status != 'cancelled'
        )))
      `).run();
    }
  } catch (err: any) {
    console.warn('[Oracle->SQLite Sync Warning]:', err?.message);
  }
}

async function startServer() {
  const app = express();
  // Always bind to port 3000 in accordance with AI Studio guidelines
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Initialize SQLite database and probe Oracle connectivity if running on campus/local PC
  try {
    const sqliteDb = getSqlDb();
    const initialData = getDatabase();
    const countCheck = sqliteDb.prepare('SELECT COUNT(*) as c FROM app_users').all()[0] as any;
    if (!countCheck || Number(countCheck.c) === 0) {
      syncFromWebPayload(initialData);
      console.log('[SQLite DB] Initial data successfully synchronized into mut_shuttle.db');
    } else {
      reconcileDatabaseIntegrity({
        positions: initialData.positions,
        screens: initialData.screens,
        permissions: initialData.permissions,
        routes: initialData.routes,
        routeStops: initialData.routeStops,
      });
    }
    initOracleIfReachable()
      .then((live) => {
        if (live) return syncOracleToSqliteIfLive(true);
      })
      .catch(() => {});
  } catch (err: any) {
    console.warn('[SQLite DB Init]:', err?.message);
  }

  // 1. Health check & DB Status
  app.get('/api/health', async (_req, res) => {
    const oracleStatus = await testOracleConnection();
    let sqliteStatus = 'connected';
    let tableCount = 0;
    try {
      tableCount = listAllTables().length;
    } catch {
      sqliteStatus = 'error';
    }

    res.json({
      status: 'ok',
      service: 'MUT Shuttle Bus Backend API with Real SQL Database Engine',
      sqlite: {
        status: sqliteStatus,
        tableCount,
        storage: 'server/mut_shuttle.db',
      },
      oracle: oracleStatus,
      timestamp: new Date().toISOString(),
    });
  });

  // ====================================================================
  // 2. Comprehensive SQL Database REST APIs (ซิงค์, แก้ไข, ลบ, เพิ่มตาราง)
  // ====================================================================

  // 2.1 Get SQL DB Status & Summary
  app.get('/api/sql/status', (_req, res) => {
    try {
      const tables = listAllTables();
      const totalRecords = tables.reduce((acc, t) => acc + t.rowCount, 0);
      res.json({
        success: true,
        engine: 'Node SQLite DatabaseSync (Persistent)',
        dbFile: 'server/mut_shuttle.db',
        tableCount: tables.length,
        totalRecords,
        tables: tables.map((t) => ({ name: t.name, rowCount: t.rowCount, isSystem: t.isSystem })),
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2.2 List all tables with columns & row count
  app.get('/api/sql/tables', (_req, res) => {
    try {
      const tables = listAllTables();
      res.json({ success: true, tables });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2.3 Get specific table metadata & paginated data
  app.get('/api/sql/tables/:tableName', (req, res) => {
    try {
      const { tableName } = req.params;
      const { page, limit, search } = req.query;
      const data = getTableData(tableName, {
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 50,
        search: search ? String(search) : undefined,
      });
      res.json({ success: true, ...data });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // 2.4 Create a new table (เพิ่มตารางใหม่)
  app.post('/api/sql/tables', (req, res) => {
    try {
      const { tableName, columns } = req.body;
      if (!tableName) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุชื่อตาราง (tableName)' });
      }
      if (!columns || !Array.isArray(columns) || columns.length === 0) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุโครงสร้างคอลัมน์ (columns array)' });
      }
      const result = createNewTable(tableName, columns);
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // 2.5 Drop a table (ลบตาราง)
  app.delete('/api/sql/tables/:tableName', (req, res) => {
    try {
      const { tableName } = req.params;
      const result = dropTable(tableName);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // 2.6 Add a column to an existing table (แก้ไขโครงสร้างตาราง)
  app.post('/api/sql/tables/:tableName/columns', (req, res) => {
    try {
      const { tableName } = req.params;
      const { column } = req.body;
      if (!column || !column.name) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุข้อมูลคอลัมน์' });
      }
      const result = addColumnToTable(tableName, column);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // 2.7 Insert row into table (เพิ่มข้อมูลในตาราง)
  app.post('/api/sql/tables/:tableName/rows', (req, res) => {
    try {
      const { tableName } = req.params;
      const { data } = req.body;
      if (!data) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุข้อมูลแถว (data)' });
      }
      const result = insertRow(tableName, data);
      res.status(201).json(result);
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // 2.8 Update row in table (แก้ไขข้อมูลในตาราง)
  app.put('/api/sql/tables/:tableName/rows', (req, res) => {
    try {
      const { tableName } = req.params;
      const { primaryKeyCol, primaryKeyValue, data } = req.body;
      if (!primaryKeyCol || primaryKeyValue === undefined || !data) {
        return res.status(400).json({ success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ primaryKeyCol, primaryKeyValue, data)' });
      }
      const result = updateRow(tableName, primaryKeyCol, primaryKeyValue, data);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // 2.9 Delete row from table (ลบข้อมูลในตาราง)
  app.delete('/api/sql/tables/:tableName/rows', (req, res) => {
    try {
      const { tableName } = req.params;
      const { primaryKeyCol, primaryKeyValue } = req.body;
      if (!primaryKeyCol || primaryKeyValue === undefined) {
        return res.status(400).json({ success: false, error: 'ข้อมูลไม่ครบถ้วน (ต้องการ primaryKeyCol, primaryKeyValue)' });
      }
      const result = deleteRow(tableName, primaryKeyCol, primaryKeyValue);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // 2.10 Execute arbitrary SQL command (Console)
  app.post('/api/sql/execute', (req, res) => {
    try {
      const { sql, params } = req.body;
      if (!sql || typeof sql !== 'string' || sql.trim().length === 0) {
        return res.status(400).json({ success: false, message: 'กรุณาระบุคำสั่ง SQL' });
      }
      const result = executeCustomQuery(sql, params || []);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message });
    }
  });

  // 2.11 Full Sync: Web data to SQL (ซิงค์ข้อมูลทั้งหมดบนหน้าเว็บลง SQL)
  app.post('/api/sql/sync', (req, res) => {
    try {
      const payload = req.body || getDatabase();
      const result = syncFromWebPayload(payload);
      res.json({
        message: 'ซิงค์ข้อมูลทั้งหมดลงฐานข้อมูล SQL เรียบร้อยแล้ว',
        ...result,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 2.12 Pull SQL data dump back to web state
  app.get('/api/sql/pull', (_req, res) => {
    try {
      const dump = getAllTablesDataDump();
      res.json({ success: true, dump });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2.13 Export SQL Script (.sql) for Oracle or SQLite
  app.get('/api/sql/export', (req, res) => {
    try {
      const format = (req.query.format as string) === 'oracle' ? 'oracle' : 'sqlite';
      const script = exportFullSqlScript(format);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="mut_shuttle_${format}_dump_${Date.now()}.sql"`
      );
      res.send(script);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ====================================================================
  // 3. Application Authentication & Core Endpoints
  // ====================================================================

  app.post('/api/auth/login', async (req, res) => {
    const { role, username, password } = req.body;
    const cleanUser = (username || '').trim();
    const cleanPass = (password || '').trim();

    try {
      const sqliteDb = getSqlDb();
      if (role === 'user') {
        // 1. ตรวจสอบใน app_users ก่อน
        const rows = sqliteDb
          .prepare('SELECT * FROM app_users WHERE LOWER(username) = LOWER(?) AND password_hash = ?')
          .all(cleanUser, cleanPass) as any[];
        if (rows.length > 0) {
          const u = rows[0];
          const session = {
            role: 'user' as const,
            user: {
              id: u.user_id,
              name: u.full_name,
              username: u.username,
              email: u.email,
              tel: u.tel,
              password: u.password_hash,
              role: 'user' as const,
            },
          };
          syncAuthenticatedSession(session);
          return res.json({ success: true, session });
        }

        // 2. Dynamic RBAC: ถ้าไม่พบใน app_users ให้ตรวจสอบใน employees ว่ามีสิทธิ์ SCR04 หรือไม่
        const empRows = sqliteDb
          .prepare('SELECT * FROM employees WHERE LOWER(username) = LOWER(?) AND password_hash = ?')
          .all(cleanUser, cleanPass) as any[];
        if (empRows.length > 0) {
          const emp = empRows[0];
          const posId = (emp.pos_id || '').toUpperCase();
          const permRow = sqliteDb
            .prepare('SELECT can_view FROM permissions WHERE pos_id = ? AND screen_code = ?')
            .get(posId, 'SCR04') as any;
          const hasScr04 = permRow ? Boolean(permRow.can_view) : (posId === 'POS01' || posId === 'POS03');
          if (hasScr04) {
            const session = {
              role: 'user' as const,
              user: {
                id: emp.emp_id,
                name: emp.emp_name,
                username: emp.username,
                email: emp.email,
                tel: emp.tel,
                password: emp.password_hash,
                role: 'user' as const,
              },
            };
            syncAuthenticatedSession(session);
            return res.json({ success: true, session });
          } else {
            return res.status(403).json({
              success: false,
              message: `ตำแหน่งงาน "${posId}" ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบการจองรถรับส่ง (SCR04) ในระบบ Dynamic RBAC กรุณาให้ผู้ดูแลระบบเปิดสิทธิ์ก่อน หรือเข้าสู่ระบบตามบทบาทงาน`,
            });
          }
        }
      } else {
        const rows = sqliteDb
          .prepare(
            `SELECT e.*, p.pos_name, d.dept_name
             FROM employees e
             LEFT JOIN positions p ON e.pos_id = p.pos_id
             LEFT JOIN departments d ON e.dept_id = d.dept_id
             WHERE LOWER(e.username) = LOWER(?) AND e.password_hash = ?`
          )
          .all(cleanUser, cleanPass) as any[];

        if (rows.length > 0) {
          const emp = rows[0];
          const posId = (emp.pos_id || '').toUpperCase();

          if (role === 'driver') {
            // Dynamic RBAC: ตรวจสอบสิทธิ์ SCR05
            const permRow = sqliteDb
              .prepare('SELECT can_view FROM permissions WHERE pos_id = ? AND screen_code = ?')
              .get(posId, 'SCR05') as any;
            const hasDriverPerm = permRow ? Boolean(permRow.can_view) : (posId === 'POS02');
            if (!hasDriverPerm) {
              return res.status(403).json({
                success: false,
                message: `ตำแหน่งงาน "${posId}" ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบคนขับรถ (SCR05) ในระบบ Dynamic RBAC`,
              });
            }
          }

          if (role === 'admin') {
            // Dynamic RBAC: ตรวจสอบสิทธิ์ SCR01, SCR02, SCR03
            const permRows = sqliteDb
              .prepare('SELECT screen_code, can_view FROM permissions WHERE pos_id = ? AND screen_code IN (?, ?, ?)')
              .all(posId, 'SCR01', 'SCR02', 'SCR03') as any[];
            const hasAdminPerm = posId === 'POS01' || permRows.some((p: any) => Boolean(p.can_view));
            if (!hasAdminPerm) {
              return res.status(403).json({
                success: false,
                message: `ตำแหน่งงาน "${posId}" ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบจัดการข้อมูลส่วนกลาง (SCR01-SCR03) ในระบบ Dynamic RBAC`,
              });
            }
          }

          const defaultPosName = posId === 'POS01' ? 'ผู้ดูแลระบบ (Admin)' : (posId === 'POS02' ? 'พนักงานขับรถ' : (posId === 'POS03' ? 'ผู้ช่วย (POS03)' : `เจ้าหน้าที่ (${posId})`));

          const session = {
            role: role === 'driver' ? ('driver' as const) : ('admin' as const),
            employee: {
              id: emp.emp_id,
              name: emp.emp_name,
              tel: emp.tel,
              email: emp.email,
              username: emp.username,
              password: emp.password_hash,
              position_id: posId,
              department_id: emp.dept_id,
            },
            position: {
              id: posId,
              name: emp.pos_name || defaultPosName,
            },
            department: {
              id: emp.dept_id,
              name: emp.dept_name || 'ฝ่ายบริการยานพาหนะและขนส่ง',
            },
            permissions: (() => {
              try {
                const pRows = sqliteDb.prepare('SELECT * FROM permissions WHERE pos_id = ?').all(posId) as any[];
                if (pRows.length > 0) {
                  return pRows.map((p) => ({
                    position_id: p.pos_id,
                    screen_code: p.screen_code,
                    can_view: Boolean(p.can_view),
                    can_edit: Boolean(p.can_edit),
                  }));
                }
              } catch {}
              return getDatabase().permissions.filter((p) => p.position_id === posId);
            })(),
          };
          syncAuthenticatedSession(session);
          return res.json({ success: true, session });
        }
      }
    } catch {
      // fallback
    }

    const authResult = authenticate(role, cleanUser, cleanPass);
    if (authResult.success && authResult.session) {
      return res.json({ success: true, session: authResult.session });
    }
    return res.status(401).json({ success: false, message: authResult.message || 'ชื่อผู้ใช้/รหัส หรือรหัสผ่านไม่ถูกต้อง' });
  });

  app.post('/api/auth/register', async (req, res) => {
    const { username, password, name, email, tel } = req.body;
    const telDigits = (tel || '').replace(/\D/g, '');
    if (!tel || telDigits.length !== 10) {
      return res.status(400).json({ success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' });
    }
    await syncOracleToSqliteIfLive();
    const db = getDatabase();
    const existing = db.users.find((u) => u.username.toLowerCase() === (username || '').toLowerCase());
    if (existing) {
      return res.status(400).json({ success: false, message: `Username "${username}" มีผู้ใช้งานแล้ว` });
    }
    const result = registerNewUser({ name, username, password, email, tel: telDigits });
    if (result.success && result.user) {
      try {
        (getSqlDb()
          .prepare(
            'INSERT OR REPLACE INTO app_users (user_id, full_name, username, password_hash, email, tel, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
          ) as any)
          .run(result.user.id, result.user.name, result.user.username, result.user.password, result.user.email, sanitizePhoneDigits(result.user.tel), new Date().toISOString());
      } catch {
        // ignore
      }
      if (isOracleLive()) {
        try {
          await executeOracleQuery(
            `MERGE INTO app_users u
             USING (SELECT :p_user_id AS user_id, :p_full_name AS full_name, :p_username AS username, :p_pass_hash AS password_hash, :p_email AS email, :p_tel AS tel FROM DUAL) src
             ON (LOWER(u.user_id) = LOWER(src.user_id) OR LOWER(u.username) = LOWER(src.username))
             WHEN MATCHED THEN UPDATE SET u.full_name = src.full_name, u.password_hash = src.password_hash, u.email = src.email, u.tel = src.tel
             WHEN NOT MATCHED THEN INSERT (user_id, full_name, username, password_hash, email, tel) VALUES (src.user_id, src.full_name, src.username, src.password_hash, src.email, src.tel)`,
            {
              p_user_id: result.user.id,
              p_full_name: result.user.name,
              p_username: result.user.username,
              p_pass_hash: result.user.password,
              p_email: result.user.email || null,
              p_tel: sanitizePhoneDigits(result.user.tel),
            }
          );
        } catch (oraErr: any) {
          return res.status(500).json({ success: false, message: oraErr.message });
        }
      }
      return res.json({ success: true, user: result.user, message: 'ลงทะเบียนสำเร็จ' });
    }
    return res.status(400).json({ success: false, message: result.message || 'ไม่สามารถลงทะเบียนได้' });
  });

  // 4. Data query endpoints
  app.get('/api/routes', (_req, res) => {
    try {
      const rows = getSqlDb().prepare('SELECT * FROM bus_routes ORDER BY route_id ASC').all();
      if (rows && rows.length > 0) {
        return res.json(
          rows.map((r: any) => ({
            id: r.route_id,
            name: r.route_name,
            code: r.route_code,
            total_time: r.total_time_mins,
            total_time_mins: r.total_time_mins,
            status: r.status,
          }))
        );
      }
    } catch {
      // fallback
    }
    res.json(getDatabase().routes);
  });

  app.get('/api/trips', (_req, res) => {
    try {
      reconcileDatabaseIntegrity();
      const rows = getSqlDb()
        .prepare(`
          SELECT t.*, b.license_plate, b.bus_type
          FROM trips t
          LEFT JOIN buses b ON t.bus_id = b.bus_id
          ORDER BY t.service_date ASC, t.departure_time ASC
        `)
        .all();
      if (rows && rows.length > 0) {
        return res.json(
          rows.map((r: any) => ({
            id: r.trip_id,
            route_id: r.route_id,
            bus_id: r.bus_id,
            assigned_bus: r.license_plate ? `${r.license_plate} ${r.bus_type || ''}`.trim() : r.bus_id,
            employee_id: r.driver_emp_id,
            service_date: r.service_date,
            departure_time: r.departure_time,
            total_capacity: r.total_capacity,
            remaining_seats: r.remaining_seats,
            status: r.trip_status,
            current_stop_id: r.current_stop_id || undefined,
            current_stop_sequence: r.current_stop_sequence || 1,
            completed_at: r.completed_at || undefined,
          }))
        );
      }
    } catch {
      // fallback
    }
    res.json(getDatabase().trips);
  });

  app.get('/api/bookings', (req, res) => {
    const { userId, tripId } = req.query;
    let list = getDatabase().bookings;
    if (userId) {
      list = list.filter((b: any) => b.user_id === userId);
    }
    if (tripId) {
      list = list.filter((b: any) => b.trip_id === tripId);
    }
    res.json(list);
  });

  app.get('/api/employees', async (_req, res) => {
    try {
      await syncOracleToSqliteIfLive();
      const rows = getSqlDb()
        .prepare(
          `SELECT e.*, p.pos_name, d.dept_name
           FROM employees e
           LEFT JOIN positions p ON e.pos_id = p.pos_id
           LEFT JOIN departments d ON e.dept_id = d.dept_id
           ORDER BY e.emp_id ASC`
        )
        .all();
      if (rows && rows.length > 0) {
        return res.json(
          rows.map((r: any) => ({
            id: r.emp_id,
            name: r.emp_name,
            tel: sanitizePhoneDigits(r.tel),
            email: r.email,
            username: r.username,
            password: r.password_hash,
            position_id: r.pos_id,
            department_id: r.dept_id,
            position_name: r.pos_name,
            department_name: r.dept_name,
            status: r.status || 'active',
          }))
        );
      }
    } catch {
      // fallback
    }
    res.json(getDatabase().employees);
  });

  app.post('/api/employees', async (req, res) => {
    const { name, tel, email, username, password, position_id, department_id } = req.body;
    const cleanUser = (username || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanTel = (tel || '').trim();
    const telDigits = cleanTel.replace(/\D/g, '');

    if (!cleanUser || !password || !name || !cleanEmail || !cleanTel) {
      return res.status(400).json({ success: false, message: 'กรุณากรอกข้อมูลพนักงานให้ครบถ้วน' });
    }
    if (telDigits.length !== 10) {
      return res.status(400).json({ success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' });
    }

    await syncOracleToSqliteIfLive(true);

    const posId = (position_id || 'POS02').trim();
    const deptId = (department_id || 'DEP02').trim();

    let assignedEmpId: string | undefined;
    try {
      const sqlRows = getSqlDb().prepare('SELECT emp_id, username FROM employees').all() as { emp_id: string; username: string }[];
      if (sqlRows.some((r) => String(r.username || '').toLowerCase() === cleanUser.toLowerCase())) {
        return res.status(400).json({ success: false, message: `Username "${cleanUser}" มีผู้ใช้งานแล้วในระบบ` });
      }
      let maxNum = 0;
      for (const r of sqlRows) {
        const m = String(r.emp_id || '').match(/^EMP(\d+)$/i);
        if (m) {
          const n = parseInt(m[1], 10);
          if (!isNaN(n) && n > maxNum) maxNum = n;
        }
      }
      assignedEmpId = `EMP${String(maxNum + 1).padStart(3, '0')}`;
    } catch {}

    const mockResult = registerNewEmployee({
      id: assignedEmpId,
      name,
      tel: telDigits,
      email: cleanEmail,
      username: cleanUser,
      password,
      position_id: posId,
      department_id: deptId,
    });

    if (!mockResult.success || !mockResult.employee) {
      return res.status(400).json({ success: false, message: mockResult.message || 'ไม่สามารถเพิ่มพนักงานได้' });
    }

    if (isOracleLive()) {
      try {
        await executeOracleQuery(
          `MERGE INTO positions p
           USING (SELECT :p_pos_id AS pos_id FROM DUAL) src
           ON (p.pos_id = src.pos_id)
           WHEN NOT MATCHED THEN INSERT (pos_id, pos_name, description, is_system) VALUES (src.pos_id, :p_pos_name, :p_pos_desc, 0)`,
          {
            p_pos_id: posId,
            p_pos_name: posId === 'POS03' ? 'ผู้ช่วย (POS03)' : `ตำแหน่งงาน ${posId}`,
            p_pos_desc: `ตำแหน่งงาน ${posId}`,
          }
        );
        await executeOracleQuery(
          `INSERT INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status)
           VALUES (:empId, :empName, :tel, :email, :username, :password, :posId, :deptId, 'active')`,
          [
            mockResult.employee.id,
            mockResult.employee.name,
            telDigits,
            cleanEmail,
            cleanUser,
            mockResult.employee.password,
            posId,
            deptId,
          ]
        );
        lastOraclePullAt = Date.now();
      } catch (oraErr: any) {
        return res.status(500).json({ success: false, message: oraErr.message });
      }
    }

    try {
      const sqlDb = getSqlDb();
      sqlDb
        .prepare(
          'INSERT OR REPLACE INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          mockResult.employee.id,
          mockResult.employee.name,
          telDigits,
          mockResult.employee.email,
          mockResult.employee.username,
          mockResult.employee.password,
          mockResult.employee.position_id,
          mockResult.employee.department_id,
          'active',
          new Date().toISOString()
        );
    } catch (err: any) {
      console.warn('[SQLite Insert Employee]:', err.message);
    }

    return res.status(201).json({
      success: true,
      employee: mockResult.employee,
      message: 'เพิ่มพนักงานสำเร็จ',
    });
  });

  // Unified Full-Database Endpoint (Returns all tables from SQLite / Oracle)
  app.get('/api/database', async (_req, res) => {
    try {
      await syncOracleToSqliteIfLive();
      reconcileDatabaseIntegrity();
      const sqlDb = getSqlDb();

      // Users
      const users = (sqlDb.prepare('SELECT * FROM app_users ORDER BY user_id ASC').all() as any[]).map((r) => ({
        id: r.user_id,
        name: r.full_name,
        username: r.username,
        password: r.password_hash,
        email: r.email || '',
        tel: sanitizePhoneDigits(r.tel),
        role: 'user' as const,
        created_at: r.created_at,
      }));

      // Employees
      const employees = (
        sqlDb
          .prepare(
            `SELECT e.*, p.pos_name, d.dept_name
             FROM employees e
             LEFT JOIN positions p ON e.pos_id = p.pos_id
             LEFT JOIN departments d ON e.dept_id = d.dept_id
             ORDER BY e.emp_id ASC`
          )
          .all() as any[]
      ).map((r) => ({
        id: r.emp_id,
        name: r.emp_name,
        tel: sanitizePhoneDigits(r.tel),
        email: r.email || '',
        username: r.username,
        password: r.password_hash,
        position_id: r.pos_id,
        department_id: r.dept_id,
        position_name: r.pos_name,
        department_name: r.dept_name,
        status: r.status || 'active',
      }));

      // Positions
      const positions = (sqlDb.prepare('SELECT * FROM positions ORDER BY pos_id ASC').all() as any[]).map((r) => ({
        id: r.pos_id,
        name: r.pos_name,
        description: r.description || '',
        isSystem: Boolean(r.is_system),
      }));

      // Departments
      const departments = (sqlDb.prepare('SELECT * FROM departments ORDER BY dept_id ASC').all() as any[]).map((r) => ({
        id: r.dept_id,
        name: r.dept_name,
      }));

      // Screens
      const screens = (sqlDb.prepare('SELECT * FROM screens ORDER BY screen_code ASC').all() as any[]).map((r) => ({
        code: r.screen_code,
        name: r.screen_name,
        description: r.description || '',
        category: r.category || 'general',
      }));

      // Permissions
      const permissions = (sqlDb.prepare('SELECT * FROM permissions ORDER BY pos_id, screen_code ASC').all() as any[]).map((r) => ({
        position_id: r.pos_id,
        screen_code: r.screen_code,
        can_view: Boolean(r.can_view),
        can_edit: Boolean(r.can_edit),
      }));

      // Buses
      const buses = (sqlDb.prepare('SELECT * FROM buses ORDER BY bus_id ASC').all() as any[]).map((r) => ({
        id: r.bus_id,
        license_plate: r.license_plate,
        bus_type: r.bus_type,
        capacity: r.capacity,
        status: r.status,
      }));

      // Routes
      const routes = (sqlDb.prepare('SELECT * FROM bus_routes ORDER BY route_id ASC').all() as any[]).map((r) => ({
        id: r.route_id,
        name: r.route_name,
        code: r.route_code,
        total_time: r.total_time_mins,
        total_time_mins: r.total_time_mins,
        status: r.status,
      }));

      // Stops
      const stops = (sqlDb.prepare('SELECT * FROM stops ORDER BY stop_id ASC').all() as any[]).map((r) => ({
        id: r.stop_id,
        name: r.stop_name,
        location: r.location_desc || '',
      }));

      // Route Stops
      const routeStops = (sqlDb.prepare('SELECT * FROM route_stops ORDER BY route_id, sequence_order ASC').all() as any[]).map((r) => ({
        id: r.rs_id,
        route_id: r.route_id,
        stop_id: r.stop_id,
        sequence_order: r.sequence_order,
        time_from_prev: r.time_from_prev,
        status: r.status,
      }));

      // Trips
      const trips = (
        sqlDb
          .prepare(`
            SELECT t.*, b.license_plate, b.bus_type
            FROM trips t
            LEFT JOIN buses b ON t.bus_id = b.bus_id
            ORDER BY t.service_date ASC, t.departure_time ASC
          `)
          .all() as any[]
      ).map((r) => ({
        id: r.trip_id,
        route_id: r.route_id,
        bus_id: r.bus_id,
        assigned_bus: r.license_plate ? `${r.license_plate} ${r.bus_type || ''}`.trim() : r.bus_id,
        employee_id: r.driver_emp_id,
        service_date: r.service_date,
        departure_time: r.departure_time,
        total_capacity: r.total_capacity,
        remaining_seats: r.remaining_seats,
        status: r.trip_status,
        current_stop_id: r.current_stop_id || undefined,
        current_stop_sequence: r.current_stop_sequence || 1,
        completed_at: r.completed_at || undefined,
      }));

      // Bookings & Details
      const bookings = (sqlDb.prepare('SELECT * FROM bookings ORDER BY created_at DESC').all() as any[]).map((r) => ({
        id: r.booking_id,
        booking_code: r.booking_code,
        code: r.booking_code,
        user_id: r.user_id,
        created_at: r.created_at,
      }));

      const bookingDetails = (sqlDb.prepare("SELECT * FROM booking_details WHERE status != 'cancelled' ORDER BY booking_datetime DESC").all() as any[]).map((r) => ({
        id: r.detail_id,
        booking_id: r.booking_id,
        trip_id: r.trip_id,
        boarding_stop_id: r.boarding_stop_id,
        dropoff_stop_id: r.dropoff_stop_id,
        seats_count: r.seats_count,
        status: r.status,
        qr_code: r.qr_code,
        booking_datetime: r.booking_datetime,
        is_bus_passed: Boolean(r.is_bus_passed),
        is_connecting: Boolean(r.is_connecting),
        leg_index: r.leg_index,
        total_legs: r.total_legs,
        transfer_stop_id: r.transfer_stop_id || undefined,
        connected_detail_id: r.connected_detail_id || undefined,
        journey_id: r.journey_id || undefined,
      }));

      return res.json({
        success: true,
        data: {
          users,
          employees,
          positions,
          departments,
          screens,
          permissions,
          buses,
          routes,
          stops,
          routeStops,
          trips,
          bookings,
          bookingDetails,
        },
        timestamp: new Date().toISOString(),
      });
    } catch {
      return res.json({
        success: true,
        data: getDatabase(),
        timestamp: new Date().toISOString(),
      });
    }
  });

  app.get('/api/users', async (_req, res) => {
    try {
      await syncOracleToSqliteIfLive();
      const rows = getSqlDb().prepare('SELECT * FROM app_users ORDER BY user_id ASC').all();
      if (rows && rows.length > 0) {
        return res.json({
          success: true,
          users: rows.map((r: any) => ({
            id: r.user_id,
            name: r.full_name,
            username: r.username,
            password: r.password_hash,
            email: r.email || '',
            tel: sanitizePhoneDigits(r.tel || ''),
            role: 'user' as const,
            created_at: r.created_at,
          })),
        });
      }
    } catch {
      // fallback
    }
    res.json({ success: true, users: getDatabase().users });
  });

  app.post('/api/users', async (req, res) => {
    const { username, password, name, email, tel } = req.body;
    const telDigits = (tel || '').replace(/\D/g, '');
    if (!tel || telDigits.length !== 10) {
      return res.status(400).json({ success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' });
    }
    await syncOracleToSqliteIfLive(true);
    const result = registerNewUser({ name, username, password, email, tel: telDigits });
    if (result.success && result.user) {
      if (isOracleLive()) {
        try {
          await executeOracleQuery(
            `INSERT INTO app_users (user_id, full_name, username, password_hash, email, tel)
             VALUES (:p_user_id, :p_full_name, :p_username, :p_pass_hash, :p_email, :p_tel)`,
            {
              p_user_id: result.user.id,
              p_full_name: result.user.name,
              p_username: result.user.username,
              p_pass_hash: result.user.password,
              p_email: result.user.email || null,
              p_tel: telDigits,
            }
          );
          lastOraclePullAt = Date.now();
        } catch (oraErr: any) {
          return res.status(500).json({ success: false, message: oraErr.message });
        }
      }
      try {
        (getSqlDb()
          .prepare(
            'INSERT OR REPLACE INTO app_users (user_id, full_name, username, password_hash, email, tel, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
          ) as any)
          .run(result.user.id, result.user.name, result.user.username, result.user.password, result.user.email, sanitizePhoneDigits(result.user.tel), new Date().toISOString());
      } catch {
        // ignore
      }
      return res.json({ success: true, user: result.user, message: 'เพิ่มผู้ใช้งานสำเร็จ' });
    }
    return res.status(400).json({ success: false, message: result.message || 'ไม่สามารถเพิ่มผู้ใช้งานได้' });
  });

  app.get('/api/positions', (_req, res) => {
    try {
      const rows = getSqlDb().prepare('SELECT * FROM positions ORDER BY pos_id ASC').all() as any[];
      if (rows && rows.length > 0) {
        return res.json(
          rows.map((r) => ({
            id: r.pos_id,
            name: r.pos_name,
            description: r.description || '',
            isSystem: Boolean(r.is_system),
          }))
        );
      }
    } catch {
      // fallback
    }
    res.json(getDatabase().positions);
  });

  app.post('/api/positions', async (req, res) => {
    const cleanName = String(req.body.name || req.body.pos_name || '').trim();
    const cleanDesc = String(req.body.description || '').trim();
    const isSys = Boolean(req.body.isSystem || req.body.is_system);

    if (!cleanName) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุชื่อบทบาท/ตำแหน่งงาน' });
    }

    try {
      const sqlDb = getSqlDb();
      let newId = String(req.body.id || req.body.pos_id || '').trim().toUpperCase();
      if (!newId) {
        const existingRows = sqlDb.prepare('SELECT pos_id FROM positions').all() as { pos_id: string }[];
        let maxNum = 3;
        for (const r of existingRows) {
          const m = String(r.pos_id || '').match(/^POS(\d+)$/i);
          if (m) {
            const n = parseInt(m[1], 10);
            if (!isNaN(n) && n > maxNum) maxNum = n;
          }
        }
        newId = `POS${String(maxNum + 1).padStart(2, '0')}`;
      }

      const dupName = sqlDb
        .prepare('SELECT pos_id FROM positions WHERE LOWER(pos_name) = LOWER(?) AND pos_id != ?')
        .get(cleanName, newId) as any;
      if (dupName) {
        return res.status(400).json({ success: false, message: `มีตำแหน่งงาน "${cleanName}" อยู่แล้วในระบบ` });
      }

      sqlDb
        .prepare('INSERT OR REPLACE INTO positions (pos_id, pos_name, description, is_system) VALUES (?, ?, ?, ?)')
        .run(newId, cleanName, cleanDesc, isSys ? 1 : 0);

      // Ensure default permission rows exist for every screen
      const scrRows = sqlDb.prepare('SELECT screen_code FROM screens').all() as { screen_code: string }[];
      const insPerm = sqlDb.prepare('INSERT OR IGNORE INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (?, ?, 0, 0)');
      for (const s of scrRows) {
        insPerm.run(newId, s.screen_code);
      }

      // Update in-memory db
      try {
        const db = getDatabase();
        const existingIdx = db.positions.findIndex((p) => p.id === newId);
        const posObj = { id: newId, name: cleanName, description: cleanDesc, isSystem: isSys };
        if (existingIdx !== -1) {
          db.positions[existingIdx] = posObj;
        } else {
          db.positions.push(posObj);
        }
        if (Array.isArray(db.deletedPositionIds)) {
          db.deletedPositionIds = db.deletedPositionIds.filter((id) => id !== newId);
        }
      } catch {}

      // Sync to Oracle in background
      executeOracleQuery(
        `MERGE INTO positions p
         USING (SELECT :posId AS pos_id, :posName AS pos_name, :posDesc AS description, :isSys AS is_system FROM DUAL) src
         ON (p.pos_id = src.pos_id)
         WHEN MATCHED THEN
           UPDATE SET p.pos_name = src.pos_name, p.description = src.description, p.is_system = src.is_system
         WHEN NOT MATCHED THEN
           INSERT (pos_id, pos_name, description, is_system)
           VALUES (src.pos_id, src.pos_name, src.description, src.is_system)`,
        [newId, cleanName, cleanDesc, isSys ? 1 : 0]
      ).catch(() => {});

      return res.status(201).json({
        success: true,
        position: { id: newId, name: cleanName, description: cleanDesc, isSystem: isSys },
        message: `สร้างบทบาท "${cleanName}" (${newId}) เรียบร้อยแล้ว`,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  app.put('/api/positions/:id', async (req, res) => {
    const posId = String(req.params.id || '').trim().toUpperCase();
    const cleanName = String(req.body.name || req.body.pos_name || '').trim();
    const cleanDesc = String(req.body.description || '').trim();

    if (!posId || !cleanName) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุรหัสและชื่อตำแหน่งงาน' });
    }

    try {
      const sqlDb = getSqlDb();
      const dupName = sqlDb
        .prepare('SELECT pos_id FROM positions WHERE LOWER(pos_name) = LOWER(?) AND pos_id != ?')
        .get(cleanName, posId) as any;
      if (dupName) {
        return res.status(400).json({ success: false, message: `มีตำแหน่งงานชื่อ "${cleanName}" อยู่ในระบบแล้ว` });
      }

      sqlDb
        .prepare('UPDATE positions SET pos_name = ?, description = ? WHERE pos_id = ?')
        .run(cleanName, cleanDesc, posId);

      try {
        const db = getDatabase();
        const idx = db.positions.findIndex((p) => p.id === posId);
        if (idx !== -1) {
          db.positions[idx] = { ...db.positions[idx], name: cleanName, description: cleanDesc };
        }
      } catch {}

      executeOracleQuery(
        `UPDATE positions SET pos_name = :posName, description = :posDesc WHERE pos_id = :posId`,
        [cleanName, cleanDesc, posId]
      ).catch(() => {});

      return res.json({
        success: true,
        position: { id: posId, name: cleanName, description: cleanDesc },
        message: `แก้ไขบทบาท "${cleanName}" (${posId}) เรียบร้อยแล้ว`,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  app.delete('/api/positions/:id', async (req, res) => {
    const posId = String(req.params.id || '').trim().toUpperCase();
    if (!posId) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุรหัสตำแหน่งงาน' });
    }
    if (posId === 'POS01' || posId === 'POS02') {
      return res.status(400).json({ success: false, message: 'ไม่สามารถลบบทบาทมาตรฐานหลักของระบบ (Admin / Driver) ได้' });
    }

    try {
      const sqlDb = getSqlDb();
      const posRow = sqlDb.prepare('SELECT * FROM positions WHERE pos_id = ?').get(posId) as any;
      if (posRow && Boolean(posRow.is_system)) {
        return res.status(400).json({ success: false, message: 'ไม่สามารถลบบทบาทมาตรฐานของระบบได้' });
      }

      const empUsing = sqlDb.prepare('SELECT COUNT(*) as c FROM employees WHERE pos_id = ?').get(posId) as any;
      if (empUsing && Number(empUsing.c) > 0) {
        return res.status(400).json({
          success: false,
          message: `ไม่สามารถลบบทบาท ${posId} ได้ เนื่องจากยังมีพนักงานสังกัดตำแหน่งนี้อยู่ ${empUsing.c} คน`,
        });
      }

      sqlDb.prepare('DELETE FROM permissions WHERE pos_id = ?').run(posId);
      sqlDb.prepare('DELETE FROM positions WHERE pos_id = ?').run(posId);

      try {
        const db = getDatabase();
        db.positions = db.positions.filter((p) => p.id !== posId);
        db.permissions = db.permissions.filter((p) => p.position_id !== posId);
        if (!Array.isArray(db.deletedPositionIds)) db.deletedPositionIds = [];
        if (!db.deletedPositionIds.includes(posId)) db.deletedPositionIds.push(posId);
      } catch {}

      executeOracleQuery(`DELETE FROM permissions WHERE pos_id = :posId`, [posId]).catch(() => {});
      executeOracleQuery(`DELETE FROM positions WHERE pos_id = :posId`, [posId]).catch(() => {});

      return res.json({ success: true, message: `ลบบทบาท ${posId} ออกจากระบบเรียบร้อยแล้ว` });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/permissions', (_req, res) => {
    try {
      const rows = getSqlDb().prepare('SELECT * FROM permissions ORDER BY pos_id, screen_code ASC').all() as any[];
      if (rows && rows.length > 0) {
        return res.json(
          rows.map((r) => ({
            position_id: r.pos_id,
            screen_code: r.screen_code,
            can_view: Boolean(r.can_view),
            can_edit: Boolean(r.can_edit),
          }))
        );
      }
    } catch {
      // fallback
    }
    res.json(getDatabase().permissions);
  });

  app.post('/api/permissions', async (req, res) => {
    const posId = (req.body.position_id || req.body.pos_id || req.body.posId || '').trim();
    const scrCode = (req.body.screen_code || req.body.scr_code || req.body.screenCode || '').trim();
    const rawView = req.body.can_view !== undefined ? req.body.can_view : req.body.canView;
    const rawEdit = req.body.can_edit !== undefined ? req.body.can_edit : req.body.canEdit;

    if (!posId || !scrCode) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ position_id และ screen_code' });
    }

    if (posId === 'POS01' && (scrCode === 'SCR02' || scrCode === 'SCR03') && (!rawView || !rawEdit)) {
      return res.status(400).json({
        success: false,
        message: 'ไม่อนุญาตให้ปิดสิทธิ์การจัดการสิทธิ์และหน้าจอ (SCR02/SCR03) ของผู้ดูแลระบบสูงสุด (POS01)',
      });
    }

    const finalEdit = Boolean(rawEdit);
    const finalView = finalEdit ? true : Boolean(rawView);
    const v = finalView ? 1 : 0;
    const e = finalEdit ? 1 : 0;

    // 1. Update in SQLite
    try {
      getSqlDb()
        .prepare('INSERT OR REPLACE INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (?, ?, ?, ?)')
        .run(posId, scrCode, v, e);
    } catch (sqlErr: any) {
      console.warn('[SQLite Save Permission Warning]:', sqlErr.message);
    }

    // 2. Update in in-memory / mockDatabase
    try {
      const db = getDatabase();
      const pIdx = db.permissions.findIndex((p) => p.position_id === posId && p.screen_code === scrCode);
      const updatedItem = { position_id: posId, screen_code: scrCode, can_view: Boolean(v), can_edit: Boolean(e) };
      if (pIdx !== -1) {
        db.permissions[pIdx] = updatedItem;
      } else {
        db.permissions.push(updatedItem);
      }
    } catch {
      // ignore
    }

    // 3. Sync to Oracle DB if reachable
    try {
      await executeOracleQuery(
        `MERGE INTO permissions p
         USING (SELECT :posId AS pos_id, :scrCode AS screen_code, :v AS can_view, :e AS can_edit FROM DUAL) src
         ON (p.pos_id = src.pos_id AND p.screen_code = src.screen_code)
         WHEN MATCHED THEN
           UPDATE SET p.can_view = src.can_view, p.can_edit = src.can_edit
         WHEN NOT MATCHED THEN
           INSERT (pos_id, screen_code, can_view, can_edit)
           VALUES (src.pos_id, src.screen_code, src.can_view, src.can_edit)`,
        [posId, scrCode, v, e]
      );
    } catch {
      try {
        await executeOracleQuery(`DELETE FROM permissions WHERE pos_id = :posId AND screen_code = :scrCode`, [posId, scrCode]);
        await executeOracleQuery(
          `INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (:posId, :scrCode, :v, :e)`,
          [posId, scrCode, v, e]
        );
      } catch {
        // ignore
      }
    }

    console.log(`[Permission Saved]: ${posId} -> ${scrCode} (view: ${v}, edit: ${e})`);
    res.json({ success: true, message: `บันทึกสิทธิ์หน้าจอ ${scrCode} สำหรับ ${posId} เรียบร้อยแล้ว` });
  });

  app.post('/api/permissions/batch', async (req, res) => {
    const posId = (req.body.position_id || req.body.pos_id || req.body.posId || '').trim();
    const permissionsList = req.body.permissions || [];

    if (!posId || !Array.isArray(permissionsList)) {
      return res.status(400).json({ success: false, message: 'ข้อมูลไม่ถูกต้อง' });
    }

    const sqlDb = getSqlDb();
    const stmt = sqlDb.prepare('INSERT OR REPLACE INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (?, ?, ?, ?)');

    for (const item of permissionsList) {
      const scrCode = (item.screen_code || item.scr_code || item.screenCode || '').trim();
      if (!scrCode) continue;
      let rawView = Boolean(item.can_view !== undefined ? item.can_view : item.canView);
      let rawEdit = Boolean(item.can_edit !== undefined ? item.can_edit : item.canEdit);
      if (posId === 'POS01' && (scrCode === 'SCR02' || scrCode === 'SCR03')) {
        rawView = true;
        rawEdit = true;
      }
      const v = rawEdit ? 1 : rawView ? 1 : 0;
      const e = rawEdit ? 1 : 0;

      try {
        stmt.run(posId, scrCode, v, e);
      } catch {}

      try {
        const db = getDatabase();
        const pIdx = db.permissions.findIndex((p) => p.position_id === posId && p.screen_code === scrCode);
        const updatedItem = { position_id: posId, screen_code: scrCode, can_view: Boolean(v), can_edit: Boolean(e) };
        if (pIdx !== -1) db.permissions[pIdx] = updatedItem;
        else db.permissions.push(updatedItem);
      } catch {}

      try {
        await executeOracleQuery(
          `MERGE INTO permissions p
           USING (SELECT :posId AS pos_id, :scrCode AS screen_code, :v AS can_view, :e AS can_edit FROM DUAL) src
           ON (p.pos_id = src.pos_id AND p.screen_code = src.screen_code)
           WHEN MATCHED THEN
             UPDATE SET p.can_view = src.can_view, p.can_edit = src.can_edit
           WHEN NOT MATCHED THEN
             INSERT (pos_id, screen_code, can_view, can_edit)
             VALUES (src.pos_id, src.screen_code, src.can_view, src.can_edit)`,
          [posId, scrCode, v, e]
        );
      } catch {
        try {
          await executeOracleQuery(`DELETE FROM permissions WHERE pos_id = :posId AND screen_code = :scrCode`, [posId, scrCode]);
          await executeOracleQuery(
            `INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (:posId, :scrCode, :v, :e)`,
            [posId, scrCode, v, e]
          );
        } catch {}
      }
    }

    res.json({ success: true, message: `อัปเดตชุดสิทธิ์ ${posId} สำเร็จ` });
  });

  // 4.1 Route and Stop Management Endpoints (SCR07)
  app.get('/api/routes', (_req, res) => {
    try {
      const rows = getSqlDb().prepare('SELECT * FROM bus_routes ORDER BY route_id ASC').all() as any[];
      if (rows && rows.length > 0) {
        return res.json(
          rows.map((r) => ({
            id: r.route_id,
            name: r.route_name,
            total_time: r.total_time_mins,
            status: r.status,
          }))
        );
      }
    } catch {}
    res.json(getDatabase().routes);
  });

  app.post('/api/routes', async (req, res) => {
    const name = String(req.body.name || '').trim();
    const startStopId = String(req.body.start_stop_id || req.body.startingStopId || 'STP01').trim();
    if (!name) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุชื่อเส้นทางเดินรถ' });
    }
    const result = createRoute(name, startStopId);
    if (result.success && result.route) {
      try {
        const sqlDb = getSqlDb();
        sqlDb
          .prepare('INSERT OR REPLACE INTO bus_routes (route_id, route_code, route_name, total_time_mins, status) VALUES (?, ?, ?, ?, ?)')
          .run(result.route.id, result.route.id, result.route.name, result.route.total_time, 'active');

        // Insert initial route stop into SQLite
        const memDb = getDatabase();
        const initRs = memDb.routeStops.find((rs) => rs.route_id === result.route!.id && rs.sequence_order === 1);
        if (initRs) {
          sqlDb
            .prepare('INSERT OR REPLACE INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES (?, ?, ?, ?, ?, ?)')
            .run(initRs.id, initRs.route_id, initRs.stop_id, initRs.sequence_order, initRs.time_from_prev, 'active');
        }
      } catch {}
      executeOracleQuery(
        `INSERT INTO bus_routes (route_id, route_code, route_name, total_time_mins, status) VALUES (:rId, :rCode, :rName, :tMins, 'active')`,
        [result.route.id, result.route.id, result.route.name, result.route.total_time]
      ).catch(() => {});
    }
    res.json(result);
  });

  app.put('/api/routes/:id', async (req, res) => {
    const { id } = req.params;
    const name = String(req.body.name || '').trim();
    if (!name) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุชื่อเส้นทางเดินรถ' });
    }
    const result = updateRoute(id, name);
    if (result.success) {
      try {
        getSqlDb().prepare('UPDATE bus_routes SET route_name = ? WHERE route_id = ?').run(name, id);
      } catch {}
      executeOracleQuery(`UPDATE bus_routes SET route_name = :rName WHERE route_id = :rId`, [name, id]).catch(() => {});
    }
    res.json(result);
  });

  app.delete('/api/routes/:id', async (req, res) => {
    const { id } = req.params;
    const result = deleteRoute(id);
    if (result.success) {
      try {
        const sqlDb = getSqlDb();
        sqlDb.prepare('DELETE FROM route_stops WHERE route_id = ?').run(id);
        sqlDb.prepare('DELETE FROM bus_routes WHERE route_id = ?').run(id);
      } catch {}
      executeOracleQuery(`DELETE FROM route_stops WHERE route_id = :rId`, [id]).catch(() => {});
      executeOracleQuery(`DELETE FROM bus_routes WHERE route_id = :rId`, [id]).catch(() => {});
    }
    res.json(result);
  });

  app.get('/api/stops', (_req, res) => {
    try {
      const rows = getSqlDb().prepare('SELECT * FROM stops ORDER BY stop_id ASC').all() as any[];
      if (rows && rows.length > 0) {
        return res.json(
          rows.map((r) => ({
            id: r.stop_id,
            name: r.stop_name,
            location: r.location_desc || '',
          }))
        );
      }
    } catch {}
    res.json(getDatabase().stops);
  });

  app.post('/api/stops', async (req, res) => {
    const name = String(req.body.name || '').trim();
    const location = String(req.body.location || req.body.location_desc || '').trim();
    if (!name) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุชื่อจุดจอด' });
    }
    const result = addNewStopMaster(name, location);
    if (result.success && result.stop) {
      try {
        getSqlDb().prepare('INSERT OR REPLACE INTO stops (stop_id, stop_name, location_desc) VALUES (?, ?, ?)').run(result.stop.id, result.stop.name, location);
      } catch {}
      executeOracleQuery(`INSERT INTO stops (stop_id, stop_name, location_desc) VALUES (:sId, :sName, :loc)`, [result.stop.id, result.stop.name, location]).catch(() => {});
    }
    res.json(result);
  });

  app.post('/api/route-stops', async (req, res) => {
    const { routeId, stopId, timeFromPrev } = req.body;
    if (!routeId || !stopId) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ routeId และ stopId' });
    }
    const result = addStopToRoute(routeId, stopId, Number(timeFromPrev) || 5);
    if (result.success && result.routeStop) {
      try {
        const sqlDb = getSqlDb();
        sqlDb
          .prepare('INSERT OR REPLACE INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES (?, ?, ?, ?, ?, ?)')
          .run(result.routeStop.id, result.routeStop.route_id, result.routeStop.stop_id, result.routeStop.sequence_order, result.routeStop.time_from_prev, 'active');

        const memDb = getDatabase();
        const routeObj = memDb.routes.find((r) => r.id === routeId);
        if (routeObj) {
          sqlDb.prepare('UPDATE bus_routes SET total_time_mins = ? WHERE route_id = ?').run(routeObj.total_time, routeId);
        }
      } catch {}
      executeOracleQuery(
        `INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES (:rsId, :rId, :sId, :seq, :tPrev, 'active')`,
        [result.routeStop.id, result.routeStop.route_id, result.routeStop.stop_id, result.routeStop.sequence_order, result.routeStop.time_from_prev]
      ).catch(() => {});
    }
    res.json(result);
  });

  app.put('/api/route-stops/:id/time', async (req, res) => {
    const { id } = req.params;
    const { timeFromPrev } = req.body;
    const result = updateRouteStopTime(id, Number(timeFromPrev) || 0);
    if (result.success) {
      try {
        const sqlDb = getSqlDb();
        const memDb = getDatabase();
        const rs = memDb.routeStops.find((item) => item.id === id);
        if (rs) {
          sqlDb.prepare('UPDATE route_stops SET time_from_prev = ? WHERE rs_id = ?').run(rs.time_from_prev, id);
          const routeObj = memDb.routes.find((r) => r.id === rs.route_id);
          if (routeObj) {
            sqlDb.prepare('UPDATE bus_routes SET total_time_mins = ? WHERE route_id = ?').run(routeObj.total_time, rs.route_id);
          }
        }
      } catch {}
    }
    res.json(result);
  });

  app.delete('/api/route-stops/:id', async (req, res) => {
    const { id } = req.params;
    const memDbBefore = getDatabase();
    const targetRs = memDbBefore.routeStops.find((item) => item.id === id);
    const routeId = targetRs?.route_id;

    const result = removeStopFromRoute(id);
    if (result.success && routeId) {
      try {
        const sqlDb = getSqlDb();
        sqlDb.prepare('DELETE FROM route_stops WHERE rs_id = ?').run(id);

        const memDbAfter = getDatabase();
        const remaining = memDbAfter.routeStops.filter((rs) => rs.route_id === routeId);
        for (const rs of remaining) {
          sqlDb
            .prepare('UPDATE route_stops SET sequence_order = ?, time_from_prev = ? WHERE rs_id = ?')
            .run(rs.sequence_order, rs.time_from_prev, rs.id);
        }
        const routeObj = memDbAfter.routes.find((r) => r.id === routeId);
        if (routeObj) {
          sqlDb.prepare('UPDATE bus_routes SET total_time_mins = ? WHERE route_id = ?').run(routeObj.total_time, routeId);
        }
      } catch {}
      executeOracleQuery(`DELETE FROM route_stops WHERE rs_id = :id`, [id]).catch(() => {});
    }
    res.json(result);
  });

  app.post('/api/route-stops/reorder', async (req, res) => {
    const { routeId, routeStopId, direction } = req.body;
    if (!routeId || !routeStopId || !direction) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุ routeId, routeStopId และ direction' });
    }
    const result = reorderRouteStops(routeId, routeStopId, direction);
    if (result.success) {
      try {
        const sqlDb = getSqlDb();
        const memDb = getDatabase();
        const stops = memDb.routeStops.filter((rs) => rs.route_id === routeId);
        for (const rs of stops) {
          sqlDb
            .prepare('UPDATE route_stops SET sequence_order = ?, time_from_prev = ? WHERE rs_id = ?')
            .run(rs.sequence_order, rs.time_from_prev, rs.id);
        }
        const routeObj = memDb.routes.find((r) => r.id === routeId);
        if (routeObj) {
          sqlDb.prepare('UPDATE bus_routes SET total_time_mins = ? WHERE route_id = ?').run(routeObj.total_time, routeId);
        }
      } catch {}
    }
    res.json(result);
  });

  // 5. Booking actions
  app.post('/api/bookings', async (req, res) => {
    const { tripId, userId, boardingStopId, dropoffStopId, seatsCount, bookingId, detailId, qrCode, bookingCode } = req.body;
    let bId = bookingId;
    let dId = detailId;
    let bCode = bookingCode;
    let qr = qrCode;
    const seats = Number(seatsCount ?? 1);

    if (!tripId || !userId) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุข้อมูลผู้โดยสารและรอบรถให้ครบถ้วน' });
    }
    if (!Number.isInteger(seats) || seats < 1 || seats > 4) {
      return res.status(400).json({ success: false, message: 'จำนวนที่นั่งต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 4 ที่นั่งต่อครั้ง' });
    }
    if (boardingStopId && dropoffStopId && boardingStopId === dropoffStopId) {
      return res.status(400).json({ success: false, message: 'จุดจอดขึ้นรถและจุดจอดลงรถต้องไม่เป็นจุดเดียวกัน' });
    }

    if (!bId || !dId) {
      const result = createBooking({
        userId,
        tripId,
        boardingStopId: boardingStopId || 'STP01',
        dropoffStopId: dropoffStopId || 'STP02',
        seatsCount: seats,
      });
      if (result.success && result.bookingDetail) {
        bId = result.bookingDetail.booking_id;
        dId = result.bookingDetail.id;
        bCode = result.bookingDetail.bookingCode || bId;
        qr = result.bookingDetail.qr_code;
      } else {
        return res.status(400).json({ success: false, message: result.message || 'ไม่สามารถจองที่นั่งได้' });
      }
    }

    try {
      const sqlDb = getSqlDb();

      // Ensure trip exists in SQLite with accurate bus capacity and real-time date
      const existingTrip: any = sqlDb.prepare('SELECT trip_id, route_id, remaining_seats, total_capacity, trip_status FROM trips WHERE trip_id = ?').get(tripId);
      if (!existingTrip) {
        const resolved = resolveTripSeedMeta(tripId, req.body);
        const otherDriver = sqlDb.prepare('SELECT emp_id FROM employees WHERE emp_id = ?').get(resolved.driverId) as any;
        const fallbackDriver =
          otherDriver?.emp_id ||
          (sqlDb.prepare("SELECT emp_id FROM employees ORDER BY CASE WHEN pos_id = 'POS02' THEN 0 ELSE 1 END, emp_id ASC LIMIT 1").get() as any)?.emp_id ||
          'EMP002';
        const busRow: any = sqlDb.prepare('SELECT capacity FROM buses WHERE bus_id = ?').get(resolved.busId);
        const capacity = busRow?.capacity ? Number(busRow.capacity) : resolved.capacity;
        sqlDb.prepare(
          'INSERT OR IGNORE INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).run(
          tripId,
          resolved.routeId,
          resolved.busId,
          fallbackDriver,
          resolved.sDate,
          resolved.depTime,
          capacity,
          capacity,
          'scheduled',
          boardingStopId || (resolved.routeId === 'RT03' ? 'STP04' : 'STP01'),
          1
        );
      } else {
        if (existingTrip.trip_status === 'completed' || existingTrip.trip_status === 'cancelled') {
          return res.status(400).json({ success: false, message: 'ไม่สามารถจองได้: รอบเดินรถนี้ปิดงานหรือถูกยกเลิกแล้ว' });
        }
        const alreadySavedDetail = sqlDb.prepare('SELECT detail_id FROM booking_details WHERE detail_id = ?').get(dId);
        if (!alreadySavedDetail) {
          // Validate stop order on route
          const bStop = boardingStopId || 'STP01';
          const dStop = dropoffStopId || 'STP02';
          const rStops = sqlDb
            .prepare('SELECT stop_id, sequence_order FROM route_stops WHERE route_id = ? ORDER BY sequence_order ASC')
            .all(existingTrip.route_id) as { stop_id: string; sequence_order: number }[];
          if (rStops.length > 0) {
            const bIdx = rStops.findIndex((rs) => rs.stop_id === bStop);
            const dIdx = rStops.findIndex((rs) => rs.stop_id === dStop);
            if (bIdx === -1 || dIdx === -1 || bIdx >= dIdx) {
              return res.status(400).json({ success: false, message: 'จุดจอดขึ้นรถต้องอยู่ก่อนจุดจอดลงรถตามลำดับเส้นทาง' });
            }
          }
          if (Number(existingTrip.remaining_seats) < seats) {
            return res.status(400).json({
              success: false,
              message: `ที่นั่งว่างไม่เพียงพอ (คงเหลือ ${existingTrip.remaining_seats} ที่นั่ง)`,
            });
          }
          const userSeatsRow: any = sqlDb
            .prepare(
              `SELECT COALESCE(SUM(bd.seats_count), 0) AS total_seats
               FROM booking_details bd
               JOIN bookings b ON bd.booking_id = b.booking_id
               WHERE bd.trip_id = ? AND LOWER(b.user_id) = LOWER(?) AND bd.status != 'cancelled'`
            )
            .get(tripId, userId);
          if (Number(userSeatsRow?.total_seats || 0) + seats > 4) {
            return res.status(400).json({
              success: false,
              message: `โควตาต่อคนเกินกำหนด: จองได้สูงสุดไม่เกิน 4 ที่นั่งต่อคนในรอบรถเดียวกัน (จองแล้ว ${userSeatsRow?.total_seats || 0} ที่นั่ง)`,
            });
          }
        }
      }

      sqlDb
        .prepare(
          `INSERT OR REPLACE INTO bookings (booking_id, booking_code, user_id, created_at) VALUES (?, ?, ?, ?)`
        )
        .run(bId, bCode || bId, userId, new Date().toISOString());

      sqlDb
        .prepare(
          `INSERT OR REPLACE INTO booking_details (detail_id, booking_id, trip_id, boarding_stop_id, dropoff_stop_id, seats_count, status, qr_code, booking_datetime, is_bus_passed, is_connecting, leg_index, total_legs, transfer_stop_id, connected_detail_id, journey_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          dId,
          bId,
          tripId,
          boardingStopId || 'STP01',
          dropoffStopId || 'STP02',
          seats,
          'confirmed',
          qr || dId,
          new Date().toISOString(),
          0,
          0,
          1,
          1,
          null,
          null,
          null
        );

      // Reconcile remaining_seats strictly
      sqlDb.prepare(`
        UPDATE trips 
        SET remaining_seats = MAX(0, MIN(total_capacity, total_capacity - (
          SELECT COALESCE(SUM(seats_count), 0) FROM booking_details WHERE trip_id = trips.trip_id AND status != 'cancelled'
        )))
        WHERE trip_id = ?
      `).run(tripId);

      // Sync sequentially to Oracle DB if reachable so concurrent polls never overwrite SQLite
      if (isOracleLive()) {
        oracleMutationCount++;
        try {
          await ensureOracleTripExists(tripId, req.body);
          await upsertOracleBookingHeader(bId, bCode || bId, userId);
          await executeOracleQuery(
            `MERGE INTO booking_details d
             USING (SELECT :p_detail_id AS detail_id, :p_booking_id AS booking_id, :p_trip_id AS trip_id, 
                           :p_bstop AS boarding_stop_id, :p_dstop AS dropoff_stop_id, 
                           :p_seats AS seats_count, 'confirmed' AS status, :p_qr_code AS qr_code FROM DUAL) src
             ON (d.detail_id = src.detail_id)
             WHEN MATCHED THEN
               UPDATE SET d.booking_id = src.booking_id, d.trip_id = src.trip_id,
                          d.boarding_stop_id = src.boarding_stop_id, d.dropoff_stop_id = src.dropoff_stop_id,
                          d.seats_count = src.seats_count, d.status = src.status, d.qr_code = src.qr_code
             WHEN NOT MATCHED THEN
               INSERT (detail_id, booking_id, trip_id, boarding_stop_id, dropoff_stop_id, 
                       seats_count, status, qr_code, booking_datetime, is_bus_passed, 
                       is_connecting, leg_index, total_legs)
               VALUES (src.detail_id, src.booking_id, src.trip_id, src.boarding_stop_id, 
                       src.dropoff_stop_id, src.seats_count, src.status, src.qr_code, 
                       CURRENT_TIMESTAMP, 0, 0, 1, 1)`,
            {
              p_detail_id: dId,
              p_booking_id: bId,
              p_trip_id: tripId,
              p_bstop: boardingStopId || 'STP01',
              p_dstop: dropoffStopId || 'STP02',
              p_seats: seats,
              p_qr_code: qr || dId,
            }
          );
          await executeOracleQuery(
            `UPDATE trips t
             SET remaining_seats = GREATEST(0, LEAST(t.total_capacity, t.total_capacity - NVL((
               SELECT SUM(bd.seats_count) 
               FROM booking_details bd 
               WHERE bd.trip_id = t.trip_id AND bd.status != 'cancelled'
             ), 0)))
             WHERE t.trip_id = :p_trip_id`,
            { p_trip_id: tripId }
          );
          lastOraclePullAt = Date.now();
        } catch (oraErr: any) {
          console.warn('[Oracle Booking Sync Warning]:', oraErr?.message);
        } finally {
          oracleMutationCount = Math.max(0, oracleMutationCount - 1);
        }
      }

      return res.status(201).json({
        success: true,
        booking: { id: dId, booking_id: bId, bookingCode: bCode || bId, tripId, userId, seatsCount: seats, qr_code: qr, status: 'confirmed' }
      });
    } catch (err: any) {
      console.error('Error inserting booking into SQLite:', err);
      return res.status(500).json({ success: false, message: err.message, error: err.message });
    }
  });

  app.post('/api/bookings/connecting', async (req, res) => {
    const { userId, leg1, leg2, seatsCount, bookingId, bookingCode, detail1Id, detail2Id, journeyId, qr1, qr2 } = req.body;
    const seats = Number(seatsCount ?? 1);

    if (!userId || !leg1?.tripId || !leg2?.tripId) {
      return res.status(400).json({ success: false, message: 'ข้อมูลการจองแบบต่อรถไม่ครบถ้วน' });
    }
    if (!Number.isInteger(seats) || seats < 1 || seats > 4) {
      return res.status(400).json({ success: false, message: 'จำนวนที่นั่งต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 4 ที่นั่งต่อครั้ง' });
    }
    if (leg1.tripId === leg2.tripId) {
      return res.status(400).json({ success: false, message: 'รอบเดินรถช่วงที่ 1 และช่วงที่ 2 ต้องไม่เป็นรอบเดียวกัน' });
    }
    if (leg1.dropoffStopId && leg2.boardingStopId && leg1.dropoffStopId !== leg2.boardingStopId) {
      return res.status(400).json({ success: false, message: 'จุดลงรถช่วงที่ 1 ต้องตรงกับจุดเปลี่ยนสายขึ้นรถช่วงที่ 2' });
    }

    let bId = bookingId;
    let bCode = bookingCode;
    let d1Id = detail1Id;
    let d2Id = detail2Id;
    let jId = journeyId;
    let codeQr1 = qr1;
    let codeQr2 = qr2;

    if (!d1Id || !d2Id) {
      const connRes = createConnectingBooking({
        userId,
        seatsCount: seats,
        leg1: {
          tripId: leg1.tripId,
          boardingStopId: leg1.boardingStopId || 'STP01',
          dropoffStopId: leg1.dropoffStopId || 'STP02',
        },
        leg2: {
          tripId: leg2.tripId,
          boardingStopId: leg2.boardingStopId || leg1.dropoffStopId || 'STP02',
          dropoffStopId: leg2.dropoffStopId || 'STP03',
        },
      });
      if (!connRes.success || !connRes.details || connRes.details.length < 2) {
        return res.status(400).json({ success: false, message: connRes.message || 'ไม่สามารถจองตั๋วต่อรถได้' });
      }
      bId = connRes.bookingId || connRes.details[0].booking_id;
      bCode = connRes.journeyCode || bId;
      d1Id = connRes.details[0].id;
      d2Id = connRes.details[1].id;
      jId = connRes.journeyId || connRes.details[0].journey_id || bCode;
      codeQr1 = connRes.details[0].qr_code;
      codeQr2 = connRes.details[1].qr_code;
    } else {
      bId = bId || bCode || ('BKG-' + Date.now());
      bCode = bCode || ('MUT-CONN-' + Date.now());
      jId = jId || ('JRN-' + Date.now());
      codeQr1 = codeQr1 || ('MUT-CONN-L1-' + leg1.tripId + '-' + d1Id);
      codeQr2 = codeQr2 || ('MUT-CONN-L2-' + leg2.tripId + '-' + d2Id);
    }

    try {
      const sqlDb = getSqlDb();
      const xferStop = leg1.dropoffStopId || leg2.boardingStopId || 'STP02';

      // Ensure both leg trips exist in SQLite (supporting dynamic future-date TRP_YYYYMMDD_XX trips)
      for (const legMeta of [leg1, leg2]) {
        const exLegTrip: any = sqlDb.prepare('SELECT trip_id FROM trips WHERE trip_id = ?').get(legMeta.tripId);
        if (!exLegTrip) {
          const resolved = resolveTripSeedMeta(legMeta.tripId, legMeta);
          const otherDriver = sqlDb.prepare('SELECT emp_id FROM employees WHERE emp_id = ?').get(resolved.driverId) as any;
          const fallbackDriver =
            otherDriver?.emp_id ||
            (sqlDb.prepare("SELECT emp_id FROM employees ORDER BY CASE WHEN pos_id = 'POS02' THEN 0 ELSE 1 END, emp_id ASC LIMIT 1").get() as any)?.emp_id ||
            'EMP002';
          const busRow: any = sqlDb.prepare('SELECT capacity FROM buses WHERE bus_id = ?').get(resolved.busId);
          const capacity = busRow?.capacity ? Number(busRow.capacity) : resolved.capacity;
          sqlDb.prepare(
            'INSERT OR IGNORE INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          ).run(
            legMeta.tripId,
            resolved.routeId,
            resolved.busId,
            fallbackDriver,
            resolved.sDate,
            resolved.depTime,
            capacity,
            capacity,
            'scheduled',
            legMeta.boardingStopId || (resolved.routeId === 'RT03' ? 'STP04' : 'STP01'),
            1
          );
        }
      }

      // Verify seat availability & quota if not already inserted
      for (const legInfo of [
        { tId: leg1.tripId, dId: d1Id },
        { tId: leg2.tripId, dId: d2Id },
      ]) {
        const alreadySaved = sqlDb.prepare('SELECT detail_id FROM booking_details WHERE detail_id = ?').get(legInfo.dId);
        if (!alreadySaved) {
          const tRow: any = sqlDb.prepare('SELECT remaining_seats, trip_status FROM trips WHERE trip_id = ?').get(legInfo.tId);
          if (tRow) {
            if (tRow.trip_status === 'completed' || tRow.trip_status === 'cancelled') {
              return res.status(400).json({ success: false, message: `รอบเดินรถ ${legInfo.tId} ปิดงานหรือถูกยกเลิกแล้ว` });
            }
            if (Number(tRow.remaining_seats) < seats) {
              return res.status(400).json({ success: false, message: `ที่นั่งว่างในรอบ ${legInfo.tId} ไม่เพียงพอ` });
            }
            const uSeatsRow: any = sqlDb
              .prepare(
                `SELECT COALESCE(SUM(bd.seats_count), 0) AS total_seats
                 FROM booking_details bd
                 JOIN bookings b ON bd.booking_id = b.booking_id
                 WHERE bd.trip_id = ? AND LOWER(b.user_id) = LOWER(?) AND bd.status != 'cancelled'`
              )
              .get(legInfo.tId, userId);
            if (Number(uSeatsRow?.total_seats || 0) + seats > 4) {
              return res.status(400).json({
                success: false,
                message: `โควตาที่นั่งในรอบ ${legInfo.tId} เกิน 4 ที่นั่งต่อคน`,
              });
            }
          }
        }
      }

      sqlDb
        .prepare(`INSERT OR REPLACE INTO bookings (booking_id, booking_code, user_id, created_at) VALUES (?, ?, ?, ?)`)
        .run(bId, bCode, userId, new Date().toISOString());

      sqlDb
        .prepare(
          `INSERT OR REPLACE INTO booking_details (detail_id, booking_id, trip_id, boarding_stop_id, dropoff_stop_id, seats_count, status, qr_code, booking_datetime, is_bus_passed, is_connecting, leg_index, total_legs, transfer_stop_id, connected_detail_id, journey_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          d1Id,
          bId,
          leg1.tripId,
          leg1.boardingStopId || 'STP01',
          leg1.dropoffStopId || 'STP02',
          seats,
          'confirmed',
          codeQr1,
          new Date().toISOString(),
          0,
          1,
          1,
          2,
          xferStop,
          d2Id,
          jId
        );

      sqlDb
        .prepare(
          `INSERT OR REPLACE INTO booking_details (detail_id, booking_id, trip_id, boarding_stop_id, dropoff_stop_id, seats_count, status, qr_code, booking_datetime, is_bus_passed, is_connecting, leg_index, total_legs, transfer_stop_id, connected_detail_id, journey_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          d2Id,
          bId,
          leg2.tripId,
          leg2.boardingStopId || xferStop,
          leg2.dropoffStopId || 'STP03',
          seats,
          'confirmed',
          codeQr2,
          new Date().toISOString(),
          0,
          1,
          2,
          2,
          xferStop,
          d1Id,
          jId
        );

      sqlDb.prepare(`
        UPDATE trips 
        SET remaining_seats = MAX(0, MIN(total_capacity, total_capacity - (
          SELECT COALESCE(SUM(seats_count), 0) FROM booking_details WHERE trip_id = trips.trip_id AND status != 'cancelled'
        )))
        WHERE trip_id IN (?, ?)
      `).run(leg1.tripId, leg2.tripId);

      // Sync sequentially to Oracle DB if reachable
      if (isOracleLive()) {
        oracleMutationCount++;
        try {
          await ensureOracleTripExists(leg1.tripId, leg1);
          await ensureOracleTripExists(leg2.tripId, leg2);
          await upsertOracleBookingHeader(bId, bCode, userId);

          for (const row of [
            { dId: d1Id, tId: leg1.tripId, bStop: leg1.boardingStopId || 'STP01', dStop: leg1.dropoffStopId || 'STP02', qr: codeQr1, legIdx: 1, connId: d2Id },
            { dId: d2Id, tId: leg2.tripId, bStop: leg2.boardingStopId || xferStop, dStop: leg2.dropoffStopId || 'STP03', qr: codeQr2, legIdx: 2, connId: d1Id },
          ]) {
            await executeOracleQuery(
              `MERGE INTO booking_details d
               USING (SELECT :p_detail_id AS detail_id, :p_booking_id AS booking_id, :p_trip_id AS trip_id, :p_bstop AS boarding_stop_id, :p_dstop AS dropoff_stop_id,
                             :p_seats AS seats_count, 'confirmed' AS status, :p_qr_code AS qr_code, :p_leg_idx AS leg_index, :p_xfer_stop AS transfer_stop_id,
                             :p_conn_id AS connected_detail_id, :p_journey_id AS journey_id FROM DUAL) src
               ON (d.detail_id = src.detail_id)
               WHEN MATCHED THEN
                 UPDATE SET d.booking_id = src.booking_id, d.trip_id = src.trip_id, d.boarding_stop_id = src.boarding_stop_id,
                            d.dropoff_stop_id = src.dropoff_stop_id, d.seats_count = src.seats_count, d.status = src.status,
                            d.qr_code = src.qr_code, d.transfer_stop_id = src.transfer_stop_id,
                            d.connected_detail_id = src.connected_detail_id, d.journey_id = src.journey_id
               WHEN NOT MATCHED THEN
                 INSERT (detail_id, booking_id, trip_id, boarding_stop_id, dropoff_stop_id, seats_count, status, qr_code,
                         booking_datetime, is_bus_passed, is_connecting, leg_index, total_legs, transfer_stop_id, connected_detail_id, journey_id)
                 VALUES (src.detail_id, src.booking_id, src.trip_id, src.boarding_stop_id, src.dropoff_stop_id, src.seats_count, src.status, src.qr_code,
                         CURRENT_TIMESTAMP, 0, 1, src.leg_index, 2, src.transfer_stop_id, src.connected_detail_id, src.journey_id)`,
              {
                p_detail_id: row.dId,
                p_booking_id: bId,
                p_trip_id: row.tId,
                p_bstop: row.bStop,
                p_dstop: row.dStop,
                p_seats: seats,
                p_qr_code: row.qr,
                p_leg_idx: row.legIdx,
                p_xfer_stop: xferStop,
                p_conn_id: row.connId,
                p_journey_id: jId,
              }
            );
          }

          for (const tId of [leg1.tripId, leg2.tripId]) {
            await executeOracleQuery(
              `UPDATE trips t
               SET remaining_seats = GREATEST(0, LEAST(t.total_capacity, t.total_capacity - NVL((
                 SELECT SUM(bd.seats_count) 
                 FROM booking_details bd 
                 WHERE bd.trip_id = t.trip_id AND bd.status != 'cancelled'
               ), 0)))
               WHERE t.trip_id = :p_trip_id`,
              { p_trip_id: tId }
            );
          }
          lastOraclePullAt = Date.now();
        } catch (oraErr: any) {
          console.warn('[Oracle Connecting Booking Sync Warning]:', oraErr?.message);
        } finally {
          oracleMutationCount = Math.max(0, oracleMutationCount - 1);
        }
      }

      return res.status(201).json({
        success: true,
        bookingId: bId,
        journeyId: jId,
        journeyCode: bCode,
        details: [
          { id: d1Id, booking_id: bId, trip_id: leg1.tripId, qr_code: codeQr1, status: 'confirmed' },
          { id: d2Id, booking_id: bId, trip_id: leg2.tripId, qr_code: codeQr2, status: 'confirmed' },
        ],
      });
    } catch (err: any) {
      console.error('Error inserting connecting booking into SQLite:', err);
      return res.status(500).json({ success: false, message: err.message, error: err.message });
    }
  });

  app.delete('/api/bookings/:id', async (req, res) => {
    const { id } = req.params;
    const singleLegOnly = String(req.query.singleLeg || '') === '1';
    try {
      const sqlDb = getSqlDb();
      // ค้นหารายละเอียดตั๋วทั้งหมดที่ตรงกับ id (detail_id, booking_id, qr_code หรือ booking_code)
      const details: any[] = sqlDb.prepare(`
        SELECT * FROM booking_details 
        WHERE detail_id = ? 
           OR booking_id = ? 
           OR qr_code = ? 
           OR booking_id IN (SELECT booking_id FROM bookings WHERE booking_code = ?)
      `).all(id, id, id, id);
      
      const bookingIdsToDelete = new Set<string>();
      const detailIdsToDelete = new Set<string>();
      const affectedTripIds = new Set<string>();
      const unlinkCompanionIds = new Set<string>();

      // หาก id เป็น booking_id หรือ booking_code โดยตรง
      const directBookings: any[] = sqlDb.prepare('SELECT booking_id FROM bookings WHERE booking_id = ? OR booking_code = ?').all(id, id);
      for (const dbkg of directBookings) {
        bookingIdsToDelete.add(dbkg.booking_id);
      }
      bookingIdsToDelete.add(id);

      if (details && details.length > 0) {
        for (const detail of details) {
          bookingIdsToDelete.add(detail.booking_id);
          detailIdsToDelete.add(detail.detail_id);
          if (detail.trip_id) affectedTripIds.add(detail.trip_id);

          // หากเป็นตั๋วต่อรถและไม่ได้ระบุยกเลิกเฉพาะช่วงเดียว ให้คืนที่นั่งตั๋วช่วงคู่ขนานด้วย
          if (detail.connected_detail_id) {
            if (singleLegOnly && detail.detail_id === id) {
              unlinkCompanionIds.add(detail.connected_detail_id);
            } else {
              const comp: any = sqlDb.prepare('SELECT * FROM booking_details WHERE detail_id = ?').get(detail.connected_detail_id);
              if (comp) {
                bookingIdsToDelete.add(comp.booking_id);
                detailIdsToDelete.add(comp.detail_id);
                if (comp.trip_id) affectedTripIds.add(comp.trip_id);
              }
            }
          }
        }
      }

      // 1. ลบจากตาราง booking_details ทั้งหมด
      for (const dId of detailIdsToDelete) {
        sqlDb.prepare('DELETE FROM booking_details WHERE detail_id = ?').run(dId);
      }
      if (!singleLegOnly) {
        sqlDb.prepare(`
          DELETE FROM booking_details 
          WHERE detail_id = ? 
             OR booking_id = ? 
             OR qr_code = ? 
             OR booking_id IN (SELECT booking_id FROM bookings WHERE booking_code = ?)
        `).run(id, id, id, id);
      } else {
        for (const compId of unlinkCompanionIds) {
          sqlDb
            .prepare('UPDATE booking_details SET is_connecting = 0, leg_index = 1, total_legs = 1, connected_detail_id = NULL WHERE detail_id = ?')
            .run(compId);
        }
      }

      // 2. ลบจากตาราง bookings เฉพาะกรณีที่ไม่มี booking_details ผูกอยู่แล้ว
      for (const bId of bookingIdsToDelete) {
        const remainCount: any = sqlDb.prepare('SELECT count(*) as c FROM booking_details WHERE booking_id = ?').get(bId);
        if (!remainCount || remainCount.c === 0) {
          sqlDb.prepare('DELETE FROM bookings WHERE booking_id = ?').run(bId);
        }
      }
      sqlDb
        .prepare(
          'DELETE FROM bookings WHERE (booking_id = ? OR booking_code = ?) AND booking_id NOT IN (SELECT DISTINCT booking_id FROM booking_details)'
        )
        .run(id, id);

      // 3. คำนวณคืนที่นั่ง remaining_seats กลับสู่รอบรถอย่างแม่นยำ ไม่เกิน total_capacity
      for (const tripId of affectedTripIds) {
        sqlDb.prepare(`
          UPDATE trips 
          SET remaining_seats = MAX(0, MIN(total_capacity, total_capacity - (
            SELECT COALESCE(SUM(seats_count), 0) FROM booking_details WHERE trip_id = trips.trip_id AND status != 'cancelled'
          )))
          WHERE trip_id = ?
        `).run(tripId);
      }

      // 4. ล้างแถวตกค้างหรือกำพร้าเพื่อความสะอาดของฐานข้อมูล
      sqlDb.prepare('DELETE FROM booking_details WHERE booking_id NOT IN (SELECT booking_id FROM bookings)').run();

      // 5. ลบจาก in-memory ของ server ด้วย
      const db = getDatabase();
      db.bookingDetails = db.bookingDetails.filter(
        (b) => !detailIdsToDelete.has(b.id) && b.id !== id && (singleLegOnly || b.booking_id !== id)
      );
      if (singleLegOnly && unlinkCompanionIds.size > 0) {
        db.bookingDetails = db.bookingDetails.map((b) =>
          unlinkCompanionIds.has(b.id)
            ? { ...b, is_connecting: false, leg_index: 1, total_legs: 1, connected_detail_id: undefined }
            : b
        );
      }
      for (const bId of bookingIdsToDelete) {
        const stillHas = db.bookingDetails.some((bd) => bd.booking_id === bId);
        if (!stillHas) {
          db.bookings = db.bookings.filter((b) => b.id !== bId);
        }
      }

      // Sync cancellation sequentially to Oracle DB if reachable
      if (isOracleLive()) {
        oracleMutationCount++;
        try {
          for (const dId of detailIdsToDelete) {
            await executeOracleQuery(`DELETE FROM booking_details WHERE detail_id = :p_detail_id`, { p_detail_id: dId });
          }
          if (!singleLegOnly) {
            await executeOracleQuery(
              `DELETE FROM booking_details 
               WHERE detail_id = :p_id OR booking_id = :p_id OR qr_code = :p_id OR journey_id = :p_id
                  OR booking_id IN (SELECT booking_id FROM bookings WHERE booking_code = :p_id)`,
              { p_id: id }
            );
          } else {
            for (const compId of unlinkCompanionIds) {
              await executeOracleQuery(
                `UPDATE booking_details SET is_connecting = 0, leg_index = 1, total_legs = 1, connected_detail_id = NULL WHERE detail_id = :p_comp_id`,
                { p_comp_id: compId }
              );
            }
          }
          for (const bId of bookingIdsToDelete) {
            await executeOracleQuery(
              `DELETE FROM bookings b
               WHERE b.booking_id = :p_booking_id
                 AND NOT EXISTS (SELECT 1 FROM booking_details bd WHERE bd.booking_id = b.booking_id)`,
              { p_booking_id: bId }
            );
          }
          await executeOracleQuery(
            `DELETE FROM bookings b
             WHERE (b.booking_id = :p_id OR b.booking_code = :p_id)
               AND NOT EXISTS (SELECT 1 FROM booking_details bd WHERE bd.booking_id = b.booking_id)`,
            { p_id: id }
          );
          for (const tripId of affectedTripIds) {
            await executeOracleQuery(
              `UPDATE trips t
               SET remaining_seats = GREATEST(0, LEAST(t.total_capacity, t.total_capacity - NVL((
                 SELECT SUM(bd.seats_count) 
                 FROM booking_details bd 
                 WHERE bd.trip_id = t.trip_id AND bd.status != 'cancelled'
               ), 0)))
               WHERE t.trip_id = :p_trip_id`,
              { p_trip_id: tripId }
            );
          }
          lastOraclePullAt = Date.now();
        } catch (oraErr: any) {
          console.warn('[Oracle Delete Booking Sync Warning]:', oraErr?.message);
        } finally {
          oracleMutationCount = Math.max(0, oracleMutationCount - 1);
        }
      }

      res.json({ success: true, message: 'ยกเลิกและนำข้อมูลการจองออกจากระบบเรียบร้อยแล้ว คืนที่นั่งสู่รอบรถ' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message, error: err.message });
    }
  });

  app.post('/api/bookings/purge-cancelled', (_req, res) => {
    try {
      const sqlDb = getSqlDb();
      const cancelled: any[] = sqlDb.prepare("SELECT detail_id, booking_id, trip_id, seats_count FROM booking_details WHERE status = 'cancelled'").all();
      sqlDb.prepare("DELETE FROM booking_details WHERE status = 'cancelled'").run();
      sqlDb.prepare("DELETE FROM bookings WHERE booking_id NOT IN (SELECT DISTINCT booking_id FROM booking_details)").run();
      sqlDb.prepare(`
        UPDATE trips 
        SET remaining_seats = MAX(0, MIN(total_capacity, total_capacity - (
          SELECT COALESCE(SUM(seats_count), 0) FROM booking_details WHERE trip_id = trips.trip_id AND status != 'cancelled'
        )))
      `).run();

      const db = getDatabase();
      db.bookingDetails = db.bookingDetails.filter((b) => b.status !== 'cancelled');
      const validBIds = new Set(db.bookingDetails.map((b) => b.booking_id));
      db.bookings = db.bookings.filter((b) => validBIds.has(b.id));

      res.json({ success: true, purgedCount: cancelled.length, message: 'ล้างตั๋วที่ยกเลิกออกจากฐานข้อมูลเรียบร้อยแล้ว' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.patch('/api/bookings/:id/status', (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const success = updateBoardingStatus(id, status);
    res.json({ success, id, status });
  });

  app.put('/api/bookings/:id/status', (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const success = updateBoardingStatus(id, status);
    res.json({ success, id, status });
  });

  app.patch('/api/trips/:id/status', (req, res) => {
    const { id } = req.params;
    const { status, current_stop_id, current_stop_sequence, completed_at } = req.body;
    const success = updateTripStatus(id, status, { current_stop_id, current_stop_sequence, completed_at });
    res.json({ success });
  });

  app.put('/api/trips/:id/status', (req, res) => {
    const { id } = req.params;
    const { status, current_stop_id, current_stop_sequence, completed_at } = req.body;
    const success = updateTripStatus(id, status, { current_stop_id, current_stop_sequence, completed_at });
    res.json({ success });
  });

  app.patch('/api/trips/:id/driver', (req, res) => {
    const { id } = req.params;
    const driverId = String(req.body.employee_id || req.body.driver_emp_id || '').trim();
    if (!driverId) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุรหัสพนักงานขับรถ' });
    }
    try {
      getSqlDb().prepare('UPDATE trips SET driver_emp_id = ? WHERE trip_id = ?').run(driverId, id);
      const db = getDatabase();
      const t = db.trips.find((tr) => tr.id === id);
      if (t) t.employee_id = driverId;
      executeOracleQuery(`UPDATE trips SET driver_emp_id = :dId WHERE trip_id = :tId`, [driverId, id]).catch(() => {});
    } catch {}
    res.json({ success: true, tripId: id, employee_id: driverId });
  });

  app.post('/api/trips/:id/complete', (req, res) => {
    const { id } = req.params;
    const completedAt = req.body.completed_at || new Date().toISOString();
    const success = updateTripStatus(id, 'completed', { completed_at: completedAt });
    res.json({ success, tripId: id, status: 'completed', completed_at: completedAt });
  });

  app.post('/api/tickets/checkin', (req, res) => {
    const qrOrCode = String(req.body.qrCode || req.body.qr_code || req.body.detailId || req.body.ticketInput || '').trim();
    const tripId = req.body.tripId || req.body.trip_id;
    if (!qrOrCode) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุรหัสตั๋วหรือ QR Code' });
    }
    try {
      const sqlDb = getSqlDb();
      let detail: any = sqlDb
        .prepare(`
          SELECT * FROM booking_details 
          WHERE LOWER(qr_code) = LOWER(?) 
             OR LOWER(detail_id) = LOWER(?) 
             OR LOWER(booking_id) = LOWER(?)
             OR booking_id IN (SELECT booking_id FROM bookings WHERE LOWER(booking_code) = LOWER(?))
        `)
        .get(qrOrCode, qrOrCode, qrOrCode, qrOrCode);

      if (!detail && qrOrCode.length >= 4) {
        detail = sqlDb
          .prepare(`
            SELECT * FROM booking_details 
            WHERE qr_code LIKE ? 
               OR detail_id LIKE ? 
               OR booking_id IN (SELECT booking_id FROM bookings WHERE booking_code LIKE ?)
            LIMIT 1
          `)
          .get(`%${qrOrCode}%`, `%${qrOrCode}%`, `%${qrOrCode}%`);
      }

      if (!detail) {
        return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลตั๋วโดยสารนี้ในระบบ' });
      }
      if (tripId && detail.trip_id !== tripId) {
        return res.status(400).json({ success: false, message: 'ตั๋วนี้ไม่ใช่ของรอบรถนี้' });
      }
      sqlDb.prepare("UPDATE booking_details SET status = 'checked_in' WHERE detail_id = ?").run(detail.detail_id);
      updateBoardingStatus(detail.detail_id, 'checked_in');
      return res.json({ success: true, detailId: detail.detail_id, status: 'checked_in' });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  // User and Employee conversions & CRUD
  app.post('/api/users/convert-to-employee', async (req, res) => {
    const { userId, targetRole } = req.body;
    const result = convertUserToEmployee(userId, targetRole, req.body);
    if (result.success && result.employee) {
      if (isOracleLive()) {
        try {
          await executeOracleQuery(
            `MERGE INTO employees e
             USING (SELECT :p_emp_id AS emp_id, :p_emp_name AS emp_name, :p_tel AS tel, :p_email AS email, :p_username AS username, :p_pass_hash AS password_hash, :p_pos_id AS pos_id, :p_dept_id AS dept_id FROM DUAL) src
             ON (LOWER(e.emp_id) = LOWER(src.emp_id) OR LOWER(e.username) = LOWER(src.username))
             WHEN MATCHED THEN UPDATE SET e.emp_name = src.emp_name, e.tel = src.tel, e.email = src.email, e.password_hash = src.password_hash, e.pos_id = src.pos_id, e.dept_id = src.dept_id, e.status = 'active'
             WHEN NOT MATCHED THEN INSERT (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status) VALUES (src.emp_id, src.emp_name, src.tel, src.email, src.username, src.password_hash, src.pos_id, src.dept_id, 'active')`,
            {
              p_emp_id: result.employee.id,
              p_emp_name: result.employee.name,
              p_tel: sanitizePhoneDigits(result.employee.tel),
              p_email: result.employee.email || null,
              p_username: result.employee.username,
              p_pass_hash: result.employee.password,
              p_pos_id: result.employee.position_id,
              p_dept_id: result.employee.department_id,
            }
          );
          await executeOracleQuery(
            `DELETE FROM app_users WHERE LOWER(user_id) = LOWER(:p_user_id) OR LOWER(username) = LOWER(:p_username)`,
            { p_user_id: userId, p_username: result.employee.username }
          ).catch(() => {});
          lastOraclePullAt = Date.now();
        } catch (oraErr: any) {
          return res.status(500).json({ success: false, message: oraErr.message });
        }
      }
      try {
        const sqlDb = getSqlDb();
        sqlDb.prepare('DELETE FROM app_users WHERE LOWER(user_id) = LOWER(?) OR LOWER(username) = LOWER(?)').run(userId, result.employee.username);
        sqlDb.prepare(
          'INSERT OR REPLACE INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).run(
          result.employee.id,
          result.employee.name,
          sanitizePhoneDigits(result.employee.tel),
          result.employee.email,
          result.employee.username,
          result.employee.password,
          result.employee.position_id,
          result.employee.department_id,
          'active',
          new Date().toISOString()
        );
      } catch (err: any) {
        console.warn('SQLite convert-to-employee sync warning:', err.message);
      }
    }
    try {
      syncFromWebPayload(getDatabase());
    } catch {
      // ignore
    }
    res.json(result);
  });

  app.post('/api/employees/convert-to-user', async (req, res) => {
    const { empId } = req.body;
    const result = convertEmployeeToUser(empId, req.body);
    if (result.success && result.user) {
      if (isOracleLive()) {
        try {
          await executeOracleQuery(
            `MERGE INTO app_users u
             USING (SELECT :p_user_id AS user_id, :p_full_name AS full_name, :p_username AS username, :p_pass_hash AS password_hash, :p_email AS email, :p_tel AS tel FROM DUAL) src
             ON (LOWER(u.user_id) = LOWER(src.user_id) OR LOWER(u.username) = LOWER(src.username))
             WHEN MATCHED THEN UPDATE SET u.full_name = src.full_name, u.password_hash = src.password_hash, u.email = src.email, u.tel = src.tel
             WHEN NOT MATCHED THEN INSERT (user_id, full_name, username, password_hash, email, tel) VALUES (src.user_id, src.full_name, src.username, src.password_hash, src.email, src.tel)`,
            {
              p_user_id: result.user.id,
              p_full_name: result.user.name,
              p_username: result.user.username,
              p_pass_hash: result.user.password,
              p_email: result.user.email || null,
              p_tel: sanitizePhoneDigits(result.user.tel || ''),
            }
          );
          await executeOracleQuery(
            `UPDATE trips SET driver_emp_id = (SELECT emp_id FROM employees WHERE pos_id = 'POS02' AND LOWER(emp_id) != LOWER(:p_emp_id) AND ROWNUM = 1) WHERE LOWER(driver_emp_id) = LOWER(:p_emp_id)`,
            { p_emp_id: empId }
          ).catch(() => {});
          await executeOracleQuery(
            `DELETE FROM employees WHERE LOWER(emp_id) = LOWER(:p_emp_id) OR LOWER(username) = LOWER(:p_username)`,
            { p_emp_id: empId, p_username: result.user.username }
          ).catch(() => {});
          lastOraclePullAt = Date.now();
        } catch (oraErr: any) {
          return res.status(500).json({ success: false, message: oraErr.message });
        }
      }
      try {
        const sqlDb = getSqlDb();
        sqlDb.prepare('DELETE FROM employees WHERE LOWER(emp_id) = LOWER(?) OR LOWER(username) = LOWER(?)').run(empId, result.user.username);
        sqlDb.prepare(
          'INSERT OR REPLACE INTO app_users (user_id, full_name, username, password_hash, email, tel, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).run(
          result.user.id,
          result.user.name,
          result.user.username,
          result.user.password,
          result.user.email,
          sanitizePhoneDigits(result.user.tel || ''),
          new Date().toISOString()
        );
      } catch (err: any) {
        console.warn('SQLite convert-to-user sync warning:', err.message);
      }
    }
    try {
      syncFromWebPayload(getDatabase());
    } catch {
      // ignore
    }
    res.json(result);
  });

  app.put('/api/users/:id', async (req, res) => {
    const { id } = req.params;
    const result = updateUser(id, req.body);
    const cleanTel = sanitizePhoneDigits(result.user?.tel || req.body.tel);
    if (isOracleLive()) {
      try {
        await executeOracleQuery(
          `UPDATE app_users SET full_name = :fName, username = :uName, password_hash = :pHash, email = :em, tel = :tl WHERE LOWER(user_id) = LOWER(:id)`,
          [
            result.user?.name || req.body.name,
            result.user?.username || req.body.username,
            result.user?.password || req.body.password || 'password123',
            result.user?.email || req.body.email || null,
            cleanTel,
            id,
          ]
        );
        lastOraclePullAt = Date.now();
      } catch (oraErr: any) {
        return res.status(500).json({ success: false, message: oraErr.message });
      }
    }
    try {
      const sqlDb = getSqlDb();
      const updated = result.user;
      if (updated) {
        sqlDb
          .prepare('UPDATE app_users SET full_name = ?, username = ?, password_hash = ?, email = ?, tel = ? WHERE user_id = ?')
          .run(updated.name, updated.username, updated.password, updated.email || '', sanitizePhoneDigits(updated.tel), id);
      } else if (req.body.password && String(req.body.password).trim()) {
        sqlDb
          .prepare('UPDATE app_users SET full_name = COALESCE(?, full_name), username = COALESCE(?, username), password_hash = ?, email = COALESCE(?, email), tel = ? WHERE user_id = ?')
          .run(req.body.name || req.body.full_name || null, req.body.username || null, String(req.body.password).trim(), req.body.email || null, cleanTel, id);
      } else {
        sqlDb
          .prepare('UPDATE app_users SET full_name = COALESCE(?, full_name), username = COALESCE(?, username), email = COALESCE(?, email), tel = ? WHERE user_id = ?')
          .run(req.body.name || req.body.full_name || null, req.body.username || null, req.body.email || null, cleanTel, id);
      }
    } catch {
      // ignore
    }
    res.json(result);
  });

  app.delete('/api/users/:id', async (req, res) => {
    const { id } = req.params;
    if (isOracleLive()) {
      try {
        await executeOracleQuery(
          `DELETE FROM booking_details WHERE booking_id IN (SELECT booking_id FROM bookings WHERE LOWER(user_id) = LOWER(:id))`,
          [id]
        ).catch(() => {});
        await executeOracleQuery(`DELETE FROM bookings WHERE LOWER(user_id) = LOWER(:id)`, [id]).catch(() => {});
        await executeOracleQuery(`DELETE FROM app_users WHERE LOWER(user_id) = LOWER(:id)`, [id]);
        lastOraclePullAt = Date.now();
      } catch (oraErr: any) {
        return res.status(500).json({ success: false, message: oraErr.message });
      }
    }
    try {
      const sqlDb = getSqlDb();
      const userBookings = sqlDb.prepare('SELECT booking_id FROM bookings WHERE LOWER(user_id) = LOWER(?)').all(id) as { booking_id: string }[];
      const bIds = userBookings.map((b) => b.booking_id);
      const affectedTrips = new Set<string>();
      for (const bId of bIds) {
        const dets = sqlDb.prepare('SELECT trip_id FROM booking_details WHERE booking_id = ?').all(bId) as { trip_id: string }[];
        dets.forEach((d) => {
          if (d.trip_id) affectedTrips.add(d.trip_id);
        });
        sqlDb.prepare('DELETE FROM booking_details WHERE booking_id = ?').run(bId);
      }
      sqlDb.prepare('DELETE FROM bookings WHERE LOWER(user_id) = LOWER(?)').run(id);
      sqlDb.prepare('DELETE FROM app_users WHERE LOWER(user_id) = LOWER(?)').run(id);

      for (const tripId of affectedTrips) {
        sqlDb.prepare(`
          UPDATE trips
          SET remaining_seats = MAX(0, MIN(total_capacity, total_capacity - (
            SELECT COALESCE(SUM(seats_count), 0) FROM booking_details WHERE trip_id = trips.trip_id AND status != 'cancelled'
          )))
          WHERE trip_id = ?
        `).run(tripId);
      }
    } catch {
      // ignore
    }
    const result = deleteUser(id);
    res.json(result);
  });

  app.put('/api/employees/:id', async (req, res) => {
    const { id } = req.params;
    const result = updateEmployee(id, req.body);
    const cleanTel = sanitizePhoneDigits(result.employee?.tel || req.body.tel);
    if (isOracleLive()) {
      try {
        await executeOracleQuery(
          `UPDATE employees
           SET emp_name = :eName, tel = :tl, email = :em, username = :uName,
               password_hash = :pHash, pos_id = :pId, dept_id = :dId
           WHERE LOWER(emp_id) = LOWER(:id)`,
          [
            result.employee?.name || req.body.name,
            cleanTel,
            result.employee?.email || req.body.email || null,
            result.employee?.username || req.body.username,
            result.employee?.password || req.body.password || 'password123',
            result.employee?.position_id || req.body.position_id || 'POS02',
            result.employee?.department_id || req.body.department_id || 'DEP02',
            id,
          ]
        );
        lastOraclePullAt = Date.now();
      } catch (oraErr: any) {
        return res.status(500).json({ success: false, message: oraErr.message });
      }
    }
    try {
      const sqlDb = getSqlDb();
      const updated = result.employee;
      if (updated) {
        sqlDb
          .prepare(
            'UPDATE employees SET emp_name = ?, tel = ?, email = ?, username = ?, password_hash = ?, pos_id = ?, dept_id = ? WHERE emp_id = ?'
          )
          .run(
            updated.name,
            sanitizePhoneDigits(updated.tel),
            updated.email || '',
            updated.username,
            updated.password,
            updated.position_id,
            updated.department_id,
            id
          );
      } else if (req.body.password && String(req.body.password).trim()) {
        sqlDb
          .prepare(
            'UPDATE employees SET emp_name = COALESCE(?, emp_name), tel = ?, email = COALESCE(?, email), username = COALESCE(?, username), password_hash = ?, pos_id = COALESCE(?, pos_id), dept_id = COALESCE(?, dept_id) WHERE emp_id = ?'
          )
          .run(
            req.body.name || req.body.emp_name || null,
            cleanTel,
            req.body.email || null,
            req.body.username || null,
            String(req.body.password).trim(),
            req.body.position_id || req.body.pos_id || null,
            req.body.department_id || req.body.dept_id || null,
            id
          );
      } else {
        sqlDb
          .prepare(
            'UPDATE employees SET emp_name = COALESCE(?, emp_name), tel = ?, email = COALESCE(?, email), username = COALESCE(?, username), pos_id = COALESCE(?, pos_id), dept_id = COALESCE(?, dept_id) WHERE emp_id = ?'
          )
          .run(
            req.body.name || req.body.emp_name || null,
            cleanTel,
            req.body.email || null,
            req.body.username || null,
            req.body.position_id || req.body.pos_id || null,
            req.body.department_id || req.body.dept_id || null,
            id
          );
      }
    } catch {
      // ignore
    }
    res.json(result);
  });

  app.delete('/api/employees/:id', async (req, res) => {
    const { id } = req.params;
    const result = deleteEmployee(id);
    if (!result.success) {
      return res.status(400).json(result);
    }
    if (isOracleLive()) {
      try {
        await executeOracleQuery(
          `UPDATE trips SET driver_emp_id = (SELECT emp_id FROM employees WHERE pos_id = 'POS02' AND LOWER(emp_id) != LOWER(:p_emp_id) AND ROWNUM = 1) WHERE LOWER(driver_emp_id) = LOWER(:p_emp_id)`,
          { p_emp_id: id }
        ).catch(() => {});
        await executeOracleQuery(`DELETE FROM employees WHERE LOWER(emp_id) = LOWER(:p_emp_id)`, { p_emp_id: id });
        lastOraclePullAt = Date.now();
      } catch (oraErr: any) {
        return res.status(500).json({ success: false, message: oraErr.message });
      }
    }
    try {
      const sqlDb = getSqlDb();
      const otherDriver = sqlDb
        .prepare("SELECT emp_id FROM employees WHERE LOWER(emp_id) != LOWER(?) AND pos_id = 'POS02' ORDER BY emp_id ASC LIMIT 1")
        .get(id) as { emp_id: string } | undefined;
      const fallbackEmp =
        otherDriver?.emp_id ||
        (sqlDb.prepare('SELECT emp_id FROM employees WHERE LOWER(emp_id) != LOWER(?) ORDER BY emp_id ASC LIMIT 1').get(id) as any)?.emp_id;
      if (fallbackEmp) {
        sqlDb.prepare('UPDATE trips SET driver_emp_id = ? WHERE LOWER(driver_emp_id) = LOWER(?)').run(fallbackEmp, id);
      }
      sqlDb.prepare('DELETE FROM employees WHERE LOWER(emp_id) = LOWER(?)').run(id);
    } catch {
      // ignore
    }
    res.json(result);
  });

  // Direct Oracle SQL query execution (for compatibility)
  app.post('/api/oracle/query', async (req, res) => {
    const { sql, params } = req.body;
    if (!sql) {
      return res.status(400).json({ error: 'SQL query required' });
    }
    // First try SQLite execution
    try {
      const sqliteRes = executeCustomQuery(sql, params || []);
      return res.json(sqliteRes);
    } catch {
      const result = await executeOracleQuery(sql, params || []);
      res.json(result);
    }
  });

  // Reset DB endpoint
  app.post('/api/reset-db', (_req, res) => {
    resetDatabase();
    try {
      syncFromWebPayload(getDatabase());
    } catch {
      // ignore
    }
    res.json({ success: true, message: 'รีเซ็ตข้อมูลสู่ค่าเริ่มต้นเรียบร้อย' });
  });

  // -------------------------------------------------------------
  // Frontend Vite Middleware (Mounting React Client)
  // -------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[MUT Shuttle Server] Running on http://localhost:${PORT}`);
  });
}

startServer();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
if (fs.existsSync(path.resolve(__dirname, '../.env.example'))) {
  require('dotenv').config({ path: path.resolve(__dirname, '../.env.example') });
}
require('dotenv').config();
const { executeQuery, testConnection } = require('./db');

const app = express();
const PORT = process.env.SERVER_PORT || process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  const isConnected = await testConnection();
  res.json({
    status: 'ok',
    service: 'MUT Shuttle Bus Backend API (Oracle DB)',
    dbConnected: isConnected,
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { role, username, password } = req.body;
  const cleanUser = (username || '').trim();
  const cleanPass = (password || '').trim();

  try {
    if (role === 'user') {
      const sql = `SELECT * FROM app_users WHERE LOWER(username) = LOWER(:username) AND password_hash = :password`;
      const result = await executeQuery(sql, [cleanUser, cleanPass]);
      if (result.rows && result.rows.length > 0) {
        const u = result.rows[0];
        console.log(`✅ [Oracle Login User]: ${u.USERNAME || u.username} (${u.USER_ID || u.user_id}) logged in successfully`);
        return res.json({
          success: true,
          session: {
            role: 'user',
            user: {
              id: u.USER_ID || u.user_id,
              name: u.FULL_NAME || u.full_name || u.name,
              username: u.USERNAME || u.username,
              email: u.EMAIL || u.email || '',
              tel: String(u.TEL || u.tel || '').replace(/\D/g, ''),
              password: u.PASSWORD_HASH || u.password_hash || cleanPass,
              role: 'user',
            },
          },
        });
      }

      // Dynamic RBAC: If not in app_users, check if employee account exists and has SCR04 permission!
      const checkEmp = await executeQuery(`SELECT * FROM employees WHERE LOWER(username) = LOWER(:username) AND password_hash = :password`, [cleanUser, cleanPass]);
      if (checkEmp.rows && checkEmp.rows.length > 0) {
        const emp = checkEmp.rows[0];
        const posId = (emp.POS_ID || emp.pos_id || '').toUpperCase();
        const permRes = await executeQuery(`SELECT can_view FROM permissions WHERE pos_id = :posId AND screen_code = 'SCR04'`, [posId]);
        const hasScr04 = permRes.rows && permRes.rows.length > 0 ? Number(permRes.rows[0].CAN_VIEW || permRes.rows[0].can_view) === 1 : (posId === 'POS01' || posId === 'POS03');
        if (hasScr04) {
          console.log(`✅ [Oracle Login Dynamic RBAC User]: Employee ${emp.USERNAME || emp.username} (${posId}) logged in as user via SCR04 permission`);
          return res.json({
            success: true,
            session: {
              role: 'user',
              user: {
                id: emp.EMP_ID || emp.emp_id,
                name: emp.EMP_NAME || emp.emp_name,
                username: emp.USERNAME || emp.username,
                email: emp.EMAIL || emp.email || '',
                tel: String(emp.TEL || emp.tel || '').replace(/\D/g, ''),
                password: emp.PASSWORD_HASH || emp.password_hash || cleanPass,
                role: 'user',
              },
            },
          });
        } else {
          return res.status(403).json({
            success: false,
            message: `ตำแหน่งงาน "${posId}" ยังไม่ได้รับสิทธิ์เข้าใช้งาน "ระบบการจองรถรับส่ง (SCR04)" ในระบบ Dynamic RBAC กรุณาให้ผู้ดูแลระบบเปิดสิทธิ์ก่อน หรือเข้าสู่ระบบตามบทบาทงาน`,
          });
        }
      }

      return res.status(401).json({ success: false, message: 'Username หรือรหัสผ่านของผู้ใช้งานไม่ถูกต้อง' });
    } else {
      const sql = `
        SELECT e.*, p.pos_name, d.dept_name
        FROM employees e
        LEFT JOIN positions p ON e.pos_id = p.pos_id
        LEFT JOIN departments d ON e.dept_id = d.dept_id
        WHERE LOWER(e.username) = LOWER(:username) AND e.password_hash = :password
      `;
      const result = await executeQuery(sql, [cleanUser, cleanPass]);
      if (result.rows && result.rows.length > 0) {
        const emp = result.rows[0];
        const posId = (emp.POS_ID || emp.pos_id || '').toUpperCase();

        if (role === 'driver') {
          // Dynamic RBAC: Verify SCR05 permission
          const permRes = await executeQuery(`SELECT can_view FROM permissions WHERE pos_id = :posId AND screen_code = 'SCR05'`, [posId]);
          const hasDriverPerm = permRes.rows && permRes.rows.length > 0 ? Number(permRes.rows[0].CAN_VIEW || permRes.rows[0].can_view) === 1 : (posId === 'POS02');
          if (!hasDriverPerm) {
            return res.status(403).json({
              success: false,
              message: `ตำแหน่งงาน "${posId}" ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบคนขับรถ (SCR05) ในระบบ Dynamic RBAC`,
            });
          }
        }
        if (role === 'admin') {
          // Dynamic RBAC: Verify SCR01, SCR02, SCR03 permissions
          const permRes = await executeQuery(`SELECT can_view FROM permissions WHERE pos_id = :posId AND screen_code IN ('SCR01', 'SCR02', 'SCR03')`, [posId]);
          const hasAdminPerm = posId === 'POS01' || (permRes.rows && permRes.rows.some(r => Number(r.CAN_VIEW || r.can_view) === 1));
          if (!hasAdminPerm) {
            return res.status(403).json({
              success: false,
              message: `ตำแหน่งงาน "${posId}" ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบจัดการข้อมูลส่วนกลาง (SCR01-SCR03) ในระบบ Dynamic RBAC`,
            });
          }
        }

        const defaultPosName = posId === 'POS01' ? 'ผู้ดูแลระบบ (Admin)' : (posId === 'POS02' ? 'พนักงานขับรถ' : (posId === 'POS03' ? 'ผู้ช่วย (POS03)' : `เจ้าหน้าที่ (${posId})`));
        const allPermRes = await executeQuery(`SELECT pos_id, screen_code, can_view, can_edit FROM permissions WHERE pos_id = :posId`, [posId]);
        const empPermissions = (allPermRes.rows || []).map(p => ({
          position_id: p.POS_ID || p.pos_id,
          screen_code: p.SCREEN_CODE || p.screen_code,
          can_view: Boolean(p.CAN_VIEW || p.can_view),
          can_edit: Boolean(p.CAN_EDIT || p.can_edit),
        }));

        console.log(`✅ [Oracle Login Employee]: ${emp.USERNAME || emp.username} (${emp.EMP_ID || emp.emp_id}, ${posId}) logged in`);
        return res.json({
          success: true,
          session: {
            role: role === 'driver' ? 'driver' : 'admin',
            employee: {
              id: emp.EMP_ID || emp.emp_id,
              name: emp.EMP_NAME || emp.emp_name,
              tel: String(emp.TEL || emp.tel || '').replace(/\D/g, ''),
              email: emp.EMAIL || emp.email || '',
              username: emp.USERNAME || emp.username,
              password: emp.PASSWORD_HASH || emp.password_hash || cleanPass,
              position_id: posId,
              department_id: emp.DEPT_ID || emp.dept_id,
            },
            position: {
              id: posId,
              name: emp.POS_NAME || emp.pos_name || defaultPosName,
            },
            department: {
              id: emp.DEPT_ID || emp.dept_id,
              name: emp.DEPT_NAME || emp.dept_name || 'ฝ่ายบริการยานพาหนะและขนส่ง',
            },
            permissions: empPermissions,
          },
        });
      }

      // Check if user is a regular user trying to login under admin/driver
      const checkUser = await executeQuery(`SELECT user_id FROM app_users WHERE LOWER(username) = LOWER(:username) AND password_hash = :password`, [cleanUser, cleanPass]);
      if (checkUser.rows && checkUser.rows.length > 0) {
        return res.status(403).json({
          success: false,
          message: 'บัญชีนี้เป็นบัญชีผู้ใช้งานทั่วไป (นักศึกษา/บุคลากร) กรุณาเข้าสู่ระบบผ่านแท็บ "ผู้ใช้งาน"',
        });
      }

      return res.status(401).json({
        success: false,
        message: role === 'driver' ? 'Username หรือรหัสผ่านของพนักงานขับรถไม่ถูกต้อง' : 'Username หรือรหัสผ่านของเจ้าหน้าที่/ผู้ดูแลระบบไม่ถูกต้อง',
      });
    }
  } catch (err) {
    console.error('❌ [Oracle Login Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/users', async (req, res) => {
  try {
    const sql = `SELECT * FROM app_users ORDER BY user_id ASC`;
    const result = await executeQuery(sql);
    const users = (result.rows || []).map(r => ({
      id: r.USER_ID || r.user_id || r.id,
      name: r.FULL_NAME || r.full_name || r.name || r.USERNAME || r.username,
      username: r.USERNAME || r.username,
      password: r.PASSWORD_HASH || r.password_hash || r.password || 'password123',
      email: r.EMAIL || r.email || '',
      tel: String(r.TEL || r.tel || '').replace(/\D/g, ''),
      role: 'user',
      created_at: r.CREATED_AT || r.created_at,
    }));
    res.json({ success: true, users });
  } catch (err) {
    console.error('❌ [Oracle Get Users Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const { username, password, name, email, tel } = req.body;

  try {
    const telDigits = (tel || '').replace(/\D/g, '');
    if (!tel || telDigits.length !== 10) {
      return res.status(400).json({ success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' });
    }

    const checkSql = `SELECT COUNT(*) AS CNT FROM app_users WHERE LOWER(username) = LOWER(:username)`;
    const checkResult = await executeQuery(checkSql, [username]);
    if (checkResult.rows && checkResult.rows[0].CNT > 0) {
      return res.status(400).json({ success: false, message: `Username "${username}" มีผู้ใช้งานแล้วในระบบ Oracle` });
    }

    const allUsersSql = `SELECT user_id FROM app_users`;
    const allUsersRes = await executeQuery(allUsersSql);
    let maxNum = 0;
    (allUsersRes.rows || []).forEach(r => {
      const match = (r.USER_ID || '').match(/^user(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    });
    const userId = `user${String(maxNum + 1).padStart(4, '0')}`;

    const insertSql = `
      INSERT INTO app_users (user_id, full_name, username, password_hash, email, tel)
      VALUES (:userId, :fullName, :username, :password, :email, :tel)
    `;

    await executeQuery(insertSql, [
      userId,
      name,
      username,
      password,
      email || null,
      telDigits,
    ]);

    console.log(`✅ [Oracle Insert Success]: Added new user ${username} (${userId}) to APP_USERS table`);

    res.json({
      success: true,
      user: {
        id: userId,
        name,
        username,
        email,
        tel: telDigits,
      },
      message: 'ลงทะเบียนและบันทึกเข้า Oracle Database สำเร็จ!',
    });
  } catch (err) {
    console.error('❌ [Oracle Register Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/users', async (req, res) => {
  const { username, password, name, email, tel } = req.body;

  try {
    const telDigits = (tel || '').replace(/\D/g, '');
    if (!tel || telDigits.length !== 10) {
      return res.status(400).json({ success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' });
    }

    const checkSql = `SELECT COUNT(*) AS CNT FROM app_users WHERE LOWER(username) = LOWER(:username)`;
    const checkResult = await executeQuery(checkSql, [username]);
    if (checkResult.rows && checkResult.rows[0].CNT > 0) {
      return res.status(400).json({ success: false, message: `Username "${username}" มีผู้ใช้งานแล้วในระบบ Oracle` });
    }

    const allUsersSql = `SELECT user_id FROM app_users`;
    const allUsersRes = await executeQuery(allUsersSql);
    let maxNum = 0;
    (allUsersRes.rows || []).forEach(r => {
      const match = (r.USER_ID || '').match(/^user(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    });
    const userId = `user${String(maxNum + 1).padStart(4, '0')}`;

    const insertSql = `
      INSERT INTO app_users (user_id, full_name, username, password_hash, email, tel)
      VALUES (:userId, :fullName, :username, :password, :email, :tel)
    `;

    await executeQuery(insertSql, [
      userId,
      name,
      username,
      password,
      email || null,
      telDigits,
    ]);

    console.log(`✅ [Oracle Insert Success]: Added new user ${username} (${userId}) to APP_USERS table`);

    res.json({
      success: true,
      user: {
        id: userId,
        name,
        username,
        email,
        tel: telDigits,
      },
      message: 'เพิ่มผู้ใช้งานและบันทึกเข้า Oracle Database สำเร็จ!',
    });
  } catch (err) {
    console.error('❌ [Oracle Add User Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  const { name, username, email, tel, password } = req.body;
  try {
    const telDigits = (tel || '').replace(/\D/g, '');
    if (!tel || telDigits.length !== 10) {
      return res.status(400).json({ success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' });
    }

    const updateSql = `
      UPDATE app_users
      SET full_name = :fullName, username = :username, password_hash = :password, email = :email, tel = :tel
      WHERE user_id = :id
    `;
    await executeQuery(updateSql, [name, username, password, email || null, telDigits, id]);
    console.log(`✅ [Oracle Update User]: Updated ${id} (${username})`);
    res.json({ success: true, message: 'อัปเดตข้อมูลผู้ใช้ใน Oracle เรียบร้อยแล้ว' });
  } catch (err) {
    console.error('❌ [Oracle Update User Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  try {
    try {
      await executeQuery(
        `DELETE FROM booking_details WHERE booking_id IN (SELECT booking_id FROM bookings WHERE LOWER(user_id) = LOWER(:id))`,
        [id]
      );
      await executeQuery(`DELETE FROM bookings WHERE LOWER(user_id) = LOWER(:id)`, [id]);
      await reconcileAllTripSeats();
    } catch (bkgErr) {
      console.warn('Note deleting bookings for user:', bkgErr.message);
    }

    await executeQuery(`DELETE FROM app_users WHERE LOWER(user_id) = LOWER(:id)`, [id]);
    console.log(`✅ [Oracle Delete User]: Deleted user ${id}`);
    res.json({ success: true, message: 'ลบผู้ใช้ออกจาก Oracle สำเร็จ' });
  } catch (err) {
    console.error('❌ [Oracle Delete User Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/users/convert-to-employee', async (req, res) => {
  const { userId, username, name, email, tel, password, targetRole, position_id, department_id } = req.body;
  try {
    const findSql = `SELECT * FROM app_users WHERE LOWER(user_id) = LOWER(:userId) OR LOWER(username) = LOWER(:username)`;
    const findRes = await executeQuery(findSql, [userId || '', username || '']);
    const userData = (findRes.rows && findRes.rows[0]) || {};

    const cleanName = name || userData.FULL_NAME || username;
    const cleanUser = username || userData.USERNAME;
    const cleanEmail = email || userData.EMAIL || `${cleanUser}@mut.ac.th`;
    const cleanTel = String(tel || userData.TEL || '').replace(/\D/g, '') || '0810000000';
    const cleanPass = password || userData.PASSWORD_HASH || 'password123';
    const posId = position_id || (targetRole === 'admin' ? 'POS01' : 'POS02');
    const deptId = department_id || (targetRole === 'admin' ? 'DEP01' : 'DEP02');

    // Check if employee with username or empId already exists in employees table
    const existingEmpRes = await executeQuery(
      `SELECT * FROM employees WHERE LOWER(username) = LOWER(:username)`,
      [cleanUser]
    );

    let targetEmpId;
    if (existingEmpRes.rows && existingEmpRes.rows.length > 0) {
      targetEmpId = existingEmpRes.rows[0].EMP_ID;
      await executeQuery(
        `UPDATE employees 
         SET emp_name = :empName, tel = :tel, email = :email, password_hash = :password, pos_id = :posId, dept_id = :deptId, status = 'active'
         WHERE LOWER(emp_id) = LOWER(:empId)`,
        [cleanName, cleanTel, cleanEmail, cleanPass, posId, deptId, targetEmpId]
      );
    } else {
      const allEmpsRes = await executeQuery(`SELECT emp_id FROM employees`);
      let maxEmpNum = 0;
      (allEmpsRes.rows || []).forEach(r => {
        const match = (r.EMP_ID || '').match(/^EMP(\d+)$/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num > maxEmpNum) maxEmpNum = num;
        }
      });
      targetEmpId = `EMP${String(maxEmpNum + 1).padStart(3, '0')}`;

      const insertEmpSql = `
        INSERT INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status)
        VALUES (:empId, :empName, :tel, :email, :username, :password, :posId, :deptId, 'active')
      `;
      await executeQuery(insertEmpSql, [
        targetEmpId,
        cleanName,
        cleanTel,
        cleanEmail,
        cleanUser,
        cleanPass,
        posId,
        deptId,
      ]);
    }

    try {
      await executeQuery(
        `DELETE FROM app_users WHERE LOWER(user_id) = LOWER(:userId) OR LOWER(username) = LOWER(:username)`,
        [userId || '', cleanUser]
      );
    } catch (delUserErr) {
      console.warn('Note deleting from app_users:', delUserErr.message);
    }

    console.log(`✅ [Oracle Convert User->Employee Success]: Moved ${cleanUser} to EMPLOYEES as ${targetEmpId} (${posId})`);

    res.json({
      success: true,
      message: `ย้ายคุณ "${cleanName}" (${cleanUser}) เป็นพนักงาน/คนขับ ในตาราง EMPLOYEES (รหัส ${targetEmpId}) เรียบร้อยแล้ว`,
      employee: {
        id: targetEmpId,
        name: cleanName,
        tel: cleanTel,
        email: cleanEmail,
        username: cleanUser,
        position_id: posId,
        department_id: deptId,
        status: 'active',
      },
    });
  } catch (err) {
    console.error('❌ [Oracle Convert User->Employee Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/employees/convert-to-user', async (req, res) => {
  const { empId, username, name, email, tel, password } = req.body;
  try {
    const findSql = `SELECT * FROM employees WHERE LOWER(emp_id) = LOWER(:empId) OR LOWER(username) = LOWER(:username)`;
    const findRes = await executeQuery(findSql, [empId || '', username || '']);
    const empData = (findRes.rows && findRes.rows[0]) || {};

    const cleanName = name || empData.EMP_NAME || username;
    const cleanUser = username || empData.USERNAME;
    const cleanEmail = email || empData.EMAIL || `${cleanUser}@gmail.com`;
    const cleanTel = String(tel || empData.TEL || '').replace(/\D/g, '') || '0810000000';
    const cleanPass = password || empData.PASSWORD_HASH || 'password123';

    // Check if user already exists in app_users (to prevent ORA-00001 unique constraint error)
    const existingUserRes = await executeQuery(
      `SELECT user_id FROM app_users WHERE LOWER(username) = LOWER(:username)`,
      [cleanUser]
    );

    let targetUserId;
    if (existingUserRes.rows && existingUserRes.rows.length > 0) {
      targetUserId = existingUserRes.rows[0].USER_ID;
      await executeQuery(
        `UPDATE app_users 
         SET full_name = :fullName, password_hash = :password, email = :email, tel = :tel 
         WHERE LOWER(user_id) = LOWER(:userId)`,
        [cleanName, cleanPass, cleanEmail, cleanTel, targetUserId]
      );
    } else {
      const allUsersRes = await executeQuery(`SELECT user_id FROM app_users`);
      let maxUserNum = 0;
      (allUsersRes.rows || []).forEach(r => {
        const match = (r.USER_ID || '').match(/^user(\d+)$/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num > maxUserNum) maxUserNum = num;
        }
      });
      targetUserId = `user${String(maxUserNum + 1).padStart(4, '0')}`;

      const insertUserSql = `
        INSERT INTO app_users (user_id, full_name, username, password_hash, email, tel)
        VALUES (:userId, :fullName, :username, :password, :email, :tel)
      `;
      await executeQuery(insertUserSql, [
        targetUserId,
        cleanName,
        cleanUser,
        cleanPass,
        cleanEmail,
        cleanTel,
      ]);
    }

    // Reassign trips if any to prevent foreign key error (ORA-02292: FK_TRIP_DRIVER)
    try {
      await executeQuery(
        `UPDATE trips SET driver_emp_id = (SELECT emp_id FROM employees WHERE pos_id = 'POS02' AND LOWER(emp_id) != LOWER(:p_emp_id) AND ROWNUM = 1) WHERE LOWER(driver_emp_id) = LOWER(:p_emp_id)`,
        { p_emp_id: empId || '' }
      );
    } catch (tripErr) {
      console.warn('Note reassigning trips for converted employee:', tripErr.message);
    }

    // Delete employee from employees table
    await executeQuery(`DELETE FROM employees WHERE LOWER(emp_id) = LOWER(:empId) OR LOWER(username) = LOWER(:username)`, [
      empId || '',
      cleanUser,
    ]);

    console.log(`✅ [Oracle Convert Employee->User Success]: Moved ${cleanUser} to APP_USERS as ${targetUserId}`);

    res.json({
      success: true,
      message: `ย้ายคุณ "${cleanName}" (${cleanUser}) กลับเป็นผู้ใช้งานทั่วไปใน APP_USERS (รหัส ${targetUserId}) เรียบร้อยแล้ว`,
      user: {
        id: targetUserId,
        name: cleanName,
        username: cleanUser,
        email: cleanEmail,
        tel: cleanTel,
        role: 'user',
      },
    });
  } catch (err) {
    console.error('❌ [Oracle Convert Employee->User Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/employees', async (req, res) => {
  try {
    const sql = `
      SELECT e.*, p.pos_name, d.dept_name
      FROM employees e
      LEFT JOIN positions p ON e.pos_id = p.pos_id
      LEFT JOIN departments d ON e.dept_id = d.dept_id
      ORDER BY e.emp_id ASC
    `;
    const result = await executeQuery(sql);
    const emps = (result.rows || []).map(r => {
      const posId = r.POS_ID || r.pos_id || 'POS02';
      const defaultPosName = posId === 'POS01' ? 'ผู้ดูแลระบบ (Admin)' : posId === 'POS02' ? 'พนักงานขับรถ (Driver)' : (posId === 'POS03' ? 'ผู้ช่วย (POS03)' : `ตำแหน่ง ${posId}`);
      return {
        id: r.EMP_ID || r.emp_id,
        name: r.EMP_NAME || r.emp_name,
        tel: String(r.TEL || r.tel || '').replace(/\D/g, ''),
        email: r.EMAIL || r.email || '',
        username: r.USERNAME || r.username,
        password: r.PASSWORD_HASH || r.password_hash || 'password123',
        position_id: posId,
        position_name: r.POS_NAME || r.pos_name || defaultPosName,
        department_id: r.DEPT_ID || r.dept_id || 'DEP02',
        department_name: r.DEPT_NAME || r.dept_name || 'ฝ่ายบริการยานพาหนะและขนส่ง',
        status: r.STATUS || r.status || 'active',
      };
    });
    res.json(emps);
  } catch (err) {
    console.error('❌ [Oracle Get Employees Error]:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/employees', async (req, res) => {
  const { name, tel, email, username, password, position_id, department_id } = req.body;
  try {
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

    const posId = (position_id || 'POS02').trim();
    const deptId = (department_id || 'DEP02').trim();

    // Ensure position exists in positions table to avoid FK violation
    try {
      const chkPos = await executeQuery(`SELECT COUNT(*) AS CNT FROM positions WHERE pos_id = :posId`, [posId]);
      if (!chkPos.rows || chkPos.rows[0].CNT == 0) {
        const defaultPosName = posId === 'POS03' ? 'ผู้ช่วย (POS03)' : `ตำแหน่งงาน ${posId}`;
        await executeQuery(
          `INSERT INTO positions (pos_id, pos_name, description, is_system) VALUES (:posId, :posName, :posDesc, 0)`,
          [posId, defaultPosName, `ตำแหน่งงาน ${posId}`]
        );
      }
    } catch (posErr) {
      console.warn('Note on auto-creating position:', posErr.message);
    }

    const dupCheck = await executeQuery(
      `SELECT COUNT(*) AS CNT FROM (
         SELECT username FROM employees WHERE LOWER(username) = LOWER(:u1)
         UNION ALL
         SELECT username FROM app_users WHERE LOWER(username) = LOWER(:u2)
       )`,
      [cleanUser, cleanUser]
    );
    if (dupCheck.rows && Number(dupCheck.rows[0].CNT || dupCheck.rows[0].cnt || 0) > 0) {
      return res.status(400).json({ success: false, message: 'ชื่อผู้ใช้งาน (Username) นี้มีอยู่ในระบบฐานข้อมูล Oracle แล้ว กรุณาใช้ชื่ออื่น' });
    }

    const allEmpsRes = await executeQuery(`SELECT emp_id FROM employees`);
    let maxEmpNum = 0;
    (allEmpsRes.rows || []).forEach(r => {
      const match = (r.EMP_ID || r.emp_id || '').match(/^EMP(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxEmpNum) maxEmpNum = num;
      }
    });
    const empId = `EMP${String(maxEmpNum + 1).padStart(3, '0')}`;

    const insertSql = `
      INSERT INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status)
      VALUES (:empId, :empName, :tel, :email, :username, :password, :posId, :deptId, 'active')
    `;

    await executeQuery(insertSql, [
      empId,
      name.trim(),
      telDigits,
      cleanEmail,
      cleanUser,
      password,
      posId,
      deptId,
    ]);

    console.log(`✅ [Oracle Insert Employee]: Added ${cleanUser} (${empId}, ${posId})`);
    const defaultPosName = posId === 'POS01' ? 'ผู้ดูแลระบบ (Admin)' : posId === 'POS02' ? 'พนักงานขับรถ (Driver)' : (posId === 'POS03' ? 'ผู้ช่วย (POS03)' : `ตำแหน่ง ${posId}`);
    const defaultDeptName = deptId === 'DEP01' ? 'ฝ่ายเทคโนโลยีสารสนเทศ (IT)' : 'ฝ่ายบริการยานพาหนะและขนส่ง';

    res.status(201).json({
      success: true,
      employee: {
        id: empId,
        name: name.trim(),
        tel: telDigits,
        email: cleanEmail,
        username: cleanUser,
        password: password,
        position_id: posId,
        position_name: defaultPosName,
        department_id: deptId,
        department_name: defaultDeptName,
        status: 'active',
      },
      message: 'เพิ่มพนักงานและบันทึกเข้า Oracle Database เรียบร้อยแล้ว',
    });
  } catch (err) {
    console.error('❌ [Oracle Add Employee Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/employees/:id', async (req, res) => {
  const { id } = req.params;
  const { name, tel, email, username, password, position_id, department_id, status } = req.body;
  try {
    const telDigits = (tel || '').replace(/\D/g, '');
    if (!tel || telDigits.length !== 10) {
      return res.status(400).json({ success: false, message: 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลักเท่านั้น' });
    }

    const updateSql = `
      UPDATE employees
      SET emp_name = :empName, tel = :tel, email = :email, username = :username,
          password_hash = :password, pos_id = :posId, dept_id = :deptId, status = :status
      WHERE emp_id = :id
    `;
    await executeQuery(updateSql, [
      name,
      telDigits,
      email || null,
      username,
      password || 'password123',
      position_id || 'POS02',
      department_id || 'DEP02',
      status || 'active',
      id,
    ]);
    console.log(`✅ [Oracle Update Employee]: Updated employee ${id} (${username})`);
    res.json({ success: true, message: 'อัปเดตข้อมูลพนักงานใน Oracle สำเร็จ' });
  } catch (err) {
    console.error('❌ [Oracle Update Employee Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/employees/:id', async (req, res) => {
  const { id } = req.params;
  try {
    try {
      await executeQuery(
        `UPDATE trips SET driver_emp_id = (SELECT emp_id FROM employees WHERE pos_id = 'POS02' AND LOWER(emp_id) != LOWER(:p_emp_id) AND ROWNUM = 1) WHERE LOWER(driver_emp_id) = LOWER(:p_emp_id)`,
        { p_emp_id: id }
      );
    } catch (tripErr) {
      console.warn('Note reassigning trips for employee:', tripErr.message);
    }

    await executeQuery(`DELETE FROM employees WHERE LOWER(emp_id) = LOWER(:id)`, [id]);
    console.log(`✅ [Oracle Delete Employee]: Deleted employee ${id}`);
    res.json({ success: true, message: 'ลบพนักงานออกจาก Oracle สำเร็จ' });
  } catch (err) {
    console.error('❌ [Oracle Delete Employee Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/routes', async (req, res) => {
  try {
    const result = await executeQuery(`SELECT * FROM bus_routes ORDER BY route_id ASC`);
    const routes = (result.rows || []).map(r => ({
      id: r.ROUTE_ID || r.route_id,
      code: r.ROUTE_CODE || r.route_code,
      name: r.ROUTE_NAME || r.route_name,
      total_time: Number(r.TOTAL_TIME_MINS ?? r.total_time_mins ?? 30),
      total_time_mins: Number(r.TOTAL_TIME_MINS ?? r.total_time_mins ?? 30),
      status: r.STATUS || r.status || 'active',
    }));
    res.json(routes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/trips', async (req, res) => {
  try {
    await reconcileStandardTripDatesIfNeeded();
    const sql = `
      SELECT t.*, r.route_name, r.route_code, b.license_plate, b.bus_type, e.emp_name AS driver_name
      FROM trips t
      LEFT JOIN bus_routes r ON t.route_id = r.route_id
      LEFT JOIN buses b ON t.bus_id = b.bus_id
      LEFT JOIN employees e ON t.driver_emp_id = e.emp_id
      ORDER BY t.service_date ASC, t.departure_time ASC
    `;
    const result = await executeQuery(sql);
    const trips = (result.rows || []).map(t => {
      const cap = t.TOTAL_CAPACITY !== undefined && t.TOTAL_CAPACITY !== null ? Number(t.TOTAL_CAPACITY) : Number(t.total_capacity ?? 15);
      const rem = t.REMAINING_SEATS !== undefined && t.REMAINING_SEATS !== null ? Number(t.REMAINING_SEATS) : Number(t.remaining_seats ?? cap);
      return {
        id: t.TRIP_ID || t.trip_id,
        route_id: t.ROUTE_ID || t.route_id,
        routeName: t.ROUTE_NAME || t.route_name,
        routeCode: t.ROUTE_CODE || t.route_code,
        bus_id: t.BUS_ID || t.bus_id,
        assigned_bus: (t.LICENSE_PLATE || t.license_plate) ? `${t.LICENSE_PLATE || t.license_plate} ${t.BUS_TYPE || t.bus_type || ''}`.trim() : (t.BUS_ID || t.bus_id),
        employee_id: t.DRIVER_EMP_ID || t.driver_emp_id,
        driverName: t.DRIVER_NAME || t.driver_name,
        service_date: t.SERVICE_DATE || t.service_date,
        departure_time: t.DEPARTURE_TIME || t.departure_time,
        total_capacity: cap,
        remaining_seats: rem,
        status: t.TRIP_STATUS || t.trip_status || 'scheduled',
        current_stop_id: t.CURRENT_STOP_ID || t.current_stop_id || undefined,
        current_stop_sequence: Number(t.CURRENT_STOP_SEQUENCE ?? t.current_stop_sequence ?? 1),
        completed_at: t.COMPLETED_AT || t.completed_at || undefined,
      };
    });
    res.json(trips);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/bookings', async (req, res) => {
  const { userId, tripId } = req.query;
  try {
    let sql = `
      SELECT bd.*, b.booking_code, b.user_id, b.created_at AS booking_created_at,
             COALESCE(u.full_name, emp.emp_name, b.user_id) AS user_name,
             t.service_date, t.departure_time, r.route_name
      FROM booking_details bd
      JOIN bookings b ON bd.booking_id = b.booking_id
      LEFT JOIN app_users u ON b.user_id = u.user_id
      LEFT JOIN employees emp ON b.user_id = emp.emp_id
      LEFT JOIN trips t ON bd.trip_id = t.trip_id
      LEFT JOIN bus_routes r ON t.route_id = r.route_id
      WHERE bd.status != 'cancelled'
    `;
    const binds = [];
    if (userId) {
      sql += ` AND b.user_id = :userId`;
      binds.push(userId);
    }
    if (tripId) {
      sql += ` AND bd.trip_id = :tripId`;
      binds.push(tripId);
    }
    sql += ` ORDER BY bd.booking_datetime DESC`;

    const result = await executeQuery(sql, binds);
    res.json(result.rows || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function getLocalTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getLocalTomorrowStr() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DAILY_SCHEDULE_TEMPLATES = [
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

let lastDateReconciledFor = '';
let lastSeatsReconciledAt = 0;
let activeBookingMutations = 0;
let masterDataVerified = false;

async function reconcileStandardTripDatesIfNeeded() {
  const todayStr = getLocalTodayStr();
  if (lastDateReconciledFor === todayStr) return;
  try {
    const tomorrowStr = getLocalTomorrowStr();
    await executeQuery(
      `UPDATE trips
       SET service_date = :todayStr
       WHERE trip_id IN ('TRP001','TRP002','TRP003','TRP004','TRP014','TRP005','TRP006','TRP007','TRP008','TRP015','TRP016','TRP009','TRP010','TRP017','TRP018','TRP019','TRP020')
         AND service_date != :todayStr`,
      { todayStr }
    );
    await executeQuery(
      `UPDATE trips
       SET service_date = :tomorrowStr
       WHERE trip_id IN ('TRP011','TRP012','TRP013','TRP021','TRP029','TRP022','TRP023','TRP024','TRP030','TRP031','TRP032','TRP025','TRP026','TRP027','TRP028','TRP033','TRP034')
         AND service_date != :tomorrowStr`,
      { tomorrowStr }
    );
    lastDateReconciledFor = todayStr;
  } catch (err) {
    console.warn('Note reconciling standard trip dates in Oracle:', err.message);
  }
}

// Helper: คำนวณและปรับยอด remaining_seats ให้ถูกต้องตรงกับจำนวนที่นั่งจองจริงเสมอ ป้องกันยอดเกินหรือยอดติดลบ
async function reconcileTripSeats(tripId) {
  if (!tripId) return;
  try {
    await executeQuery(
      `UPDATE trips t
       SET remaining_seats = GREATEST(0, LEAST(t.total_capacity, t.total_capacity - NVL((
         SELECT SUM(bd.seats_count) 
         FROM booking_details bd 
         WHERE bd.trip_id = t.trip_id AND bd.status != 'cancelled'
       ), 0)))
       WHERE t.trip_id = :p_trip_id`,
      { p_trip_id: tripId }
    );
  } catch (err) {
    console.warn(`Note reconciling seats for trip ${tripId}:`, err.message);
  }
}

async function reconcileAllTripSeats(force = false) {
  if (!force && activeBookingMutations > 0) return;
  const now = Date.now();
  if (!force && now - lastSeatsReconciledAt < 10000) return;
  try {
    await executeQuery(
      `UPDATE trips t
       SET remaining_seats = GREATEST(0, LEAST(t.total_capacity, t.total_capacity - NVL((
         SELECT SUM(bd.seats_count) 
         FROM booking_details bd 
         WHERE bd.trip_id = t.trip_id AND bd.status != 'cancelled'
       ), 0)))`
    );
    lastSeatsReconciledAt = Date.now();
  } catch (err) {
    console.warn('Note reconciling all trips seats:', err.message);
  }
}

// Helper: ตรวจสอบและสร้างรอบรถอัตโนมัติหากยังไม่มี เพื่อไม่ให้ติด FK_BKD_TRIP
async function ensureTripExists(tripId, meta = {}) {
  if (!tripId) return;
  try {
    const chk = await executeQuery(`SELECT trip_id FROM trips WHERE trip_id = :p_trip_id`, { p_trip_id: tripId });
    if (chk.rows && chk.rows.length > 0) return;

    let routeId = meta.routeId || meta.route_id || (tripId.includes('RT02') ? 'RT02' : tripId.includes('RT03') ? 'RT03' : 'RT01');
    let busId = meta.busId || meta.bus_id || (routeId === 'RT02' ? 'BUS02' : routeId === 'RT03' ? 'BUS05' : 'BUS01');
    let driverId = meta.driverId || meta.employee_id || meta.driver_emp_id || (routeId === 'RT02' ? 'EMP003' : 'EMP002');
    let depTime = meta.departureTime || meta.departure_time || '09:30';
    let sDate = meta.serviceDate || meta.service_date || getLocalTodayStr();
    let capacity = Number(meta.capacity || meta.total_capacity || 0) || (busId === 'BUS01' || busId === 'BUS02' ? 9 : busId === 'BUS03' || busId === 'BUS04' ? 20 : 15);

    const dynMatch = String(tripId).match(/^TRP_(\d{4})(\d{2})(\d{2})_(\d{2})$/);
    if (dynMatch) {
      sDate = meta.serviceDate || meta.service_date || `${dynMatch[1]}-${dynMatch[2]}-${dynMatch[3]}`;
      const tplIdx = parseInt(dynMatch[4], 10) - 1;
      if (DAILY_SCHEDULE_TEMPLATES[tplIdx]) {
        const tpl = DAILY_SCHEDULE_TEMPLATES[tplIdx];
        routeId = meta.routeId || meta.route_id || tpl.r;
        busId = meta.busId || meta.bus_id || tpl.b;
        driverId = meta.driverId || meta.employee_id || meta.driver_emp_id || tpl.d;
        depTime = meta.departureTime || meta.departure_time || tpl.t;
        capacity = Number(meta.capacity || meta.total_capacity || 0) || tpl.c;
      }
    }

    const scheduleMap = {
      TRP001: { r: 'RT01', b: 'BUS01', d: 'EMP002', t: '09:30', c: 9, tomorrow: false },
      TRP002: { r: 'RT01', b: 'BUS01', d: 'EMP002', t: '11:00', c: 9, tomorrow: false },
      TRP003: { r: 'RT01', b: 'BUS03', d: 'EMP002', t: '13:00', c: 20, tomorrow: false },
      TRP004: { r: 'RT01', b: 'BUS03', d: 'EMP002', t: '15:00', c: 20, tomorrow: false },
      TRP014: { r: 'RT01', b: 'BUS03', d: 'EMP002', t: '17:00', c: 20, tomorrow: false },
      TRP005: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '08:30', c: 9, tomorrow: false },
      TRP006: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '10:00', c: 9, tomorrow: false },
      TRP007: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '12:30', c: 9, tomorrow: false },
      TRP008: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '14:30', c: 9, tomorrow: false },
      TRP015: { r: 'RT02', b: 'BUS04', d: 'EMP003', t: '16:30', c: 20, tomorrow: false },
      TRP016: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '18:00', c: 9, tomorrow: false },
      TRP009: { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '08:00', c: 15, tomorrow: false },
      TRP010: { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '10:30', c: 15, tomorrow: false },
      TRP017: { r: 'RT03', b: 'BUS05', d: 'EMP003', t: '12:00', c: 15, tomorrow: false },
      TRP018: { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '14:00', c: 15, tomorrow: false },
      TRP019: { r: 'RT03', b: 'BUS05', d: 'EMP003', t: '16:00', c: 15, tomorrow: false },
      TRP020: { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '17:30', c: 15, tomorrow: false },
      TRP011: { r: 'RT01', b: 'BUS01', d: 'EMP002', t: '09:30', c: 9, tomorrow: true },
      TRP012: { r: 'RT01', b: 'BUS01', d: 'EMP002', t: '11:00', c: 9, tomorrow: true },
      TRP013: { r: 'RT01', b: 'BUS03', d: 'EMP002', t: '13:00', c: 20, tomorrow: true },
      TRP021: { r: 'RT01', b: 'BUS03', d: 'EMP002', t: '15:00', c: 20, tomorrow: true },
      TRP029: { r: 'RT01', b: 'BUS03', d: 'EMP002', t: '17:00', c: 20, tomorrow: true },
      TRP022: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '08:30', c: 9, tomorrow: true },
      TRP023: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '10:00', c: 9, tomorrow: true },
      TRP024: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '12:30', c: 9, tomorrow: true },
      TRP030: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '14:30', c: 9, tomorrow: true },
      TRP031: { r: 'RT02', b: 'BUS04', d: 'EMP003', t: '16:30', c: 20, tomorrow: true },
      TRP032: { r: 'RT02', b: 'BUS02', d: 'EMP003', t: '18:00', c: 9, tomorrow: true },
      TRP025: { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '08:00', c: 15, tomorrow: true },
      TRP026: { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '10:30', c: 15, tomorrow: true },
      TRP027: { r: 'RT03', b: 'BUS05', d: 'EMP003', t: '12:00', c: 15, tomorrow: true },
      TRP028: { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '14:00', c: 15, tomorrow: true },
      TRP033: { r: 'RT03', b: 'BUS05', d: 'EMP003', t: '16:00', c: 15, tomorrow: true },
      TRP034: { r: 'RT03', b: 'BUS05', d: 'EMP002', t: '17:30', c: 15, tomorrow: true },
    };

    if (scheduleMap[tripId]) {
      const s = scheduleMap[tripId];
      routeId = s.r;
      busId = s.b;
      driverId = s.d;
      depTime = s.t;
      capacity = s.c;
      sDate = meta.serviceDate || meta.service_date || (s.tomorrow ? getLocalTomorrowStr() : getLocalTodayStr());
    }

    // Verify driver exists in employees to prevent FK_TRIP_DRIVER violation
    const drvChk = await executeQuery(`SELECT emp_id FROM employees WHERE emp_id = :p_driver_id`, { p_driver_id: driverId });
    if (!drvChk.rows || drvChk.rows.length === 0) {
      const fbDrv = await executeQuery(
        `SELECT emp_id FROM employees ORDER BY CASE WHEN pos_id = 'POS02' THEN 0 ELSE 1 END, emp_id ASC`
      );
      if (fbDrv.rows && fbDrv.rows.length > 0) {
        driverId = fbDrv.rows[0].EMP_ID || fbDrv.rows[0].emp_id;
      }
    }

    const firstStopId = routeId === 'RT03' ? 'STP04' : 'STP01';

    await executeQuery(
      `MERGE INTO trips t
       USING (SELECT :p_trip_id AS trip_id FROM DUAL) src
       ON (t.trip_id = src.trip_id)
       WHEN NOT MATCHED THEN
         INSERT (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
         VALUES (src.trip_id, :p_route_id, :p_bus_id, :p_driver_id, :p_service_date, :p_dep_time, :p_cap, :p_rem, 'scheduled', :p_cur_stop, 1)`,
      {
        p_trip_id: tripId,
        p_route_id: routeId,
        p_bus_id: busId,
        p_driver_id: driverId,
        p_service_date: sDate,
        p_dep_time: depTime,
        p_cap: capacity,
        p_rem: capacity,
        p_cur_stop: firstStopId,
      }
    );
    console.log(`✅ [Oracle Auto-Seed Trip]: Created missing trip ${tripId} in TRIPS table`);
  } catch (err) {
    console.warn(`Note ensuring trip ${tripId} in Oracle:`, err.message);
  }
}

// Helper: ตรวจสอบผู้จองใน app_users หรือ employees (รองรับพนักงานที่มีสิทธิ์ SCR04 จองตั๋วโดยไม่สร้างแถวซ้ำใน app_users)
async function ensureUserExists(userId, meta = {}) {
  if (!userId) return;
  try {
    const chk = await executeQuery(`SELECT user_id FROM app_users WHERE LOWER(user_id) = LOWER(:p_user_id)`, { p_user_id: userId });
    if (chk.rows && chk.rows.length > 0) return;

    const chkEmp = await executeQuery(`SELECT emp_id FROM employees WHERE LOWER(emp_id) = LOWER(:p_emp_id)`, { p_emp_id: userId });
    if (chkEmp.rows && chkEmp.rows.length > 0) return;

    const uname = meta.username || meta.userName || userId;
    const name = meta.name || meta.userName || meta.fullName || uname;
    const email = meta.email || meta.userEmail || (uname.includes('@') ? uname : `${uname}@mut.ac.th`);
    const tel = String(meta.tel || meta.userTel || '0810000000').replace(/\D/g, '') || '0810000000';

    await executeQuery(
      `MERGE INTO app_users u
       USING (SELECT :p_user_id AS user_id, :p_uname AS username FROM DUAL) src
       ON (LOWER(u.user_id) = LOWER(src.user_id) OR LOWER(u.username) = LOWER(src.username))
       WHEN NOT MATCHED THEN
         INSERT (user_id, full_name, username, password_hash, email, tel, created_at)
         VALUES (src.user_id, :p_full_name, src.username, 'password123', :p_email, :p_tel, CURRENT_TIMESTAMP)`,
      { p_user_id: userId, p_full_name: name, p_uname: uname, p_email: email, p_tel: tel }
    );
    console.log(`✅ [Oracle Auto-Seed User]: Created missing user ${userId} in APP_USERS table`);
  } catch (err) {
    console.warn(`Note ensuring user ${userId} in Oracle:`, err.message);
  }
}

async function upsertBookingHeader(bookingId, bookingCode, userId) {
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
    await executeQuery(sql, binds);
  } catch (err) {
    // หากตารางเก่าใน Oracle ยังมี FK_BKG_USER ค้างอยู่ตอนพนักงานที่มีสิทธิ์ SCR04 กดจอง ให้ปลด FK เก่าออกแล้วบันทึกซ้ำ
    if (err && err.message && err.message.includes('ORA-02291')) {
      try {
        const fkRes = await executeQuery(
          `SELECT constraint_name FROM user_constraints WHERE table_name = 'BOOKINGS' AND constraint_type = 'R'`
        );
        for (const r of (fkRes.rows || [])) {
          const cName = r.CONSTRAINT_NAME || r.constraint_name;
          if (cName && /^[A-Za-z0-9_]+$/.test(cName)) {
            await executeQuery(`ALTER TABLE bookings DROP CONSTRAINT ${cName}`);
          }
        }
      } catch {}
      await executeQuery(sql, binds);
      return;
    }
    throw err;
  }
}

// Helper: ตรวจสอบและสร้างจุดจอด (Stops) ทั้งหมดใน Oracle ป้องกัน ORA-02291 Parent key not found
async function ensureAllStopsExist() {
  const defaultStops = [
    { id: 'STP01', name: 'มหาวิทยาลัยเทคโนโลยีมหานคร (MUT)', desc: 'หน้าอาคารเรียนรวม ประตู 1' },
    { id: 'STP02', name: 'โลตัสหนองจอก', desc: 'หน้าห้างโลตัส หนองจอก' },
    { id: 'STP03', name: 'โรงพยาบาลหนองจอก', desc: 'หน้าอาคารผู้ป่วยนอก' },
    { id: 'STP04', name: 'Big C หนองจอก', desc: 'ป้ายรถเมล์หน้า บิ๊กซี' },
    { id: 'STP05', name: 'สวนสาธารณะหนองจอก', desc: 'หน้าสวนสาธารณะ' },
    { id: 'STP06', name: 'ร้านส้มตำป้านาง', desc: 'จุดจอดร้านอาหาร' },
  ];
  for (const s of defaultStops) {
    try {
      await executeQuery(
        `MERGE INTO stops st
         USING (SELECT :p_stop_id AS stop_id FROM DUAL) src
         ON (st.stop_id = src.stop_id)
         WHEN NOT MATCHED THEN
           INSERT (stop_id, stop_name, location_desc) VALUES (src.stop_id, :p_stop_name, :p_stop_desc)`,
        { p_stop_id: s.id, p_stop_name: s.name, p_stop_desc: s.desc }
      );
    } catch {}
  }
}

// Helper: ตรวจสอบและสร้างข้อมูลหลัก (Master Data: Routes, Buses, Stops) ทั้งหมดใน Oracle (รันครั้งเดียวแล้วแคชไว้)
async function ensureMasterData(force = false) {
  if (masterDataVerified && !force) return;
  await ensureAllStopsExist();
  const routes = [
    { id: 'RT01', name: 'สาย 1: ม.มหานคร - โลตัส - รพ.หนองจอก - Big C หนองจอก - ม.มหานคร', code: 'RT01', mins: 35 },
    { id: 'RT02', name: 'สาย 2: ม.มหานคร - โลตัส - สวนหนองจอก - ร้านส้มตำป้านาง', code: 'RT02', mins: 30 },
    { id: 'RT03', name: 'สาย 3: Big C หนองจอก - โลตัส - สวนหนองจอก - ร้านส้มตำป้านาง - ม.มหานคร', code: 'RT03', mins: 35 },
  ];
  for (const r of routes) {
    try {
      await executeQuery(
        `MERGE INTO bus_routes br
         USING (SELECT :p_route_id AS route_id FROM DUAL) src
         ON (br.route_id = src.route_id)
         WHEN NOT MATCHED THEN
           INSERT (route_id, route_name, route_code, total_time_mins, status) VALUES (src.route_id, :p_route_name, :p_route_code, :p_mins, 'active')`,
        { p_route_id: r.id, p_route_name: r.name, p_route_code: r.code, p_mins: r.mins }
      );
    } catch {}
  }

  const buses = [
    { id: 'BUS01', plate: '1มค-4567 กทม.', type: 'รถตู้โดยสารปรับอากาศ', cap: 9 },
    { id: 'BUS02', plate: '2มค-8910 กทม.', type: 'รถตู้โดยสารปรับอากาศ', cap: 9 },
    { id: 'BUS03', plate: '3มค-1112 กทม.', type: 'รถมินิบัสไฟฟ้า (EV)', cap: 20 },
    { id: 'BUS04', plate: '4มค-1314 กทม.', type: 'รถมินิบัสไฟฟ้า (EV)', cap: 20 },
    { id: 'BUS05', plate: '5มค-1516 กทม.', type: 'รถตู้โดยสารปรับอากาศ VIP', cap: 15 },
  ];
  for (const b of buses) {
    try {
      await executeQuery(
        `MERGE INTO buses bs
         USING (SELECT :p_bus_id AS bus_id FROM DUAL) src
         ON (bs.bus_id = src.bus_id)
         WHEN NOT MATCHED THEN
           INSERT (bus_id, license_plate, bus_type, capacity, status) VALUES (src.bus_id, :p_plate, :p_bus_type, :p_cap, 'active')`,
        { p_bus_id: b.id, p_plate: b.plate, p_bus_type: b.type, p_cap: b.cap }
      );
    } catch {}
  }
  masterDataVerified = true;
}

app.post('/api/bookings', async (req, res) => {
  const tripId = req.body.tripId || req.body.trip_id;
  const userId = req.body.userId || req.body.user_id;
  const boardingStopId = req.body.boardingStopId || req.body.boarding_stop_id || 'STP01';
  const dropoffStopId = req.body.dropoffStopId || req.body.dropoff_stop_id || 'STP02';
  const seats = Number(req.body.seatsCount ?? req.body.seats_count ?? req.body.seats ?? 1);
  const randSuffix = Math.floor(100 + Math.random() * 900);
  const bookingId = req.body.bookingId || req.body.booking_id || ('BKG-' + Date.now() + '-' + randSuffix);
  const detailId = req.body.detailId || req.body.id || req.body.detail_id || ('BKD-' + Date.now() + '-' + randSuffix);
  const bookingCode = req.body.bookingCode || req.body.booking_code || ('MUT-BKG-' + Date.now().toString().slice(-6) + '-' + randSuffix);
  const qrCode = req.body.qrCode || req.body.qr_code || ('MUT-TCK-' + (tripId || 'TRP') + '-' + (userId || 'user').slice(-4) + '-' + Math.floor(1000 + Math.random() * 9000));

  if (!tripId || !userId) {
    return res.status(400).json({ success: false, message: 'กรุณาระบุข้อมูลผู้โดยสารและรอบรถให้ครบถ้วน' });
  }
  if (!Number.isInteger(seats) || seats < 1 || seats > 4) {
    return res.status(400).json({ success: false, message: 'จำนวนที่นั่งต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 4 ที่นั่งต่อครั้ง' });
  }
  if (boardingStopId === dropoffStopId) {
    return res.status(400).json({ success: false, message: 'จุดจอดขึ้นรถและจุดจอดลงรถต้องไม่เป็นจุดเดียวกัน' });
  }

  activeBookingMutations++;
  try {
    // 1. รับประกันว่า Stops, Master Data, User และ Trip มีอยู่ใน Oracle เสมอ (ป้องกัน ORA-02291 Parent key not found)
    await ensureMasterData();
    await ensureUserExists(userId, req.body);
    await ensureTripExists(tripId, req.body);

    // ตรวจสอบเงื่อนไขรอบรถ ที่นั่งคงเหลือ และโควตา 4 ที่นั่งต่อคน
    const existingDetailRes = await executeQuery(`SELECT detail_id FROM booking_details WHERE detail_id = :p_detail_id`, { p_detail_id: detailId });
    if (!existingDetailRes.rows || existingDetailRes.rows.length === 0) {
      const tripRes = await executeQuery(`SELECT route_id, remaining_seats, trip_status FROM trips WHERE trip_id = :p_trip_id`, { p_trip_id: tripId });
      if (tripRes.rows && tripRes.rows.length > 0) {
        const tRow = tripRes.rows[0];
        const tStatus = tRow.TRIP_STATUS || tRow.trip_status || 'scheduled';
        const remSeats = tRow.REMAINING_SEATS !== undefined && tRow.REMAINING_SEATS !== null ? Number(tRow.REMAINING_SEATS) : Number(tRow.remaining_seats ?? 0);
        if (tStatus === 'completed' || tStatus === 'cancelled') {
          return res.status(400).json({ success: false, message: 'ไม่สามารถจองได้: รอบเดินรถนี้ปิดงานหรือถูกยกเลิกแล้ว' });
        }
        if (remSeats < seats) {
          return res.status(400).json({ success: false, message: `ที่นั่งว่างไม่เพียงพอ (คงเหลือ ${remSeats} ที่นั่ง)` });
        }
        const quotaRes = await executeQuery(
          `SELECT NVL(SUM(bd.seats_count), 0) AS TOTAL_SEATS
           FROM booking_details bd
           JOIN bookings b ON bd.booking_id = b.booking_id
           WHERE bd.trip_id = :p_trip_id AND LOWER(b.user_id) = LOWER(:p_user_id) AND bd.status != 'cancelled'`,
          { p_trip_id: tripId, p_user_id: userId }
        );
        const alreadyBooked = Number(quotaRes.rows?.[0]?.TOTAL_SEATS ?? quotaRes.rows?.[0]?.total_seats ?? 0);
        if (alreadyBooked + seats > 4) {
          return res.status(400).json({
            success: false,
            message: `โควตาต่อคนเกินกำหนด: จองได้สูงสุดไม่เกิน 4 ที่นั่งต่อคนในรอบรถเดียวกัน (จองแล้ว ${alreadyBooked} ที่นั่ง)`,
          });
        }
      }
    }

    // 2. บันทึกหัวบิลการจองลงตาราง bookings ด้วย MERGE + Named Binds
    await upsertBookingHeader(bookingId, bookingCode, userId);

    // 3. บันทึกรายละเอียดตั๋วโดยสารลงตาราง booking_details ด้วย MERGE + Named Binds
    await executeQuery(
      `MERGE INTO booking_details d
       USING (
         SELECT :p_detail_id AS detail_id, :p_booking_id AS booking_id, :p_trip_id AS trip_id,
                :p_bstop AS boarding_stop_id, :p_dstop AS dropoff_stop_id,
                :p_seats AS seats_count, 'confirmed' AS status, :p_qr_code AS qr_code
         FROM DUAL
       ) src
       ON (d.detail_id = src.detail_id)
       WHEN MATCHED THEN
         UPDATE SET d.booking_id = src.booking_id,
                    d.trip_id = src.trip_id,
                    d.boarding_stop_id = src.boarding_stop_id,
                    d.dropoff_stop_id = src.dropoff_stop_id,
                    d.seats_count = src.seats_count,
                    d.status = src.status,
                    d.qr_code = src.qr_code
       WHEN NOT MATCHED THEN
         INSERT (
           detail_id, booking_id, trip_id, boarding_stop_id, dropoff_stop_id,
           seats_count, status, qr_code, booking_datetime, is_bus_passed,
           is_connecting, leg_index, total_legs
         ) VALUES (
           src.detail_id, src.booking_id, src.trip_id, src.boarding_stop_id, src.dropoff_stop_id,
           src.seats_count, src.status, src.qr_code, CURRENT_TIMESTAMP, 0,
           0, 1, 1
         )`,
      {
        p_detail_id: detailId,
        p_booking_id: bookingId,
        p_trip_id: tripId,
        p_bstop: boardingStopId,
        p_dstop: dropoffStopId,
        p_seats: seats,
        p_qr_code: qrCode,
      }
    );

    // 4. ปรับและคำนวณที่นั่งคงเหลือ remaining_seats ใน trips ตามจริง
    await reconcileTripSeats(tripId);
    lastSeatsReconciledAt = Date.now();

    console.log(`✅ [Oracle Insert Booking]: Successfully saved ${bookingId} / ${detailId} into BOOKINGS & BOOKING_DETAILS`);
    res.status(201).json({
      success: true,
      booking: { id: detailId, booking_id: bookingId, bookingCode: bookingCode, tripId, userId, seatsCount: seats, qr_code: qrCode, status: 'confirmed' }
    });
  } catch (err) {
    console.error('❌ [Oracle Add Booking Error]:', err.message);
    res.status(500).json({ success: false, message: err.message, error: err.message });
  } finally {
    activeBookingMutations = Math.max(0, activeBookingMutations - 1);
  }
});

app.post('/api/bookings/connecting', async (req, res) => {
  const userId = req.body.userId || req.body.user_id;
  const leg1 = req.body.leg1 || {};
  const leg2 = req.body.leg2 || {};
  const seats = Number(req.body.seatsCount ?? req.body.seats_count ?? 1);
  const randSuffix = Math.floor(100 + Math.random() * 900);
  const bookingCode = req.body.bookingCode || req.body.journeyCode || ('MUT-CONN-' + Date.now().toString().slice(-6) + '-' + randSuffix);
  const bookingId = req.body.bookingId || ('BKG-' + Date.now() + '-' + randSuffix);
  const detail1Id = req.body.detail1Id || ('BKD-' + Date.now() + '-' + randSuffix + '-L1');
  const detail2Id = req.body.detail2Id || ('BKD-' + Date.now() + '-' + randSuffix + '-L2');
  const journeyId = req.body.journeyId || ('JRN-' + Date.now() + '-' + randSuffix);
  const codeQr1 = req.body.qr1 || ('MUT-CONN-L1-' + (leg1.tripId || 'TRP') + '-' + detail1Id);
  const codeQr2 = req.body.qr2 || ('MUT-CONN-L2-' + (leg2.tripId || 'TRP') + '-' + detail2Id);

  if (!userId || !leg1.tripId || !leg2.tripId) {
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

  activeBookingMutations++;
  try {
    await ensureMasterData();
    await ensureUserExists(userId, req.body);
    await ensureTripExists(leg1.tripId, leg1);
    await ensureTripExists(leg2.tripId, leg2);

    // Validate seat availability and 4-seat per-user quota on both legs
    for (const item of [
      { tId: leg1.tripId, dId: detail1Id },
      { tId: leg2.tripId, dId: detail2Id },
    ]) {
      const exDet = await executeQuery(`SELECT detail_id FROM booking_details WHERE detail_id = :p_detail_id`, { p_detail_id: item.dId });
      if (!exDet.rows || exDet.rows.length === 0) {
        const tRes = await executeQuery(`SELECT remaining_seats, trip_status FROM trips WHERE trip_id = :p_trip_id`, { p_trip_id: item.tId });
        if (tRes.rows && tRes.rows.length > 0) {
          const tRow = tRes.rows[0];
          const tStatus = tRow.TRIP_STATUS || tRow.trip_status || 'scheduled';
          const remSeats = tRow.REMAINING_SEATS !== undefined && tRow.REMAINING_SEATS !== null ? Number(tRow.REMAINING_SEATS) : Number(tRow.remaining_seats ?? 0);
          if (tStatus === 'completed' || tStatus === 'cancelled') {
            return res.status(400).json({ success: false, message: `รอบเดินรถ ${item.tId} ปิดงานหรือถูกยกเลิกแล้ว` });
          }
          if (remSeats < seats) {
            return res.status(400).json({ success: false, message: `ที่นั่งว่างในรอบ ${item.tId} ไม่เพียงพอ` });
          }
          const qRes = await executeQuery(
            `SELECT NVL(SUM(bd.seats_count), 0) AS TOTAL_SEATS
             FROM booking_details bd
             JOIN bookings b ON bd.booking_id = b.booking_id
             WHERE bd.trip_id = :p_trip_id AND LOWER(b.user_id) = LOWER(:p_user_id) AND bd.status != 'cancelled'`,
            { p_trip_id: item.tId, p_user_id: userId }
          );
          const booked = Number(qRes.rows?.[0]?.TOTAL_SEATS ?? qRes.rows?.[0]?.total_seats ?? 0);
          if (booked + seats > 4) {
            return res.status(400).json({ success: false, message: `โควตาที่นั่งในรอบ ${item.tId} เกิน 4 ที่นั่งต่อคน` });
          }
        }
      }
    }

    const xferStop = leg1.dropoffStopId || leg2.boardingStopId || 'STP02';

    // 1. Upsert into bookings
    await upsertBookingHeader(bookingId, bookingCode, userId);

    // 2. Upsert Leg 1 & Leg 2 using MERGE + Named Binds
    const legRows = [
      {
        detailId: detail1Id,
        tId: leg1.tripId,
        bStop: leg1.boardingStopId || 'STP01',
        dStop: leg1.dropoffStopId || 'STP02',
        qrCode: codeQr1,
        legIdx: 1,
        connId: detail2Id,
      },
      {
        detailId: detail2Id,
        tId: leg2.tripId,
        bStop: leg2.boardingStopId || xferStop,
        dStop: leg2.dropoffStopId || 'STP03',
        qrCode: codeQr2,
        legIdx: 2,
        connId: detail1Id,
      },
    ];

    for (const row of legRows) {
      await executeQuery(
        `MERGE INTO booking_details d
         USING (
           SELECT :p_detail_id AS detail_id, :p_booking_id AS booking_id, :p_trip_id AS trip_id,
                  :p_bstop AS boarding_stop_id, :p_dstop AS dropoff_stop_id,
                  :p_seats AS seats_count, 'confirmed' AS status, :p_qr_code AS qr_code,
                  :p_leg_idx AS leg_index, :p_xfer_stop AS transfer_stop_id,
                  :p_conn_id AS connected_detail_id, :p_journey_id AS journey_id
           FROM DUAL
         ) src
         ON (d.detail_id = src.detail_id)
         WHEN MATCHED THEN
           UPDATE SET d.booking_id = src.booking_id,
                      d.trip_id = src.trip_id,
                      d.boarding_stop_id = src.boarding_stop_id,
                      d.dropoff_stop_id = src.dropoff_stop_id,
                      d.seats_count = src.seats_count,
                      d.status = src.status,
                      d.qr_code = src.qr_code,
                      d.transfer_stop_id = src.transfer_stop_id,
                      d.connected_detail_id = src.connected_detail_id,
                      d.journey_id = src.journey_id
         WHEN NOT MATCHED THEN
           INSERT (
             detail_id, booking_id, trip_id, boarding_stop_id, dropoff_stop_id,
             seats_count, status, qr_code, booking_datetime, is_bus_passed,
             is_connecting, leg_index, total_legs, transfer_stop_id, connected_detail_id, journey_id
           ) VALUES (
             src.detail_id, src.booking_id, src.trip_id, src.boarding_stop_id, src.dropoff_stop_id,
             src.seats_count, src.status, src.qr_code, CURRENT_TIMESTAMP, 0,
             1, src.leg_index, 2, src.transfer_stop_id, src.connected_detail_id, src.journey_id
           )`,
        {
          p_detail_id: row.detailId,
          p_booking_id: bookingId,
          p_trip_id: row.tId,
          p_bstop: row.bStop,
          p_dstop: row.dStop,
          p_seats: seats,
          p_qr_code: row.qrCode,
          p_leg_idx: row.legIdx,
          p_xfer_stop: xferStop,
          p_conn_id: row.connId,
          p_journey_id: journeyId,
        }
      );
    }

    // 3. Reconcile remaining seats in both trips
    await reconcileTripSeats(leg1.tripId);
    await reconcileTripSeats(leg2.tripId);
    lastSeatsReconciledAt = Date.now();

    console.log(`✅ [Oracle Insert Connecting Booking]: Saved ${bookingCode} (2 legs) into BOOKINGS & BOOKING_DETAILS`);
    res.status(201).json({
      success: true,
      bookingId,
      journeyId,
      journeyCode: bookingCode,
      details: [
        { id: detail1Id, booking_id: bookingId, trip_id: leg1.tripId, qr_code: codeQr1, status: 'confirmed' },
        { id: detail2Id, booking_id: bookingId, trip_id: leg2.tripId, qr_code: codeQr2, status: 'confirmed' }
      ]
    });
  } catch (err) {
    console.error('❌ [Oracle Add Connecting Booking Error]:', err.message);
    res.status(500).json({ success: false, message: err.message, error: err.message });
  } finally {
    activeBookingMutations = Math.max(0, activeBookingMutations - 1);
  }
});


app.delete('/api/bookings/:id', async (req, res) => {
  const { id } = req.params;
  const singleLegOnly = String(req.query.singleLeg || '') === '1';
  activeBookingMutations++;
  try {
    console.log(`🗑️ [Oracle Delete Booking]: Request to cancel/delete booking identifier: ${id}`);
    
    // 1. ค้นหารายละเอียดตั๋วและรอบรถที่ตรงกับ id
    const affectedTripIds = new Set();
    const detailIds = new Set();
    const bookingIds = new Set();
    const unlinkCompanionIds = new Set();

    try {
      const detailRes = await executeQuery(
        `SELECT detail_id, booking_id, trip_id, seats_count, connected_detail_id 
         FROM booking_details 
         WHERE detail_id = :p_id OR booking_id = :p_id OR qr_code = :p_id OR journey_id = :p_id
            OR booking_id IN (SELECT booking_id FROM bookings WHERE booking_code = :p_id)`,
        { p_id: id }
      );
      for (const d of (detailRes.rows || [])) {
        const tId = d.TRIP_ID || d.trip_id;
        if (tId) affectedTripIds.add(tId);
        const dId = d.DETAIL_ID || d.detail_id;
        if (dId) detailIds.add(dId);
        const bId = d.BOOKING_ID || d.booking_id;
        if (bId) bookingIds.add(bId);
        const cId = d.CONNECTED_DETAIL_ID || d.connected_detail_id;
        if (cId) {
          if (singleLegOnly && dId === id) {
            unlinkCompanionIds.add(cId);
          } else {
            detailIds.add(cId);
            try {
              const compRes = await executeQuery(`SELECT booking_id, trip_id FROM booking_details WHERE detail_id = :p_comp_id`, { p_comp_id: cId });
              for (const comp of (compRes.rows || [])) {
                if (comp.TRIP_ID || comp.trip_id) affectedTripIds.add(comp.TRIP_ID || comp.trip_id);
                if (comp.BOOKING_ID || comp.booking_id) bookingIds.add(comp.BOOKING_ID || comp.booking_id);
              }
            } catch {}
          }
        }
      }
    } catch (qErr) {
      console.warn('Note query details in Oracle:', qErr.message);
    }

    try {
      const bkgRes = await executeQuery(
        `SELECT booking_id FROM bookings WHERE booking_id = :p_id OR booking_code = :p_id`,
        { p_id: id }
      );
      (bkgRes.rows || []).forEach(b => {
        const bId = b.BOOKING_ID || b.booking_id;
        if (bId) bookingIds.add(bId);
      });
    } catch {}

    // 2. ลบจากตาราง booking_details
    for (const dId of detailIds) {
      try {
        await executeQuery(`DELETE FROM booking_details WHERE detail_id = :p_detail_id`, { p_detail_id: dId });
      } catch {}
    }
    if (!singleLegOnly) {
      try {
        await executeQuery(
          `DELETE FROM booking_details 
           WHERE detail_id = :p_id OR booking_id = :p_id OR qr_code = :p_id OR journey_id = :p_id
              OR booking_id IN (SELECT booking_id FROM bookings WHERE booking_code = :p_id)`,
          { p_id: id }
        );
      } catch {}
    } else {
      for (const compId of unlinkCompanionIds) {
        try {
          await executeQuery(
            `UPDATE booking_details SET is_connecting = 0, leg_index = 1, total_legs = 1, connected_detail_id = NULL WHERE detail_id = :p_comp_id`,
            { p_comp_id: compId }
          );
        } catch {}
      }
    }

    // 3. ลบจากตาราง bookings หากไม่มีตั๋วลูกหลงเหลือ
    for (const bId of bookingIds) {
      try {
        const rem = await executeQuery(`SELECT COUNT(*) AS CNT FROM booking_details WHERE booking_id = :p_booking_id`, { p_booking_id: bId });
        const remCnt = Number(rem.rows?.[0]?.CNT ?? rem.rows?.[0]?.cnt ?? 0);
        if (remCnt === 0) {
          await executeQuery(`DELETE FROM bookings WHERE booking_id = :p_booking_id`, { p_booking_id: bId });
        }
      } catch {}
    }
    try {
      await executeQuery(
        `DELETE FROM bookings b
         WHERE (b.booking_id = :p_id OR b.booking_code = :p_id)
           AND NOT EXISTS (SELECT 1 FROM booking_details bd WHERE bd.booking_id = b.booking_id)`,
        { p_id: id }
      );
    } catch {}

    // 4. Recalculate remaining_seats ทุกรอบรถที่ได้รับผลกระทบ
    for (const tripId of affectedTripIds) {
      await reconcileTripSeats(tripId);
    }
    lastSeatsReconciledAt = Date.now();

    console.log(`✅ [Oracle Delete Booking]: Successfully removed ${id} and accurately recalculated seats in Oracle DB`);
    res.json({ success: true, message: 'ยกเลิกและนำข้อมูลการจองออกจากฐานข้อมูล Oracle เรียบร้อยแล้ว' });
  } catch (err) {
    console.error('❌ [Oracle Delete Booking Error]:', err.message);
    res.status(500).json({ success: false, message: err.message, error: err.message });
  } finally {
    activeBookingMutations = Math.max(0, activeBookingMutations - 1);
  }
});

app.get('/api/database', async (req, res) => {
  try {
    await reconcileStandardTripDatesIfNeeded();
    await reconcileAllTripSeats(false);

    const [uRes, eRes, posRes, deptRes, scrRes, permRes, bRes, rRes, sRes, rsRes, tRes, bkgRes, bkdRes] = await Promise.allSettled([
      executeQuery('SELECT * FROM app_users ORDER BY user_id ASC'),
      executeQuery(`
        SELECT e.*, p.pos_name, d.dept_name
        FROM employees e
        LEFT JOIN positions p ON e.pos_id = p.pos_id
        LEFT JOIN departments d ON e.dept_id = d.dept_id
        ORDER BY e.emp_id ASC
      `),
      executeQuery('SELECT * FROM positions ORDER BY pos_id ASC'),
      executeQuery('SELECT * FROM departments ORDER BY dept_id ASC'),
      executeQuery('SELECT * FROM screens ORDER BY screen_code ASC'),
      executeQuery('SELECT * FROM permissions ORDER BY pos_id ASC, screen_code ASC'),
      executeQuery('SELECT * FROM buses ORDER BY bus_id ASC'),
      executeQuery('SELECT * FROM bus_routes ORDER BY route_id ASC'),
      executeQuery('SELECT * FROM stops ORDER BY stop_id ASC'),
      executeQuery('SELECT * FROM route_stops ORDER BY route_id, sequence_order ASC'),
      executeQuery('SELECT * FROM trips ORDER BY service_date DESC, departure_time ASC'),
      executeQuery('SELECT * FROM bookings ORDER BY created_at DESC'),
      executeQuery("SELECT * FROM booking_details WHERE status != 'cancelled' ORDER BY booking_datetime DESC"),
    ]);

    const users = (uRes.status === 'fulfilled' && uRes.value.rows ? uRes.value.rows : []).map(r => ({
      id: r.USER_ID || r.user_id,
      name: r.FULL_NAME || r.full_name || r.name,
      username: r.USERNAME || r.username,
      password: r.PASSWORD_HASH || r.password_hash || 'password123',
      email: r.EMAIL || r.email || '',
      tel: String(r.TEL || r.tel || '').replace(/\D/g, ''),
      role: 'user',
      created_at: r.CREATED_AT || r.created_at,
    }));

    const employees = (eRes.status === 'fulfilled' && eRes.value.rows ? eRes.value.rows : []).map(r => {
      const posId = r.POS_ID || r.pos_id || 'POS02';
      const defaultPosName = posId === 'POS01' ? 'ผู้ดูแลระบบ (Admin)' : posId === 'POS02' ? 'พนักงานขับรถ (Driver)' : (posId === 'POS03' ? 'ผู้ช่วย (POS03)' : `ตำแหน่ง ${posId}`);
      return {
        id: r.EMP_ID || r.emp_id,
        name: r.EMP_NAME || r.emp_name,
        tel: String(r.TEL || r.tel || '').replace(/\D/g, ''),
        email: r.EMAIL || r.email || '',
        username: r.USERNAME || r.username,
        password: r.PASSWORD_HASH || r.password_hash || 'password123',
        position_id: posId,
        position_name: r.POS_NAME || r.pos_name || defaultPosName,
        department_id: r.DEPT_ID || r.dept_id || 'DEP02',
        department_name: r.DEPT_NAME || r.dept_name || 'ฝ่ายบริการยานพาหนะและขนส่ง',
        status: r.STATUS || r.status || 'active',
      };
    });

    let positions = (posRes.status === 'fulfilled' && posRes.value.rows ? posRes.value.rows : []).map(r => ({
      id: r.POS_ID || r.pos_id,
      name: r.POS_NAME || r.pos_name,
      description: r.DESCRIPTION || r.description || '',
      isSystem: Boolean(r.IS_SYSTEM || r.is_system),
    }));

    if (positions.length === 0) {
      positions = [
        { id: 'POS01', name: 'ผู้ดูแลระบบ (Admin)', description: 'ควบคุมระบบทั้งหมด จัดการพนักงาน ผู้ใช้งาน และนโยบายความปลอดภัย Dynamic RBAC', isSystem: true },
        { id: 'POS02', name: 'พนักงานขับรถ (Driver)', description: 'ผู้ปฏิบัติหน้าที่ขับรถรับส่ง และตรวจสอบรายชื่อผู้โดยสาร', isSystem: true },
        { id: 'POS03', name: 'ผู้ช่วย (POS03)', description: 'ผู้ช่วยและสนับสนุนการปฏิบัติงาน', isSystem: false },
      ];
    }

    const departments = (deptRes.status === 'fulfilled' && deptRes.value.rows ? deptRes.value.rows : []).map(r => ({
      id: r.DEPT_ID || r.dept_id,
      name: r.DEPT_NAME || r.dept_name,
    }));

    const screens = (scrRes.status === 'fulfilled' && scrRes.value.rows ? scrRes.value.rows : []).map(r => ({
      code: r.SCREEN_CODE || r.screen_code,
      name: r.SCREEN_NAME || r.screen_name,
      description: r.DESCRIPTION || r.description || '',
      category: r.CATEGORY || r.category || 'general',
    }));

    const permissions = (permRes.status === 'fulfilled' && permRes.value.rows ? permRes.value.rows : []).map(r => ({
      position_id: r.POS_ID || r.pos_id,
      screen_code: r.SCREEN_CODE || r.screen_code,
      can_view: Boolean(r.CAN_VIEW || r.can_view),
      can_edit: Boolean(r.CAN_EDIT || r.can_edit),
    }));

    const buses = (bRes.status === 'fulfilled' && bRes.value.rows ? bRes.value.rows : []).map(r => ({
      id: r.BUS_ID || r.bus_id,
      license_plate: r.LICENSE_PLATE || r.license_plate,
      bus_type: r.BUS_TYPE || r.bus_type,
      capacity: Number(r.CAPACITY || r.capacity || 15),
      status: r.STATUS || r.status || 'active',
    }));

    const routes = (rRes.status === 'fulfilled' && rRes.value.rows ? rRes.value.rows : []).map(r => ({
      id: r.ROUTE_ID || r.route_id,
      name: r.ROUTE_NAME || r.route_name,
      code: r.ROUTE_CODE || r.route_code,
      total_time_mins: Number(r.TOTAL_TIME_MINS || r.total_time_mins || 25),
      status: r.STATUS || r.status || 'active',
    }));

    const stops = (sRes.status === 'fulfilled' && sRes.value.rows ? sRes.value.rows : []).map(r => ({
      id: r.STOP_ID || r.stop_id,
      name: r.STOP_NAME || r.stop_name,
      location: r.LOCATION_DESC || r.location_desc || '',
    }));

    const routeStops = (rsRes.status === 'fulfilled' && rsRes.value.rows ? rsRes.value.rows : []).map(r => ({
      id: r.RS_ID || r.rs_id,
      route_id: r.ROUTE_ID || r.route_id,
      stop_id: r.STOP_ID || r.stop_id,
      sequence_order: Number(r.SEQUENCE_ORDER || r.sequence_order || 1),
      time_from_prev: Number(r.TIME_FROM_PREV || r.time_from_prev || 5),
      status: r.STATUS || r.status || 'active',
    }));

    const trips = (tRes.status === 'fulfilled' && tRes.value.rows ? tRes.value.rows : []).map(r => {
      const cap = r.TOTAL_CAPACITY !== undefined && r.TOTAL_CAPACITY !== null
        ? Number(r.TOTAL_CAPACITY)
        : (r.total_capacity !== undefined && r.total_capacity !== null ? Number(r.total_capacity) : 15);
      const rem = r.REMAINING_SEATS !== undefined && r.REMAINING_SEATS !== null
        ? Number(r.REMAINING_SEATS)
        : (r.remaining_seats !== undefined && r.remaining_seats !== null ? Number(r.remaining_seats) : cap);
      return {
        id: r.TRIP_ID || r.trip_id,
        route_id: r.ROUTE_ID || r.route_id,
        bus_id: r.BUS_ID || r.bus_id,
        employee_id: r.DRIVER_EMP_ID || r.driver_emp_id,
        service_date: r.SERVICE_DATE || r.service_date,
        departure_time: r.DEPARTURE_TIME || r.departure_time,
        total_capacity: cap,
        remaining_seats: rem,
        status: r.TRIP_STATUS || r.trip_status || 'scheduled',
        current_stop_id: r.CURRENT_STOP_ID || r.current_stop_id || undefined,
        current_stop_sequence: Number(r.CURRENT_STOP_SEQUENCE ?? r.current_stop_sequence ?? 1),
        completed_at: r.COMPLETED_AT || r.completed_at || undefined,
      };
    });

    const bookings = (bkgRes.status === 'fulfilled' && bkgRes.value.rows ? bkgRes.value.rows : []).map(r => ({
      id: r.BOOKING_ID || r.booking_id,
      booking_code: r.BOOKING_CODE || r.booking_code,
      code: r.BOOKING_CODE || r.booking_code,
      user_id: r.USER_ID || r.user_id,
      created_at: r.CREATED_AT || r.created_at,
    }));

    const bookingDetails = (bkdRes.status === 'fulfilled' && bkdRes.value.rows ? bkdRes.value.rows : []).map(r => ({
      id: r.DETAIL_ID || r.detail_id,
      booking_id: r.BOOKING_ID || r.booking_id,
      trip_id: r.TRIP_ID || r.trip_id,
      boarding_stop_id: r.BOARDING_STOP_ID || r.boarding_stop_id,
      dropoff_stop_id: r.DROPOFF_STOP_ID || r.dropoff_stop_id,
      seats_count: Number(r.SEATS_COUNT || r.seats_count || 1),
      status: r.STATUS || r.status,
      qr_code: r.QR_CODE || r.qr_code,
      booking_datetime: r.BOOKING_DATETIME || r.booking_datetime,
      is_bus_passed: Boolean(r.IS_BUS_PASSED || r.is_bus_passed),
      is_connecting: Boolean(r.IS_CONNECTING || r.is_connecting),
      leg_index: Number(r.LEG_INDEX || r.leg_index || 1),
      total_legs: Number(r.TOTAL_LEGS || r.total_legs || 1),
      transfer_stop_id: r.TRANSFER_STOP_ID || r.transfer_stop_id || undefined,
      connected_detail_id: r.CONNECTED_DETAIL_ID || r.connected_detail_id || undefined,
      journey_id: r.JOURNEY_ID || r.journey_id || undefined,
    }));

    res.json({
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
  } catch (err) {
    console.error('❌ [Oracle GET /api/database Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/positions', async (req, res) => {
  try {
    const result = await executeQuery('SELECT * FROM positions ORDER BY pos_id ASC');
    const positions = (result.rows || []).map(r => ({
      id: r.POS_ID || r.pos_id,
      name: r.POS_NAME || r.pos_name,
      description: r.DESCRIPTION || r.description || '',
      isSystem: Boolean(r.IS_SYSTEM || r.is_system),
    }));
    res.json(positions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/positions', async (req, res) => {
  const cleanName = String(req.body.name || req.body.pos_name || '').trim();
  const cleanDesc = String(req.body.description || '').trim();
  const isSystem = Boolean(req.body.isSystem || req.body.is_system);

  if (!cleanName) {
    return res.status(400).json({ success: false, message: 'กรุณาระบุชื่อบทบาท/ตำแหน่งงาน' });
  }

  try {
    let newId = String(req.body.id || req.body.pos_id || '').trim().toUpperCase();
    if (!newId) {
      const allPosRes = await executeQuery('SELECT pos_id FROM positions');
      let maxNum = 3;
      (allPosRes.rows || []).forEach(r => {
        const m = String(r.POS_ID || r.pos_id || '').match(/^POS(\d+)$/i);
        if (m) {
          const n = parseInt(m[1], 10);
          if (!isNaN(n) && n > maxNum) maxNum = n;
        }
      });
      newId = `POS${String(maxNum + 1).padStart(2, '0')}`;
    }

    const dupRes = await executeQuery(
      `SELECT pos_id FROM positions WHERE LOWER(pos_name) = LOWER(:pName) AND pos_id != :pId`,
      [cleanName, newId]
    );
    if (dupRes.rows && dupRes.rows.length > 0) {
      return res.status(400).json({ success: false, message: `มีตำแหน่งงาน "${cleanName}" อยู่แล้วในระบบ` });
    }

    await executeQuery(
      `MERGE INTO positions p
       USING (SELECT :posId AS pos_id, :posName AS pos_name, :posDesc AS description, :isSys AS is_system FROM DUAL) src
       ON (p.pos_id = src.pos_id)
       WHEN MATCHED THEN
         UPDATE SET p.pos_name = src.pos_name, p.description = src.description, p.is_system = src.is_system
       WHEN NOT MATCHED THEN
         INSERT (pos_id, pos_name, description, is_system)
         VALUES (src.pos_id, src.pos_name, src.description, src.is_system)`,
      [newId, cleanName, cleanDesc, isSystem ? 1 : 0]
    );

    // Initialize default permissions for screens if not present
    try {
      const scrRes = await executeQuery('SELECT screen_code FROM screens');
      for (const s of (scrRes.rows || [])) {
        const sCode = s.SCREEN_CODE || s.screen_code;
        if (!sCode) continue;
        await executeQuery(
          `BEGIN
             INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (:posId, :scrCode, 0, 0);
           EXCEPTION
             WHEN DUP_VAL_ON_INDEX THEN NULL;
           END;`,
          [newId, sCode]
        );
      }
    } catch {}

    console.log(`✅ [Oracle Position Saved]: ${newId} (${cleanName})`);
    res.status(201).json({ success: true, position: { id: newId, name: cleanName, description: cleanDesc, isSystem } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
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
    const dupRes = await executeQuery(
      `SELECT pos_id FROM positions WHERE LOWER(pos_name) = LOWER(:pName) AND pos_id != :pId`,
      [cleanName, posId]
    );
    if (dupRes.rows && dupRes.rows.length > 0) {
      return res.status(400).json({ success: false, message: `มีตำแหน่งงานชื่อ "${cleanName}" อยู่ในระบบแล้ว` });
    }

    await executeQuery(
      `UPDATE positions SET pos_name = :pName, description = :pDesc WHERE pos_id = :pId`,
      [cleanName, cleanDesc, posId]
    );
    console.log(`✅ [Oracle Position Updated]: ${posId} -> ${cleanName}`);
    res.json({ success: true, position: { id: posId, name: cleanName, description: cleanDesc } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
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
    const posRes = await executeQuery(`SELECT is_system FROM positions WHERE pos_id = :pId`, [posId]);
    if (posRes.rows && posRes.rows.length > 0 && Number(posRes.rows[0].IS_SYSTEM || posRes.rows[0].is_system) === 1) {
      return res.status(400).json({ success: false, message: 'ไม่สามารถลบบทบาทมาตรฐานของระบบได้' });
    }

    const empCntRes = await executeQuery(`SELECT COUNT(*) AS CNT FROM employees WHERE pos_id = :pId`, [posId]);
    const empCnt = Number(empCntRes.rows?.[0]?.CNT ?? empCntRes.rows?.[0]?.cnt ?? 0);
    if (empCnt > 0) {
      return res.status(400).json({
        success: false,
        message: `ไม่สามารถลบบทบาท ${posId} ได้ เนื่องจากยังมีพนักงานสังกัดตำแหน่งนี้อยู่ ${empCnt} คน`,
      });
    }

    await executeQuery(`DELETE FROM permissions WHERE pos_id = :pId`, [posId]);
    await executeQuery(`DELETE FROM positions WHERE pos_id = :pId`, [posId]);
    console.log(`✅ [Oracle Position Deleted]: ${posId}`);
    res.json({ success: true, message: `ลบบทบาท ${posId} ออกจาก Oracle เรียบร้อยแล้ว` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/departments', async (req, res) => {
  try {
    const result = await executeQuery('SELECT * FROM departments ORDER BY dept_id ASC');
    const departments = (result.rows || []).map(r => ({
      id: r.DEPT_ID || r.dept_id,
      name: r.DEPT_NAME || r.dept_name,
    }));
    res.json(departments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/screens', async (req, res) => {
  try {
    const result = await executeQuery('SELECT * FROM screens ORDER BY screen_code ASC');
    const screens = (result.rows || []).map(r => ({
      code: r.SCREEN_CODE || r.screen_code,
      name: r.SCREEN_NAME || r.screen_name,
      description: r.DESCRIPTION || r.description || '',
      category: r.CATEGORY || r.category || 'general',
    }));
    res.json(screens);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/permissions', async (req, res) => {
  try {
    const result = await executeQuery('SELECT * FROM permissions ORDER BY pos_id ASC, screen_code ASC');
    const permissions = (result.rows || []).map(r => ({
      position_id: r.POS_ID || r.pos_id,
      screen_code: r.SCREEN_CODE || r.screen_code,
      can_view: Boolean(r.CAN_VIEW || r.can_view),
      can_edit: Boolean(r.CAN_EDIT || r.can_edit),
    }));
    res.json(permissions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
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

  try {
    const finalEdit = Boolean(rawEdit);
    const finalView = finalEdit ? true : Boolean(rawView);
    const v = finalView ? 1 : 0;
    const e = finalEdit ? 1 : 0;

    try {
      await executeQuery(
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
        await executeQuery(`DELETE FROM permissions WHERE pos_id = :posId AND screen_code = :scrCode`, [posId, scrCode]);
      } catch {}
      await executeQuery(
        `INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (:posId, :scrCode, :v, :e)`,
        [posId, scrCode, v, e]
      );
    }

    console.log(`✅ [Oracle Permission Updated]: ${posId} -> ${scrCode} (view: ${v}, edit: ${e})`);
    res.json({ success: true, message: `บันทึกสิทธิ์หน้าจอ ${scrCode} สำหรับ ${posId} สำเร็จแล้ว` });
  } catch (err) {
    console.error('❌ [Oracle Permission Update Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/permissions/batch', async (req, res) => {
  const posId = (req.body.position_id || req.body.pos_id || req.body.posId || '').trim();
  const permissionsList = req.body.permissions || [];

  if (!posId || !Array.isArray(permissionsList)) {
    return res.status(400).json({ success: false, message: 'ข้อมูลไม่ถูกต้อง' });
  }

  try {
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
        await executeQuery(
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
          await executeQuery(`DELETE FROM permissions WHERE pos_id = :posId AND screen_code = :scrCode`, [posId, scrCode]);
        } catch {}
        await executeQuery(
          `INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES (:posId, :scrCode, :v, :e)`,
          [posId, scrCode, v, e]
        );
      }
    }

    console.log(`✅ [Oracle Batch Permissions Updated]: ${posId} (${permissionsList.length} screens)`);
    res.json({ success: true, message: `อัปเดตชุดสิทธิ์สำหรับบทบาท ${posId} เรียบร้อยแล้ว` });
  } catch (err) {
    console.error('❌ [Oracle Batch Permissions Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.all(['/api/trips/:id/status'], async (req, res) => {
  if (req.method !== 'PATCH' && req.method !== 'PUT' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }
  const { id } = req.params;
  const { status, current_stop_id, current_stop_sequence } = req.body;
  try {
    let sql = `UPDATE trips SET trip_status = :status`;
    const binds = [status];
    if (current_stop_id) {
      sql += `, current_stop_id = :curStop`;
      binds.push(current_stop_id);
    }
    if (current_stop_sequence !== undefined && current_stop_sequence !== null) {
      sql += `, current_stop_sequence = :curSeq`;
      binds.push(Number(current_stop_sequence));
    }
    if (status === 'completed') {
      sql += `, completed_at = CURRENT_TIMESTAMP`;
    }
    sql += ` WHERE trip_id = :id`;
    binds.push(id);

    await executeQuery(sql, binds);
    console.log(`✅ [Oracle Trip Status Updated]: ${id} -> ${status}`);
    res.json({ success: true, id, status, current_stop_id, current_stop_sequence });
  } catch (err) {
    console.error('❌ [Oracle Trip Status Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.patch('/api/trips/:id/driver', async (req, res) => {
  const { id } = req.params;
  const driverId = String(req.body.employee_id || req.body.driver_emp_id || '').trim();
  if (!driverId) {
    return res.status(400).json({ success: false, message: 'กรุณาระบุรหัสพนักงานขับรถ' });
  }
  try {
    await executeQuery(`UPDATE trips SET driver_emp_id = :dId WHERE trip_id = :tId`, [driverId, id]);
    res.json({ success: true, tripId: id, employee_id: driverId });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/trips/:id/complete', async (req, res) => {
  const { id } = req.params;
  try {
    await executeQuery(`UPDATE trips SET trip_status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE trip_id = :id`, [id]);
    res.json({ success: true, tripId: id, status: 'completed' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/tickets/checkin', async (req, res) => {
  const qrOrCode = String(req.body.qrCode || req.body.qr_code || req.body.detailId || '').trim();
  const tripId = req.body.tripId || req.body.trip_id;
  if (!qrOrCode) {
    return res.status(400).json({ success: false, message: 'กรุณาระบุรหัสตั๋วหรือ QR Code' });
  }
  try {
    const detRes = await executeQuery(
      `SELECT detail_id, trip_id, status FROM booking_details WHERE qr_code = :q OR detail_id = :d OR booking_id = :b`,
      [qrOrCode, qrOrCode, qrOrCode]
    );
    if (!detRes.rows || detRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลตั๋วโดยสารนี้ในระบบ' });
    }
    const det = detRes.rows[0];
    const dId = det.DETAIL_ID || det.detail_id;
    const tId = det.TRIP_ID || det.trip_id;
    if (tripId && tId !== tripId) {
      return res.status(400).json({ success: false, message: 'ตั๋วนี้ไม่ใช่ของรอบรถนี้' });
    }
    await executeQuery(`UPDATE booking_details SET status = 'checked_in' WHERE detail_id = :dId`, [dId]);
    res.json({ success: true, detailId: dId, status: 'checked_in' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/bookings/purge-cancelled', async (req, res) => {
  try {
    await executeQuery("DELETE FROM booking_details WHERE status = 'cancelled'");
    await reconcileAllTripSeats();
    res.json({ success: true, message: 'ล้างตั๋วที่ยกเลิกเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/sql/sync', async (req, res) => {
  try {
    if (req.body && Array.isArray(req.body.deletedPositionIds)) {
      for (const delId of req.body.deletedPositionIds) {
        if (!delId || delId === 'POS01' || delId === 'POS02') continue;
        try {
          const empCntRes = await executeQuery(`SELECT COUNT(*) AS CNT FROM employees WHERE pos_id = :pId`, [delId]);
          const empCnt = Number(empCntRes.rows?.[0]?.CNT ?? empCntRes.rows?.[0]?.cnt ?? 0);
          if (empCnt === 0) {
            await executeQuery(`DELETE FROM permissions WHERE pos_id = :pId`, [delId]);
            await executeQuery(`DELETE FROM positions WHERE pos_id = :pId AND is_system = 0`, [delId]);
          }
        } catch {}
      }
    }

    if (req.body && Array.isArray(req.body.positions) && req.body.positions.length > 0) {
      const deletedSet = new Set(Array.isArray(req.body.deletedPositionIds) ? req.body.deletedPositionIds : []);
      for (const pos of req.body.positions) {
        const pId = pos.id || pos.pos_id;
        const pName = pos.name || pos.pos_name;
        const pDesc = pos.description || '';
        const isSys = pos.isSystem || pId === 'POS01' || pId === 'POS02' ? 1 : 0;
        if (!pId || !pName) continue;
        if (!isSys && deletedSet.has(pId)) continue;
        try {
          await executeQuery(
            `MERGE INTO positions p
             USING (SELECT :pId AS pos_id, :pName AS pos_name, :pDesc AS description, :isSys AS is_system FROM DUAL) src
             ON (p.pos_id = src.pos_id)
             WHEN MATCHED THEN
               UPDATE SET p.pos_name = src.pos_name, p.description = src.description, p.is_system = src.is_system
             WHEN NOT MATCHED THEN
               INSERT (pos_id, pos_name, description, is_system)
               VALUES (src.pos_id, src.pos_name, src.description, src.is_system)`,
            [pId, pName, pDesc, isSys]
          );
        } catch {}
      }
    }

    if (req.body && Array.isArray(req.body.permissions) && req.body.permissions.length > 0) {
      const deletedSet = new Set(Array.isArray(req.body.deletedPositionIds) ? req.body.deletedPositionIds : []);
      for (const p of req.body.permissions) {
        const pId = p.position_id || p.pos_id;
        const sCode = p.screen_code || p.screenCode;
        if (!pId || !sCode || deletedSet.has(pId)) continue;
        let v = p.can_view ? 1 : 0;
        let e = p.can_edit ? 1 : 0;
        if (pId === 'POS01' && (sCode === 'SCR02' || sCode === 'SCR03')) {
          v = 1;
          e = 1;
        }
        if (e === 1) v = 1;
        try {
          await executeQuery(
            `MERGE INTO permissions perm
             USING (SELECT :pId AS pos_id, :sCode AS screen_code, :v AS can_view, :e AS can_edit FROM DUAL) src
             ON (perm.pos_id = src.pos_id AND perm.screen_code = src.screen_code)
             WHEN MATCHED THEN
               UPDATE SET perm.can_view = src.can_view, perm.can_edit = src.can_edit
             WHEN NOT MATCHED THEN
               INSERT (pos_id, screen_code, can_view, can_edit)
               VALUES (src.pos_id, src.screen_code, src.can_view, src.can_edit)`,
            [pId, sCode, v, e]
          );
        } catch {}
      }
    }
    res.json({ success: true, message: 'ซิงค์ข้อมูลเรียบร้อยแล้ว' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.patch('/api/bookings/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const sql = `UPDATE booking_details SET status = :status WHERE detail_id = :dId OR booking_id = :bId`;
    await executeQuery(sql, [status, id, id]);
    res.json({ success: true, id, status });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/oracle/query', async (req, res) => {
  const { sql, binds } = req.body;
  try {
    const result = await executeQuery(sql, binds || []);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.listen(PORT, async () => {
  console.log(`====================================================`);
  console.log(`🚀 MUT Shuttle Bus API Server running on port ${PORT}`);
  console.log(`📡 URL: http://localhost:${PORT}`);
  console.log(`🗄️ Database: Oracle Database via node-oracledb`);
  console.log(`====================================================`);
  const connected = await testConnection();
  if (connected) {
    try {
      await ensureMasterData(true);
      await reconcileStandardTripDatesIfNeeded();
      await reconcileAllTripSeats(true);
      console.log('✅ [Oracle DB]: Master data, real-time trip dates, and seat availability verified on startup');
    } catch (err) {
      console.warn('Note verifying master data on startup:', err.message);
    }
  }
});

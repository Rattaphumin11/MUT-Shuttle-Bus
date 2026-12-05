-- ====================================================================
-- MINI PROJECT: ระบบ SHUTTLE BUS SYSTEM (มหาวิทยาลัยเทคโนโลยีมหานคร - MUT)
-- Complete Oracle Database Schema, Views, Procedures & Seed Data
-- ออกแบบตามโครงสร้าง ER Diagram และข้อกำหนด MINI PROJECT
-- รองรับระบบ Multi-Leg Connecting Route, Dynamic RBAC และ Driver Trip Close
-- วันที่รอบรถเป็น Real-time (SYSDATE / SYSDATE + 1) และเบอร์โทรตัวเลข 10 หลักไม่มีขีด
-- ====================================================================

SET DEFINE OFF;

-- --------------------------------------------------------------------
-- 1. DROP TABLES & OBJECTS เก่าออกก่อน
-- --------------------------------------------------------------------
BEGIN EXECUTE IMMEDIATE 'DROP VIEW v_driver_trip_summary'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP VIEW v_user_bookings'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP VIEW v_trip_schedule'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE booking_details CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE bookings CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE trips CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE route_stops CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE stops CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE bus_routes CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE buses CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE permissions CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE screens CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE employees CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE positions CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE departments CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/
BEGIN EXECUTE IMMEDIATE 'DROP TABLE app_users CASCADE CONSTRAINTS'; EXCEPTION WHEN OTHERS THEN NULL; END;
/

-- ====================================================================
-- 2. CREATE TABLES: กลุ่ม Master Files 1, 2, 3 (Dynamic RBAC)
-- ====================================================================

-- Master แผนก (Departments)
CREATE TABLE departments (
    dept_id VARCHAR2(30 CHAR) PRIMARY KEY,
    dept_name VARCHAR2(300 CHAR) NOT NULL
);

-- Master ตำแหน่ง (Positions)
CREATE TABLE positions (
    pos_id VARCHAR2(30 CHAR) PRIMARY KEY,
    pos_name VARCHAR2(300 CHAR) NOT NULL,
    description VARCHAR2(500 CHAR),
    is_system NUMBER(1) DEFAULT 0
);

-- ข้อมูลพนักงาน (Employees)
CREATE TABLE employees (
    emp_id VARCHAR2(30 CHAR) PRIMARY KEY,
    emp_name VARCHAR2(300 CHAR) NOT NULL,
    tel VARCHAR2(20 CHAR),
    email VARCHAR2(200 CHAR),
    username VARCHAR2(100 CHAR) UNIQUE NOT NULL,
    password_hash VARCHAR2(100 CHAR) NOT NULL,
    pos_id VARCHAR2(30 CHAR) NOT NULL,
    dept_id VARCHAR2(30 CHAR) NOT NULL,
    status VARCHAR2(30 CHAR) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_emp_pos FOREIGN KEY (pos_id) REFERENCES positions(pos_id),
    CONSTRAINT fk_emp_dept FOREIGN KEY (dept_id) REFERENCES departments(dept_id)
);

-- Master หน้าจอระบบ (Screens: SCR01 - SCR06)
CREATE TABLE screens (
    screen_code VARCHAR2(30 CHAR) PRIMARY KEY,
    screen_name VARCHAR2(300 CHAR) NOT NULL,
    description VARCHAR2(500 CHAR),
    category VARCHAR2(100 CHAR)
);

-- กำหนดสิทธิ์เข้าถึงหน้าจอตามตำแหน่ง (Permissions: Dynamic RBAC)
CREATE TABLE permissions (
    pos_id VARCHAR2(30 CHAR) NOT NULL,
    screen_code VARCHAR2(30 CHAR) NOT NULL,
    can_view NUMBER(1) DEFAULT 0 NOT NULL,
    can_edit NUMBER(1) DEFAULT 0 NOT NULL,
    PRIMARY KEY (pos_id, screen_code),
    CONSTRAINT fk_perm_pos FOREIGN KEY (pos_id) REFERENCES positions(pos_id) ON DELETE CASCADE,
    CONSTRAINT fk_perm_screen FOREIGN KEY (screen_code) REFERENCES screens(screen_code) ON DELETE CASCADE
);

-- ข้อมูลผู้ใช้งานทั่วไป (App Users: นักศึกษา / อาจารย์ / บุคลากร)
CREATE TABLE app_users (
    user_id VARCHAR2(30 CHAR) PRIMARY KEY,
    full_name VARCHAR2(300 CHAR) NOT NULL,
    username VARCHAR2(100 CHAR) UNIQUE NOT NULL,
    password_hash VARCHAR2(100 CHAR) NOT NULL,
    email VARCHAR2(200 CHAR),
    tel VARCHAR2(20 CHAR),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ====================================================================
-- 3. CREATE TABLES: กลุ่มยานพาหนะ เส้นทาง และจุดจอด (Shuttle Bus Network)
-- ====================================================================

-- ข้อมูลรถรับส่ง (Buses)
CREATE TABLE buses (
    bus_id VARCHAR2(30 CHAR) PRIMARY KEY,
    license_plate VARCHAR2(100 CHAR) NOT NULL,
    bus_type VARCHAR2(100 CHAR) DEFAULT 'รถตู้ 9 ที่นั่ง',
    capacity NUMBER DEFAULT 9 NOT NULL,
    status VARCHAR2(30 CHAR) DEFAULT 'active'
);

-- ข้อมูลเส้นทางเดินรถ (Bus Routes)
CREATE TABLE bus_routes (
    route_id VARCHAR2(30 CHAR) PRIMARY KEY,
    route_code VARCHAR2(30 CHAR) UNIQUE NOT NULL,
    route_name VARCHAR2(400 CHAR) NOT NULL,
    total_time_mins NUMBER DEFAULT 30,
    status VARCHAR2(30 CHAR) DEFAULT 'active'
);

-- ข้อมูลจุดรับส่งผู้โดยสาร (Stops)
CREATE TABLE stops (
    stop_id VARCHAR2(30 CHAR) PRIMARY KEY,
    stop_name VARCHAR2(300 CHAR) NOT NULL,
    location_desc VARCHAR2(500 CHAR)
);

-- ลำดับจุดจอดในเส้นทาง (Route Stops)
CREATE TABLE route_stops (
    rs_id VARCHAR2(50 CHAR) PRIMARY KEY,
    route_id VARCHAR2(30 CHAR) NOT NULL,
    stop_id VARCHAR2(30 CHAR) NOT NULL,
    sequence_order NUMBER NOT NULL,
    time_from_prev NUMBER DEFAULT 0 NOT NULL,
    status VARCHAR2(30 CHAR) DEFAULT 'active',
    CONSTRAINT fk_rs_route FOREIGN KEY (route_id) REFERENCES bus_routes(route_id) ON DELETE CASCADE,
    CONSTRAINT fk_rs_stop FOREIGN KEY (stop_id) REFERENCES stops(stop_id)
);

-- ====================================================================
-- 4. CREATE TABLES: ตารางรอบรถ และการจอง (Trips & Bookings)
-- ====================================================================

-- ข้อมูลรอบรถประจำวัน (Trips)
CREATE TABLE trips (
    trip_id VARCHAR2(30 CHAR) PRIMARY KEY,
    route_id VARCHAR2(30 CHAR) NOT NULL,
    bus_id VARCHAR2(30 CHAR) NOT NULL,
    driver_emp_id VARCHAR2(30 CHAR) NOT NULL,
    service_date VARCHAR2(20 CHAR) NOT NULL,
    departure_time VARCHAR2(10 CHAR) NOT NULL,
    total_capacity NUMBER DEFAULT 9 NOT NULL,
    remaining_seats NUMBER DEFAULT 9 NOT NULL,
    trip_status VARCHAR2(50 CHAR) DEFAULT 'scheduled', -- 'scheduled', 'in_progress', 'completed', 'cancelled'
    current_stop_id VARCHAR2(30 CHAR),
    current_stop_sequence NUMBER DEFAULT 1,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_trip_route FOREIGN KEY (route_id) REFERENCES bus_routes(route_id),
    CONSTRAINT fk_trip_bus FOREIGN KEY (bus_id) REFERENCES buses(bus_id),
    CONSTRAINT fk_trip_driver FOREIGN KEY (driver_emp_id) REFERENCES employees(emp_id),
    CONSTRAINT fk_trip_curstop FOREIGN KEY (current_stop_id) REFERENCES stops(stop_id)
);

-- ข้อมูลหัวบิลการจอง (Bookings: รองรับทั้ง app_users และ employees ที่ได้รับสิทธิ์ SCR04 Dynamic RBAC)
CREATE TABLE bookings (
    booking_id VARCHAR2(50 CHAR) PRIMARY KEY,
    booking_code VARCHAR2(50 CHAR) UNIQUE NOT NULL,
    user_id VARCHAR2(30 CHAR) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- รายละเอียดตั๋วโดยสารในรอบรถ (Booking Details: รองรับ Multi-Leg Connecting Route)
CREATE TABLE booking_details (
    detail_id VARCHAR2(50 CHAR) PRIMARY KEY,
    booking_id VARCHAR2(50 CHAR) NOT NULL,
    trip_id VARCHAR2(30 CHAR) NOT NULL,
    boarding_stop_id VARCHAR2(30 CHAR) NOT NULL,
    dropoff_stop_id VARCHAR2(30 CHAR) NOT NULL,
    seats_count NUMBER DEFAULT 1 NOT NULL,
    status VARCHAR2(30 CHAR) DEFAULT 'confirmed', -- 'confirmed', 'checked_in', 'cancelled', 'no_show'
    qr_code VARCHAR2(100 CHAR) UNIQUE NOT NULL,
    booking_datetime TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_bus_passed NUMBER(1) DEFAULT 0,
    is_connecting NUMBER(1) DEFAULT 0,
    leg_index NUMBER DEFAULT 1,
    total_legs NUMBER DEFAULT 1,
    transfer_stop_id VARCHAR2(30 CHAR),
    connected_detail_id VARCHAR2(50 CHAR),
    journey_id VARCHAR2(50 CHAR),
    CONSTRAINT fk_bkd_bkg FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE,
    CONSTRAINT fk_bkd_trip FOREIGN KEY (trip_id) REFERENCES trips(trip_id),
    CONSTRAINT fk_bkd_bstop FOREIGN KEY (boarding_stop_id) REFERENCES stops(stop_id),
    CONSTRAINT fk_bkd_dstop FOREIGN KEY (dropoff_stop_id) REFERENCES stops(stop_id),
    CONSTRAINT fk_bkd_xferstop FOREIGN KEY (transfer_stop_id) REFERENCES stops(stop_id)
);

-- ====================================================================
-- 5. VIEWS: มุมมองข้อมูลสำหรับแดชบอร์ดและรายงาน
-- ====================================================================

-- 5.1 View แสดงข้อมูลรอบรถพร้อมชื่อสาย ทะเบียนรถ และคนขับ
BEGIN
    EXECUTE IMMEDIATE '
    CREATE OR REPLACE VIEW v_trip_schedule AS
    SELECT 
        t.trip_id,
        t.service_date,
        t.departure_time,
        t.trip_status,
        t.total_capacity,
        t.remaining_seats,
        (t.total_capacity - t.remaining_seats) AS booked_seats,
        r.route_id,
        r.route_code,
        r.route_name,
        r.total_time_mins,
        b.bus_id,
        b.license_plate,
        b.bus_type,
        e.emp_id AS driver_id,
        e.emp_name AS driver_name,
        e.tel AS driver_tel,
        t.current_stop_id,
        cs.stop_name AS current_stop_name,
        t.current_stop_sequence,
        t.completed_at
    FROM trips t
    JOIN bus_routes r ON t.route_id = r.route_id
    JOIN buses b ON t.bus_id = b.bus_id
    JOIN employees e ON t.driver_emp_id = e.emp_id
    LEFT JOIN stops cs ON t.current_stop_id = cs.stop_id';
EXCEPTION
    WHEN OTHERS THEN NULL;
END;
/

-- 5.2 View ข้อมูลรายการจองตั๋วโดยสารของผู้ใช้ (รองรับทั้งผู้ใช้งานทั่วไปและพนักงานที่มีสิทธิ์ SCR04)
BEGIN
    EXECUTE IMMEDIATE '
    CREATE OR REPLACE VIEW v_user_bookings AS
    SELECT 
        bd.detail_id,
        b.booking_code,
        b.user_id,
        COALESCE(u.full_name, emp.emp_name) AS passenger_name,
        COALESCE(u.tel, emp.tel) AS passenger_tel,
        bd.trip_id,
        t.service_date,
        t.departure_time,
        r.route_name,
        bs.stop_name AS boarding_stop_name,
        ds.stop_name AS dropoff_stop_name,
        bd.seats_count,
        bd.status AS booking_status,
        bd.qr_code,
        bd.booking_datetime,
        bd.is_connecting,
        bd.leg_index,
        bd.total_legs,
        ts.stop_name AS transfer_stop_name,
        bd.connected_detail_id,
        bd.journey_id
    FROM booking_details bd
    JOIN bookings b ON bd.booking_id = b.booking_id
    LEFT JOIN app_users u ON b.user_id = u.user_id
    LEFT JOIN employees emp ON b.user_id = emp.emp_id
    JOIN trips t ON bd.trip_id = t.trip_id
    JOIN bus_routes r ON t.route_id = r.route_id
    JOIN stops bs ON bd.boarding_stop_id = bs.stop_id
    JOIN stops ds ON bd.dropoff_stop_id = ds.stop_id
    LEFT JOIN stops ts ON bd.transfer_stop_id = ts.stop_id';
EXCEPTION
    WHEN OTHERS THEN NULL;
END;
/

-- 5.3 View สรุปยอดผู้โดยสารจริง vs No-Show ประจำรอบรถ
BEGIN
    EXECUTE IMMEDIATE '
    CREATE OR REPLACE VIEW v_driver_trip_summary AS
    SELECT 
        t.trip_id,
        t.service_date,
        t.departure_time,
        r.route_name,
        e.emp_name AS driver_name,
        b.license_plate,
        t.trip_status,
        NVL(COUNT(bd.detail_id), 0) AS total_reserved_passengers,
        NVL(SUM(CASE WHEN bd.status = ''checked_in'' THEN bd.seats_count ELSE 0 END), 0) AS checked_in_seats,
        NVL(SUM(CASE WHEN bd.status = ''no_show'' THEN bd.seats_count ELSE 0 END), 0) AS no_show_seats,
        NVL(SUM(CASE WHEN bd.status = ''cancelled'' THEN bd.seats_count ELSE 0 END), 0) AS cancelled_seats
    FROM trips t
    JOIN bus_routes r ON t.route_id = r.route_id
    JOIN employees e ON t.driver_emp_id = e.emp_id
    JOIN buses b ON t.bus_id = b.bus_id
    LEFT JOIN booking_details bd ON t.trip_id = bd.trip_id
    GROUP BY 
        t.trip_id, t.service_date, t.departure_time, 
        r.route_name, e.emp_name, b.license_plate, t.trip_status';
EXCEPTION
    WHEN OTHERS THEN NULL;
END;
/

-- ====================================================================
-- 6. STORED PROCEDURES & FUNCTIONS (Business Logic ใน Database)
-- ====================================================================

-- 6.1 Procedure สำหรับ Check-in ผู้โดยสารด้วย QR Code
CREATE OR REPLACE PROCEDURE sp_check_in_passenger(
    p_qr_code IN VARCHAR2,
    p_target_trip_id IN VARCHAR2,
    p_status OUT VARCHAR2,
    p_message OUT VARCHAR2
) AS
    v_detail_id VARCHAR2(50 CHAR);
    v_trip_id VARCHAR2(30 CHAR);
    v_current_status VARCHAR2(30 CHAR);
    v_trip_status VARCHAR2(50 CHAR);
BEGIN
    BEGIN
        SELECT detail_id, trip_id, status 
        INTO v_detail_id, v_trip_id, v_current_status
        FROM booking_details
        WHERE LOWER(qr_code) = LOWER(p_qr_code)
          AND (p_target_trip_id IS NULL OR trip_id = p_target_trip_id)
          AND ROWNUM = 1;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            p_status := 'ERROR';
            p_message := 'ไม่พบข้อมูลตั๋วโดยสาร หรือตั๋วไม่ตรงกับรอบรถนี้';
            RETURN;
    END;

    SELECT trip_status INTO v_trip_status FROM trips WHERE trip_id = v_trip_id;
    IF v_trip_status != 'in_progress' THEN
        p_status := 'ERROR';
        p_message := 'รอบรถยังไม่ได้เริ่มออกเดินทาง (ต้องเริ่มงานก่อน Check-in)';
        RETURN;
    END IF;

    IF v_current_status = 'checked_in' THEN
        p_status := 'ALREADY_CHECKED_IN';
        p_message := 'ตั๋วนี้ได้รับการ Check-in ขึ้นรถไปเรียบร้อยแล้ว';
        RETURN;
    ELSIF v_current_status = 'cancelled' THEN
        p_status := 'ERROR';
        p_message := 'ตั๋วนี้ถูกยกเลิกการเดินทางไปแล้ว';
        RETURN;
    END IF;

    UPDATE booking_details 
    SET status = 'checked_in' 
    WHERE detail_id = v_detail_id;

    COMMIT;
    p_status := 'SUCCESS';
    p_message := 'เช็คอินขึ้นรถสำเร็จเรียบร้อยแล้ว';
END;
/

-- 6.2 Procedure สำหรับคนขับปิดงานรอบรถ (สรุป No-Show อัตโนมัติ)
CREATE OR REPLACE PROCEDURE sp_complete_trip(
    p_trip_id IN VARCHAR2,
    p_status OUT VARCHAR2,
    p_message OUT VARCHAR2
) AS
BEGIN
    UPDATE booking_details
    SET status = 'no_show', is_bus_passed = 1
    WHERE trip_id = p_trip_id AND status = 'confirmed';

    UPDATE trips
    SET trip_status = 'completed', completed_at = CURRENT_TIMESTAMP
    WHERE trip_id = p_trip_id;

    COMMIT;
    p_status := 'SUCCESS';
    p_message := 'ปิดงานสิ้นสุดรอบรถและบันทึกผู้ไม่มาใช้บริการ (No-Show) เรียบร้อยแล้ว';
END;
/

-- ====================================================================
-- 7. INSERT SEED DATA (ข้อมูลเริ่มต้นระบบ MUT Shuttle Bus - ตรงกัน 100%)
-- ====================================================================

-- 7.1 แผนก (Departments)
INSERT INTO departments (dept_id, dept_name) VALUES ('DEP01', 'ฝ่ายเทคโนโลยีสารสนเทศ (IT)');
INSERT INTO departments (dept_id, dept_name) VALUES ('DEP02', 'ฝ่ายบริการยานพาหนะและขนส่ง');
INSERT INTO departments (dept_id, dept_name) VALUES ('DEP03', 'ฝ่ายกิจการนักศึกษา');

-- 7.2 ตำแหน่ง (Positions)
INSERT INTO positions (pos_id, pos_name, description, is_system) 
VALUES ('POS01', 'ผู้ดูแลระบบ (Admin)', 'ควบคุมระบบทั้งหมด จัดการพนักงาน ผู้ใช้งาน และนโยบายความปลอดภัย Dynamic RBAC', 1);

INSERT INTO positions (pos_id, pos_name, description, is_system) 
VALUES ('POS02', 'พนักงานขับรถ (Driver)', 'ผู้ปฏิบัติหน้าที่ขับรถรับส่ง และตรวจสอบรายชื่อผู้โดยสาร', 1);

INSERT INTO positions (pos_id, pos_name, description, is_system) 
VALUES ('POS03', 'ผู้ช่วย (POS03)', 'ผู้ช่วยและสนับสนุนการปฏิบัติงานระบบขนส่ง', 0);

-- 7.3 หน้าจอระบบ (Screens: SCR01 - SCR06)
INSERT INTO screens (screen_code, screen_name, description, category) 
VALUES ('SCR01', 'ระบบจัดการข้อมูลพนักงาน (Master.1)', 'เพิ่ม/ลบ/แก้ไขข้อมูลพนักงาน ระบุตำแหน่งและสังกัด', 'master');

INSERT INTO screens (screen_code, screen_name, description, category) 
VALUES ('SCR02', 'ระบบจัดการผู้ใช้งาน (Master.2)', 'จัดการข้อมูลบัญชีนักศึกษา/อาจารย์ แปลงบทบาทผู้ใช้', 'master');

INSERT INTO screens (screen_code, screen_name, description, category) 
VALUES ('SCR03', 'ระบบกำหนดสิทธิ์การเข้าถึง (Master.3 Dynamic RBAC)', 'กำหนดสิทธิ์การดูและแก้ไขหน้าจอตามตำแหน่งแบบ Dynamic', 'master');

INSERT INTO screens (screen_code, screen_name, description, category) 
VALUES ('SCR04', 'ระบบการจองรถรับส่ง (Passenger Booking & Multi-Leg)', 'ค้นหาตารางรถ จองที่นั่ง จองแบบต่อรถข้ามสาย และดูตั๋ว E-Ticket', 'passenger');

INSERT INTO screens (screen_code, screen_name, description, category) 
VALUES ('SCR05', 'ระบบแดชบอร์ดคนขับรถ (Driver Operation)', 'สแกน QR Code ตรวจตั๋วผู้โดยสาร เลื่อนสถานะจุดจอด และปิดงานรอบรถ', 'operation');

INSERT INTO screens (screen_code, screen_name, description, category) 
VALUES ('SCR06', 'ระบบรายงานการให้บริการ (Service Reports)', 'รายงานสถิติผู้โดยสาร การเช็คอินจริงเทียบกับผู้ไม่มาใช้บริการ (No-Show)', 'report');

INSERT INTO screens (screen_code, screen_name, description, category) 
VALUES ('SCR07', 'ระบบจัดเส้นทางการเดินรถ (Route Management)', 'กำหนดเส้นทางเดินรถ จุดจอด และคำนวณเวลาเดินทางอัตโนมัติ', 'master');

-- 7.4 สิทธิ์การใช้งาน (Permissions: POS01 Admin & POS02 Driver & POS03 Staff)
-- POS01: Admin เข้าถึงได้ทุกหน้าจอ
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS01', 'SCR01', 1, 1);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS01', 'SCR02', 1, 1);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS01', 'SCR03', 1, 1);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS01', 'SCR04', 1, 1);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS01', 'SCR05', 1, 1);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS01', 'SCR06', 1, 1);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS01', 'SCR07', 1, 1);

-- POS02: Driver
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS02', 'SCR01', 0, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS02', 'SCR02', 0, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS02', 'SCR03', 0, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS02', 'SCR04', 0, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS02', 'SCR05', 1, 1);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS02', 'SCR06', 1, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS02', 'SCR07', 0, 0);

-- POS03: Assistant / Staff
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS03', 'SCR01', 1, 1);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS03', 'SCR02', 0, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS03', 'SCR03', 0, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS03', 'SCR04', 0, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS03', 'SCR05', 0, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS03', 'SCR06', 0, 0);
INSERT INTO permissions (pos_id, screen_code, can_view, can_edit) VALUES ('POS03', 'SCR07', 0, 0);

-- 7.5 พนักงาน (Employees - เบอร์โทรตัวเลข 10 หลักไม่มีขีด, username ตรงกับระบบจริง)
INSERT INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status)
VALUES ('EMP001', 'อาจารย์ สุรศักดิ์ ผู้ดูแลระบบ', '0829883655', 'admin.mut@mut.ac.th', 'admin', 'password123', 'POS01', 'DEP01', 'active');

INSERT INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status)
VALUES ('EMP002', 'นายวิชัย ใจซื่อ', '0823334444', 'driver.wichai@mut.ac.th', 'driver.wichai', 'password123', 'POS02', 'DEP02', 'active');

INSERT INTO employees (emp_id, emp_name, tel, email, username, password_hash, pos_id, dept_id, status)
VALUES ('EMP003', 'นายสมเกียรติ มั่นคง', '0867778888', 'driver.somkiat@mut.ac.th', 'driver.somkiat', 'password123', 'POS02', 'DEP02', 'active');

-- 7.6 ผู้ใช้งานทั่วไป (App Users - เบอร์โทรตัวเลข 10 หลักไม่มีขีด)
INSERT INTO app_users (user_id, full_name, username, password_hash, email, tel)
VALUES ('user0001', 'นายธนกฤต ใจมั่น', 'student.mut', 'password123', 'student.mut@mut.ac.th', '0819998888');

INSERT INTO app_users (user_id, full_name, username, password_hash, email, tel)
VALUES ('user0002', 'athai kan', 'athai', 'wasdl23', 'athai@gmail.com', '0123456789');

-- 7.7 รถรับส่ง (Buses ครบทั้ง 5 คัน ความจุตรงตามโจทย์)
INSERT INTO buses (bus_id, license_plate, bus_type, capacity, status)
VALUES ('BUS01', 'สย 2591', 'รถตู้ 9 ที่นั่ง', 9, 'active');

INSERT INTO buses (bus_id, license_plate, bus_type, capacity, status)
VALUES ('BUS02', 'สย 2599', 'รถตู้ 9 ที่นั่ง', 9, 'active');

INSERT INTO buses (bus_id, license_plate, bus_type, capacity, status)
VALUES ('BUS03', 'บก 1130', 'รถบัส 20 ที่นั่ง', 20, 'active');

INSERT INTO buses (bus_id, license_plate, bus_type, capacity, status)
VALUES ('BUS04', 'กข 4455', 'รถบัส 20 ที่นั่ง', 20, 'active');

INSERT INTO buses (bus_id, license_plate, bus_type, capacity, status)
VALUES ('BUS05', 'นม 8899', 'รถมินิบัส 15 ที่นั่ง', 15, 'active');

-- 7.8 เส้นทางเดินรถจริงทั้ง 3 สาย (Bus Routes)
INSERT INTO bus_routes (route_id, route_code, route_name, total_time_mins, status)
VALUES ('RT01', 'RT01', 'เส้นทางที่ 1 (ม.มหานคร - โลตัส - รพ.หนองจอก - Big C หนองจอก - ม.มหานคร)', 30, 'active');

INSERT INTO bus_routes (route_id, route_code, route_name, total_time_mins, status)
VALUES ('RT02', 'RT02', 'เส้นทางที่ 2 (ม.มหานคร - โลตัส - สวนสาธารณะ - ร้านส้มตำป้านาง)', 13, 'active');

INSERT INTO bus_routes (route_id, route_code, route_name, total_time_mins, status)
VALUES ('RT03', 'RT03', 'เส้นทางที่ 3 (Big C หนองจอก - โลตัส - สวนสาธารณะ - ร้านส้มตำป้านาง - ม.มหานคร)', 15, 'active');

-- 7.9 จุดจอดรับส่งผู้โดยสารทั้ง 6 จุด (Stops)
INSERT INTO stops (stop_id, stop_name, location_desc) 
VALUES ('STP01', 'มหาวิทยาลัยเทคโนโลยีมหานคร (MUT)', 'จุดจอดหลัก หน้าอาคาร F และอาคารอเนกประสงค์');

INSERT INTO stops (stop_id, stop_name, location_desc) 
VALUES ('STP02', 'โลตัสหนองจอก', 'ป้ายจุดจอดหน้าโลตัสหนองจอก');

INSERT INTO stops (stop_id, stop_name, location_desc) 
VALUES ('STP03', 'โรงพยาบาลหนองจอก', 'จุดรับส่งหน้าแผนกผู้ป่วยนอก (OPD)');

INSERT INTO stops (stop_id, stop_name, location_desc) 
VALUES ('STP04', 'Big C หนองจอก', 'ป้ายจุดจอดบริเวณลานจอดรถด้านหน้า Big C');

INSERT INTO stops (stop_id, stop_name, location_desc) 
VALUES ('STP05', 'สวนสาธารณะหนองจอก', 'หน้าซุ้มประตูทางเข้าสวนสาธารณะ');

INSERT INTO stops (stop_id, stop_name, location_desc) 
VALUES ('STP06', 'ร้านส้มตำป้านาง', 'จุดรับส่งชุมชนนักศึกษา');

-- 7.10 จุดจอดในแต่ละเส้นทาง (Route Stops)
-- เส้นทางที่ 1 (RT01 - รวม 30 นาที): STP01 -> STP02 -> STP03 -> STP04 -> STP03 -> STP02 -> STP01
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS01', 'RT01', 'STP01', 1, 0, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS02', 'RT01', 'STP02', 2, 5, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS03', 'RT01', 'STP03', 3, 3, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS04', 'RT01', 'STP04', 4, 6, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS05', 'RT01', 'STP03', 5, 3, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS06', 'RT01', 'STP02', 6, 3, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS07', 'RT01', 'STP01', 7, 10, 'active');

-- เส้นทางที่ 2 (RT02 - รวม 13 นาที): STP01 -> STP02 -> STP05 -> STP06
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS08', 'RT02', 'STP01', 1, 0, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS09', 'RT02', 'STP02', 2, 5, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS10', 'RT02', 'STP05', 3, 3, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS11', 'RT02', 'STP06', 4, 5, 'active');

-- เส้นทางที่ 3 (RT03 - รวม 15 นาที): STP04 -> STP02 -> STP05 -> STP06 -> STP01
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS12', 'RT03', 'STP04', 1, 0, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS13', 'RT03', 'STP02', 2, 5, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS14', 'RT03', 'STP05', 3, 3, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS15', 'RT03', 'STP06', 4, 4, 'active');
INSERT INTO route_stops (rs_id, route_id, stop_id, sequence_order, time_from_prev, status) VALUES ('RS16', 'RT03', 'STP01', 5, 3, 'active');

-- 7.11 รอบรถประจำวันครบทั้ง 34 รอบ (Trips: วันที่ Real-time SYSDATE และ SYSDATE + 1, ความจุตรงตามรถจริง)
-- ===== รอบวันนี้ (Today: 17 รอบ) =====
-- สาย 1 (ต้นทาง STP01)
INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP001', 'RT01', 'BUS01', 'EMP002', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '09:30', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP002', 'RT01', 'BUS01', 'EMP002', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '11:00', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP003', 'RT01', 'BUS03', 'EMP002', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '13:00', 20, 20, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP004', 'RT01', 'BUS03', 'EMP002', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '15:00', 20, 20, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP014', 'RT01', 'BUS03', 'EMP002', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '17:00', 20, 20, 'scheduled', 'STP01', 1);

-- สาย 2 (ต้นทาง STP01)
INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP005', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '08:30', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP006', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '10:00', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP007', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '12:30', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP008', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '14:30', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP015', 'RT02', 'BUS04', 'EMP003', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '16:30', 20, 20, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP016', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '18:00', 9, 9, 'scheduled', 'STP01', 1);

-- สาย 3 (ต้นทาง STP04)
INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP009', 'RT03', 'BUS05', 'EMP002', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '08:00', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP010', 'RT03', 'BUS05', 'EMP002', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '10:30', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP017', 'RT03', 'BUS05', 'EMP003', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '12:00', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP018', 'RT03', 'BUS05', 'EMP002', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '14:00', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP019', 'RT03', 'BUS05', 'EMP003', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '16:00', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP020', 'RT03', 'BUS05', 'EMP002', TO_CHAR(SYSDATE, 'YYYY-MM-DD'), '17:30', 15, 15, 'scheduled', 'STP04', 1);

-- ===== รอบวันพรุ่งนี้ (Tomorrow: 17 รอบ) =====
-- สาย 1 (ต้นทาง STP01)
INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP011', 'RT01', 'BUS01', 'EMP002', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '09:30', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP012', 'RT01', 'BUS01', 'EMP002', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '11:00', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP013', 'RT01', 'BUS03', 'EMP002', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '13:00', 20, 20, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP021', 'RT01', 'BUS03', 'EMP002', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '15:00', 20, 20, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP029', 'RT01', 'BUS03', 'EMP002', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '17:00', 20, 20, 'scheduled', 'STP01', 1);

-- สาย 2 (ต้นทาง STP01)
INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP022', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '08:30', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP023', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '10:00', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP024', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '12:30', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP030', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '14:30', 9, 9, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP031', 'RT02', 'BUS04', 'EMP003', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '16:30', 20, 20, 'scheduled', 'STP01', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP032', 'RT02', 'BUS02', 'EMP003', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '18:00', 9, 9, 'scheduled', 'STP01', 1);

-- สาย 3 (ต้นทาง STP04 - ครบทั้ง 6 รอบ รวม TRP025 รอบ 08:00)
INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP025', 'RT03', 'BUS05', 'EMP002', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '08:00', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP026', 'RT03', 'BUS05', 'EMP002', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '10:30', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP027', 'RT03', 'BUS05', 'EMP003', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '12:00', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP028', 'RT03', 'BUS05', 'EMP002', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '14:00', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP033', 'RT03', 'BUS05', 'EMP003', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '16:00', 15, 15, 'scheduled', 'STP04', 1);

INSERT INTO trips (trip_id, route_id, bus_id, driver_emp_id, service_date, departure_time, total_capacity, remaining_seats, trip_status, current_stop_id, current_stop_sequence)
VALUES ('TRP034', 'RT03', 'BUS05', 'EMP002', TO_CHAR(SYSDATE + 1, 'YYYY-MM-DD'), '17:30', 15, 15, 'scheduled', 'STP04', 1);

-- 7.12 คำนวณและปรับปรุงยอดที่นั่งคงเหลือ (Remaining Seats) ให้ถูกต้องตรงตามความจุรถจริงทุกรอบ
UPDATE trips t
SET total_capacity = NVL((SELECT b.capacity FROM buses b WHERE b.bus_id = t.bus_id), t.total_capacity);

UPDATE trips t
SET remaining_seats = GREATEST(0, LEAST(t.total_capacity, t.total_capacity - NVL((
    SELECT SUM(bd.seats_count) 
    FROM booking_details bd 
    WHERE bd.trip_id = t.trip_id AND bd.status != 'cancelled'
), 0)));

COMMIT;

-- ====================================================================
-- 8. QUERY ตรวจสอบความถูกต้องของสคริปต์
-- ====================================================================
SELECT 'MUT SHUTTLE BUS ORACLE DATABASE READY!' AS status FROM DUAL;
SELECT COUNT(*) AS total_employees FROM employees;
SELECT COUNT(*) AS total_users FROM app_users;
SELECT COUNT(*) AS total_routes FROM bus_routes;
SELECT COUNT(*) AS total_stops FROM stops;
SELECT COUNT(*) AS total_trips FROM trips;
SELECT COUNT(*) AS total_bookings FROM bookings;
SELECT COUNT(*) AS total_booking_details FROM booking_details;

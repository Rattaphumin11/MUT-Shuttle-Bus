-- ====================================================================
-- MINI PROJECT: ระบบ SHUTTLE BUS SYSTEM (มหาวิทยาลัยเทคโนโลยีมหานคร - MUT)
-- Collection of Useful SQL Queries, Reports & Test Cases for Oracle Database
-- สำหรับนำไปรันใน Oracle SQL Developer เพื่อทดสอบระบบและการนำเสนอผลงาน
-- ====================================================================

-- --------------------------------------------------------------------
-- 1. QUERY สิทธิ์การใช้งาน Dynamic RBAC Matrix (ตารางตรวจสอบสิทธิ์)
-- --------------------------------------------------------------------
SELECT 
    p.pos_id,
    p.pos_name,
    s.screen_code,
    s.screen_name,
    s.category,
    pm.can_view,
    pm.can_edit,
    CASE 
        WHEN pm.can_view = 1 AND pm.can_edit = 1 THEN 'ดูและแก้ไขได้ (Full Access)'
        WHEN pm.can_view = 1 AND pm.can_edit = 0 THEN 'ดูได้อย่างเดียว (Read-Only)'
        ELSE 'ไม่มีสิทธิ์เข้าถึง (No Access)'
    END AS access_level
FROM positions p
CROSS JOIN screens s
LEFT JOIN permissions pm ON p.pos_id = pm.pos_id AND s.screen_code = pm.screen_code
ORDER BY p.pos_id, s.screen_code;

-- --------------------------------------------------------------------
-- 2. QUERY ตารางรอบรถประจำวัน พร้อมรายละเอียดสาย รถ และคนขับ
-- --------------------------------------------------------------------
SELECT 
    t.trip_id,
    t.service_date,
    t.departure_time,
    r.route_name,
    b.license_plate,
    b.bus_type,
    e.emp_name AS driver_name,
    t.remaining_seats,
    t.total_capacity,
    (t.total_capacity - t.remaining_seats) AS booked_count,
    ROUND(((t.total_capacity - t.remaining_seats) / t.total_capacity) * 100, 1) || '%' AS load_factor,
    t.trip_status
FROM trips t
JOIN bus_routes r ON t.route_id = r.route_id
JOIN buses b ON t.bus_id = b.bus_id
JOIN employees e ON t.driver_emp_id = e.emp_id
ORDER BY t.service_date, t.departure_time;

-- --------------------------------------------------------------------
-- 3. QUERY ลำดับจุดจอดในแต่ละเส้นทาง (Route Stops Sequence)
-- --------------------------------------------------------------------
SELECT 
    r.route_name,
    rs.sequence_order,
    s.stop_id,
    s.stop_name,
    rs.time_from_prev AS minutes_from_prev_stop,
    SUM(rs.time_from_prev) OVER (PARTITION BY r.route_id ORDER BY rs.sequence_order) AS cumulative_minutes
FROM bus_routes r
JOIN route_stops rs ON r.route_id = rs.route_id
JOIN stops s ON rs.stop_id = s.stop_id
ORDER BY r.route_id, rs.sequence_order;

-- --------------------------------------------------------------------
-- 4. QUERY รายการตั๋วโดยสารของผู้ใช้ พร้อมแยกระหว่างรถตรง vs ตั๋วต่อรถ
-- --------------------------------------------------------------------
SELECT 
    b.booking_code,
    COALESCE(u.full_name, emp.emp_name) AS passenger_name,
    bd.detail_id,
    CASE 
        WHEN bd.is_connecting = 1 THEN 'ต่อรถ ช่วงที่ ' || bd.leg_index || '/' || bd.total_legs
        ELSE 'เดินทางสายตรง'
    END AS trip_type,
    r.route_name,
    t.departure_time,
    bs.stop_name AS boarding_at,
    ds.stop_name AS dropoff_at,
    ts.stop_name AS transfer_hub,
    bd.seats_count,
    bd.status AS ticket_status,
    bd.qr_code
FROM booking_details bd
JOIN bookings b ON bd.booking_id = b.booking_id
LEFT JOIN app_users u ON b.user_id = u.user_id
LEFT JOIN employees emp ON b.user_id = emp.emp_id
JOIN trips t ON bd.trip_id = t.trip_id
JOIN bus_routes r ON t.route_id = r.route_id
JOIN stops bs ON bd.boarding_stop_id = bs.stop_id
JOIN stops ds ON bd.dropoff_stop_id = ds.stop_id
LEFT JOIN stops ts ON bd.transfer_stop_id = ts.stop_id
ORDER BY b.booking_code, bd.leg_index;

-- --------------------------------------------------------------------
-- 5. REPORT: รายงานสรุปการใช้บริการจริงเทียบกับผู้ไม่มา (Checked-in vs No-Show Report)
-- สำหรับคนขับและผู้บริหารประเมินประสิทธิภาพรอบรถ
-- --------------------------------------------------------------------
SELECT 
    t.service_date,
    t.trip_id,
    t.departure_time,
    r.route_name,
    e.emp_name AS driver_name,
    b.license_plate,
    t.total_capacity,
    NVL(COUNT(bd.detail_id), 0) AS total_bookings,
    NVL(SUM(CASE WHEN bd.status = 'checked_in' THEN bd.seats_count ELSE 0 END), 0) AS actual_checked_in,
    NVL(SUM(CASE WHEN bd.status = 'no_show' THEN bd.seats_count ELSE 0 END), 0) AS actual_no_show,
    NVL(SUM(CASE WHEN bd.status = 'cancelled' THEN bd.seats_count ELSE 0 END), 0) AS actual_cancelled,
    CASE 
        WHEN COUNT(bd.detail_id) > 0 THEN 
            ROUND((SUM(CASE WHEN bd.status = 'checked_in' THEN bd.seats_count ELSE 0 END) / COUNT(bd.detail_id)) * 100, 1) || '%'
        ELSE '0%'
    END AS check_in_rate
FROM trips t
JOIN bus_routes r ON t.route_id = r.route_id
JOIN employees e ON t.driver_emp_id = e.emp_id
JOIN buses b ON t.bus_id = b.bus_id
LEFT JOIN booking_details bd ON t.trip_id = bd.trip_id
GROUP BY 
    t.service_date, t.trip_id, t.departure_time, 
    r.route_name, e.emp_name, b.license_plate, t.total_capacity
ORDER BY t.service_date, t.departure_time;

-- --------------------------------------------------------------------
-- 6. QUERY บัญชีรายชื่อผู้โดยสารประจำรอบรถ (Boarding Manifest for Driver)
-- สำหรับคนขับรถใช้ตรวจรายชื่อผู้โดยสารที่ต้องรับในแต่ละจุดจอด
-- --------------------------------------------------------------------
SELECT 
    t.trip_id,
    t.departure_time,
    bs.stop_name AS pickup_stop,
    bd.qr_code,
    COALESCE(u.full_name, emp.emp_name) AS passenger_name,
    COALESCE(u.tel, emp.tel) AS passenger_contact,
    bd.seats_count,
    ds.stop_name AS destination_stop,
    bd.status AS check_in_status
FROM booking_details bd
JOIN trips t ON bd.trip_id = t.trip_id
JOIN bookings b ON bd.booking_id = b.booking_id
LEFT JOIN app_users u ON b.user_id = u.user_id
LEFT JOIN employees emp ON b.user_id = emp.emp_id
JOIN stops bs ON bd.boarding_stop_id = bs.stop_id
JOIN stops ds ON bd.dropoff_stop_id = ds.stop_id
WHERE t.trip_id = 'TRP001'
ORDER BY bd.status, bs.stop_name;

-- --------------------------------------------------------------------
-- 7. TEST SCRIPT: ทดสอบการเรียกใช้ Stored Procedure Check-in & Trip Completion
-- --------------------------------------------------------------------
-- 7.1 ทดสอบเริ่มออกเดินทาง
UPDATE trips SET trip_status = 'in_progress' WHERE trip_id = 'TRP001';
COMMIT;

-- 7.2 ทดสอบ Check-in ด้วย Stored Procedure
DECLARE
    v_status VARCHAR2(50 CHAR);
    v_msg VARCHAR2(300 CHAR);
BEGIN
    sp_check_in_passenger(
        p_qr_code => 'MUT-TCK-TRP001-user0001-4411',
        p_target_trip_id => 'TRP001',
        p_status => v_status,
        p_message => v_msg
    );
    DBMS_OUTPUT.PUT_LINE('Check-in Result: ' || v_status || ' - ' || v_msg);
END;
/

-- 7.3 ทดสอบปิดงานรอบรถ (คนขับสิ้นสุดงาน)
DECLARE
    v_status VARCHAR2(50 CHAR);
    v_msg VARCHAR2(300 CHAR);
BEGIN
    sp_complete_trip(
        p_trip_id => 'TRP001',
        p_status => v_status,
        p_message => v_msg
    );
    DBMS_OUTPUT.PUT_LINE('Complete Trip Result: ' || v_status || ' - ' || v_msg);
END;
/

-- --------------------------------------------------------------------
-- 8. QUERY ซ่อมแซมและปรับยอดที่นั่งคงเหลือให้ถูกต้อง (Seat Reconciliation & Repair)
-- รันคำสั่งนี้เพื่อแก้ปัญหาที่นั่งเพี้ยน (เช่น TRP001 ขึ้น 19 ที่นั่ง เกินความจุ 15)
-- ให้กลับมาตรงตามจำนวนที่นั่งจองจริง (total_capacity - booked_seats) ทันที
-- --------------------------------------------------------------------
UPDATE trips t
SET remaining_seats = GREATEST(0, LEAST(t.total_capacity, t.total_capacity - NVL((
    SELECT SUM(bd.seats_count) 
    FROM booking_details bd 
    WHERE bd.trip_id = t.trip_id AND bd.status != 'cancelled'
), 0)));

COMMIT;

-- ตรวจสอบผลลัพธ์รอบรถหลังปรับยอดที่นั่ง:
SELECT trip_id, service_date, departure_time, total_capacity, remaining_seats,
       (total_capacity - remaining_seats) AS actual_booked_seats
FROM trips
ORDER BY service_date, departure_time;

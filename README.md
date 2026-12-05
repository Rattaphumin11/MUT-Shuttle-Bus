# 🚌 MUT SHUTTLE BUS SYSTEM
### มินิโปรเจกต์ระบบบริหารจัดการและจองรถรับส่ง มหาวิทยาลัยเทคโนโลยีมหานคร
**วิชา Database System (ระบบฐานข้อมูล) | สถาปัตยกรรม Client-Server (Full-Stack Express + React + Oracle Database)**

---

## 📑 สารบัญ (Table of Contents)
1. [ภาพรวมระบบและวัตถุประสงค์ (System Overview)](#-1-ภาพรวมระบบและวัตถุประสงค์)
2. [สรุป Requirement อาจารย์ & หน้าที่แต่ละโมดูล (Project Requirements)](#-2-สรุป-requirement-อาจารย์--หน้าที่แต่ละโมดูล)
3. [ฟีเจอร์เด่นของระบบ (Core Features)](#-3-ฟีเจอร์เด่นของระบบ)
4. [โครงสร้างสถาปัตยกรรมโปรเจกต์ (Project Architecture)](#-4-โครงสร้างสถาปัตยกรรมโปรเจกต์)
5. [พจนานุกรมข้อมูลและโครงสร้างตาราง (Database Table Dictionary - 13 Tables)](#-5-พจนานุกรมข้อมูลและโครงสร้างตาราง-13-ตาราง)
6. [แผนภาพความสัมพันธ์ข้อมูล (Entity Relationship Diagram - ERD)](#-6-แผนภาพความสัมพันธ์ข้อมูล-erd)
7. [บัญชีผู้ใช้งานสำหรับทดสอบระบบ (Default Seed Accounts)](#-7-บัญชีผู้ใช้งานสำหรับทดสอบระบบ)
8. [คู่มือการติดตั้งและเริ่มใช้งาน (Getting Started Guide)](#-8-คู่มือการติดตั้งและเริ่มใช้งาน)
9. [การเชื่อมต่อ Oracle Database & สคริปต์ SQL](#-9-การเชื่อมต่อ-oracle-database--สคริปต์-sql)
10. [แนวทางการนำเสนอและตอบคำถามอาจารย์ (Presentation & Defense Guide)](#-10-แนวทางการนำเสนอและตอบคำถามอาจารย์)
11. [คู่มือการแก้โค้ดเปลี่ยนสีธีมระบบ (Live Code Presentation Guide)](#-11-คู่มือการแก้โค้ดเปลี่ยนสีธีมระบบ-live-code-presentation-guide)

---

## 🎯 1. ภาพรวมระบบและวัตถุประสงค์

**MUT Shuttle Bus System** เป็นระบบบริหารจัดการการเดินรถรับส่งนักศึกษา อาจารย์ และบุคลากรของมหาวิทยาลัยเทคโนโลยีมหานคร (หนองจอก) ออกแบบตามสถาปัตยกรรม **Client-Server** สมัยใหม่ เชื่อมต่อกับระบบฐานข้อมูลเชิงสัมพันธ์ระดับองค์กร (**Oracle Database**) พร้อมระบบ In-Memory / LocalStorage Fallback ในตัว เพื่อรองรับการนำเสนอและการทำงานแบบ Offline

### จุดเด่นเชิงวิศวกรรม
* **Full-Stack Architecture:** พัฒนาด้วย React 19 + TypeScript + Vite + Tailwind CSS ในฝั่ง Client และ Node.js + Express + `oracledb` ในฝั่ง Server
* **Dynamic RBAC (Role-Based Access Control):** ควบคุมสิทธิ์ระดับหน้าจอ (Screen-level Permission) สามารถแก้ไขสิทธิ์อนุญาตเข้าถึงหน้าจอของแต่ละตำแหน่งได้แบบไดนามิกผ่านหน้าจัดการของแอดมินโดยไม่ต้องแก้โค้ด
* **Synchronized Bus Schedule:** ตารางรอบเดินรถประจำวัน (17 รอบต่อวัน 3 สาย) ซิงค์ข้อมูลตรงกัน 100% ทั้งในมุมมองผู้โดยสารและมุมมองพนักงานขับรถ
* **Smart Operation & Check-in Safety Lock:** ล็อคระบบการ Check-in ตั๋วโดยสารอัตโนมัติ หากพนักงานขับรถยังไม่ได้กดปุ่ม "เริ่มออกเดินทาง (Start Trip)" เพื่อป้องกันการสแกนตั๋วผิดรอบหรือล่วงหน้า
* **Digital QR Boarding Ticket:** ออกตั๋วพร้อม QR Code ดิจิทัล รองรับการสแกนผ่านกล้องจริงบนมือถือ/เว็บแคม หรือโหมดกล้องจำลอง (Simulation Mode)

---

## 📋 2. สรุป Requirement อาจารย์ & หน้าที่แต่ละโมดูล

| โมดูล / บทบาท | หน้าจอในระบบ | หน้าที่หลัก |
|---|---|---|
| **ผู้โดยสาร / นักศึกษา (User)** | `SCR04` (หน้าจองตั๋ว & ตั๋วของฉัน) | • ตรวจสอบตารางรอบรถประจำวัน (สาย 1, 2, 3)<br>• เลือกจุดขึ้นรถและจุดลงรถเพื่อตรวจสอบความถูกต้อง<br>• จองที่นั่งและรับตั๋วโดยสารดิจิทัลพร้อม QR Code<br>• ตรวจสอบสถานะการเดินทาง (รอเริ่มงาน / รถกำลังเดินทาง / เช็คอินแล้ว / เลยป้าย)<br>• ยกเลิกการจองตั๋วได้ก่อนรถเดินทาง |
| **พนักงานขับรถ (Driver)** | `SCR05` (แดชบอร์ดคนขับ) | • ตรวจสอบตารางงานเดินรถและรอบวิ่งประจำวันของทั้งระบบ<br>• สลับรับงานรอบรถ (Assign/Take Over Trip)<br>• ควบคุมสถานะรอบรถ (Start Trip ➔ Update Stops ➔ Complete Trip)<br>• สแกน QR Code ตรวจรับผู้โดยสารขึ้นรถ (มีระบบล็อคป้องกันหากยังไม่เริ่มงาน)<br>• ดูสรุปยอดผู้โดยสารจริง และผู้ไม่มาแสดงตัว (No-Show) หลังสิ้นสุดรอบวิ่ง |
| **ผู้ดูแลระบบ (Admin)** | `SCR01`, `SCR02`, `SCR03` | • จัดการสิทธิ์ Dynamic RBAC กำหนดการเข้าถึงหน้าจอของแต่ละตำแหน่ง<br>• จัดการข้อมูลพนักงาน (เพิ่ม/แก้ไข/เปลี่ยนตำแหน่ง/รีเซ็ตรหัสผ่าน)<br>• จัดการข้อมูลผู้ใช้งานนักศึกษาและบุคลากร<br>• ตรวจสอบ Log และสถิติการใช้งาน |
| **ระบบความปลอดภัย** | Login & Forgot Password | • เข้าสู่ระบบแยกประเภทพนักงาน (Employees) และผู้ใช้งานทั่วไป (App Users)<br>• รีเซ็ตรหัสผ่านผ่านอีเมลแบบปลอดภัย (Clean UI) |

---

## 🚀 3. ฟีเจอร์เด่นของระบบ (Core Features)

### 🔒 1) Smart Check-in Lock (ระบบล็อคการเช็คอินอัจฉริยะ)
* **เงื่อนไข:** ตั๋วโดยสารจะ**ไม่สามารถ Check-in ได้**หากรอบรถยังอยู่ในสถานะ `scheduled` (รอออกเดินทาง)
* **กลไกความปลอดภัย:** 
  - ที่หน้าคนขับ ปุ่มเช็คอินในรายชื่อผู้โดยสารและปุ่มสแกนตั๋วจะถูกปิดการทำงาน (Disabled) และแสดงป้าย *"รอเริ่มงาน (Check-in ไม่ได้)"*
  - โมดอลสแกน QR Code จะแสดงแถบแจ้งเตือนสีเหลืองเตือนคนขับว่าต้องกดปุ่ม "เริ่มออกเดินทาง (Start Trip)" ก่อน
  - ที่หน้าตั๋วของผู้โดยสาร จะแสดงสถานะตั๋วว่า *"รอเริ่มงาน (ยัง Check-in ไม่ได้)"* และเปลี่ยนเป็น *"รถเริ่มงานแล้ว • พร้อม Check-in"* เมื่อคนขับกดเริ่มเดินทาง

### ⏰ 2) Real-Time Synchronized Timetable (ตารางเดินรถตรงกันทั้งระบบ)
* ตารางเดินรถประจำวันมี 17 รอบมาตรฐาน ครอบคลุมทั้งวันนี้และพรุ่งนี้:
  - **สาย 1 (เชื่อมต่อสถานีรถไฟฟ้า):** 09:30, 11:00, 13:00, 15:00, 17:00 (รวม 5 รอบ)
  - **สาย 2 (หนองจอก - ตลาดมีนบุรี):** 08:30, 10:00, 12:30, 14:30, 16:30, 18:00 (รวม 6 รอบ)
  - **สาย 3 (เชื่อมต่อ Airport Link ลาดกระบัง):** 08:00, 10:30, 12:00, 14:00, 16:00, 17:30 (รวม 6 รอบ)
* หน้าคนขับมีแท็บสลับดู **"ทุกรอบเดินรถในระบบ"** ควบคู่กับ **"เฉพาะรอบที่มอบหมายให้ฉัน"** ทำให้ข้อมูลรอบรถสอดคล้องกับหน้าผู้โดยสารเสมอ

### 🛡️ 3) Dynamic RBAC Management
* ตาราง `screens` และ `permissions` เชื่อมโยงกับ `positions` ตาม ER Diagram
* แอดมินสามารถเปิด/ปิดสิทธิ์ดูหน้าจอ (View) หรือแก้ไข (Edit) ของแต่ละตำแหน่งได้แบบเรียลไทม์

### 📱 4) QR Code Scanner & Simulation
* ออกแบบ QR Code สำหรับตั๋วแต่ละใบแบบ Unique
* ฝั่งคนขับมีระบบสแกนเนอร์ที่รองรับกล้องจริง และมีแถบ Quick Test Simulation ให้คลิกทดสอบสแกนผู้โดยสารได้อย่างสะดวกรวดเร็วในการนำเสนอ

---

## 🏗️ 4. โครงสร้างสถาปัตยกรรมโปรเจกต์ (Project Architecture)

```text
mut-shuttle-bus/
├── client/                     # ส่วน Client Frontend สำหรับ Export ใช้งานแยกส่วน
│   ├── src/                    # ซอร์สโค้ด React + TypeScript
│   │   ├── components/         # คอมโพเนนต์ UI ทั้งหมด (Dashboard, Modals, Forms)
│   │   ├── data/               # Mock Database & Business Logic State Management
│   │   ├── services/           # REST API Client Service (เชื่อมต่อ Backend Server)
│   │   ├── utils/              # ตัวจัดการวันที่และเวลาภาษาไทย
│   │   ├── types.ts            # TypeScript Data Models ตาม ERD
│   │   └── App.tsx
│   ├── package.json            # กำหนด dependencies (@vitejs/plugin-react ^6.1.1, vite ^8.0.0)
│   └── vite.config.ts          # Vite Configuration รองรับ ESM import.meta.dirname
│
├── server/                     # ส่วน Backend Server เชื่อมต่อ Oracle Database
│   ├── db.js                   # โมดูลเชื่อมต่อ Oracle Database (node-oracledb)
│   ├── server.js               # Express REST API Endpoints (/api/auth, /api/trips, /api/positions, ฯลฯ)
│   ├── schema.sql              # สคริปต์ DDL/DML สร้าง 13 ตารางและข้อมูล Seed บน Oracle
│   ├── queries_and_reports.sql # ชุดคำสั่ง SQL รายงานสำหรับสอบนำเสนอ
│   ├── package.json            # Node.js Express Backend Dependencies
│   └── .env.example            # ไฟล์ตัวอย่างคอนฟิก Oracle DB Credentials
│
├── src/                        # ซอร์สโค้ดหลักของแอปพลิเคชัน
├── package.json                # Root Dependencies & Dev Scripts
└── README.md                   # คู่มือและเอกสารประกอบโปรเจกต์ฉบับสมบูรณ์
```

---

## 🗄️ 5. พจนานุกรมข้อมูลและโครงสร้างตาราง (Database Table Dictionary - 13 ตาราง)

ฐานข้อมูลของระบบถูกออกแบบตามหลักการ **Third Normal Form (3NF)** ใน **Oracle Database** (13 ตารางหลัก) โดยแบ่งออกเป็น 4 กลุ่มฟังก์ชันหลัก เพื่อลดความซ้ำซ้อนของข้อมูล (Data Redundancy) และรักษาความถูกต้องสมบูรณ์ของความสัมพันธ์ (Referential Integrity):

```text
[ departments ] ──< [ employees ] >── [ positions ] ──< [ permissions ] >── [ screens ]
                           │
                           └──< [ trips ] >── [ bus_routes ] ──< [ route_stops ] >── [ stops ]
                                  │   │
                  [ buses ] ──────┘   └──< [ booking_details ] >── [ bookings ] >── [ app_users ]
```

---

### กลุ่มที่ 1: กลุ่ม Master Data โครงสร้างองค์กรและผู้ใช้งาน (Organization & Users)
1. **`departments` (ฝ่าย/แผนกของมหาวิทยาลัย)**
   - `dept_id` (`VARCHAR2(30 CHAR)`, **PK**): รหัสแผนก เช่น `DEP01`, `DEP02`
   - `dept_name` (`VARCHAR2(300 CHAR)`, **NOT NULL**): ชื่อฝ่าย เช่น ฝ่ายเทคโนโลยีสารสนเทศ (IT), ฝ่ายบริการยานพาหนะ
   - *ประโยชน์ทาง Database:* แยกไม่ให้ชื่อแผนกซ้ำซ้อนในตารางพนักงานตามกฎ 3NF

2. **`positions` (ตำแหน่งงานและบทบาท)**
   - `pos_id` (`VARCHAR2(30 CHAR)`, **PK**): รหัสตำแหน่ง เช่น `POS01` (Admin), `POS02` (Driver), `POS03` (ผู้ช่วย)
   - `pos_name` (`VARCHAR2(300 CHAR)`, **NOT NULL**): ชื่อตำแหน่ง
   - `description` (`VARCHAR2(500 CHAR)`): คำอธิบายบทบาทและขอบเขตหน้าที่
   - `is_system` (`NUMBER(1)`): ระบุตำแหน่งหลักของระบบ (1 = ตำแหน่งระบบห้ามลบ, 0 = ตำแหน่งสร้างเพิ่มแบบ Dynamic)
   - *ประโยชน์ทาง Database:* เป็นแกนหลักที่ใช้ผูกกับตารางกำหนดสิทธิ์ Dynamic RBAC (รองรับ เพิ่ม/ลบ/แก้ไข/ค้นหา)

3. **`employees` (ข้อมูลเจ้าหน้าที่และพนักงานขับรถ)**
   - `emp_id` (`VARCHAR2(30 CHAR)`, **PK**): รหัสพนักงาน เช่น `EMP001`, `EMP002`
   - `emp_name` (`VARCHAR2(300 CHAR)`, **NOT NULL**): ชื่อ-นามสกุลพนักงาน
   - `tel` (`VARCHAR2(20 CHAR)` - ตัวเลข 10 หลักไม่มีขีด), `email` (`VARCHAR2(200 CHAR)`): ช่องทางติดต่อ
   - `username` (`VARCHAR2(100 CHAR)`, **UNIQUE, NOT NULL**): บัญชีผู้ใช้สำหรับล็อกอิน
   - `password_hash` (`VARCHAR2(100 CHAR)`, **NOT NULL**): รหัสผ่าน
   - `pos_id` (`VARCHAR2(30 CHAR)`, **FK ➔ positions**): ตำแหน่งงาน
   - `dept_id` (`VARCHAR2(30 CHAR)`, **FK ➔ departments**): แผนกที่สังกัด
   - `status` (`VARCHAR2(30 CHAR)`): สถานะการทำงาน (`active`, `resigned`)
   - `created_at` (`TIMESTAMP`): วันเวลาที่สร้างข้อมูล

4. **`app_users` (ข้อมูลผู้โดยสารทั่วไป: นักศึกษา อาจารย์ บุคลากร)**
   - `user_id` (`VARCHAR2(30 CHAR)`, **PK**): รหัสผู้ใช้งาน เช่น `user0001`
   - `full_name` (`VARCHAR2(300 CHAR)`, **NOT NULL**): ชื่อ-นามสกุลผู้โดยสาร
   - `username` (`VARCHAR2(100 CHAR)`, **UNIQUE, NOT NULL**): ชื่อผู้ใช้ล็อกอิน
   - `password_hash` (`VARCHAR2(100 CHAR)`, **NOT NULL**): รหัสผ่าน
   - `email` (`VARCHAR2(200 CHAR)`), `tel` (`VARCHAR2(20 CHAR)` - ตัวเลข 10 หลักไม่มีขีด): ข้อมูลติดต่อ
   - `created_at` (`TIMESTAMP`): วันเวลาที่ลงทะเบียน
   - *ประโยชน์ทาง Database:* แยก Entity ระหว่าง "เจ้าหน้าที่ผู้ให้บริการ (Employees)" กับ "ผู้ใช้บริการภายนอก (App Users)" ออกจากกันอย่างชัดเจน

---

### กลุ่มที่ 2: ระบบควบคุมสิทธิ์ระดับหน้าจอ (Dynamic RBAC Security)
5. **`screens` (หน้าจอและโมดูลต่างๆ ในระบบ)**
   - `screen_code` (`VARCHAR2(30 CHAR)`, **PK**): รหัสหน้าจอ `SCR01` ถึง `SCR06` (`SCR01` จัดการพนักงาน/ผู้ใช้, `SCR02` จัดการสิทธิ์ Dynamic RBAC, `SCR03` ข้อมูลหลักสายรถ/จุดจอด, `SCR04` ระบบจองรถรับส่ง, `SCR05` ระบบงานคนขับ, `SCR06` รายงานและสถิติ)
   - `screen_name` (`VARCHAR2(300 CHAR)`, **NOT NULL**): ชื่อหน้าจอภาษาไทย
   - `description` (`VARCHAR2(500 CHAR)`): รายละเอียดความสามารถของหน้าจอ
   - `category` (`VARCHAR2(100 CHAR)`): กลุ่มหน้าจอ (`master`, `passenger`, `operation`, `report`)

6. **`permissions` (ตารางกำหนดสิทธิ์ความสัมพันธ์ Many-to-Many)**
   - `pos_id` (`VARCHAR2(30 CHAR)`, **FK ➔ positions, Composite PK**)
   - `screen_code` (`VARCHAR2(30 CHAR)`, **FK ➔ screens, Composite PK**)
   - `can_view` (`NUMBER(1)`, ค่า 0 หรือ 1): สิทธิ์ในการมองเห็นหน้าจอ
   - `can_edit` (`NUMBER(1)`, ค่า 0 หรือ 1): สิทธิ์ในการเพิ่ม/ลบ/แก้ไขข้อมูลในหน้าจอนั้น
   - *คุณลักษณะพิเศษ:* มี Constraint `ON DELETE CASCADE` เพื่อลบสิทธิ์อัตโนมัติหากตำแหน่งหรือหน้าจอถูกลบ

---

### กลุ่มที่ 3: ระบบยานพาหนะและเส้นทางการเดินรถ (Fleet & Route Master)
7. **`buses` (ข้อมูลรถรับส่งของมหาวิทยาลัย)**
   - `bus_id` (`VARCHAR2(30 CHAR)`, **PK**): รหัสรถ เช่น `BUS01` - `BUS05`
   - `license_plate` (`VARCHAR2(100 CHAR)`, **NOT NULL**): ป้ายทะเบียนรถ เช่น `1มค-4567 กทม.`
   - `bus_type` (`VARCHAR2(200 CHAR)`): ประเภทรถ เช่น `รถตู้โดยสารปรับอากาศ` (9 ที่นั่ง), `รถมินิบัสไฟฟ้า (EV)` (20 ที่นั่ง), `รถตู้โดยสารปรับอากาศ VIP` (15 ที่นั่ง)
   - `capacity` (`NUMBER`): จำนวนที่นั่งผู้โดยสาร (`9`, `15`, หรือ `20`)
   - `status` (`VARCHAR2(30 CHAR)`): สถานะรถ (`active`, `maintenance`)

8. **`bus_routes` (สายการเดินรถ)**
   - `route_id` (`VARCHAR2(30 CHAR)`, **PK**): รหัสสาย `RT01`, `RT02`, `RT03`
   - `route_code` (`VARCHAR2(30 CHAR)`, **UNIQUE**): รหัสสายเดินรถ
   - `route_name` (`VARCHAR2(400 CHAR)`, **NOT NULL**): ชื่อสายการเดินรถ
   - `total_time_mins` (`NUMBER`): ระยะเวลาเดินทางรวมของสาย (นาที)
   - `status` (`VARCHAR2(30 CHAR)`): สถานะการเปิดให้บริการ (`active`, `inactive`)

9. **`stops` (จุดจอดรับส่งผู้โดยสาร)**
   - `stop_id` (`VARCHAR2(30 CHAR)`, **PK**): รหัสจุดจอด `STP01` - `STP06`
   - `stop_name` (`VARCHAR2(300 CHAR)`, **NOT NULL**): ชื่อจุดจอด เช่น ม.มหานคร (MUT), โลตัสหนองจอก, รพ.หนองจอก, Big C หนองจอก, สวนสาธารณะหนองจอก, ร้านส้มตำป้านาง
   - `location_desc` (`VARCHAR2(500 CHAR)`): คำอธิบายและจุดสังเกตสำคัญ

10. **`route_stops` (ลำดับจุดจอดในแต่ละสาย - Bridge Table)**
    - `rs_id` (`VARCHAR2(30 CHAR)`, **PK**): รหัสลำดับจุดจอดประจำสาย
    - `route_id` (`VARCHAR2(30 CHAR)`, **FK ➔ bus_routes**)
    - `stop_id` (`VARCHAR2(30 CHAR)`, **FK ➔ stops**)
    - `sequence_order` (`NUMBER`, **NOT NULL**): ลำดับจุดจอดในสาย (1, 2, 3, ...)
    - `time_from_prev` (`NUMBER`): ระยะเวลาเดินทางจากจุดจอดก่อนหน้า (นาที)
    - `status` (`VARCHAR2(30 CHAR)`): สถานะจุดจอดในสาย

---

### กลุ่มที่ 4: การเดินรถประจำวันและการจองตั๋ว (Operation & Booking Transactions)
11. **`trips` (ตารางรอบการเดินรถประจำวัน)**
    - `trip_id` (`VARCHAR2(30 CHAR)`, **PK**): รหัสรอบเดินรถ `TRP001` - `TRP034`
    - `route_id` (`VARCHAR2(30 CHAR)`, **FK ➔ bus_routes**): สายรถที่ให้บริการ
    - `bus_id` (`VARCHAR2(30 CHAR)`, **FK ➔ buses**): รถคันที่ใช้
    - `driver_emp_id` (`VARCHAR2(30 CHAR)`, **FK ➔ employees**): พนักงานขับรถประจำรอบ
    - `service_date` (`VARCHAR2(20 CHAR)`, **NOT NULL**): วันที่ให้บริการแบบ Real-time (`YYYY-MM-DD`)
    - `departure_time` (`VARCHAR2(20 CHAR)`, **NOT NULL**): เวลาออกเดินทาง เช่น `08:00`, `09:30`
    - `total_capacity` (`NUMBER`): จำนวนที่นั่งทั้งหมดตามความจุรถจริง
    - `remaining_seats` (`NUMBER`): จำนวนที่นั่งคงเหลือว่างแบบเรียลไทม์
    - `trip_status` (`VARCHAR2(30 CHAR)`): สถานะรอบรถ (`scheduled`, `in_progress`, `completed`, `cancelled`)
    - `current_stop_id` (`VARCHAR2(30 CHAR)`, **FK ➔ stops**), `current_stop_sequence` (`NUMBER`): พิกัดป้ายรถปัจจุบัน
    - `completed_at` (`TIMESTAMP`), `created_at` (`TIMESTAMP`)

12. **`bookings` (ตารางหัวบิลการจอง)**
    - `booking_id` (`VARCHAR2(50 CHAR)`, **PK**): รหัสหัวบิลการจอง
    - `booking_code` (`VARCHAR2(50 CHAR)`, **UNIQUE, NOT NULL**): รหัสอ้างอิงใบจอง (เช่น `MUT-BKG-XXXXXX`)
    - `user_id` (`VARCHAR2(30 CHAR)`, **NOT NULL**): รหัสผู้จอง (รองรับทั้งผู้โดยสาร `app_users` และพนักงานที่ได้สิทธิ์ `SCR04`)
    - `created_at` (`TIMESTAMP`): วันเวลาที่สร้างรายการจอง

13. **`booking_details` (ตารางรายละเอียดตั๋วโดยสารและการต่อรถ Multi-Leg)**
    - `detail_id` (`VARCHAR2(50 CHAR)`, **PK**): รหัสตั๋วโดยสารรายเที่ยว
    - `booking_id` (`VARCHAR2(50 CHAR)`, **FK ➔ bookings ON DELETE CASCADE**): เชื่อมกับหัวบิล
    - `trip_id` (`VARCHAR2(30 CHAR)`, **FK ➔ trips**): รอบรถที่จอง
    - `boarding_stop_id`, `dropoff_stop_id` (`VARCHAR2(30 CHAR)`, **FK ➔ stops**): จุดจอดขึ้นรถและจุดจอดลงรถ
    - `seats_count` (`NUMBER`, `1-4`): จำนวนที่นั่งที่จอง
    - `status` (`VARCHAR2(30 CHAR)`): สถานะตั๋ว (`confirmed`, `checked_in`, `cancelled`)
    - `qr_code` (`VARCHAR2(120 CHAR)`, **UNIQUE**): รหัสสำหรับสร้าง QR Code สแกนขึ้นรถ
    - `is_bus_passed` (`NUMBER(1)`), `is_connecting` (`NUMBER(1)`), `leg_index`, `total_legs`, `transfer_stop_id`, `connected_detail_id`, `journey_id`

---

## 🔑 7. บัญชีผู้ใช้งานสำหรับทดสอบระบบ (Default Seed Accounts)

| บทบาท (Role) | ชื่อผู้ใช้ (Username) | รหัสผ่าน (Password) | สิทธิ์และตำแหน่งในระบบ | หน้าจอที่เข้าถึงได้ |
|---|---|---|---|---|
| **ผู้ดูแลระบบ (Admin)** | `admin` | `password123` | ผู้ดูแลระบบ (`POS01`) | ทุกหน้าจอ (`SCR01` - `SCR06`) |
| **พนักงานขับรถ (Driver 1)** | `driver.wichai` | `password123` | พนักงานขับรถ (`POS02`) | หน้าแดชบอร์ดคนขับ & ตรวจตั๋ว (`SCR05`) |
| **พนักงานขับรถ (Driver 2)** | `driver.somkiat` | `password123` | พนักงานขับรถ (`POS02`) | หน้าแดชบอร์ดคนขับ & ตรวจตั๋ว (`SCR05`) |
| **ผู้ช่วยเดินรถ (Assistant)** | `assist.naphat` | `password123` | ผู้ช่วย (`POS03`) | หน้าจอตามสิทธิ์ Dynamic RBAC |
| **นักศึกษา / ผู้โดยสาร (User)** | `student.mut` | `password123` | ผู้ใช้งานทั่วไป (`app_users`) | จองตั๋วและดูตั๋วขึ้นรถ (`SCR04`) |

> 💡 **เคล็ดลับการนำเสนอ:** ในหน้าเข้าสู่ระบบ สามารถคลิกที่ปุ่มลัด **"ผู้ดูแลระบบ"**, **"พนักงานขับรถ"**, หรือ **"ผู้โดยสาร"** เพื่อล็อกอินทดสอบได้ทันที

---

## 💻 8. คู่มือการติดตั้งและเริ่มใช้งาน (Getting Started Guide)

### ความต้องการของระบบ (Prerequisites)
- **Node.js**: เวอร์ชัน 18.x หรือใหม่กว่า (แนะนำ Node.js 20 หรือ 22)
- **Web Browser**: Google Chrome, Microsoft Edge, หรือ Safari

---

### ขั้นตอนที่ 1: รันส่วน Client (Frontend)

1. เปิด Terminal / PowerShell เข้าสู่โฟลเดอร์ `client` (หรือโฟลเดอร์หลักของโปรเจกต์):
   ```bash
   cd client
   ```

2. ติดตั้งแพ็กเกจ Dependencies:
   ```bash
   npm i
   ```
   *(หมายเหตุ: หากพบคำเตือนเรื่อง Peer Dependency ในเครื่องของคุณ สามารถรัน `npm i --legacy-peer-deps` ได้)*

3. เริ่มต้นรันเซิร์ฟเวอร์สำหรับพัฒนา (Development Server):
   ```bash
   npm run dev
   ```

4. เปิดเว็บบราวเซอร์ไปที่:
   ```text
   http://localhost:3000/
   ```

---

### ขั้นตอนที่ 2: รันส่วน Server (Backend Express + Oracle Database) *(ไม่บังคับ)*

> 💡 **หมายเหตุ:** ระบบมีฐานข้อมูลจำลองและ LocalStorage ในตัว หากไม่ได้เปิด Server ระบบจะทำงานในโหมด Offline/Fallback อัตโนมัติ ทำให้สามารถทดสอบและนำเสนอได้ทันทีโดยไม่ต้องเปิด Oracle DB

หากต้องการเชื่อมต่อกับ Oracle Database จริง:
1. เปิด Terminal แยกอีกหน้าต่างหนึ่ง แล้วเข้าสู่โฟลเดอร์ `server`:
   ```bash
   cd server
   ```
2. ติดตั้ง Dependencies:
   ```bash
   npm i
   ```
3. *(ทางเลือก)* หากต้องการเปลี่ยนบัญชีเชื่อมต่อ Oracle สามารถสร้างไฟล์ `.env` จาก `.env.example` (ระบบอ่านค่าเริ่มต้นจาก `.env.example` ให้อัตโนมัติอยู่แล้ว):
   ```bash
   cp .env.example .env
   ```
   ```env
   DB_USER=DBT69071
   DB_PASSWORD=57782
   DB_HOST=203.209.54.16
   DB_PORT=1521
   DB_SERVICE=database1
   PORT=5000
   ```
5. รันเซิร์ฟเวอร์ Express:
   ```bash
   node server.js
   ```

---

## 🗄️ 9. การเชื่อมต่อ Oracle Database & สคริปต์ SQL

1. เปิดโปรแกรม **Oracle SQL Developer**
2. เชื่อมต่อไปยัง Database ของคุณด้วย User ที่ตั้งไว้ใน `.env`
3. เปิดไฟล์สคริปต์ SQL: `server/schema.sql`
4. รันสคริปต์ทั้งหมด (กด `F5` ใน SQL Developer) เพื่อ:
   - ทำการ Drop Table เดิมหากมีอยู่
   - สร้างตารางครบทั้ง 13 ตารางตามโครงสร้าง Schema
   - นำเข้าข้อมูลเริ่มต้น (Seed Data: พนักงาน, ผู้ใช้เบอร์โทรไม่มีขีด, สายรถ, รอบรถวันที่ Real-time `SYSDATE`, สิทธิ์ RBAC)
5. ตรวจสอบข้อมูลในตารางด้วยคำสั่ง:
   ```sql
   SELECT * FROM trips WHERE service_date = TO_CHAR(SYSDATE, 'YYYY-MM-DD');
   SELECT * FROM permissions;
   ```

---

## 🎤 10. แนวทางการนำเสนอและตอบคำถามอาจารย์ (Presentation & Defense Guide)

### คำถามที่พบบ่อย (FAQ & Defense Points)

1. **ถาม: ระบบป้องกันการสแกนตั๋วซ้ำ หรือสแกนตั๋วผิดรอบได้อย่างไร?**
   - **ตอบ:** ฟังก์ชัน `checkInPassengerByQr` มีการตรวจสอบเงื่อนไขความถูกต้อง 4 ขั้นตอน:
     1. ตรวจสอบว่า `qr_code` หรือรหัสตั๋วตรงกับในระบบหรือไม่
     2. ตรวจสอบว่าตั๋วใบนี้เป็นของรอบรถที่กำลังเปิดวิ่งอยู่หรือไม่ (`targetTripId`)
     3. ตรวจสอบว่ารอบรถเริ่มต้นเดินทางแล้วหรือไม่ (`trip.status === 'in_progress'`) หากยังไม่เริ่มจะไม่ยอมให้เช็คอิน
     4. ตรวจสอบว่าผู้โดยสารถูกเช็คอินไปแล้ว หรือรถวิ่งเลยป้ายขึ้นรถไปแล้วหรือไม่ (`is_bus_passed`)

2. **ถาม: ทำไมถึงออกแบบให้มีตาราง `permissions` และ `screens` แยกออกมาจากตาราง `positions`?**
   - **ตอบ:** เป็นไปตามหลักการ **Dynamic RBAC (Role-Based Access Control)** และการออกแบบฐานข้อมูลในระดับ **3NF** เพื่อไม่ให้มีการฮาร์ดโค้ดสิทธิ์ไว้ในโปรแกรม ทำให้ผู้ดูแลระบบสามารถสร้างตำแหน่งใหม่ และกำหนดสิทธิ์การดูหรือแก้ไขในแต่ละหน้าจอได้ยืดหยุ่นผ่านฐานข้อมูล

3. **ถาม: สถาปัตยกรรมระบบเป็นแบบใด และแก้ปัญหาข้อจำกัดทางเทคนิคอย่างไร?**
   - **ตอบ:** ระบบเป็น **Client-Server Architecture** โดยมี REST API เป็นตัวกลางเชื่อมต่อกับ Oracle Database และมีระบบ Fallback Local State Synchronization ทำให้ระบบมีความทนทานสูง (High Availability) สามารถเปิดใช้งานและแสดงผลได้ต่อเนื่องแม้เครือข่ายออฟไลน์

---

## 🎨 11. คู่มือการแก้โค้ดเปลี่ยนสีธีมระบบ (Live Code Presentation Guide)

> 💡 **สถานการณ์ในการสอบโปรเจกต์:** หากอาจารย์สั่งว่า:
> *"ถ้าต้องการเปลี่ยนสีธีมของเว็บเป็นสีอื่น (เช่น สีส้มประจำมหาวิทยาลัยมหานคร, สีเขียว, หรือสีแดง) ทำอย่างไร ลองแก้ในโค้ดให้ดูหน่อย"*
> คุณสามารถเลือกวิธีสาธิตต่อหน้าอาจารย์ได้ 2 รูปแบบตามโจทย์ที่อาจารย์สั่ง:

---

### ⚡ วิธีที่ 1: ใช้คำสั่งลัดใน VS Code เปลี่ยนสีทั้งระบบใน 3 วินาที (Global Search & Replace)
วิธีนี้เหมาะที่สุดเมื่ออาจารย์บอกว่า *"ลองเปลี่ยนสีทั้งระบบให้ดูหน่อย"*:
1. เปิดโฟลเดอร์โปรเจกต์ใน **VS Code**
2. กดคีย์ลัด **`Ctrl + Shift + H`** (หรือ `Cmd + Shift + H` บน Mac) เพื่อเปิดหน้าต่างค้นหาและแทนที่ทั่วทั้งโปรเจกต์
3. **ตัวอย่าง: เปลี่ยนจากสีน้ำเงิน (`blue`) เป็นสีส้มมหานคร (`orange` หรือ `amber`):**
   - ช่องค้นหา (Search): `blue-600`
   - ช่องแทนที่ (Replace): `orange-600`
   - กดปุ่ม **Replace All** (หรือกด `Ctrl + Alt + Enter`)
   - ช่องค้นหา: `blue-500` ➔ แทนที่: `orange-500`
   - ช่องค้นหา: `blue-700` ➔ แทนที่: `orange-700`
   - ช่องค้นหา: `blue-50` ➔ แทนที่: `orange-50`
   - ช่องค้นหา: `indigo-600` ➔ แทนที่: `amber-600`
4. กดคีย์ลัด **`Ctrl + K, S`** (Save All Files)
5. สลับกลับไปที่หน้าเว็บเบราว์เซอร์ (`http://localhost:3000/`) หน้าจอทั้งหมดจะกลายเป็นสีส้มทันที

---

### 🎯 วิธีที่ 2: ชี้จุดแก้โค้ดเฉพาะจุดสำคัญ (Component-Level Customization)
หากอาจารย์ต้องการให้แก้เฉพาะจุดใดจุดหนึ่ง เช่น แถบหัวเว็บ, หน้าล็อกอิน, หรือปุ่มจองตั๋ว:

#### 1) เปลี่ยนสีแถบหัวเว็บและโลโก้ (`src/components/Header.tsx`)
- เปิดไฟล์ `src/components/Header.tsx` ดูที่บรรทัดประมาณ 29:
  ```tsx
  // โค้ดเดิม (สีน้ำเงิน-คราม):
  <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-blue-700 via-indigo-600 to-blue-500 ...">

  // เปลี่ยนเป็นสีส้มมหานคร (MUT Orange):
  <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-orange-600 via-amber-500 to-orange-500 ...">

  // หรือเปลี่ยนเป็นสีเขียว (Eco Green):
  <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-emerald-500 ...">
  ```

#### 2) เปลี่ยนสีปุ่มในหน้าเข้าสู่ระบบ (`src/components/LoginForm.tsx`)
- เปิดไฟล์ `src/components/LoginForm.tsx` ดูที่อ็อบเจกต์ `roleConfig` (บรรทัดประมาณ 105):
  ```tsx
  user: {
    title: 'ผู้ใช้งานทั่วไป',
    color: 'orange', // เปลี่ยนจาก 'blue' เป็น 'orange'
    btnBg: 'bg-orange-600 hover:bg-orange-700 text-white shadow-orange-500/25',
    activeTab: 'bg-orange-600 text-white shadow-sm',
    borderAccent: 'border-orange-500 ring-orange-500/20',
  }
  ```

#### 3) เปลี่ยนสีปุ่ม "จองที่นั่ง" ของผู้โดยสาร (`src/components/UserDashboard.tsx`)
- ค้นหาคำว่า `"จองที่นั่ง"` หรือคลาสปุ่มจองตั๋ว:
  ```tsx
  // จากเดิม:
  className="... bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20 ..."

  // เปลี่ยนเป็น:
  className="... bg-orange-600 hover:bg-orange-700 text-white shadow-orange-500/20 ..."
  ```

---

### 🎨 ตารางเทียบสีมาตรฐานของ Tailwind CSS (Tailwind Color Reference Table)

| โทนสี | รหัสคลาส Tailwind | ความหมาย/บริบทที่เหมาะสม | โทน Gradient ที่แนะนำ |
|---|---|---|---|
| **น้ำเงินมหานคร (Classic)** | `blue-600`, `blue-700` | ความน่าเชื่อถือ, มหาวิทยาลัย, ทางการ | `from-blue-700 via-indigo-600 to-blue-500` |
| **ส้มมหานคร (MUT Brand)** | `orange-600`, `amber-500` | สีประจำ ม.มหานคร, พลังงาน, สดใส | `from-orange-600 via-amber-600 to-orange-500` |
| **เขียวมรกต (Eco Transport)** | `emerald-600`, `teal-600` | ขนส่งสาธารณะอนุรักษ์สิ่งแวดล้อม | `from-emerald-700 via-teal-600 to-emerald-500` |
| **ม่วงรอยัล (Modern Violet)**| `purple-600`, `indigo-600`| ระบบอัจฉริยะ, ความคิดสร้างสรรค์ | `from-purple-700 via-indigo-600 to-purple-500` |
| **แดงทับทิม (Ruby Red)** | `rose-600`, `red-600` | โดดเด่น ชัดเจน ตื่นตัว | `from-rose-700 via-red-600 to-rose-500` |

---
**มหาวิทยาลัยเทคโนโลยีมหานคร (MUT) | ภาควิชาวิศวกรรมคอมพิวเตอร์และเทคโนโลยีสารสนเทศ**


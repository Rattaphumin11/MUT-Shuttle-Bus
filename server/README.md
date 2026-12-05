# MUT Shuttle Bus System - Oracle Database Setup Guide
(สำหรับนำไปใช้กับ Oracle SQL Developer และ Node.js Server)

โปรเจกต์นี้ได้รับการจัดโครงสร้างตามสถาปัตยกรรม **Client-Server Architecture** ตรงตามรูปตัวอย่าง:

```text
mut-shuttle-oracle/
├── server/                     # ส่วน Backend Server
│   ├── db.ts                   # โมดูลเชื่อมต่อ Oracle Database (oracledb)
│   ├── server.ts               # REST API Express (พอร์ต 3000 หรือ 5000)
│   └── .env.example            # ตั้งค่า USER, PASSWORD, CONNECT_STRING ของ Oracle
│
├── src/                        # ส่วน Frontend Client (React)
│   ├── services/
│   │   └── api.ts              # ฟังก์ชันเรียกใช้ REST API จาก Client สู่ Server
│   ├── components/             # คอมโพเนนต์ UI (Login, Dashboard, RoleManager ฯลฯ)
│   ├── App.tsx
│   └── types.ts
│
├── package.json
└── README.md
```

---

## 1. วิธีติดตั้งและเปิดฐานข้อมูลใน Oracle SQL Developer

1. เปิด **Oracle SQL Developer**
2. คลิกปุ่ม **+** เพื่อสร้าง New Connection:
   - **Name:** `MUT_SHUTTLE_DB`
   - **Username:** `SYSTEM` (หรือ user ที่สร้างไว้)
   - **Password:** รหัสผ่านที่คุณตั้งไว้
   - **Hostname:** `localhost`
   - **Port:** `1521`
   - **SID:** `xe` (หรือ Service Name เช่น `xepdb1`)
3. กด **Connect**
4. เปิด **SQL Worksheet** (กด `Alt + F10`)
5. นำคำสั่งจากไฟล์สคริปต์ SQL ที่ระบุด้านล่างไปวาง แล้วกด **F5 (Run Script)**

---

## 2. ตารางในระบบ (Schema Summary)

- **`rbac_permissions`**: สิทธิ์การเข้าถึงเมนูต่างๆ ของแต่ละบทบาท (admin, driver, user)
- **`app_users`**: ข้อมูลผู้ใช้บริการ (นักศึกษา / อาจารย์)
- **`employees`**: ข้อมูลพนักงาน (ผู้ดูแลระบบ / คนขับรถ / ทะเบียนรถ)
- **`bus_routes`**: เส้นทางเดินรถ (สาย A มีนบุรี, สาย B ลาดกระบัง, สาย C หอนอก)
- **`trips`**: ตารางรอบรถวิ่งประจำวัน เวลาออก และคนขับประจำรอบ
- **`bookings`**: ข้อมูลการจองตั๋ว ที่นั่ง และสถานะการขึ้นรถ (Boarded / No-Show)

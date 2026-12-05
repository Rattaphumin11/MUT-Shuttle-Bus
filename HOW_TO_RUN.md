# โครงสร้างแบบ 2 โฟลเดอร์เด็ดขาด (Client & Server)

ตรงตามแบบที่คุณต้องการอย่างสมบูรณ์:

```text
mut-shuttle-bus/
├── 📁 client/                <--- 1. โฟลเดอร์ CLIENT (Frontend)
│   ├── 📁 src/
│   │   ├── 📁 services/api.ts
│   │   ├── 📁 components/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
│
├── 📁 server/                <--- 2. โฟลเดอร์ SERVER (Backend + Oracle DB)
│   ├── db.js                 # เชื่อมต่อ Oracle Database
│   ├── server.js             # REST API Express (Port 5000)
│   ├── schema.sql            # สคริปต์สร้าง 13 ตาราง + Seed Data บน Oracle DB
│   ├── queries_and_reports.sql # ชุดคำสั่ง SQL รายงานสำหรับสอบนำเสนอ
│   ├── package.json          # Dependencies ฝั่ง Server
│   ├── .env.example          # ตัวอย่างคอนฟิก Oracle DB (คัดลอกเป็น .env)
│   └── README.md
```

---

## ขั้นตอนที่ 0: เตรียมฐานข้อมูล Oracle (ก่อนเปิดรันครั้งแรก หรือก่อนส่งงานอาจารย์)
1. เปิดโปรแกรม **Oracle SQL Developer** แล้วรันสคริปต์ `server/schema.sql` ทั้งไฟล์ (กด `F5`) เพื่อสร้างตารางทั้ง 13 ตารางพร้อมข้อมูลเริ่มต้นและวันที่รอบรถแบบ Real-time (`SYSDATE`)
2. *(ทางเลือก)* หากต้องการเปลี่ยนบัญชีฐานข้อมูลจากค่าเริ่มต้น (`DBT69071@203.209.54.16:1521/database1`) ให้คัดลอก `server/.env.example` เป็น `server/.env` แล้วแก้ค่า `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_SERVICE`

---

## วิธีเปิดรัน 2 Terminal ใน VS Code

### Terminal ที่ 1 (ฝั่ง Server):
```bash
cd server
npm install
node server.js
```
*Server จะรันที่: `http://localhost:5000`*

### Terminal ที่ 2 (ฝั่ง Client):
```bash
cd client
npm install
npm run dev
```
*Client หน้าเว็บจะเปิดที่: `http://localhost:3000`*


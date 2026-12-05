# MUT Shuttle Bus System - Client Application

ส่วน Frontend ของระบบบริหารจัดการและจองรถรับส่ง มหาวิทยาลัยเทคโนโลยีมหานคร (MUT)

## วิธีเริ่มใช้งาน (Getting Started)

1. ติดตั้ง Dependencies:
   ```bash
   npm i
   ```
   *(หรือ `npm i --legacy-peer-deps` หากติดปัญหา Peer Dependencies)*

2. เริ่มต้นรันเซิร์ฟเวอร์พัฒนา:
   ```bash
   npm run dev
   ```

3. เปิดเบราว์เซอร์ไปที่:
   ```text
   http://localhost:3000/
   ```

## บัญชีทดสอบระบบ (Default Test Accounts)
- **ผู้ดูแลระบบ (Admin):** Username: `admin` | Password: `password123`
- **พนักงานขับรถ (Driver):** Username: `driver.wichai` | Password: `password123`
- **นักศึกษา / ผู้โดยสาร (User):** Username: `student.mut` | Password: `password123`

---

## 🎨 คู่มือกรณีอาจารย์สั่งแก้โค้ดเปลี่ยนสีธีมระบบ (Live Presentation Guide)

1. **ใช้ VS Code Replace All (แก้ทั้งระบบใน 3 วินาที):**
   - กด `Ctrl + Shift + H`
   - ค้นหา: `blue-600` ➔ แทนที่ด้วย: `orange-600` (หรือ `emerald-600`)
   - ค้นหา: `blue-500` ➔ แทนที่ด้วย: `orange-500`
   - ค้นหา: `blue-700` ➔ แทนที่ด้วย: `orange-700`
   - ค้นหา: `blue-50` ➔ แทนที่ด้วย: `orange-50`
   - กด Replace All และ Save All (`Ctrl + K, S`)

2. **จุดแก้สำคัญเฉพาะไฟล์:**
   - หัวเว็บและโลโก้: `src/components/Header.tsx` (บรรทัด ~29)
   - หน้า Login: `src/components/LoginForm.tsx` (`roleConfig`)
   - ปุ่มจองตั๋ว: `src/components/UserDashboard.tsx`

ดูเอกสารฉบับเต็มและรายละเอียดโครงสร้างฐานข้อมูล Oracle 3NF ทั้ง 12 ตารางเพิ่มเติมได้ที่ไฟล์ `../README.md`

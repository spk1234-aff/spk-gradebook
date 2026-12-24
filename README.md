# Sir'Earth Class (เดิม สมุดคะแนนออนไลน์)

หน้าเว็บ (GitHub Pages) ของระบบสมุดคะแนน — หน้าจอและข้อมูลมาจาก Google Apps Script (ข้อมูลเก็บใน Google Sheets/Drive)

- นักเรียน: https://spk1234-aff.github.io/spk-gradebook/
- ครู: https://spk1234-aff.github.io/spk-gradebook/admin.html

พัฒนาโดย นายศาสตราวุฒิ อาชนะชัย ครูกลุ่มสาระการเรียนรู้คณิตศาสตร์

## โครงสร้าง (ตั้งแต่ 24 ธ.ค. 2569)

- `index.html` / `admin.html` → `api-gh.js` + `loader-gh.js` → โหลดหน้าจอและโค้ดระบบจาก `app/`
- `app/` สร้างอัตโนมัติด้วย `build.py` ใน repo `sirearth-src` อย่าแก้ไฟล์ในนี้โดยตรง
- `api.js`, `loader.js` = ชุดเดิมที่โหลดจาก Apps Script เก็บไว้เป็นตัวสำรอง
- `*-test.html` = หน้าทดสอบ

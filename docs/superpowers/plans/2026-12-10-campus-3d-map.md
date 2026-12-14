# แผนที่ 3D วิทยาลัยเทคนิคสุรนารี — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เว็บหน้าเดียวแสดงวิทยาลัยเป็น 3D ตามผังจริง ดูจากมุมสูงแล้วลงไปเดินมุมมองบุคคลที่หนึ่งได้

**Architecture:** ข้อมูลผังอยู่ในตารางเดียว (`src/data/campus.js`) เป็นพิกเซลของภาพอ้างอิง แปลงเป็นเมตรด้วย `geo.js` ตัวสร้างโลก (`world.js`) และระบบชน (`collision.js`) อ่านจากตารางเดียวกัน จึงไม่มีทางที่ภาพกับการชนจะไม่ตรงกัน esbuild มัดรวมทุกอย่างแล้ว `scripts/build.mjs` ฝังลงใน `index.html` ไฟล์เดียว เพื่อให้เปิดผ่าน `file://` ได้ (แก้ไขระหว่างทำ: เดิมแยกเป็น `dist/app.js`)

**Tech Stack:** three.js 0.187, esbuild 0.28, node:test (Node 26), ไม่มี asset ภายนอก

**Spec:** `docs/superpowers/specs/2026-12-10-campus-3d-map-design.md`

**Execution:** ผู้ก่อตั้งสั่ง "เริ่มสร้าง" หลังตรวจสเปก จึงทำแบบ Native ในเซสชันนี้ทันที

## Global Constraints

- เปิดด้วยการดับเบิลคลิก `index.html` ได้ ไม่ต้องมีเซิร์ฟเวอร์ ไม่ต้องต่อเน็ต
- ไม่มีไฟล์ภาพ/ฟอนต์ภายนอก พื้นผิวทั้งหมดวาดด้วย canvas ตอนรัน
- มาตราส่วน 1:1 · 0.288 ม./พิกเซล · จุดกำเนิดพิกเซล (1300, 1257.5) · +X ตะวันออก, +Z ใต้
- ป้ายอาคารเป็น "อาคาร N" + ชื่อกลาง ๆ ตามรูปทรง ห้ามใส่ชื่ออาคารจริงหรือแผนกที่ยังไม่ยืนยัน
- ปุ่มเดินอ่านจาก `event.code` (ไม่ใช่ `event.key`) เพื่อให้ใช้ได้ตอนคีย์บอร์ดเป็นภาษาไทย
- ไม่ commit / `git init` จนกว่าผู้ก่อตั้งสั่ง

## Review Focus

1. คีย์บอร์ดเป็นภาษาไทยตอนกด WASD → ต้องเดินได้ (ใช้ `event.code`)
2. เฟรมกระตุก (dt ใหญ่) ตอนวิ่งเข้าผนัง → ต้องไม่ทะลุ (จำกัด dt และแบ่งก้าวย่อย; มีเทสต์ใน `collision.test.js`)
3. คลิกลงเดินบนหลังคา/ในน้ำ → ต้องย้ายไปจุดว่างใกล้สุด (`nearestFree`; มีเทสต์)
4. pointer lock ถูกปฏิเสธ (browser pane, iframe) → ลากเมาส์เพื่อหันมองแทน
5. สลับแท็บแล้วกลับมาโดยปุ่มค้าง → ล้างสถานะปุ่มเมื่อ `blur`

---

## File Structure

| ไฟล์ | หน้าที่ |
|---|---|
| `package.json` | scripts: `build`, `dev`, `test` |
| `src/index.template.html` | โครงหน้า + CSS ของ HUD (ต้นฉบับ) |
| `scripts/build.mjs` | มัดรวมและฝังโค้ดลงใน template → `index.html` (ผลลัพธ์ ห้ามแก้ด้วยมือ) |
| `src/geo.js` | `M_PER_PX`, `ORIGIN_PX`, `pxToM(px,py)`, `rectPxToM(x0,y0,x1,y1)` |
| `src/data/campus.js` | `BOUNDS`, `BUILDINGS`, `ROADS`, `AREAS`, `TREES`, `SPAWN`, `openPosts(b)`, `COLLIDERS` |
| `src/collision.js` | `resolveMove(pos,delta,radius,world)`, `isBlocked(p,radius,world)`, `nearestFree(p,radius,world)` |
| `src/textures.js` | canvas textures: ผนัง/หน้าต่าง, ถนน, หญ้า, ธง, ป้ายประตู |
| `src/world.js` | `buildWorld()` → `THREE.Group` (พื้น ถนน อาคาร หลังคา ต้นไม้ น้ำ รั้ว ประตู เสาธง) |
| `src/controls.js` | `createControls({camera, dom, colliders, onMode})` → โหมด orbit/walk + การเลื่อนกล้อง |
| `src/hud.js` | แผนที่ย่อ, ป้ายอาคาร (DOM), ปุ่มสลับโหมด, แผงปุ่ม |
| `src/main.js` | ประกอบ, ลูป, `window.__campus` |
| `tests/geo.test.js`, `tests/collision.test.js`, `tests/data.test.js` | เทสต์ฟังก์ชันล้วนและความถูกต้องของข้อมูล |

## Interfaces (ชื่อและชนิดที่ทุกไฟล์ใช้ร่วมกัน)

```js
// geo.js
pxToM(px, py) -> {x, z}                       // เมตร
rectPxToM(x0, y0, x1, y1) -> {x0, z0, x1, z1, cx, cz, w, d}

// data/campus.js
BUILDINGS: [{ id, label, rect /*เมตร*/, height, floors, roof: 'gable'|'hip'|'arch'|'flat',
              ridge: 'x'|'z', roofColor, wallColor, style: 'class'|'shop'|'house'|'office'|'open',
              open: boolean, estimated: true }]
ROADS:     [{ pts: [{x,z}, ...], width, kind: 'asphalt'|'concrete' }]
AREAS:     { plaza, field, court, dirt: rect; lilyPond: rect; pond: {x, z, r}; flagpole: {x,z} }
TREES:     [{ x, z, h, r, tint }]              // กำหนดด้วย seed คงที่
SPAWN:     { x, z, yaw }
COLLIDERS: { bounds: {x0,z0,x1,z1}, boxes: [{x0,z0,x1,z1}], circles: [{x,z,r}] }

// collision.js
resolveMove({x,z}, {x,z}, radius, COLLIDERS) -> {x, z}
isBlocked({x,z}, radius, COLLIDERS) -> boolean
nearestFree({x,z}, radius, COLLIDERS) -> {x, z}

// main.js debug hook
window.__campus = { state(), setPlayer(x, z, yawDeg), setMode('walk'|'orbit'), setOrbit({az, polar, dist, x, z}) }
```

---

### Task 1: โครงโปรเจกต์ + `geo.js` + ตารางข้อมูล

**Files:** `package.json`, `src/geo.js`, `src/data/campus.js`, `tests/geo.test.js`, `tests/data.test.js`

- [ ] เขียนเทสต์ `geo`: `pxToM(1300,1257.5)` = (0,0); `rectPxToM(700,525,1900,1990)` กว้าง 345.6 ลึก 421.92 (±0.01)
- [ ] เขียนเทสต์ข้อมูล: id 1–26 ไม่ซ้ำ; ทุกอาคารอยู่ใน `BOUNDS`; อาคารทึบไม่ซ้อนทับกัน; `SPAWN` ไม่ถูกบล็อก; ไม่มีต้นไม้ในอาคารทึบ บนถนน หรือในน้ำ
- [ ] รันให้ล้ม (`npm test`) แล้วเขียน `geo.js` และ `campus.js` (พิกเซลจาก `reference/trace.json`) จนผ่าน

### Task 2: `collision.js`

**Files:** `src/collision.js`, `tests/collision.test.js`

- [ ] เทสต์: เดินตรงเข้ากล่อง → หยุดที่ระยะ `radius` จากผนัง; เดินเฉียง → ไถลตามผนัง; ก้าวใหญ่ 5 ม. → ไม่ทะลุกล่องหนา 10 ม.; ออกนอก `bounds` ไม่ได้; วงกลม (ต้นไม้/สระ) ดันออก; `nearestFree` บนจุดในกล่อง → ได้จุดที่ `isBlocked` เป็น false; เดินใต้โดม 9 (เปิดโล่ง) ผ่านได้
- [ ] รันให้ล้ม แล้วเขียนจนผ่าน (แบ่งก้าวย่อยไม่เกิน `radius/2` ต่อก้าว, ดันออก 3 รอบ, clamp ขอบเขต)

### Task 3: โลก 3D (`textures.js`, `world.js`) + `index.html` + `main.js` ขั้นต้น

- [ ] `npm i -D three@0.187 esbuild@0.28`; scripts `build`/`dev`
- [ ] สร้างพื้น ถนน พื้นที่ อาคาร+หลังคา 4 ชนิด ต้นไม้ (InstancedMesh) น้ำ รั้ว ประตู+ป้าย เสาธง ประตูฟุตบอล ท้องฟ้า แสง เงา
- [ ] ตรวจ: `npm run build` ผ่าน; เปิดในเบราว์เซอร์ มุมสูงตรงลง เทียบกับ `reference/campus-overlay.jpg`

### Task 4: กล้องสองโหมด (`controls.js`)

- [ ] orbit: ลากหมุน, ล้อซูม, คลิกพื้นเพื่อลงเดิน · walk: `event.code`, pointer lock + ลากแทน, Shift วิ่ง, F กลับ, ล้างปุ่มเมื่อ `blur` · การเลื่อนกล้อง 1.6 วินาที
- [ ] ตรวจด้วย `window.__campus`: ย้ายผู้เล่นไป 5 จุดตามสเปก ถ่ายภาพ และลองเดินชนผนัง

### Task 5: HUD (`hud.js`)

- [ ] แผนที่ย่อ (ชั้นคงที่วาดครั้งเดียว + ลูกศรผู้เล่น), ป้ายอาคารแบบ DOM, ปุ่มสลับโหมด, แผงปุ่ม, ข้อความเมื่อไม่มี WebGL
- [ ] ตรวจ: ป้ายครบ 26 หลัง, กด M ซ่อน/แสดงแผนที่ย่อ

### Task 6: ตรวจรวม

- [ ] `npm test` ผ่านทั้งหมด · `npm run build` ผ่าน · console ไม่มี error
- [ ] เปิด `index.html` ผ่าน `file://` (Zen headless บนโปรไฟล์ทิ้ง) แล้วได้ภาพ ไม่ใช่จอดำ
- [ ] เทียบภาพมุมสูงกับภาพอ้างอิงอีกครั้ง

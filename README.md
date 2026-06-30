# Mock PromptPay QR API

Mock server จำลอง Lion QR Payment API สำหรับใช้พัฒนาและทดสอบโดยไม่ต้องเชื่อมต่อ production

## เริ่มต้นใช้งาน

```bash
npm install
node index.js
# → Mock PromptPay QR API running on http://localhost:3000
```

OverridePromptPay ID ผ่าน env var (default: `0999999999`):

```bash
PROMPTPAY_ID=0812345678 node index.js
```

---

## API Endpoints

### 1. สร้าง QR Payment

```
POST /api/payments/qr
```

สร้าง PromptPay QR code (EMVCo standard) และบันทึก transaction ใหม่

**Request**

```json
{
	"AMOUNT": "99.00",
	"TERMINALID": "ZEABIX_TEST",
	"REFID1": "REF001",
	"REFID2": "",
	"REMARK": "TEST"
}
```

| Field        | Required | Description          |
| ------------ | -------- | -------------------- |
| `AMOUNT`     | ✅       | จำนวนเงิน (บาท)      |
| `TERMINALID` | ✅       | รหัสเครื่อง terminal |
| `REFID1`     | ❌       | Reference ID 1       |
| `REFID2`     | ❌       | Reference ID 2       |
| `REMARK`     | ❌       | หมายเหตุ             |

**Response — สำเร็จ**

```json
{
	"STATUS": "SUCCESS",
	"STATUSCODE": "0",
	"DESC": "123456789012345",
	"QRIMGBASE64": "<base64 PNG>",
	"SIGN": "MOCK_SIGN"
}
```

`DESC` คือ `TRXID` ที่ใช้อ้างอิงใน API เส้นอื่น

**Response — ผิดพลาด**

```json
{
	"STATUS": "ERROR",
	"STATUSCODE": "E001",
	"DESC": "Missing AMOUNT or TERMINALID"
}
```

| STATUSCODE | สาเหตุ                     |
| ---------- | -------------------------- |
| `E001`     | ขาด AMOUNT หรือ TERMINALID |
| `E002`     | สร้าง QR ไม่สำเร็จ         |

---

### 2. ตรวจสอบสถานะการชำระเงิน

```
POST /api/payments/check
```

**Request**

```json
{
	"TRXID": "123456789012345"
}
```

**Response — สำเร็จ**

```json
{
	"STATUS": "SUCCESS",
	"STATUSCODE": "0",
	"DESC": "123456789012345",
	"PAYMENTSTATUS": 0,
	"SIGN": "MOCK_SIGN"
}
```

| PAYMENTSTATUS | ความหมาย                                      |
| ------------- | --------------------------------------------- |
| `0`           | รอชำระเงิน (pending) หรือ QR หมดอายุ (3 นาที) |
| `1`           | ชำระเงินสำเร็จ                                |
| `2`           | ชำระเงินล้มเหลว                               |

**Response — ไม่พบ TRXID**

```json
{
	"STATUS": "ERROR",
	"STATUSCODE": "E003",
	"PAYMENTSTATUS": 0,
	"DESC": "Transaction not found"
}
```

---

### 3. อัปเดตสถานะการชำระเงิน _(mock-control)_

```
POST /api/payments/status
```

Endpoint นี้ไม่มีใน production — ใช้สำหรับจำลองผลการชำระเงินระหว่างทดสอบ

**Request**

```json
{
	"TRXID": "123456789012345",
	"PAYMENTSTATUS": 1
}
```

| PAYMENTSTATUS | ผล                      |
| ------------- | ----------------------- |
| `1`           | จำลองการชำระเงินสำเร็จ  |
| `2`           | จำลองการชำระเงินล้มเหลว |

**Response — สำเร็จ**

```json
{
	"STATUS": "SUCCESS",
	"DESC": "Payment marked as paid",
	"TRXID": "123456789012345",
	"PAYMENTSTATUS": 1
}
```

**Response — ผิดพลาด**

```json
{ "STATUS": "ERROR", "DESC": "Transaction not found", "TRXID": "..." }
{ "STATUS": "ERROR", "DESC": "PAYMENTSTATUS must be 1 (paid) or 2 (failed)" }
```

---

## ข้อจำกัดของ Mock

| ข้อจำกัด          | รายละเอียด                                    |
| ----------------- | --------------------------------------------- |
| In-memory storage | ข้อมูลหายเมื่อ restart server                 |
| จำกัด 20 records  | เมื่อเกิน 20 จะลบ 10 รายการแรกออก             |
| QR TTL 3 นาที     | หลังจากนั้น `PAYMENTSTATUS` จะคืนค่า `0` เสมอ |
| `SIGN` เป็น mock  | ไม่มีการ verify signature จริง                |

---

## Flow การทดสอบ (Postman)

Import `MockPromptPay.postman_collection.json` แล้วรันตามลำดับ:

```
1. Generate QR Payment     → ได้ TRXID
2. Check Status (Pending)  → PAYMENTSTATUS: 0
3. Update → Mark as Paid   → PAYMENTSTATUS: 1
4. Check Status (Paid)     → PAYMENTSTATUS: 1
5. Update → Mark as Failed → PAYMENTSTATUS: 2
6. Check Status (Failed)   → PAYMENTSTATUS: 2
```


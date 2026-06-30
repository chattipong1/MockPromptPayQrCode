const express = require("express");
const QRCode = require("qrcode");
const generatePayload = require("promptpay-qr");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const PROMPTPAY_ID = process.env.PROMPTPAY_ID || "0999999999";

// ponytail: in-memory only, drop first 10 when hitting 20-record cap
const payments = ["1782458843839ZE"];
const QR_TTL_MS = 3 * 60 * 1000;

function makeTrxId(terminalId) {
	return (Date.now() + terminalId + Math.floor(Math.random() * 9999)).toString().substring(0, 15);
}

app.post("/api/payments/qr", async (req, res) => {
	const { AMOUNT, TERMINALID, REFID1 = "", REFID2 = "", REMARK = "" } = req.body;

	if (!AMOUNT || !TERMINALID) {
		return res.json({ STATUS: "ERROR", STATUSCODE: "E001", DESC: "Missing AMOUNT or TERMINALID" });
	}

	const TRXID = makeTrxId(TERMINALID);

	let qrBase64;
	try {
		const payload = generatePayload(PROMPTPAY_ID, { amount: parseFloat(AMOUNT) });
		const dataUrl = await QRCode.toDataURL(payload);
		qrBase64 = dataUrl.replace("data:image/png;base64,", "");
	} catch {
		return res.json({ STATUS: "ERROR", STATUSCODE: "E002", DESC: "QR generation failed" });
	}

	if (payments.length >= 20) payments.splice(0, 10);

	payments.push({ TRXID, AMOUNT, TERMINALID, REFID1, REFID2, REMARK, PAYMENTSTATUS: 0, createdAt: Date.now() });

	res.json({ STATUS: "SUCCESS", STATUSCODE: 0, DESC: TRXID, QRIMGBASE64: qrBase64, QRCONTENT: qrBase64, SIGN: "MOCK_SIGN" });
});

app.post("/api/payments/check", (req, res) => {
	const { TRXID } = req.body;
	const p = payments.find((x) => x.TRXID === TRXID);

	if (!p) {
		return res.json({ PAYMENTSTATUS: 0, STATUS: "ERROR", STATUSCODE: "E003", DESC: "Transaction not found" });
	}

	const expired = Date.now() - p.createdAt > QR_TTL_MS;
	res.json({
		PAYMENTSTATUS: expired ? 0 : p.PAYMENTSTATUS,
		STATUS: "SUCCESS",
		STATUSCODE: 0,
		DESC: TRXID,
		SIGN: "MOCK_SIGN",
	});
});

// ponytail: mock-control endpoint — set status 1=paid, 2=failed
app.post("/api/payments/status", (req, res) => {
	const { TRXID, PAYMENTSTATUS } = req.body;
	const p = payments.find((x) => x.TRXID === TRXID);

	if (!p) return res.status(404).json({ STATUS: "ERROR", DESC: "Transaction not found", TRXID });

	if (![1, 2].includes(PAYMENTSTATUS)) {
		return res.status(400).json({ STATUS: "ERROR", DESC: "PAYMENTSTATUS must be 1 (paid) or 2 (failed)" });
	}

	p.PAYMENTSTATUS = PAYMENTSTATUS;
	const label = PAYMENTSTATUS === 1 ? "paid" : "failed";
	res.json({ STATUS: "SUCCESS", DESC: `Payment marked as ${label}`, TRXID, PAYMENTSTATUS });
});

app.listen(3003, () => console.log("Mock PromptPay QR API running on http://localhost:3003"));


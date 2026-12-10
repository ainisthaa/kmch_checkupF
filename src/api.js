// Thin fetch wrapper. Spec: specs/checkup_system.md (API table).
// DEMO identity: the mini app is not connected to LINE yet, so it makes up an id and keeps it in the
// browser. When LIFF is connected, replace getUid() with the LIFF ID token.

export function getUid() {
  try {
    let id = localStorage.getItem("kmch_demo_uid");
    if (!id) {
      id = "demo-" + (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
      localStorage.setItem("kmch_demo_uid", id);
    }
    return id;
  } catch {
    return (window.__kmchUid ||= "demo-" + Date.now() + Math.random().toString(16).slice(2));
  }
}

export function resetUid() {
  try { localStorage.removeItem("kmch_demo_uid"); } catch { /* ignore */ }
  window.__kmchUid = undefined;
}

const BASE = (import.meta.env.VITE_API_BASE || "/api").replace(/\/$/, "");

export async function api(path, { method = "GET", body, form, raw } = {}) {
  const headers = { "X-Line-User-Id": getUid() };
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  const res = await fetch(BASE + path, { method, headers, body: payload, credentials: BASE.startsWith("http") ? "include" : "same-origin" });
  if (!res.ok) {
    let detail = {};
    try { detail = (await res.json()).detail || {}; } catch { /* not json */ }
    const err = new Error(detail.message || "เกิดข้อผิดพลาด กรุณาลองใหม่");
    err.code = detail.code; err.status = res.status;
    throw err;
  }
  return raw ? res : res.json();
}

export async function imageUrl(path) {
  const res = await api(path, { raw: true });
  return URL.createObjectURL(await res.blob());
}

const TH_DAY = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
export const thDate = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("th-TH", TH_DAY);
export const thShort = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short" });
export const SESSION = { AM: "ช่วงเช้า", PM: "ช่วงบ่าย" };
export const STATUS = { pending_staff: "รอเจ้าหน้าที่ยืนยัน", confirmed: "ยืนยันแล้ว", canceled: "ยกเลิกแล้ว" };

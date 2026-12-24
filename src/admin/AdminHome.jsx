import React, { useCallback, useEffect, useState } from "react";
import { api, SESSION, STATUS, thShort } from "../api.js";
import "./adminhome.css";
import Ic from "./staffIcons.jsx";

// Staff home (dashboard) tab. UI only: every number is worked out here from the existing admin APIs
// (/admin/bookings, /admin/config); buttons reuse the existing actions or jump to the existing tabs.
// onGo(tab, { status, open }) switches tab in Admin.jsx.

const pad = (n) => String(n).padStart(2, "0");
const isoOf = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WEEK = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];
const PILL = {
  pending_staff: "รอเจ้าหน้าที่",
  confirmed: "ยืนยันแล้ว",
  canceled: "ยกเลิก",
};

export default function AdminHome({ username, onGo }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [all, medhis, config] = await Promise.all([
        api("/admin/bookings"),
        api("/admin/bookings?status=medhis_cancel"),
        api("/admin/config"),
      ]);
      setData({ all, medhis, config });
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function medhisDone(id) {
    setData((d) => ({ ...d, medhis: d.medhis.filter((r) => r.id !== id) })); // หายจากลิสต์ทันที
    try {
      await api(`/admin/bookings/${id}/medhis-canceled`, { method: "POST" });
    } catch (e) {
      setError(e.message);
    }
    load();
  }

  const now = new Date();
  const today = isoOf(now);
  const dateText = now
    .toLocaleDateString("th-TH", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .replace("พ.ศ. ", "");

  const v = data && derive(data, today, now);

  return (
    <div className="ah">
      <div className="ah-greet">
        <div>
          <p className="ah-date">{dateText}</p>
          <h1>สวัสดี, {username}</h1>
        </div>
        <div className="ah-greet-actions">
          <button className="ah-btn light" onClick={() => onGo("seats")}>
            <Ic name="seats" />
            ดูจำนวนรับจอง
          </button>
          <button
            className="ah-btn dark"
            onClick={() => onGo("bookings", { status: "" })}
          >
            ไปที่รายการจอง <Ic name="arrow" />
          </button>
        </div>
      </div>

      {error && (
        <div className="ah-alert" role="alert">
          {error}
        </div>
      )}

      <div className="ah-summary">
        <div className="ah-card lime">
          <div className="ah-card-top">
            <span className="ah-label">
              <span className="ah-ic">
                <Ic name="pending" />
              </span>
              รอเจ้าหน้าที่ยืนยัน
            </span>
            <span className="ah-badge">ต้องทำ</span>
          </div>
          <div className="ah-big">{v ? v.pending : "–"}</div>
          <button
            className="ah-btn white small"
            onClick={() => onGo("bookings", { status: "pending_staff" })}
          >
            <Ic name="view" size={16} />
            ตรวจรายการ
          </button>
        </div>
        <div className="ah-card">
          <div className="ah-card-top">
            <span className="ah-label">
              <span className="ah-ic">
                <Ic name="confirmed" />
              </span>
              ยืนยันแล้ววันนี้
            </span>
          </div>
          <div className="ah-big">{v ? v.confirmedToday : "–"}</div>
          <p className="ah-meta">
            {v ? `จากจำนวนรับจอง ${v.capacityToday}` : "กำลังโหลด…"}
          </p>
        </div>
        <div className="ah-card">
          <div className="ah-card-top">
            <span className="ah-label">
              <span className="ah-ic">
                <Ic name="canceled" />
              </span>
              ยกเลิก
            </span>
          </div>
          <div className="ah-big">{v ? v.canceledToday : "–"}</div>
          <p className="ah-meta">รายการวันนี้</p>
        </div>
        <div className="ah-card ink">
          <div className="ah-card-top">
            <span className="ah-label">
              <span className="ah-ic">
                <Ic name="medhis" />
              </span>
              งานยกเลิกใน MEDHIS ค้าง
            </span>
          </div>
          <div className="ah-big">{data ? data.medhis.length : "–"}</div>
          <button className="ah-btn lime small" onClick={() => onGo("medhis")}>
            จัดการ
            <Ic name="arrow" size={16} />
          </button>
        </div>
      </div>

      <div className="ah-row">
        <section className="ah-card ah-wide">
          <div className="ah-head">
            <h2>
              <span className="ah-ic">
                <Ic name="queue" />
              </span>
              คิววันนี้
            </h2>
            <button
              className="ah-more"
              onClick={() => onGo("bookings", { status: "" })}
            >
              ดูทั้งหมด
              <Ic name="chevron" size={16} />
            </button>
          </div>
          {!v ? (
            <p className="ah-empty">กำลังโหลด…</p>
          ) : !v.queue.length ? (
            <p className="ah-empty">ไม่มีคิววันนี้</p>
          ) : (
            <ul className="ah-queue">
              {v.queue.map((r) => (
                <li key={r.id}>
                  <span className="ah-time">
                    {r.session_start || SESSION[r.session]}
                  </span>
                  <span className="ah-avatar" aria-hidden="true">
                    {initial(r.patient.display_name)}
                  </span>
                  <div className="ah-who">
                    <div className="ah-name">
                      {r.patient.display_name || "-"}
                    </div>
                    <div className="ah-meta">
                      {idText(r.patient)} ·{" "}
                      {r.packages.join(", ") ||
                        (r.without_package ? "ไม่ได้เลือกแพ็กเกจ" : "-")}
                    </div>
                  </div>
                  <span className={"ah-pill " + r.status}>
                    {PILL[r.status] || STATUS[r.status]}
                  </span>
                  {r.status === "pending_staff" && (
                    <button
                      className="ah-icon dark"
                      aria-label={`ยืนยันนัดของ ${r.patient.display_name || ""}`}
                      title="เปิดรายการเพื่อยืนยันและส่งใบนัด"
                      onClick={() =>
                        onGo("bookings", {
                          status: "pending_staff",
                          open: r.id,
                        })
                      }
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <path
                          d="m5 12.5 4.5 4.5L19 7.5"
                          stroke="#DAF659"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ah-card blue ah-side">
          <div className="ah-head">
            <h2>
              <span className="ah-ic">
                <Ic name="seats" />
              </span>
              จำนวนรับจองรอบวันนี้
            </h2>
            <button className="ah-more on-dark" onClick={() => onGo("seats")}>
              <Ic name="edit" size={16} />
              แก้ไข
            </button>
          </div>
          {!v ? (
            <p className="ah-empty on-dark">กำลังโหลด…</p>
          ) : !v.rounds.length ? (
            <p className="ah-empty on-dark">วันนี้ไม่เปิดรับนัด</p>
          ) : (
            <div className="ah-rounds">
              {v.rounds.map((s) => {
                const full = s.capacity > 0 && s.booked >= s.capacity;
                const pct = s.capacity
                  ? Math.min(100, (s.booked / s.capacity) * 100)
                  : 0;
                return (
                  <div key={s.name} className="ah-round">
                    <div className="ah-round-top">
                      <span>
                        {SESSION[s.name]} · {s.start} น.
                      </span>
                      <span>
                        {full ? <b className="ah-full">เต็ม</b> : null}{" "}
                        {s.booked}/{s.capacity}
                      </span>
                    </div>
                    <div className="ah-bar">
                      <i
                        className={full ? "full" : ""}
                        style={{ width: pct + "%" }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="ah-row">
        <section className="ah-card ah-wide">
          <div className="ah-head">
            <h2>
              <span className="ah-ic">
                <Ic name="chart" />
              </span>
              ยอดจอง 7 วัน
            </h2>
            <span className="ah-chip">สัปดาห์นี้</span>
          </div>
          {!v ? (
            <p className="ah-empty">กำลังโหลด…</p>
          ) : (
            <div className="ah-chart">
              {v.week.map((d, i) => (
                <div key={d.date} className="ah-col">
                  <span className="ah-num">{d.count}</span>
                  <div
                    className={"ah-barv" + (d.date === today ? " today" : "")}
                    style={{
                      height:
                        Math.max(
                          8,
                          v.weekMax ? (d.count / v.weekMax) * 150 : 8,
                        ) + "px",
                    }}
                  />
                  <span className="ah-dayname">{WEEK[i]}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="ah-card ah-side">
          <div className="ah-head">
            <h2>
              <span className="ah-ic">
                <Ic name="task" />
              </span>
              งานยกเลิกใน MEDHIS
            </h2>
            <span className="ah-count">{data ? data.medhis.length : "–"}</span>
          </div>
          <p className="ah-meta">
            รายการที่ยกเลิกในระบบแล้ว แต่ยังต้องไปยกเลิกนัดใน MEDHIS ด้วยมือ
          </p>
          {!data ? (
            <p className="ah-empty">กำลังโหลด…</p>
          ) : !data.medhis.length ? (
            <p className="ah-empty">ไม่มีงานค้าง</p>
          ) : (
            <ul className="ah-tasks">
              {data.medhis.map((r) => (
                <li key={r.id}>
                  <div className="ah-who">
                    <div className="ah-name">
                      {r.patient.display_name || "-"}
                    </div>
                    <div className="ah-meta">
                      นัด {thShort(r.date)}{" "}
                      {r.session_start || SESSION[r.session]} · ยกเลิก{" "}
                      {(r.canceled_at || "").replace("T", " ")}
                    </div>
                  </div>
                  <button
                    className="ah-btn dark small"
                    onClick={() => medhisDone(r.id)}
                  >
                    <Ic name="tick" size={16} />
                    ทำแล้ว
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function derive({ all, config }, today, now) {
  const todays = all.filter((r) => r.date === today);
  const ov = (config.overrides || []).find((o) => o.date === today);
  const dow = now.getDay();
  const open =
    dow !== 0 &&
    dow !== 6 &&
    !(config.holidays || []).includes(today) &&
    !(ov && ov.closed);
  const capOf = (s) => {
    const k = s.name === "AM" ? "am_capacity" : "pm_capacity";
    return ov && ov[k] != null ? ov[k] : s.capacity;
  };
  const rounds = open
    ? config.sessions.map((s) => ({
        name: s.name,
        start: s.start,
        capacity: capOf(s),
        booked: todays.filter(
          (r) => r.session === s.name && r.status !== "canceled",
        ).length,
      }))
    : [];

  const monday = new Date(now);
  monday.setDate(now.getDate() - ((dow + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = isoOf(d);
    return {
      date: iso,
      count: all.filter((r) => r.date === iso && r.status !== "canceled")
        .length,
    };
  });

  const order = { AM: 0, PM: 1 };
  return {
    pending: all.filter((r) => r.status === "pending_staff").length,
    confirmedToday: todays.filter((r) => r.status === "confirmed").length,
    canceledToday: todays.filter((r) => r.status === "canceled").length,
    capacityToday: rounds.reduce((n, s) => n + s.capacity, 0),
    queue: [...todays]
      .sort(
        (a, b) =>
          order[a.session] - order[b.session] ||
          a.created_at.localeCompare(b.created_at),
      )
      .slice(0, 8),
    rounds,
    week,
    weekMax: Math.max(0, ...week.map((d) => d.count)),
  };
}

function initial(name) {
  const s = (name || "").replace(/^HN\s*/, "").trim();
  return s ? s[0] : "?";
}
function idText(p) {
  return p.hn
    ? `HN ${p.hn}`
    : p.identity_method === "hn"
      ? "HN"
      : "บัตรประชาชน";
}

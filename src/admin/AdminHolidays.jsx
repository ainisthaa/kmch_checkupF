import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import Ic from "./staffIcons.jsx";
import { DateField } from "./Pickers.jsx";
import "./adminsettings.css";
import "./adminholidays.css";

// Staff "ปฏิทินวันหยุด" tab. Calls: GET /admin/config, PUT /admin/config ({holidays, holiday_names}).
// Moved here from the Settings tab; add / rename / delete work the same and are saved right away.
// Year chip, search and the month calendar only change what is shown.
// The Excel card is a placeholder: download / upload / import are not built yet.

const parse = (iso) => new Date(iso + "T00:00:00");
const fmt = (iso, o) =>
  parse(iso).toLocaleDateString("th-TH", o).replace("พ.ศ. ", "");
const dayName = (iso) => fmt(iso, { weekday: "long" }).replace(/^วัน/, "");
const isoOf = (y, m, d) =>
  `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const WEEK = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export default function AdminHolidays() {
  const [c, setC] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api("/admin/config")
      .then(setC)
      .catch((e) => setError(e.message));
  }, []);

  // Same call as the old holiday card in Settings: the whole list plus the names.
  const onSave = async (holidays, holiday_names, okMsg) => {
    setError("");
    setMsg("");
    try {
      const r = await api("/admin/config", {
        method: "PUT",
        body: { holidays, holiday_names },
      });
      setC((prev) => ({
        ...prev,
        holidays: r.holidays,
        holiday_names: r.holiday_names,
        holiday_sources: r.holiday_sources,
      }));
      setMsg(okMsg);
    } catch (e) {
      setError(e.message);
    }
  };

  if (!c)
    return (
      <div className="st">
        {error ? (
          <div className="st-alert error" role="alert">
            {error}
          </div>
        ) : (
          <p className="st-muted">กำลังโหลด…</p>
        )}
      </div>
    );

  return (
    <Holidays
      days={c.holidays || []}
      names={c.holiday_names || {}}
      sources={c.holiday_sources || {}}
      auto={c.holiday_auto}
      onSave={onSave}
      error={error}
      msg={msg}
    />
  );
}

function Holidays({ days, names, sources, auto, onSave, error, msg }) {
  const today = new Date().toLocaleDateString("sv-SE");
  const thisYear = Number(today.slice(0, 4));
  const [add, setAdd] = useState({ date: "", name: "" });
  const [edit, setEdit] = useState({}); // date -> name being typed
  const [q, setQ] = useState("");
  const [year, setYear] = useState(thisYear);
  const years = [
    ...new Set([thisYear, year, ...days.map((d) => Number(d.slice(0, 4)))]),
  ].sort();
  const [month, setMonth] = useState(
    new Date().getMonth(), // 0–11, shown for the selected year
  );
  const addRef = useRef(null);

  const remove = (d) =>
    onSave(
      days.filter((x) => x !== d),
      names,
      "ลบวันหยุดแล้ว",
    );
  const rename = (d) => {
    const v = (edit[d] ?? "").trim();
    setEdit(({ [d]: _, ...rest }) => rest);
    if (v !== (names[d] || ""))
      onSave(days, { ...names, [d]: v }, "แก้ชื่อวันหยุดแล้ว");
  };
  const addOne = async () => {
    await onSave(
      [...days, add.date],
      { ...names, [add.date]: add.name.trim() || names[add.date] || "" },
      "เพิ่มวันหยุดแล้ว",
    );
    setAdd({ date: "", name: "" });
  };

  const needle = q.trim().toLowerCase();
  const rows = [...days]
    .sort()
    .filter((d) => d.startsWith(String(year)))
    .filter(
      (d) =>
        !needle ||
        d.includes(needle) ||
        (names[d] || "").toLowerCase().includes(needle) ||
        dayName(d).includes(needle),
    );
  const groups = [
    ["วันหยุดของโรงพยาบาล", rows.filter((d) => sources[d] === "staff")],
    ["วันหยุดตามปฏิทิน", rows.filter((d) => sources[d] !== "staff")],
  ];
  let n = 0;

  return (
    <div className="st">
      <div className="st-head">
        <div>
          <h1>ปฏิทินวันหยุด</h1>
          <p className="st-sub">
            วันในตารางนี้ปิดรับจอง (เสาร์–อาทิตย์ปิดอยู่แล้ว ไม่ต้องใส่)
            แก้ชื่อหรือลบได้ในตาราง บันทึกทันที
          </p>
        </div>
        <div className="st-actions">
          <label className="hd-year">
            <span className="st-sr">เลือกปี</span>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  ปี {y}
                </option>
              ))}
            </select>
            <Ic name="down" size={16} />
          </label>
          <button
            type="button"
            className="st-btn primary"
            onClick={() => {
              addRef.current?.focus();
              addRef.current?.click();
            }}
          >
            <Ic name="plus" size={18} />
            เพิ่มวันหยุด
          </button>
        </div>
      </div>
      {error && (
        <div className="st-alert error" role="alert">
          {error}
        </div>
      )}
      {msg && (
        <div className="st-alert ok" role="status">
          {msg}
        </div>
      )}
      {auto &&
        (auto.enabled ? (
          <div className="st-alert ok">
            ระบบเติมวันหยุดราชการของปี{" "}
            {auto.years.map((y) => y + 543).join(" และ ")} ให้อัตโนมัติ
            และจะเติมปีถัดไปเองเมื่อขึ้นปีใหม่ วันหยุดพิเศษที่ ครม.
            ประกาศภายหลัง วันพืชมงคลของปีหน้า และวันที่โรงพยาบาลหยุดเอง
            ต้องเพิ่มเองที่นี่ วันที่ลบแล้วระบบจะไม่ใส่กลับมาเอง
          </div>
        ) : (
          <div className="st-alert error">
            ระบบเติมวันหยุดอัตโนมัติไม่ได้ (ยังไม่ได้ติดตั้งไลบรารี holidays
            บนเซิร์ฟเวอร์) ต้องเพิ่มวันหยุดของปีถัดไปเอง
          </div>
        ))}

      <div className="hd-cols">
        <section className="st-card hd-sheet">
          <div className="hd-sheet-head">
            <span className="hd-file">
              <span className="hd-file-ic">
                <Ic name="file" size={20} />
              </span>
              holidays_{year}.xlsx
            </span>
            <label className="hd-search">
              <Ic name="search" size={16} />
              <span className="st-sr">ค้นหาวันหยุด</span>
              <input
                type="search"
                placeholder="ค้นหาวันที่หรือชื่อวันหยุด"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
          </div>

          <div className="hd-add">
            <label htmlFor="hd-add-date" className="st-sr">
              เลือกวันหยุดที่จะเพิ่ม
            </label>
            <DateField
              id="hd-add-date"
              ref={addRef}
              className="hd-add-date"
              placeholder="เลือกวันหยุด"
              disabledDates={days}
              value={add.date}
              onChange={(v) => setAdd({ ...add, date: v })}
            />
            <input
              className="st-input"
              placeholder="ชื่อวันหยุด (ไม่ใส่ก็ได้)"
              aria-label="ชื่อวันหยุด"
              value={add.name}
              onChange={(e) => setAdd({ ...add, name: e.target.value })}
            />
            <button
              type="button"
              className="st-btn outline"
              disabled={!add.date || days.includes(add.date)}
              onClick={addOne}
            >
              <Ic name="plus" size={16} />
              เพิ่ม
            </button>
          </div>

          <div className="hd-table-wrap">
            <table className="hd-table">
              <thead>
                <tr>
                  <th className="num">#</th>
                  <th>วันที่</th>
                  <th>วัน</th>
                  <th>ชื่อวันหยุด</th>
                  <th>ปิดรับจอง</th>
                  <th>หมายเหตุ</th>
                  <th>
                    <span className="st-sr">ลบ</span>
                  </th>
                </tr>
              </thead>
              {groups.map(([title, list]) => (
                <tbody key={title}>
                  <tr className="hd-group">
                    <th colSpan={7} scope="colgroup">
                      {title} <small>({list.length})</small>
                    </th>
                  </tr>
                  {list.length ? (
                    list.map((d) => (
                      <tr key={d} className={d < today ? "dim" : ""}>
                        <td className="num">{++n}</td>
                        <td className="mono">{d}</td>
                        <td>{dayName(d)}</td>
                        <td className="name">
                          <input
                            aria-label={"ชื่อวันหยุด " + d}
                            placeholder="ไม่มีชื่อ"
                            value={edit[d] ?? names[d] ?? ""}
                            onChange={(e) =>
                              setEdit({ ...edit, [d]: e.target.value })
                            }
                            onBlur={() => d in edit && rename(d)}
                          />
                        </td>
                        <td>
                          <span className="hd-closed">ปิด</span>
                        </td>
                        <td className="st-muted">
                          {sources[d] === "staff"
                            ? "เจ้าหน้าที่เพิ่ม"
                            : "ระบบเติม"}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="st-del"
                            aria-label={
                              "ลบ " +
                              fmt(d, {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            }
                            onClick={() => remove(d)}
                          >
                            <Ic name="close" size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr className="hd-none">
                      <td colSpan={7}>
                        {needle ? "ไม่พบรายการที่ค้นหา" : `ยังไม่มี${title}ในปี ${year}`}
                      </td>
                    </tr>
                  )}
                </tbody>
              ))}
            </table>
          </div>
        </section>

        <div className="hd-side">
          <ExcelCard />
          <MonthCalendar
            year={year}
            month={month}
            setMonth={(m) => {
              if (m < 0) {
                setYear(year - 1);
                setMonth(11);
              } else if (m > 11) {
                setYear(year + 1);
                setMonth(0);
              } else setMonth(m);
            }}
            days={days}
            names={names}
            today={today}
          />
        </div>
      </div>
    </div>
  );
}

// Placeholder for the Excel round-trip in the design: not built yet, so every control is disabled.
function ExcelCard() {
  return (
    <section className="st-card hd-excel" aria-describedby="hd-excel-soon">
      <div className="hd-excel-head">
        <h2>แก้ไขด้วยไฟล์ Excel</h2>
        <span className="hd-soon" id="hd-excel-soon">
          เร็วๆ นี้
        </span>
      </div>
      <ol className="hd-steps">
        <li>
          <span className="hd-step-n">1</span>
          <div>
            <b>ดาวน์โหลดไฟล์ปัจจุบัน</b>
            <div className="hd-step-btns">
              <button type="button" className="st-btn ghost sm" disabled>
                <Ic name="download" size={16} />
                .xlsx
              </button>
              <button type="button" className="st-btn ghost sm" disabled>
                <Ic name="download" size={16} />
                .csv
              </button>
            </div>
          </div>
        </li>
        <li>
          <span className="hd-step-n">2</span>
          <div>
            <b>แก้ใน Excel หรือ Google Sheets</b>
            <p className="st-muted">
              คงหัวคอลัมน์ไว้ วันที่ใช้รูปแบบ ปปปป-ดด-วว ช่องปิดรับจองใส่ Y
              หรือ N
            </p>
          </div>
        </li>
        <li>
          <span className="hd-step-n">3</span>
          <div>
            <b>อัปโหลดกลับ</b>
            <div className="hd-drop" aria-disabled="true">
              <Ic name="upload" size={22} />
              <span>ลากไฟล์ .xlsx / .csv มาวาง หรือคลิกเลือกไฟล์</span>
            </div>
          </div>
        </li>
      </ol>
    </section>
  );
}

function MonthCalendar({ year, month, setMonth, days, names, today }) {
  const set = new Set(days);
  const first = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  const cells = [
    ...Array(first).fill(null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ];
  const title = new Date(year, month, 1).toLocaleDateString("th-TH", {
    month: "long",
  });

  return (
    <section className="st-card hd-cal">
      <div className="hd-cal-head">
        <h2>
          {title} {year}
        </h2>
        <div className="hd-cal-nav">
          <button
            type="button"
            aria-label="เดือนก่อนหน้า"
            onClick={() => setMonth(month - 1)}
          >
            <Ic name="prev" size={16} />
          </button>
          <button
            type="button"
            aria-label="เดือนถัดไป"
            onClick={() => setMonth(month + 1)}
          >
            <Ic name="chevron" size={16} />
          </button>
        </div>
      </div>
      <div className="hd-cal-grid">
        {WEEK.map((w, i) => (
          <span
            key={w}
            className={"hd-cal-w" + (i === 0 || i === 6 ? " we" : "")}
          >
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={"e" + i} />;
          const iso = isoOf(year, month, d);
          const wd = (first + d - 1) % 7;
          const cls = [
            "hd-cal-d",
            set.has(iso) && "hol",
            (wd === 0 || wd === 6) && "we",
            iso === today && "today",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <span
              key={iso}
              className={cls}
              title={set.has(iso) ? names[iso] || "วันหยุด" : undefined}
              aria-label={set.has(iso) ? `${d} ${names[iso] || "วันหยุด"}` : undefined}
            >
              {d}
            </span>
          );
        })}
      </div>
      <div className="hd-legend">
        <span>
          <i className="hol" /> วันหยุด (ปิดรับจอง)
        </span>
        <span>
          <i className="we" /> เสาร์–อาทิตย์
        </span>
      </div>
    </section>
  );
}

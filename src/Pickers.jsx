import React, { forwardRef, useEffect, useLayoutEffect, useRef, useState } from "react";
import Ic from "./staffIcons.jsx";
import "./pickers.css";

// Styled stand-ins for the browser's own time / date / number controls on the staff pages.
// Values keep the native formats ("HH:MM", "YYYY-MM-DD", number string), so callers only swap the tag.

const pad = (n) => String(n).padStart(2, "0");
const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const todayIso = () => {
  const t = new Date();
  return toIso(t.getFullYear(), t.getMonth(), t.getDate());
};
const MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
const MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];
const WEEK = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

// Open/close, closing on an outside click or Escape, and opening upward when there is no room below.
function usePopover(need = 340) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const wrap = useRef(null);
  const btn = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => wrap.current && !wrap.current.contains(e.target) && setOpen(false);
    const esc = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const toggle = () => {
    if (!open && btn.current) {
      const r = btn.current.getBoundingClientRect();
      setUp(window.innerHeight - r.bottom < need && r.top > need);
    }
    setOpen((o) => !o);
  };
  return { open, setOpen, up, wrap, btn, toggle };
}

// Clicks inside a popover must not re-trigger a surrounding <label>'s button.
const stop = (e) => e.preventDefault();

function setRefs(...refs) {
  return (el) => refs.forEach((r) => (typeof r === "function" ? r(el) : r && (r.current = el)));
}

/* ---------------- time ---------------- */

export const TimeField = forwardRef(function TimeField(
  { value, onChange, minuteStep = 5, className = "", bare = false, "aria-label": aria },
  ref,
) {
  const p = usePopover(300);
  const [h, m] = (value || "").split(":");
  const hours = Array.from({ length: 24 }, (_, i) => pad(i));
  let mins = Array.from({ length: 60 / minuteStep }, (_, i) => pad(i * minuteStep));
  if (m && !mins.includes(m)) mins = [...mins, m].sort();
  const hCol = useRef(null);
  const mCol = useRef(null);

  useLayoutEffect(() => {
    if (!p.open) return;
    for (const col of [hCol.current, mCol.current]) {
      const sel = col?.querySelector(".pk-on");
      if (sel) col.scrollTop = sel.offsetTop - col.clientHeight / 2 + sel.offsetHeight / 2;
    }
  }, [p.open]);

  const set = (nh, nm) => onChange(`${nh ?? h ?? "08"}:${nm ?? m ?? "00"}`);

  return (
    <span className={"pk " + (bare ? "pk-bare " : "") + className} ref={p.wrap}>
      <button
        type="button"
        ref={setRefs(p.btn, ref)}
        className={"pk-trigger" + (bare ? "" : " st-input") + (p.open ? " is-open" : "")}
        aria-haspopup="dialog"
        aria-expanded={p.open}
        aria-label={aria}
        onClick={p.toggle}
      >
        <span className={value ? "pk-val" : "pk-ph"}>{value ? `${value} น.` : "--:--"}</span>
        <Ic name="clock" size={18} />
      </button>
      {p.open && (
        <div className={"pk-pop pk-time" + (p.up ? " up" : "")} role="dialog" aria-label="เลือกเวลา" onClick={stop}>
          <div className="pk-time-head">
            <span>ชั่วโมง</span>
            <span>นาที</span>
          </div>
          <div className="pk-time-cols">
            <div className="pk-col" ref={hCol}>
              {hours.map((x) => (
                <button type="button" key={x} className={x === h ? "pk-on" : ""} onClick={() => set(x, null)}>
                  {x}
                </button>
              ))}
            </div>
            <div className="pk-col" ref={mCol}>
              {mins.map((x) => (
                <button type="button" key={x} className={x === m ? "pk-on" : ""} onClick={() => set(null, x)}>
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="pk-foot">
            <span className="pk-preview">{value ? `${value} น.` : "ยังไม่เลือก"}</span>
            <button type="button" className="pk-done" onClick={() => { p.setOpen(false); p.btn.current?.focus(); }}>
              ตกลง
            </button>
          </div>
        </div>
      )}
    </span>
  );
});

/* ---------------- date ---------------- */

export const formatThaiDate = (iso) => {
  if (!iso) return "";
  const [y, mo, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS_SHORT[mo - 1]} ${y + 543}`;
};

export const DateField = forwardRef(function DateField(
  { value, onChange, disabledDates = [], placeholder = "เลือกวันที่", className = "", id, "aria-label": aria },
  ref,
) {
  const p = usePopover(400);
  const base = value || todayIso();
  const [view, setView] = useState(() => [Number(base.slice(0, 4)), Number(base.slice(5, 7)) - 1]);
  const [y, mo] = view;
  const today = todayIso();

  useEffect(() => {
    if (p.open) {
      const b = value || todayIso();
      setView([Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1]);
    }
  }, [p.open]); // eslint-disable-line react-hooks/exhaustive-deps

  const shift = (d) => setView(([yy, mm]) => {
    const t = new Date(yy, mm + d, 1);
    return [t.getFullYear(), t.getMonth()];
  });

  const first = new Date(y, mo, 1).getDay();
  const count = new Date(y, mo + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first; i++) cells.push(null);
  for (let d = 1; d <= count; d++) cells.push(toIso(y, mo, d));
  while (cells.length % 7) cells.push(null);

  const pick = (iso) => {
    onChange(iso);
    p.setOpen(false);
    p.btn.current?.focus();
  };

  return (
    <span className={"pk " + className} ref={p.wrap}>
      <button
        type="button"
        id={id}
        ref={setRefs(p.btn, ref)}
        className={"pk-trigger st-input" + (p.open ? " is-open" : "")}
        aria-haspopup="dialog"
        aria-expanded={p.open}
        aria-label={aria}
        onClick={p.toggle}
      >
        <span className={value ? "pk-val" : "pk-ph"}>{value ? formatThaiDate(value) : placeholder}</span>
        <Ic name="bookings" size={18} />
      </button>
      {p.open && (
        <div className={"pk-pop pk-date" + (p.up ? " up" : "")} role="dialog" aria-label="เลือกวันที่" onClick={stop}>
          <div className="pk-cal-head">
            <button type="button" className="pk-nav" aria-label="เดือนก่อน" onClick={() => shift(-1)}>
              <Ic name="prev" size={18} />
            </button>
            <b>
              {MONTHS[mo]} {y + 543}
            </b>
            <button type="button" className="pk-nav" aria-label="เดือนถัดไป" onClick={() => shift(1)}>
              <Ic name="chevron" size={18} />
            </button>
          </div>
          <div className="pk-grid pk-week">
            {WEEK.map((w, i) => (
              <span key={w} className={i === 0 || i === 6 ? "we" : ""}>{w}</span>
            ))}
          </div>
          <div className="pk-grid">
            {cells.map((iso, i) =>
              iso ? (
                <button
                  type="button"
                  key={iso}
                  disabled={disabledDates.includes(iso)}
                  className={
                    (iso === value ? "pk-on " : "") +
                    (iso === today ? "pk-today " : "") +
                    (i % 7 === 0 || i % 7 === 6 ? "we" : "")
                  }
                  aria-pressed={iso === value}
                  aria-label={formatThaiDate(iso)}
                  onClick={() => pick(iso)}
                >
                  {Number(iso.slice(8))}
                </button>
              ) : (
                <span key={"e" + i} />
              ),
            )}
          </div>
          <div className="pk-foot">
            <button type="button" className="pk-link" onClick={() => pick("")}>
              ล้าง
            </button>
            <button type="button" className="pk-done" onClick={() => pick(today)}>
              วันนี้
            </button>
          </div>
        </div>
      )}
    </span>
  );
});

/* ---------------- number ---------------- */

// Number box with small − / + buttons instead of the browser's spin arrows. For use inside .st-unit.
export function NumberField({ value, onChange, min = 0, max = 999, id, ...rest }) {
  const n = value === "" || value == null ? null : Number(value);
  const bump = (d) => {
    const next = Math.min(max, Math.max(min, (Number.isFinite(n) ? n : min) + d));
    onChange(String(next));
  };
  return (
    <span className="pk-num">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") { e.preventDefault(); bump(1); }
          if (e.key === "ArrowDown") { e.preventDefault(); bump(-1); }
        }}
        {...rest}
      />
      <span className="pk-num-btns" onClick={stop}>
        <button type="button" tabIndex={-1} aria-label="ลด" disabled={n != null && n <= min} onClick={() => bump(-1)}>
          <Ic name="minus" size={14} strokeWidth={2.2} />
        </button>
        <button type="button" tabIndex={-1} aria-label="เพิ่ม" disabled={n != null && n >= max} onClick={() => bump(1)}>
          <Ic name="plus" size={14} strokeWidth={2.2} />
        </button>
      </span>
    </span>
  );
}

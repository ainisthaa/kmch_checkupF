import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

// Thai / English for the patient mini app only (Patient.jsx and the pages it opens). The screening web and
// the staff pages do not use this: outside <LangProvider> useT() is always Thai.
// Data from the backend (package names, check items, preparation notes, error messages) stays as sent.
// Default Thai; the choice is kept in localStorage.

const KEY = "kmch_lang";

const DICT = {
  th: {
    loading: "กำลังโหลด…",
    saving: "กำลังบันทึก…",
    back: "ย้อนกลับ",
    backShort: "กลับ",
    close: "ปิด",
    datePrefix: "วันที่ ",
    clinicName: "คลินิกตรวจสุขภาพ",
    documents: "เตรียมบัตรประชาชน และบัตรนักศึกษาหรือบุคลากร",
    beforeVisit: "ก่อนมารับบริการ",
    session: { AM: "ช่วงเช้า", PM: "ช่วงบ่าย" },
    status: { pending_staff: "รอการยืนยัน", confirmed: "ยืนยันแล้ว", canceled: "ยกเลิก" },
    langSwitch: "เปลี่ยนภาษา",

    // Patient shell
    canceledToast: "ยกเลิกนัดสำเร็จ",
    demoMode: "โหมดสาธิต: ยังไม่เชื่อม LINE",
    demoQuickReply: 'จำลองกด Quick Reply "แบบคัดกรองสุขภาพ"',
    demoNewUser: "เริ่มเป็นผู้ใช้ใหม่",
    nav: { label: "เมนูหลัก", home: "หน้าแรก", edit: "นัดหมาย", tasks: "การนัดหมายทั้งหมด", profile: "โปรไฟล์" },

    // Consent
    consentTitle: "ก่อนเริ่มใช้งาน",
    consentHeading: "การเก็บและใช้ข้อมูลส่วนบุคคล",
    consentBody: "โรงพยาบาลขอเก็บเลข HN ของท่าน หรือหากยังไม่มี HN ขอเก็บชื่อ-นามสกุล เบอร์โทร และเลขบัตรประชาชน เพื่อใช้ทำนัดตรวจสุขภาพและติดต่อกลับเรื่องนัดของท่านเท่านั้น",
    consentNote: "เลขบัตรประชาชนถูกเข้ารหัสก่อนบันทึก และเว็บแบบคัดกรองไม่ได้รับข้อมูลระบุตัวตนของท่าน",
    consentAgree: "ข้าพเจ้ายินยอมให้เก็บและใช้ข้อมูลตามวัตถุประสงค์ข้างต้น",
    consentSubmit: "ยินยอมและไปต่อ",

    // Identity
    idTitle: "ข้อมูลผู้รับบริการ",
    idHnHint: "หากเคยมารับบริการที่โรงพยาบาล กรุณากรอกเลข HN",
    idHn: "เลข HN",
    idNoHnHint: "ยังไม่มี HN กรุณากรอกข้อมูลเพื่อให้เจ้าหน้าที่ทำนัดให้ท่าน",
    idName: "ชื่อ-นามสกุล",
    idPhone: "เบอร์โทร",
    idNationalId: "เลขบัตรประชาชน 13 หลัก",
    idSubmit: "ยืนยัน",
    idNoHn: "ไม่มี HN หรือจำไม่ได้",
    idHaveHn: "มี HN แล้ว กรอกเลข HN",

    // Home
    homeTitle: "วันนี้มีอะไรให้เราช่วยคุณ?",
    heroTitle: "จองการนัดหมาย",
    heroDesc: "เลือกวันและเวลาในการนัดหมาย",
    heroCta: "เริ่มการจอง!",
    canceledOn: (d) => `ยกเลิกนัด${d}แล้ว เลือกวันใหม่ได้เลย`,
    myAppointments: "การนัดหมายของฉัน",
    noUpcoming: "ขณะนี้ยังไม่มีการนัดหมายที่กำลังจะมาถึง",
    servicesTitle: "บริการสำหรับคุณ",
    serviceClinics: "คลินิกที่เปิดให้บริการ",
    serviceClinicsSub: "เฉพาะคลินิกตรวจสุขภาพ",
    serviceTrack: "ติดตามสถานะ",
    packagesTitle: "ข่าวสารและแพคเกจสุขภาพ",
    packageCard1: "แพคเกจสุขภาพสำหรับคุณ",
    packageCard2: "เริ่มทำแบบทดสอบที่นี่",
    seeAll: "ดูทั้งหมด",

    // Packages
    pkTitle: "แพ็กเกจสุขภาพ",
    pkNone: "ยังไม่มีแพ็กเกจที่เลือกไว้",
    pkNoneBody: "ทำแบบคัดกรองสุขภาพเพื่อเลือกแพ็กเกจที่เหมาะกับท่าน หรือจองวันได้เลยโดยยังไม่เลือกแพ็กเกจ เจ้าหน้าที่จะช่วยเลือกให้ในวันตรวจ (รับนัดเฉพาะช่วงเช้า และต้องงดน้ำงดอาหารมาก่อน)",
    pkViewBooking: "ดูนัดของท่าน",
    pkBook: "จองการนัดหมาย",
    pkChosen: "แพ็กเกจที่ท่านเลือกไว้",
    pkPrice: (n) => `${n.toLocaleString("th-TH")} บาท`,
    pkPriceDefault: "ราคาตามประกาศของโรงพยาบาล",
    pkItems: (n) => `รายการตรวจ ${n} รายการ`,
    pkBookOnline: "จองผ่านระบบ",
    pkRescreen: "ทำแบบคัดกรองใหม่",

    // newandpackage (package list and detail)
    npFilters: { all: "ทั้งหมด", news: "ข่าว", checkup: "ตรวจสุขภาพ", cert: "ใบรับรองแพทย์" },
    npFilterLabel: "หมวดข่าวและแพ็กเกจ",
    npHospital: "โรงพยาบาลพระจอมเกล้าเจ้าคุณทหาร",
    npItems: (n) => `รายการตรวจ ${n} รายการ`,
    npCovers: (n) => `ใบรับรองครอบคลุม ${n} โรค`,
    npHours: "วันและเวลาเปิดบริการ",
    npDay: "วัน",
    npTime: "เวลา",
    npBook: "จอง",
    npDetailTitle: "รายละเอียด",
    npPriceLabel: "ราคาแพ็กเกจ",
    npFeeLabel: "ค่าบริการ",
    npInPackage: "รายการตรวจในแพ็กเกจ",
    prepTitle: "การเตรียมตัว",
    prepNoFasting: "ไม่ต้องงดน้ำงดอาหาร",
    prepFasting: "รายการตรวจของท่านต้องงดอาหาร จึงจองได้เฉพาะช่วงเช้า",

    // UserInfo / Profile
    hnLabel: "เลข HN",
    patientType: "ประเภทของผู้รับบริการ",

    // TypeClinic
    clinicsTitle: "คลินิกเฉพาะทาง",

    // SkipScreeningModal
    skipTitle: "ท่านยังไม่ได้เลือกแพ็กเกจ",
    skipDesc: "ทำแบบคัดกรองเพื่อเลือกแพ็กเกจที่เหมาะกับท่าน หรือจองวันได้เลยแล้วให้เจ้าหน้าที่ช่วยเลือกแพ็กเกจในวันตรวจ (กรณีนี้รับนัดเฉพาะช่วงเช้า และต้องงดน้ำงดอาหารมาก่อน)",
    skipOpening: "กำลังเปิดแบบคัดกรอง…",
    skipScreen: "ทำแบบคัดกรองสุขภาพ",
    skipBook: "จองเลยโดยยังไม่เลือกแพ็กเกจ",

    // SelectDay
    sdFastingNote: "บริการนี้ต้องงดอาหาร จึงรับนัดเฉพาะช่วงเช้า",
    sdFull: "เต็ม",
    sdSessionFull: (s) => `${s}: เต็ม`,
    sdDaysTitle: "วันที่สามารถเลือกได้",
    sdDaysIntro: "ระบบจะแสดงวันนัดหมายตั้งแต่ 2 วันถัดจากวันนี้เป็นต้นไป",
    sdNoteLabel: "หมายเหตุ:",
    sdNoPackageNote: " กรณียังไม่เลือกแพ็กเกจ เจ้าหน้าที่จะแนะนำในวันตรวจ โดยรับนัดเฉพาะช่วงเช้า เนื่องจากต้องงดน้ำและอาหารก่อนเจาะเลือด",
    sdDateGroup: "วันที่",
    sdAllFull: "ทุกวันเต็มแล้ว กรุณากลับมาจองใหม่ภายหลัง",
    sdSlotsTitle: "ช่วงเวลาที่สามารถรับบริการ",
    sdSlotGroup: "ช่วงเวลา",
    sdReview: "ตรวจสอบการนัดหมาย",
    sdHeld: (t) => `ระบบกันการจองช่วงนี้ไว้ให้อีก ${t} นาที`,
    sdHoldExpired: "หมดเวลากันการจองแล้ว ยังยืนยันได้ถ้าช่วงนี้ยังมีที่ว่าง",
    sdBooking: "กำลังจอง…",
    sdConfirm: "ยืนยันการนัด",

    // Finish
    finishTitle: "ส่งคำขอนัดหมายสำเร็จ",
    finishNote: 'เจ้าหน้าที่กำลังตรวจสอบนัดของท่าน เมื่อยืนยันแล้วสถานะจะเปลี่ยนเป็น "ยืนยันแล้ว"',

    // Appointments
    apptAll: "การนัดหมายทั้งหมด",
    apptCanceledOn: (d) => `ยกเลิกนัด${d}แล้ว`,
    apptNone: "ขณะนี้ยังไม่มีการนัดหมาย",
    apptDetail: "รายละเอียดการนัดหมาย",
    apptViewSlip: "ดูใบนัด",
    apptPendingNote: "เจ้าหน้าที่กำลังทำนัดให้ท่าน เมื่อเสร็จแล้วใบนัดจะแสดงในหน้านี้",
    apptNoPackage: "ยังไม่ได้เลือกแพ็กเกจ (เจ้าหน้าที่ช่วยเลือกในวันตรวจ)",
    apptCanceling: "กำลังยกเลิก…",
    apptCancel: "ยกเลิกนัด",
    slipTitle: "ใบนัด",
    slipAlt: "ใบนัดตรวจสุขภาพ",
    slipLoading: "กำลังโหลดใบนัด…",
    slipNone: "ยังไม่มีใบนัด",
    slipNoneDesc1: "เจ้าหน้าที่จะอัพโหลดใบนัดให้หลังยืนยันนัดหมาย",
    slipNoneDesc2: "กรุณากลับมาตรวจสอบอีกครั้ง",

    // Profile
    scrTitle: "การคัดกรองสุขภาพ",
    scrLast: "ทำล่าสุด",
    scrNext: "รอบถัดไป",
    scrComplete: "ทำแบบคัดกรองครบแล้ว",
    scrIncomplete: "แบบคัดกรองยังไม่ครบ",
    scrParts: (d, t) => `${d} จาก ${t} ส่วน`,
    scrProgress: "ความคืบหน้าแบบคัดกรอง",
    scrMinutes: (n) => `ประมาณ ${n} นาที`,
    scrContinue: "ทำต่อ",
    scrStart: "ทำเลย",
    scrPlan: "ดูแผนดูแลของฉัน",
    infoTitle: "ข้อมูลของฉัน",
    infoArea: "พื้นที่",
    infoCoverage: "สิทธิรักษา",
    infoBody: "น้ำหนัก · ส่วนสูง",
    kg: "กก.",
    cm: "ซม.",
  },

  en: {
    loading: "Loading…",
    saving: "Saving…",
    back: "Back",
    backShort: "Back",
    close: "Close",
    datePrefix: "",
    clinicName: "Health Checkup Clinic",
    documents: "Bring your national ID card and your student or staff card",
    beforeVisit: "Before your visit",
    session: { AM: "Morning", PM: "Afternoon" },
    status: { pending_staff: "Pending", confirmed: "Confirmed", canceled: "Cancelled" },
    langSwitch: "Change language",

    canceledToast: "Appointment cancelled",
    demoMode: "Demo mode: not connected to LINE yet",
    demoQuickReply: 'Simulate the "Health screening" Quick Reply',
    demoNewUser: "Start as a new user",
    nav: { label: "Main menu", home: "Home", edit: "Book", tasks: "All appointments", profile: "Profile" },

    consentTitle: "Before you start",
    consentHeading: "Collection and use of personal data",
    consentBody: "The hospital would like to keep your HN or, if you do not have an HN yet, your full name, phone number and national ID number. They are used only to book your health checkup and to contact you about your appointment.",
    consentNote: "Your national ID number is encrypted before it is saved, and the screening website receives nothing that identifies you.",
    consentAgree: "I agree to the collection and use of my data for the purposes above",
    consentSubmit: "Agree and continue",

    idTitle: "Your details",
    idHnHint: "If you have been to the hospital before, please enter your HN",
    idHn: "HN",
    idNoHnHint: "No HN yet? Please fill in your details so our staff can book for you",
    idName: "Full name",
    idPhone: "Phone number",
    idNationalId: "13-digit national ID number",
    idSubmit: "Confirm",
    idNoHn: "I have no HN or don't remember it",
    idHaveHn: "I have an HN, enter it",

    homeTitle: "How can we help you today?",
    heroTitle: "Book an appointment",
    heroDesc: "Choose a date and time for your appointment",
    heroCta: "Start booking!",
    canceledOn: (d) => `Your appointment on ${d} was cancelled. You can choose a new date.`,
    myAppointments: "My appointments",
    noUpcoming: "You have no upcoming appointments",
    servicesTitle: "Services for you",
    serviceClinics: "Open clinics",
    serviceClinicsSub: "Health checkup clinic only",
    serviceTrack: "Track status",
    packagesTitle: "News and health packages",
    packageCard1: "Health packages for you",
    packageCard2: "Take the questionnaire here",
    seeAll: "See all",

    pkTitle: "Health packages",
    pkNone: "No package chosen yet",
    pkNoneBody: "Take the health screening to find the package that suits you, or book a date now without a package and our staff will help you choose one on the day (morning only, and you must fast beforehand).",
    pkViewBooking: "View your appointment",
    pkBook: "Book an appointment",
    pkChosen: "Your chosen packages",
    pkPrice: (n) => `${n.toLocaleString("en-US")} THB`,
    pkPriceDefault: "Price as announced by the hospital",
    pkItems: (n) => `${n} ${n === 1 ? "check" : "checks"}`,
    pkBookOnline: "Book online",
    pkRescreen: "Take the screening again",

    npFilters: { all: "All", news: "News", checkup: "Health checkup", cert: "Medical certificate" },
    npFilterLabel: "News and package category",
    npHospital: "King Mongkut Chaokhunthahan Hospital",
    npItems: (n) => `${n} ${n === 1 ? "check" : "checks"}`,
    npCovers: (n) => `The certificate covers ${n} diseases`,
    npHours: "Service days and hours",
    npDay: "Day",
    npTime: "Time",
    npBook: "Book",
    npDetailTitle: "Details",
    npPriceLabel: "Package price",
    npFeeLabel: "Service fee",
    npInPackage: "What the package includes",
    prepTitle: "How to prepare",
    prepNoFasting: "No need to fast",
    prepFasting: "Your checks require fasting, so only morning appointments are available",

    hnLabel: "HN",
    patientType: "Patient type",

    clinicsTitle: "Specialty clinics",

    skipTitle: "You have not chosen a package",
    skipDesc: "Take the screening to find the package that suits you, or book a date now and let our staff help you choose a package on the day (in this case, morning only, and you must fast beforehand).",
    skipOpening: "Opening the screening…",
    skipScreen: "Take the health screening",
    skipBook: "Book now without a package",

    sdFastingNote: "This service requires fasting, so only morning appointments are available",
    sdFull: "Full",
    sdSessionFull: (s) => `${s}: full`,
    sdDaysTitle: "Available dates",
    sdDaysIntro: "Dates are shown from 2 days after today onward",
    sdNoteLabel: "Note:",
    sdNoPackageNote: " Without a package, our staff will advise you on the day. Only morning appointments are available, as you must fast before the blood test.",
    sdDateGroup: "Date",
    sdAllFull: "All dates are full. Please try again later.",
    sdSlotsTitle: "Available times",
    sdSlotGroup: "Time",
    sdReview: "Review your appointment",
    sdHeld: (t) => `This time is held for you for ${t} more minutes`,
    sdHoldExpired: "The hold has expired. You can still confirm if this time is available.",
    sdBooking: "Booking…",
    sdConfirm: "Confirm",

    finishTitle: "Appointment request sent",
    finishNote: 'Our staff are checking your appointment. Once it is confirmed, the status will change to "Confirmed".',

    apptAll: "All appointments",
    apptCanceledOn: (d) => `Your appointment on ${d} was cancelled`,
    apptNone: "You have no appointments",
    apptDetail: "Appointment details",
    apptViewSlip: "View appointment slip",
    apptPendingNote: "Our staff are booking your appointment. Your slip will appear on this page when it is ready.",
    apptNoPackage: "No package chosen yet (our staff will help you choose on the day)",
    apptCanceling: "Cancelling…",
    apptCancel: "Cancel appointment",
    slipTitle: "Appointment slip",
    slipAlt: "Health checkup appointment slip",
    slipLoading: "Loading slip…",
    slipNone: "No slip yet",
    slipNoneDesc1: "Our staff will upload your slip after confirming your appointment.",
    slipNoneDesc2: "Please check back later.",

    scrTitle: "Health screening",
    scrLast: "Last done",
    scrNext: "Next round",
    scrComplete: "Screening complete",
    scrIncomplete: "Screening not complete",
    scrParts: (d, t) => `${d} of ${t} parts`,
    scrProgress: "Screening progress",
    scrMinutes: (n) => `About ${n} min`,
    scrContinue: "Continue",
    scrStart: "Start",
    scrPlan: "View my care plan",
    infoTitle: "My information",
    infoArea: "Area",
    infoCoverage: "Coverage",
    infoBody: "Weight · Height",
    kg: "kg",
    cm: "cm",
  },
};

// Thai dates use the Buddhist year (th-TH); English uses day-month-year with the Gregorian year (en-GB).
const LOCALE = { th: "th-TH", en: "en-GB" };

function readLang() {
  try { return localStorage.getItem(KEY) === "en" ? "en" : "th"; } catch { return "th"; }
}

function make(lang, setLang) {
  const fmt = (iso, opts) => new Date(iso + "T00:00:00").toLocaleDateString(LOCALE[lang], opts);
  return {
    ...DICT[lang],
    lang,
    setLang,
    fmt,
    longDate: (iso) => fmt(iso, { day: "numeric", month: "long", year: "numeric" }),
    fullDate: (iso) => fmt(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  };
}

const Ctx = createContext(make("th", () => {}));

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(readLang);
  const setLang = (l) => {
    setLangState(l);
    try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  };
  useEffect(() => {
    const prev = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => { document.documentElement.lang = prev; };
  }, [lang]);
  const value = useMemo(() => make(lang, setLang), [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useT = () => useContext(Ctx);

// TH | EN switch for the top of Home (and the first-run pages before registration).
export function LangSwitch() {
  const t = useT();
  return (
    <div className="lang-switch" role="group" aria-label={t.langSwitch}>
      {["th", "en"].map((l) => (
        <button key={l} type="button" aria-pressed={t.lang === l}
          className={"lang-switch__btn" + (t.lang === l ? " is-active" : "")}
          onClick={() => t.lang !== l && t.setLang(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

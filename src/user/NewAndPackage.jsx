import React, { useEffect, useState } from "react";
import { api } from "../api.js";
import { useT } from "./i18n.jsx";
import { IconArrowLeft, IconArrowRight, IconTick } from "./icons.jsx";
import SkipScreeningModal from "./SkipScreeningModal.jsx";
import cu40Img from "../img/kmch_cu40.jpg";
import cu30Img from "../img/kmch_cu30.jpg";
import cuLess30Img from "../img/kmch_culess30.jpg";
import certImg from "../img/kmch_medcer.jpeg";
import mpoxImg from "../img/newsmpox.jpeg";
import insulinImg from "../img/kmch_insulin.jpeg";
import gastritisImg from "../img/kmch_gastritis.jpeg";
import fluImg from "../img/kmch_fluab.jpeg";
import "./newandpackage.css";

// newandpackage (design spec "newsandpackage: หน้าแพ็กเกจสุขภาพ KMCH"): news and packages with 4 filters,
// and one detail page per item. News (cat "news") has no price and no "จอง". UI only: the catalog below is fixed text for display.
// "จอง" follows the same rules as the clinic card (TypeClinic): show the booking if there is one, else pick a
// day if the screening chose a package, else the modal "do the screening or book without a package".
// The package picked here is not saved (the backend has no call for it yet).
// Above the list, the packages the screening chose and the preparation notes (the old "ดูทั้งหมด" page).

const BASE30 = {
  th: [
    "ตรวจร่างกายโดยแพทย์",
    "ตรวจวัดสายตา (VA)",
    "เอกซเรย์ทรวงอกด้วยระบบดิจิตอล",
    "ตรวจความสมบูรณ์ของเม็ดเลือด (CBC)",
    "ตรวจระดับน้ำตาลในเลือด (FBS)",
    "ตรวจระดับไขมันในเลือดรวม (TC, HDL, LDL, TG)",
    "ตรวจการทำงานของตับ (AST, ALT, ALP)",
    "ตรวจปัสสาวะ",
    "ตรวจการทำงานของไต (BUN, Cr/eGFR)",
    "ตรวจระดับกรดยูริกในเลือด",
    "ตรวจอุจจาระ",
  ],
  en: [
    "Physical examination by a doctor",
    "Visual acuity test (VA)",
    "Digital chest X-ray",
    "Complete blood count (CBC)",
    "Fasting blood sugar (FBS)",
    "Blood lipid profile (TC, HDL, LDL, TG)",
    "Liver function (AST, ALT, ALP)",
    "Urinalysis",
    "Kidney function (BUN, Cr/eGFR)",
    "Blood uric acid",
    "Stool examination",
  ],
};

const CATALOG = [
  {
    code: "fluab", cat: "news", bg: "orange", img: fluImg, price: 350,
    priceLabel: { th: "ค่าตรวจ", en: "Test fee" },
    priceNote: { th: "ไม่รวมค่าบริการทางการแพทย์และค่ายา", en: "Does not include the medical service fee and medicine." },
    short: { th: "ไข้หวัดใหญ่", en: "Influenza" },
    name: { th: "ไข้หวัดใหญ่สายพันธุ์ A vs B ต่างกันอย่างไร?", en: "Influenza A vs B: what is the difference?" },
    sections: [
      {
        title: { th: "สายพันธุ์ A vs B", en: "Type A vs type B" },
        items: {
          th: [
            "ไข้หวัดใหญ่สายพันธุ์ A พบได้ทั้งในคนและสัตว์บางชนิด และสามารถก่อให้เกิดการระบาดใหญ่ทั่วโลกได้",
            "ไข้หวัดใหญ่สายพันธุ์ B พบการติดเชื้อในคนเป็นหลัก และมักระบาดตามฤดูกาล",
          ],
          en: [
            "Influenza A infects people and some animals, and can cause worldwide pandemics.",
            "Influenza B mainly infects people, and usually spreads in seasonal outbreaks.",
          ],
        },
        text: {
          th: "ทั้ง 2 สายพันธุ์มีอาการคล้ายกัน เช่น มีไข้ หนาวสั่น ไอ เจ็บคอ ปวดศีรษะ ปวดเมื่อยกล้ามเนื้อ และอ่อนเพลีย ที่สำคัญคือ ไข้หวัดใหญ่ทั้งสายพันธุ์ A และ B สามารถทำให้เกิดอาการรุนแรงและภาวะแทรกซ้อนได้ โดยเฉพาะในเด็กเล็ก ผู้สูงอายุ หญิงตั้งครรภ์ และผู้ที่มีโรคประจำตัว",
          en: "Both types have similar symptoms, such as fever, chills, cough, sore throat, headache, muscle aches and tiredness. Importantly, both influenza A and B can cause severe illness and complications, especially in young children, older people, pregnant women and people with long-term health conditions.",
        },
      },
      {
        title: { th: "ตรวจหาเชื้อได้ตลอด 24 ชั่วโมง", en: "Testing available 24 hours a day" },
        lead: {
          th: "หากมีอาการสงสัยติดเชื้อทางเดินหายใจ สามารถเข้ารับบริการตรวจคัดกรองได้ที่ โรงพยาบาลพระจอมเกล้าเจ้าคุณทหาร ตลอด 24 ชั่วโมง โดยทางโรงพยาบาลให้บริการตรวจหาเชื้อ",
          en: "If you think you have a respiratory infection, you can be screened at King Mongkut Chaokhunthahan Hospital 24 hours a day. The hospital tests for",
        },
        items: {
          th: ["ไข้หวัดใหญ่ (Influenza / Flu)", "โควิด-19 (COVID-19)", "RSV"],
          en: ["Influenza (flu)", "COVID-19", "RSV"],
        },
      },
    ],
    note: {
      th: "อย่าละเลยอาการผิดปกติของร่างกาย หากมีอาการเจ็บป่วยหรือสงสัยติดเชื้อ ควรเข้ารับการตรวจประเมิน เพื่อให้ได้รับคำแนะนำและการดูแลรักษาอย่างเหมาะสม",
      en: "Do not ignore unusual symptoms. If you feel unwell or think you have an infection, get checked so you receive the right advice and care.",
    },
  },
  {
    code: "gastritis", cat: "news", bg: "blue", img: gastritisImg,
    short: { th: "โรคกระเพาะ", en: "Gastritis" },
    name: {
      th: "ปวดท้อง จุกแน่น แสบท้องหรืออาหารไม่ย่อย ลองเช็กอาการ!",
      en: "Stomach pain, bloating, heartburn or indigestion? Check your habits!",
    },
    intro: {
      th: "รู้ไหมว่าอาการปวดท้องทรมานของ \"โรคกระเพาะอาหาร\" อาจไม่ได้เกิดจากการกินอาหารไม่ตรงเวลาเพียงอย่างเดียว แต่ยังมาจาก 6 พฤติกรรมเสี่ยง ที่คุณอาจทำอยู่โดยไม่รู้ตัว",
      en: "Did you know that the painful stomach aches of gastritis may not come only from eating at irregular times? They can also come from 6 risky habits you may have without knowing it.",
    },
    sections: [{
      title: { th: "6 พฤติกรรมเสี่ยง", en: "6 risky habits" },
      numbered: true,
      items: {
        th: [
          "ติดเชื้อแบคทีเรีย H. pylori (สาเหตุหลักที่ทำให้กระเพาะอักเสบเรื้อรัง)",
          "กินยาแก้ปวด/แก้อักเสบบ่อยเกินไป (โดยเฉพาะกลุ่ม NSAIDs ที่กัดกระเพาะ)",
          "มีความเครียดสะสม (กระตุ้นให้ร่างกายหลั่งกรดในกระเพาะออกมามากขึ้น)",
          "ชอบกินรสจัด ของมัน ของทอด หรือดื่มกาแฟบ่อย",
          "ดื่มแอลกอฮอล์ หรือสูบบุหรี่ (ทำลายเยื่อบุกระเพาะอาหาร)",
          "กินเร็ว เคี้ยวไม่ละเอียด หรือกินอิ่มแล้วนอนทันที",
        ],
        en: [
          "H. pylori bacterial infection (the main cause of chronic gastritis)",
          "Taking painkillers or anti-inflammatory drugs too often (especially NSAIDs, which irritate the stomach)",
          "Built-up stress (it makes the body release more stomach acid)",
          "Often eating spicy, fatty or fried food, or drinking a lot of coffee",
          "Drinking alcohol or smoking (it damages the stomach lining)",
          "Eating fast, not chewing well, or lying down right after a full meal",
        ],
      },
    }],
    note: {
      th: "เช็กแล้วมีกี่ข้อกันบ้างคะ หากเริ่มมีอาการปวดท้องเรื้อรัง จุกแน่น หรือคลื่นไส้ ควรรีบพบแพทย์เพื่อตรวจวินิจฉัยและรักษาอย่างถูกวิธีนะคะ",
      en: "How many did you tick? If you start to have long-lasting stomach pain, bloating or nausea, see a doctor soon to be diagnosed and treated properly.",
    },
  },
  {
    code: "diabetes", cat: "news", bg: "orange", img: insulinImg,
    short: { th: "เบาหวาน", en: "Diabetes" },
    name: { th: "น้ำตาลในเลือด สูง–ต่ำ ก็อันตรายได้", en: "High or low blood sugar can both be dangerous" },
    intro: {
      th: "ผู้ป่วยเบาหวานควรหมั่นสังเกตอาการของตัวเอง เพราะภาวะน้ำตาลในเลือดที่ผิดปกติ หากปล่อยไว้อาจรุนแรงถึงขั้นหมดสติหรือชักได้",
      en: "People with diabetes should watch their own symptoms, because abnormal blood sugar left untreated can become severe enough to cause fainting or seizures.",
    },
    sections: [
      {
        title: { th: "น้ำตาลในเลือดสูง เช่น", en: "High blood sugar can come from" },
        items: {
          th: [
            "รับประทานอาหารหวาน แป้ง หรือคาร์โบไฮเดรตมากเกินไป",
            "ลืมกินยา/ฉีดอินซูลิน หรือใช้ยาไม่เพียงพอ",
            "ออกกำลังกายน้อย",
          ],
          en: [
            "Eating too much sweet food, starch or carbohydrate",
            "Forgetting to take medicine or inject insulin, or using too little",
            "Too little exercise",
          ],
        },
      },
      {
        title: { th: "น้ำตาลในเลือดต่ำ เช่น", en: "Low blood sugar can come from" },
        items: {
          th: [
            "กินอาหารน้อย กินไม่ตรงเวลา หรืออดอาหาร",
            "ได้รับยาหรืออินซูลินมากเกินไป",
            "ออกกำลังกายหนักกว่าปกติโดยไม่ได้ปรับอาหาร/ยา",
            "ดื่มแอลกอฮอล์ โดยเฉพาะขณะท้องว่าง",
          ],
          en: [
            "Eating too little, eating at irregular times or skipping meals",
            "Too much medicine or insulin",
            "Exercising harder than usual without adjusting food or medicine",
            "Drinking alcohol, especially on an empty stomach",
          ],
        },
      },
    ],
    note: {
      th: "หากพบอาการผิดปกติ ควรรีบพบแพทย์เพื่อประเมินและรับการรักษาอย่างเหมาะสม",
      en: "If you notice anything unusual, see a doctor soon to be assessed and treated properly.",
    },
  },
  {
    code: "mpox", cat: "news", bg: "blue", img: mpoxImg,
    short: { th: "ฝีดาษวานร", en: "Mpox" },
    name: { th: "ฝีดาษวานรป้องกันได้", en: "Mpox can be prevented" },
    sections: [{
      title: { th: "ฝีดาษวานรป้องกันได้โดย", en: "You can prevent mpox by" },
      numbered: true,
      items: {
        th: [
          "เลี่ยงการสัมผัสผู้ป่วยต้องสงสัยหรือยืนยันโรคฝีดาษวานร",
          "หากป่วยควรแยกตนเอง เพื่อไม่แพร่เชื้อให้ผู้อื่น",
          "สวมหน้ากากอนามัยในที่สาธารณะ",
          "หมั่นล้างมือด้วยสบู่หรือเจลแอลกอฮอล์บ่อย ๆ",
          "เลี่ยงการใช้ของร่วมกับผู้อื่น",
        ],
        en: [
          "Avoid contact with people who have suspected or confirmed mpox",
          "If you are sick, isolate yourself so you do not pass it on to others",
          "Wear a face mask in public places",
          "Wash your hands often with soap or alcohol gel",
          "Avoid sharing personal items with others",
        ],
      },
    }],
    note: {
      th: "โรคนี้สามารถสังเกตได้ง่ายเพราะผู้ป่วยจะมีตุ่มขึ้นตามร่างกายเป็นรอยโรค ควรเลี่ยงการสัมผัสสัตว์รังโรค เช่น กระรอก หมูป่า และลิง เป็นต้น",
      en: "This disease is easy to spot because patients get bumps and sores on the body. Avoid contact with animals that can carry it, such as squirrels, wild pigs and monkeys.",
    },
  },
  {
    code: "cu40", cat: "checkup", price: 2500, bg: "orange", img: cu40Img,
    short: { th: "อายุ 40–49 ปี", en: "Age 40–49" },
    name: { th: "โปรแกรมตรวจสุขภาพ อายุ 40–49 ปี", en: "Health checkup program, age 40–49" },
    desc: {
      th: "ตรวจสุขภาพประจำปีครบชุดพื้นฐาน เพิ่มการตรวจหัวใจ อัลตราซาวด์ช่องท้องส่วนบน และเลือดแฝงในอุจจาระ ตามความเสี่ยงที่เพิ่มขึ้นตามอายุ",
      en: "A full basic annual checkup, plus a heart test, an upper abdominal ultrasound and a fecal occult blood test for the risks that rise with age.",
    },
    groups: [
      {
        title: { th: "เพิ่มจากโปรแกรม 30–39 ปี", en: "In addition to the age 30–39 program" },
        items: {
          th: [
            "ตรวจหาเม็ดเลือดแดงในอุจจาระ (เลือดแฝง)",
            "ตรวจคลื่นไฟฟ้าหัวใจ (EKG)",
            "ตรวจอัลตราซาวด์ช่องท้องส่วนบน (นัดวันตรวจกับแผนกรังสีวิทยา)",
          ],
          en: [
            "Fecal occult blood test",
            "Electrocardiogram (EKG)",
            "Upper abdominal ultrasound (the date is booked with the Radiology department)",
          ],
        },
      },
      { title: { th: "11 รายการของโปรแกรม 30–39 ปี", en: "The 11 checks of the age 30–39 program" }, items: BASE30 },
    ],
  },
  {
    code: "cu30", cat: "checkup", price: 1250, bg: "blue", img: cu30Img,
    short: { th: "อายุ 30–39 ปี", en: "Age 30–39" },
    name: { th: "โปรแกรมตรวจสุขภาพ อายุ 30–39 ปี", en: "Health checkup program, age 30–39" },
    desc: {
      th: "ตรวจสุขภาพประจำปีพื้นฐาน ดูการทำงานของเลือด ตับ ไต ไขมัน น้ำตาล ปัสสาวะ อุจจาระ และเอกซเรย์ปอด",
      en: "A basic annual checkup of your blood, liver, kidneys, lipids, sugar, urine and stool, plus a chest X-ray.",
    },
    groups: [{ items: BASE30 }],
  },
  {
    code: "culess30", cat: "checkup", price: 800, bg: "orange", img: cuLess30Img,
    short: { th: "อายุน้อยกว่า 30 ปี", en: "Under 30" },
    name: { th: "โปรแกรมตรวจสุขภาพ อายุน้อยกว่า 30 ปี", en: "Health checkup program, under 30" },
    desc: {
      th: "ตรวจสุขภาพประจำปีพื้นฐานสำหรับวัยเรียนและวัยเริ่มทำงาน ดูเม็ดเลือด น้ำตาล ไขมัน ตับ ไต ปัสสาวะ อุจจาระ และเอกซเรย์ปอด",
      en: "A basic annual checkup for students and young workers: blood count, sugar, lipids, liver, kidneys, urine, stool and a chest X-ray.",
    },
    groups: [{
      items: {
        th: [
          "ตรวจร่างกายโดยแพทย์",
          "ตรวจวัดสายตา (VA)",
          "เอกซเรย์ทรวงอกด้วยระบบดิจิตอล",
          "ตรวจความสมบูรณ์ของเม็ดเลือด (CBC)",
          "ตรวจระดับน้ำตาลในเลือด (FBS)",
          "ตรวจการทำงานของตับเบื้องต้น (ALT)",
          "ตรวจการทำงานของไต (BUN, Cr/eGFR)",
          "ตรวจปัสสาวะ",
          "ตรวจระดับกรดยูริกในเลือด",
          "ตรวจระดับไขมันคอเลสเตอรอลในเลือด",
          "ตรวจอุจจาระ",
        ],
        en: [
          "Physical examination by a doctor",
          "Visual acuity test (VA)",
          "Digital chest X-ray",
          "Complete blood count (CBC)",
          "Fasting blood sugar (FBS)",
          "Basic liver function (ALT)",
          "Kidney function (BUN, Cr/eGFR)",
          "Urinalysis",
          "Blood uric acid",
          "Blood cholesterol",
          "Stool examination",
        ],
      },
    }],
  },
  {
    code: "cert5", cat: "cert", price: 200, bg: "blue", img: certImg, covers: true,
    short: { th: "ตรวจ 5 โรค", en: "5-disease certificate" },
    name: { th: "บริการตรวจสุขภาพออกใบรับรองแพทย์ 5 โรค", en: "Health check and medical certificate for 5 diseases" },
    priceNote: { th: "ค่าบริการรวมค่าบริการทางการแพทย์แล้ว", en: "The price includes the medical service fee." },
    desc: {
      th: "ตรวจร่างกายและออกใบรับรองแพทย์ 5 โรค สำหรับสมัครเรียน สมัครสอบ สมัครงาน และทำใบขับขี่ หากมีรายการตรวจเฉพาะหรือแบบฟอร์มจากหน่วยงาน สามารถนำมาให้แพทย์ตรวจและเซ็นรับรองได้",
      en: "A physical examination and a medical certificate covering 5 diseases, for school and exam applications, job applications and driving licences. If you have specific tests or a form from an organisation, bring it and the doctor can examine you and sign it.",
    },
    groups: [{
      items: {
        th: [
          "วัณโรคในระยะแพร่เชื้อ",
          "โรคพิษสุราเรื้อรัง",
          "โรคติดยาเสพติดให้โทษ",
          "โรคติดต่อร้ายแรง",
          "โรคเท้าช้างในระยะปรากฏอาการเป็นที่น่ารังเกียจแก่สังคม",
        ],
        en: [
          "Tuberculosis in the infectious stage",
          "Chronic alcoholism",
          "Drug addiction",
          "Serious communicable diseases",
          "Elephantiasis at a visible stage that is objectionable to society",
        ],
      },
    }],
    hours: [
      { day: { th: "วันจันทร์–ศุกร์", en: "Monday–Friday" }, time: { th: "08.00–19.00 น.", en: "08:00–19:00" } },
      { day: { th: "วันเสาร์–อาทิตย์", en: "Saturday–Sunday" }, time: { th: "08.00–12.00 น.", en: "08:00–12:00" } },
    ],
  },
];

const FILTERS = ["all", "news", "checkup", "cert"];
const countItems = (p, lang) => (p.groups || []).reduce((n, g) => n + g.items[lang].length, 0);

export default function NewAndPackage({ go, openScreening }) {
  const t = useT();
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null);          // code of the package shown in detail
  const [pk, setPk] = useState(null);              // /my/packages (chosen by the screening)
  const [hasBooking, setHasBooking] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    Promise.all([api("/my/packages"), api("/my/booking")])
      .then(([p, b]) => { setPk(p); setHasBooking(!!b.booking); })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [open]);

  const hasPackages = !!pk && !pk.without_package && pk.packages.length > 0;

  function book() {
    if (!pk) return;
    if (hasBooking) return go("booking");           // one booking at a time: show it instead
    if (hasPackages) return go("selectday");
    setModalError(""); setAsking(true);             // no package yet: let them choose
  }

  async function screen(setErr) {
    setBusy(true); setErr("");
    try { await openScreening(); } catch (e) { setErr(e.message); setBusy(false); }
  }

  const current = open && CATALOG.find((p) => p.code === open);
  const L = t.lang;

  return (
    <>
      {current
        ? <Detail p={current} onBack={() => setOpen(null)} onBook={book} ready={!!pk} error={error} />
        : (
          <main className="np-page">
            <PageHead title={t.packagesTitle} onBack={() => go("home")} />
            {error && <div className="alert error">{error}</div>}
            {hasPackages && <Chosen pk={pk} hasBooking={hasBooking} go={go} busy={busy}
              onRescreen={() => screen(setError)} />}
            <div className="np-filters" role="group" aria-label={t.npFilterLabel}>
              {FILTERS.map((f) => (
                <button key={f} type="button" aria-pressed={filter === f}
                  className={"np-filter" + (filter === f ? " is-active" : "")} onClick={() => setFilter(f)}>
                  {t.npFilters[f]}
                </button>
              ))}
            </div>
            <ul className="np-grid">
              {CATALOG.filter((p) => filter === "all" || p.cat === filter).map((p) => (
                <li key={p.code}>
                  <button type="button" className="np-card" onClick={() => setOpen(p.code)}>
                    <span className={"np-card__top np-card__top--" + p.bg}>
                      <span className="np-card__text">
                        <span className="np-card__cat">{t.npFilters[p.cat]}</span>
                        <span className="np-card__short">{p.short[L]}</span>
                      </span>
                      <img className="np-card__img" src={p.img} alt="" loading="lazy" />
                    </span>
                    <span className="np-card__bottom">
                      <span className="np-card__text">
                        <span className="np-card__name">{p.name[L]}</span>
                        {p.price != null && <span className="np-card__price">{t.pkPrice(p.price)}</span>}
                      </span>
                      <IconArrowRight size={20} strokeWidth={2} className="np-card__chevron" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </main>
        )}
      {asking && (
        <SkipScreeningModal busy={busy} error={modalError} onScreen={() => screen(setModalError)}
          onSkip={() => go("selectday")} onClose={() => setAsking(false)} />
      )}
    </>
  );
}

function PageHead({ title, onBack }) {
  const t = useT();
  return (
    <div className="np-head">
      <button type="button" className="np-back" onClick={onBack} aria-label={t.back} title={t.back}>
        <IconArrowLeft size={28} strokeWidth={2} />
      </button>
      <h1 className="np-title">{title}</h1>
    </div>
  );
}

function Detail({ p, onBack, onBook, ready, error }) {
  const t = useT();
  const L = t.lang;
  const n = countItems(p, L);
  return (
    <main className="np-page np-page--detail">
      <PageHead title={t.npDetailTitle} onBack={onBack} />
      <div className="np-detail">
        <div className="np-detail__col">
          <h2 className="np-name">{p.name[L]}</h2>
          <p className="np-hospital">{t.npHospital}</p>
          <span className="np-tag">{t.npFilters[p.cat]}</span>
          {p.price != null && <div className="np-pricebox">
            <div className="np-pricebox__row">
              <span className="np-pricebox__label">{p.priceLabel ? p.priceLabel[L] : p.priceNote ? t.npFeeLabel : t.npPriceLabel}</span>
              <span className="np-pricebox__price">{t.pkPrice(p.price)}</span>
            </div>
            {p.priceNote && <span className="np-pricebox__note">{p.priceNote[L]}</span>}
          </div>}
          <section className="np-section np-section--line">
            {!p.sections && <h3 className="np-subtitle">{t.npInPackage}</h3>}
            <img className="np-poster" src={p.img} alt={p.name[L]} />
          </section>
        </div>
        {p.sections ? <News p={p} /> : <div className="np-detail__col">
          <p className="np-desc">{p.desc[L]}</p>
          <section className="np-section">
            <h3 className="np-subtitle">{p.covers ? t.npCovers(n) : t.npItems(n)}</h3>
            {p.groups.map((g, i) => (
              <div key={i} className="np-group">
                {g.title && <h4 className="np-group__title">{g.title[L]}</h4>}
                <ul className="np-list">
                  {g.items[L].map((it) => (
                    <li key={it}><IconTick size={20} strokeWidth={2} className="np-list__tick" /><span>{it}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
          {p.hours && (
            <section className="np-section">
              <h3 className="np-subtitle">{t.npHours}</h3>
              <table className="np-hours">
                <thead><tr><th scope="col">{t.npDay}</th><th scope="col">{t.npTime}</th></tr></thead>
                <tbody>
                  {p.hours.map((h) => (
                    <tr key={h.day.th}><td>{h.day[L]}</td><td>{h.time[L]}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
          {error && <div className="alert error">{error}</div>}
          <button type="button" className="np-book" onClick={onBook} disabled={!ready}>{t.npBook}</button>
        </div>}
      </div>
    </main>
  );
}

// News: an optional intro, then headed sections (a lead line, a list numbered in orange circles or with
// orange dots, a paragraph after it), then the note in a light box. No "จอง"; a price box only if it has one.
function News({ p }) {
  const L = useT().lang;
  return (
    <div className="np-detail__col">
      {p.intro && <p className="np-desc">{p.intro[L]}</p>}
      {p.sections.map((sec, k) => (
        <section key={k} className="np-section">
          <h3 className="np-subtitle">{sec.title[L]}</h3>
          {sec.lead && <p className="np-sec-text np-sec-text--lead">{sec.lead[L]}</p>}
          {sec.items && (sec.numbered ? (
            <ol className="np-tips">
              {sec.items[L].map((it, i) => (
                <li key={it}><span className="np-tips__num" aria-hidden="true">{i + 1}</span><span>{it}</span></li>
              ))}
            </ol>
          ) : (
            <ul className="np-tips np-tips--dots">
              {sec.items[L].map((it) => (
                <li key={it}><span className="np-tips__dot" aria-hidden="true" /><span>{it}</span></li>
              ))}
            </ul>
          ))}
          {sec.text && <p className="np-sec-text">{sec.text[L]}</p>}
        </section>
      ))}
      {p.note && <p className="np-note">{p.note[L]}</p>}
    </div>
  );
}

// The packages the screening chose and the preparation (moved here from the old "ดูทั้งหมด" page).
function Chosen({ pk, hasBooking, go, busy, onRescreen }) {
  const t = useT();
  return (
    <section className="np-chosen stack" aria-labelledby="np-chosen-title">
      <h2 id="np-chosen-title" className="np-subtitle">{t.pkChosen}</h2>
      {pk.packages.map((p) => (
        <div className="card" key={p.code}>
          <h3>{p.name}</h3>
          <p className="price">{p.price != null ? t.pkPrice(p.price) : t.pkPriceDefault}</p>
          <details>
            <summary>{t.pkItems(p.items.length)}</summary>
            <ul className="items">{p.items.map((i) => <li key={i.code}>{i.name}</li>)}</ul>
          </details>
        </div>
      ))}
      <Prep notes={pk.notes} fasting={pk.needs_fasting} />
      {hasBooking
        ? <button className="btn primary" onClick={() => go("booking")}>{t.pkViewBooking}</button>
        : <button className="btn primary" onClick={() => go("selectday")}>{t.pkBookOnline}</button>}
      <button className="btn ghost" onClick={onRescreen} disabled={busy}>{t.pkRescreen}</button>
    </section>
  );
}

function Prep({ notes, fasting }) {
  const t = useT();
  if (!notes.length) return <div className="card soft"><h3>{t.prepTitle}</h3><p>{t.prepNoFasting}</p></div>;
  return (
    <div className="card soft">
      <h3>{t.prepTitle}</h3>
      <ul className="items">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
      {fasting && <p className="muted">{t.prepFasting}</p>}
    </div>
  );
}

"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Languages } from "lucide-react";

export type Lang = "en" | "fil" | "ceb" | "hil";

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "fil", label: "Filipino" },
  { code: "ceb", label: "Cebuano" },
  { code: "hil", label: "Hiligaynon" },
];

const STORAGE_KEY = "alimacare:lang";
const EVENT = "alimacare:lang-change";

const en = {
  language: "Language",

  // Status page
  loading: "Loading patient status…",
  notFound: "Patient not found.",
  goRegistration: "Go to Registration",
  tryAgain: "Try Again",
  loadFailed: "We could not load this patient record.",
  retrying: "Retrying automatically…",
  patientId: "Patient ID",
  status: "Status",
  visitType: "Visit type",
  department: "Department",
  ticketNumber: "Ticket Number",
  position: "Position",
  nowServing: "Now serving",
  peopleAhead: "People Ahead",
  estWait: "Est. Wait",
  minutes: "{n} min",
  room: "Room",
  assignedDoctor: "Assigned Doctor",
  completedAt: "Completed At",
  backToRegistration: "Back to Registration",
  reviewing: "Reception is reviewing your intake and confirming your lane…",
  proceedToRoom: "Please proceed to Room {room}",

  st_PENDING_RECEPTION: "Please Stand By",
  st_APPROVED: "Approved",
  st_WAITING: "Waiting for Doctor",
  st_CALLED: "Your Turn!",
  st_ONGOING: "Consultation in Progress",
  st_COMPLETED: "Completed",
  st_CANCELLED: "Cancelled",
  st_NO_SHOW: "No Show",
  st_ARCHIVED: "Archived",

  visit_consultation: "Check-up / Consultation",
  visit_diagnostic: "Diagnostic Assessment",
  visit_emergency: "Emergency / Admission",

  // Alerts
  alertCalled: "It's your turn! Please proceed now.",
  alertNext: "You're next! Please get ready.",
  alertSoon: "Almost your turn! {n} ahead of you.",
  ok: "OK",
  alertPromptTitle: "Get notified when it's your turn",
  alertPromptBody:
    "Allow alerts to hear a sound and receive a notification when you are next and when you are called, even if you leave this page.",
  alertAllow: "Allow alerts",
  alertLater: "Not now",
  alertsOn: "Alerts are on",
  alertsOff: "Alerts are off",
  alertsPhoneOff: "Notifications are off",
  alertTurnOn: "Turn on",
  alertTurnOff: "Turn off",
  iosHint:
    "iPhone: to get alerts when this page is closed or your phone is asleep, tap Share, choose Add to Home Screen, then open AlimaCare from your home screen and turn on alerts there.",
  bgOn: "You will also be notified even if you leave this page. Alerts stop automatically when your visit is complete.",
  bgOff:
    "Keep this page open to hear alerts. Allow notifications to be alerted when you leave the page.",

  // Presence
  presenceFail: "Could not send. Please try again.",
  imReady: "I'm ready",
  readyPrompt: "You're next! Tap when you are ready.",
  presenceReady: "Reception knows you are ready.",

  // Cancel
  cancelVisit: "Cancel my visit",
  cancelAsk: "Cancel this visit? You will lose your place in line.",
  cancelYes: "Yes, cancel",
  cancelNo: "Keep my place",
  cancelFail: "Could not cancel. Please try again.",
  cancelledMsg: "Your visit was cancelled. You can register again anytime.",

  // Feedback
  fbTitle: "How was your visit?",
  fbPlaceholder: "Anything we can do better? (optional)",
  fbSubmit: "Send feedback",
  fbThanks: "Thank you for your feedback!",
  fbFail: "Could not send feedback. Please try again.",
  fbStars: "{n} of 5 stars",

  // Appointment self-service
  mgTitle: "Manage your appointment",
  mgIntro:
    "Enter your reference number and the mobile number you booked with.",
  mgLink: "Change or cancel this appointment",
  refLabel: "Reference number",
  phoneLabel: "Mobile number",
  find: "Find appointment",
  finding: "Looking…",
  mgNotFound: "We could not find an appointment with those details.",
  mgDoctor: "Doctor",
  mgDate: "Date",
  mgTime: "Time",
  mgPatient: "Patient",
  reschedule: "Reschedule",
  cancelAppt: "Cancel appointment",
  cancelApptAsk: "Cancel this appointment? The time will be released.",
  pickNewSlot: "Pick a new time",
  noSlots: "No open times in the next 7 days.",
  confirmNew: "Confirm new time",
  rescheduled: "Your appointment was moved.",
  cancelledAppt: "Your appointment was cancelled.",
  back: "Back",
  working: "Please wait…",
  ap_BOOKED: "Booked",
  ap_CONFIRMED: "Confirmed",
  ap_COMPLETED: "Completed",
  ap_CANCELLED: "Cancelled",
  ap_NO_SHOW: "No show",
  bookNew: "Book a new appointment",
};

export type MessageKey = keyof typeof en;
type Messages = Record<MessageKey, string>;

const fil: Messages = {
  language: "Wika",

  loading: "Kinukuha ang status ng pasyente…",
  notFound: "Hindi nahanap ang pasyente.",
  goRegistration: "Pumunta sa Pagpaparehistro",
  tryAgain: "Subukan Muli",
  loadFailed: "Hindi namin ma-load ang record ng pasyente.",
  retrying: "Awtomatikong sinusubukan muli…",
  patientId: "ID ng Pasyente",
  status: "Katayuan",
  visitType: "Uri ng bisita",
  department: "Departamento",
  ticketNumber: "Numero ng Ticket",
  position: "Posisyon",
  nowServing: "Kasalukuyang inaasikaso",
  peopleAhead: "Nauuna sa Iyo",
  estWait: "Tantiyang Hintay",
  minutes: "{n} min",
  room: "Silid",
  assignedDoctor: "Nakatalagang Doktor",
  completedAt: "Natapos Noong",
  backToRegistration: "Bumalik sa Pagpaparehistro",
  reviewing:
    "Sinusuri ng reception ang iyong impormasyon at kinukumpirma ang iyong lane…",
  proceedToRoom: "Pumunta po sa Silid {room}",

  st_PENDING_RECEPTION: "Mangyaring Maghintay",
  st_APPROVED: "Aprubado",
  st_WAITING: "Naghihintay ng Doktor",
  st_CALLED: "Ikaw Na!",
  st_ONGOING: "Nagpapatuloy ang Konsultasyon",
  st_COMPLETED: "Tapos Na",
  st_CANCELLED: "Kinansela",
  st_NO_SHOW: "Hindi Sumipot",
  st_ARCHIVED: "Naka-archive",

  visit_consultation: "Check-up / Konsultasyon",
  visit_diagnostic: "Diagnostic na Pagsusuri",
  visit_emergency: "Emergency / Admission",

  alertCalled: "Ikaw na! Pumunta na po ngayon.",
  alertNext: "Ikaw na ang susunod! Maghanda na po.",
  alertSoon: "Malapit na ang turn mo! {n} ang nauuna sa iyo.",
  ok: "OK",
  alertPromptTitle: "Maabisuhan kapag ikaw na",
  alertPromptBody:
    "Payagan ang mga alerto para makarinig ng tunog at makatanggap ng abiso kapag ikaw na ang susunod at kapag tinawag ka na, kahit umalis ka sa pahinang ito.",
  alertAllow: "Payagan ang alerto",
  alertLater: "Mamaya na",
  alertsOn: "Naka-on ang mga alerto",
  alertsOff: "Naka-off ang mga alerto",
  alertsPhoneOff: "Naka-off ang mga abiso",
  alertTurnOn: "I-on",
  alertTurnOff: "I-off",
  iosHint:
    "iPhone: para makatanggap ng alerto kahit sarado ang pahinang ito o naka-sleep ang telepono, pindutin ang Share, piliin ang Add to Home Screen, buksan ang AlimaCare mula sa home screen, at i-on ang mga alerto roon.",
  bgOn: "Aabisuhan ka pa rin kahit umalis ka sa pahinang ito. Awtomatikong titigil ang mga alerto kapag tapos na ang iyong bisita.",
  bgOff:
    "Panatilihing bukas ang pahinang ito para marinig ang mga alerto. Payagan ang notifications para maabisuhan kahit umalis ka sa pahina.",

  presenceFail: "Hindi naipadala. Pakisubukan muli.",
  imReady: "Handa na ako",
  readyPrompt: "Ikaw na ang susunod! Pindutin kapag handa ka na.",
  presenceReady: "Alam na ng reception na handa ka na.",

  cancelVisit: "Kanselahin ang bisita ko",
  cancelAsk: "Kakanselahin ang bisitang ito? Mawawala ang pwesto mo sa pila.",
  cancelYes: "Oo, kanselahin",
  cancelNo: "Panatilihin ang pwesto ko",
  cancelFail: "Hindi nakansela. Pakisubukan muli.",
  cancelledMsg:
    "Nakansela ang iyong bisita. Maaari kang magparehistro muli anumang oras.",

  fbTitle: "Kumusta ang iyong bisita?",
  fbPlaceholder: "May maipapabuti pa ba kami? (opsyonal)",
  fbSubmit: "Ipadala ang feedback",
  fbThanks: "Salamat sa iyong feedback!",
  fbFail: "Hindi naipadala ang feedback. Pakisubukan muli.",
  fbStars: "{n} sa 5 bituin",

  mgTitle: "Pamahalaan ang iyong appointment",
  mgIntro:
    "Ilagay ang iyong reference number at ang mobile number na ginamit mo sa pag-book.",
  mgLink: "Baguhin o kanselahin ang appointment na ito",
  refLabel: "Reference number",
  phoneLabel: "Mobile number",
  find: "Hanapin ang appointment",
  finding: "Hinahanap…",
  mgNotFound: "Walang nahanap na appointment sa mga detalyeng iyon.",
  mgDoctor: "Doktor",
  mgDate: "Petsa",
  mgTime: "Oras",
  mgPatient: "Pasyente",
  reschedule: "I-reschedule",
  cancelAppt: "Kanselahin ang appointment",
  cancelApptAsk: "Kakanselahin ang appointment na ito? Mapapalaya ang oras.",
  pickNewSlot: "Pumili ng bagong oras",
  noSlots: "Walang bakanteng oras sa susunod na 7 araw.",
  confirmNew: "Kumpirmahin ang bagong oras",
  rescheduled: "Nailipat ang iyong appointment.",
  cancelledAppt: "Nakansela ang iyong appointment.",
  back: "Bumalik",
  working: "Sandali lang po…",
  ap_BOOKED: "Naka-book",
  ap_CONFIRMED: "Kumpirmado",
  ap_COMPLETED: "Tapos Na",
  ap_CANCELLED: "Kinansela",
  ap_NO_SHOW: "Hindi Sumipot",
  bookNew: "Mag-book ng bagong appointment",
};

const ceb: Messages = {
  language: "Pinulongan",

  loading: "Gikuha ang status sa pasyente…",
  notFound: "Wala makita ang pasyente.",
  goRegistration: "Adto sa Registration",
  tryAgain: "Sulayi Pag-usab",
  loadFailed: "Dili namo ma-load ang rekord sa pasyente.",
  retrying: "Awtomatikong gisulayan pag-usab…",
  patientId: "ID sa Pasyente",
  status: "Kahimtang",
  visitType: "Matang sa pagbisita",
  department: "Departamento",
  ticketNumber: "Numero sa Ticket",
  position: "Posisyon",
  nowServing: "Gi-atiman karon",
  peopleAhead: "Nag-una Nimo",
  estWait: "Gibanabana nga Paabot",
  minutes: "{n} min",
  room: "Kwarto",
  assignedDoctor: "Gitudlong Doktor",
  completedAt: "Natapos Kanus-a",
  backToRegistration: "Balik sa Registration",
  reviewing:
    "Gisusi sa reception ang imong impormasyon ug gikumpirma ang imong lane…",
  proceedToRoom: "Palihog adto sa Kwarto {room}",

  st_PENDING_RECEPTION: "Palihog Paghulat",
  st_APPROVED: "Aprobado",
  st_WAITING: "Naghulat sa Doktor",
  st_CALLED: "Ikaw Na!",
  st_ONGOING: "Nagpadayon ang Konsultasyon",
  st_COMPLETED: "Humana",
  st_CANCELLED: "Gikansela",
  st_NO_SHOW: "Wala Motungha",
  st_ARCHIVED: "Naka-archive",

  visit_consultation: "Check-up / Konsultasyon",
  visit_diagnostic: "Diagnostic nga Eksaminasyon",
  visit_emergency: "Emergency / Admission",

  alertCalled: "Ikaw na! Palihog adto na karon.",
  alertNext: "Ikaw na ang sunod! Palihog andam na.",
  alertSoon: "Hapit na ang imong turno! {n} ang nag-una nimo.",
  ok: "OK",
  alertPromptTitle: "Pahibaloan ka kung ikaw na",
  alertPromptBody:
    "Allow-a ang mga alerto aron makadungog og tunog ug makadawat og pahibalo kung ikaw na ang sunod ug kung gitawag ka na, bisan mobiya ka niini nga panid.",
  alertAllow: "Allow-a ang alerto",
  alertLater: "Sa ulahi na lang",
  alertsOn: "Naka-on ang mga alerto",
  alertsOff: "Naka-off ang mga alerto",
  alertsPhoneOff: "Naka-off ang mga pahibalo",
  alertTurnOn: "I-on",
  alertTurnOff: "I-off",
  iosHint:
    "iPhone: aron makadawat og alerto bisan sirado kini nga panid o natulog ang telepono, i-tap ang Share, pilia ang Add to Home Screen, ablihi ang AlimaCare gikan sa home screen, ug i-on ang mga alerto didto.",
  bgOn: "Pahibaloan ka gihapon bisan mobiya ka sa kini nga panid. Awtomatikong mohunong ang mga alerto kung humana na ang imong pagbisita.",
  bgOff:
    "Ayaw isira kini nga panid aron madunggan ang mga alerto. Allow-a ang notifications aron mapahibalo ka bisan mobiya ka sa panid.",

  presenceFail: "Wala mapadala. Palihog sulayi pag-usab.",
  imReady: "Andam na ko",
  readyPrompt: "Ikaw na ang sunod! I-tap kung andam ka na.",
  presenceReady: "Nahibalo na ang reception nga andam ka na.",

  cancelVisit: "Kanselaha ang akong pagbisita",
  cancelAsk:
    "Kanselahon kini nga pagbisita? Mawala ang imong pwesto sa pila.",
  cancelYes: "Oo, kanselaha",
  cancelNo: "Tipigi ang akong pwesto",
  cancelFail: "Wala makansela. Palihog sulayi pag-usab.",
  cancelledMsg:
    "Nakansela ang imong pagbisita. Pwede ka mo-register pag-usab bisan kanus-a.",

  fbTitle: "Unsa ang imong pagbisita?",
  fbPlaceholder: "Naa pa bay mapaayo namo? (dili kinahanglan)",
  fbSubmit: "Ipadala ang feedback",
  fbThanks: "Salamat sa imong feedback!",
  fbFail: "Wala mapadala ang feedback. Palihog sulayi pag-usab.",
  fbStars: "{n} sa 5 ka bituon",

  mgTitle: "Dumala-a ang imong appointment",
  mgIntro:
    "Ibutang ang imong reference number ug ang mobile number nga gigamit nimo sa pag-book.",
  mgLink: "Usba o kanselaha kini nga appointment",
  refLabel: "Reference number",
  phoneLabel: "Mobile number",
  find: "Pangitaa ang appointment",
  finding: "Gipangita…",
  mgNotFound: "Walay makitang appointment sa mga detalye nga imong gibutang.",
  mgDoctor: "Doktor",
  mgDate: "Petsa",
  mgTime: "Oras",
  mgPatient: "Pasyente",
  reschedule: "I-reschedule",
  cancelAppt: "Kanselaha ang appointment",
  cancelApptAsk: "Kanselahon kini nga appointment? Ibalik ang oras.",
  pickNewSlot: "Pili og bag-ong oras",
  noSlots: "Walay bakante nga oras sa sunod nga 7 ka adlaw.",
  confirmNew: "Kumpirmaha ang bag-ong oras",
  rescheduled: "Gibalhin ang imong appointment.",
  cancelledAppt: "Nakansela ang imong appointment.",
  back: "Balik",
  working: "Palihog paghulat…",
  ap_BOOKED: "Naka-book",
  ap_CONFIRMED: "Gikumpirma",
  ap_COMPLETED: "Humana",
  ap_CANCELLED: "Gikansela",
  ap_NO_SHOW: "Wala Motungha",
  bookNew: "Mag-book og bag-ong appointment",
};

const hil: Messages = {
  language: "Hambal",

  loading: "Ginakuha ang status sang pasyente…",
  notFound: "Wala makita ang pasyente.",
  goRegistration: "Lakat sa Registration",
  tryAgain: "Libua Liwat",
  loadFailed: "Indi namon ma-load ang rekord sang pasyente.",
  retrying: "Awtomatiko nga ginatilawan liwat…",
  patientId: "ID sang Pasyente",
  status: "Kahimtangan",
  visitType: "Tipo sang pagbisita",
  department: "Departamento",
  ticketNumber: "Numero sang Ticket",
  position: "Posisyon",
  nowServing: "Ginaatipan subong",
  peopleAhead: "Una sa Imo",
  estWait: "Gin-banabana nga Hulat",
  minutes: "{n} min",
  room: "Kuwarto",
  assignedDoctor: "Gintalana nga Doktor",
  completedAt: "Natapos Sang",
  backToRegistration: "Balik sa Registration",
  reviewing:
    "Ginasuri sang reception ang imo impormasyon kag ginakumpirma ang imo lane…",
  proceedToRoom: "Palihog lakat sa Kuwarto {room}",

  st_PENDING_RECEPTION: "Palihog Hulat",
  st_APPROVED: "Aprobado",
  st_WAITING: "Nagahulat sa Doktor",
  st_CALLED: "Ikaw Na!",
  st_ONGOING: "Nagapadayon ang Konsultasyon",
  st_COMPLETED: "Tapos Na",
  st_CANCELLED: "Gin-kansela",
  st_NO_SHOW: "Wala Nagpakita",
  st_ARCHIVED: "Naka-archive",

  visit_consultation: "Check-up / Konsultasyon",
  visit_diagnostic: "Diagnostic nga Pagsusi",
  visit_emergency: "Emergency / Admission",

  alertCalled: "Ikaw na! Palihog lakat na subong.",
  alertNext: "Ikaw na ang masunod! Palihog handa na.",
  alertSoon: "Malapit na ang imo turno! {n} ang una sa imo.",
  ok: "OK",
  alertPromptTitle: "Pahibaluan ka kon ikaw na",
  alertPromptBody:
    "Allow-a ang mga alerto agud makabati sang tunog kag makabaton sang pahibalo kon ikaw na ang masunod kag kon ginatawag ka na, bisan maghalin ka sa sini nga pahina.",
  alertAllow: "Allow-a ang alerto",
  alertLater: "Sa ulihi na lang",
  alertsOn: "Naka-on ang mga alerto",
  alertsOff: "Naka-off ang mga alerto",
  alertsPhoneOff: "Naka-off ang mga pahibalo",
  alertTurnOn: "I-on",
  alertTurnOff: "I-off",
  iosHint:
    "iPhone: agud makabaton sang alerto bisan sirado ini nga pahina ukon natulog ang telepono, i-tap ang Share, pilia ang Add to Home Screen, buksi ang AlimaCare halin sa home screen, kag i-on ang mga alerto didto.",
  bgOn: "Pahibaluan ka pa man bisan maghalin ka sa sini nga pahina. Awtomatiko nga mag-untat ang mga alerto kon tapos na ang imo pagbisita.",
  bgOff:
    "Ayaw sira-a ini nga pahina agud mabatian ang mga alerto. Allow-a ang notifications agud mapahibaluan ka bisan maghalin ka sa pahina.",

  presenceFail: "Wala mapadala. Palihog libua liwat.",
  imReady: "Handa na ako",
  readyPrompt: "Ikaw na ang masunod! I-tap kon handa ka na.",
  presenceReady: "Nahibalo na ang reception nga handa ka na.",

  cancelVisit: "Kanselaha ang akon pagbisita",
  cancelAsk: "Kanselahon ini nga pagbisita? Mawala ang imo pwesto sa pila.",
  cancelYes: "Huo, kanselaha",
  cancelNo: "Tipigi ang akon pwesto",
  cancelFail: "Wala makansela. Palihog libua liwat.",
  cancelledMsg:
    "Nakansela ang imo pagbisita. Puwede ka mag-register liwat bisan kon ano.",

  fbTitle: "Kamusta ang imo pagbisita?",
  fbPlaceholder: "May mapaayo pa bala kami? (indi kinahanglan)",
  fbSubmit: "Ipadala ang feedback",
  fbThanks: "Salamat sa imo feedback!",
  fbFail: "Wala mapadala ang feedback. Palihog libua liwat.",
  fbStars: "{n} sa 5 ka bituon",

  mgTitle: "Dumalahi ang imo appointment",
  mgIntro:
    "Ibutang ang imo reference number kag ang mobile number nga gin-gamit mo sa pag-book.",
  mgLink: "Islan ukon kanselaha ini nga appointment",
  refLabel: "Reference number",
  phoneLabel: "Mobile number",
  find: "Pangitaa ang appointment",
  finding: "Ginapangita…",
  mgNotFound: "Wala sing makita nga appointment sa sina nga mga detalye.",
  mgDoctor: "Doktor",
  mgDate: "Petsa",
  mgTime: "Oras",
  mgPatient: "Pasyente",
  reschedule: "I-reschedule",
  cancelAppt: "Kanselaha ang appointment",
  cancelApptAsk: "Kanselahon ini nga appointment? Mabalik ang oras.",
  pickNewSlot: "Pili sang bag-o nga oras",
  noSlots: "Wala sing bakante nga oras sa masunod nga 7 ka adlaw.",
  confirmNew: "Kumpirmaha ang bag-o nga oras",
  rescheduled: "Nabalhin ang imo appointment.",
  cancelledAppt: "Nakansela ang imo appointment.",
  back: "Balik",
  working: "Palihog hulat…",
  ap_BOOKED: "Naka-book",
  ap_CONFIRMED: "Gin-kumpirma",
  ap_COMPLETED: "Tapos Na",
  ap_CANCELLED: "Gin-kansela",
  ap_NO_SHOW: "Wala Nagpakita",
  bookNew: "Mag-book sang bag-o nga appointment",
};

const MESSAGES: Record<Lang, Messages> = { en, fil, ceb, hil };

function isLang(value: string | null): value is Lang {
  return value === "en" || value === "fil" || value === "ceb" || value === "hil";
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getSnapshot(): Lang {
  const stored = localStorage.getItem(STORAGE_KEY);
  return isLang(stored) ? stored : "en";
}

function getServerSnapshot(): Lang {
  return "en";
}

/** Current language plus a translate function: t("key", { n: 3 }). */
export function useI18n() {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setLang = useCallback((next: Lang) => {
    localStorage.setItem(STORAGE_KEY, next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      let text = MESSAGES[lang][key] ?? en[key];
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.replaceAll(`{${name}}`, String(value));
        }
      }
      return text;
    },
    [lang]
  );

  return { lang, setLang, t };
}

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();

  return (
    <label
      className={`inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 ${className}`}
    >
      <Languages className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">{t("language")}</span>
      <select
        value={lang}
        onChange={(event) => setLang(event.target.value as Lang)}
        className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-700"
      >
        {LANGUAGES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}

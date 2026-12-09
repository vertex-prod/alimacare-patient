"use client";

import { useCallback } from "react";

/**
 * All patient-facing text for the status, alert and appointment screens, in
 * one place. English only; t("key", { n: 3 }) fills {n}-style placeholders.
 */
const en = {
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
  reviewing:
    "Please stay near the reception area. You will be called to a station for your weight, height and blood pressure check.",
  stationTitle: "Please proceed to",
  stationBody: "for your weight, height and blood pressure check.",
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
  alertReception: "You are being called. Please proceed to {station}.",
  alertSoon: "Almost your turn! {n} ahead of you.",
  ok: "OK",
  alertPromptTitle: "Turn on sound alerts?",
  alertPromptBody:
    "AlimaCare will play a sound and send a notification when you are next in line and when it is your turn, even if you leave this page. You will only be asked once.",
  alertAllow: "Allow",
  alertLater: "Not now",
  iosHint:
    "iPhone: to get alerts when this page is closed or your phone is asleep, tap Share, choose Add to Home Screen, then open AlimaCare from your home screen and turn on alerts there.",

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

export function useI18n() {
  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      let text: string = en[key];
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.replaceAll(`{${name}}`, String(value));
        }
      }
      return text;
    },
    []
  );

  return { t };
}

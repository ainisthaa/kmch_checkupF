import React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AddToListIcon,
  BrainIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  CalendarXIcon,
  CheckmarkCircle02Icon,
  Cancel01Icon,
  Clock01Icon,
  File01Icon,
  FileClockIcon,
  FileViewIcon,
  HealtcareIcon,
  HeartPulseIcon,
  Home07Icon,
  InformationCircleIcon,
  MedicalFileIcon,
  PropertyEditIcon,
  Stethoscope02Icon,
  TaskDaily01Icon,
  Tick02Icon,
  UserCircleIcon,
  UserAiIcon,
  UserIcon,
  ViewIcon,
} from "@hugeicons/core-free-icons";

// Hugeicons (free, stroke 1.5) named in the Home design spec. Colour comes from CSS (currentColor).
const make = (icon) =>
  function Icon({ size = 24, ...rest }) {
    return (
      <HugeiconsIcon
        icon={icon}
        size={size}
        color="currentColor"
        strokeWidth={1.5}
        aria-hidden="true"
        focusable="false"
        {...rest}
      />
    );
  };

export const IconHome = make(Home07Icon);
export const IconPropertyEdit = make(PropertyEditIcon);
export const IconTaskDaily = make(TaskDaily01Icon);
export const IconUserCircle = make(UserCircleIcon);
export const IconCalendarX = make(CalendarXIcon);
export const IconStethoscope = make(Stethoscope02Icon);
export const IconAddToList = make(AddToListIcon);
export const IconHealthcare = make(HealtcareIcon); // "healtcare" is Hugeicons' own spelling
export const IconCalendar = make(Calendar03Icon);
export const IconUser = make(UserIcon);
export const IconInfo = make(InformationCircleIcon);
export const IconUserAi = make(UserAiIcon);
export const IconArrowRight = make(ArrowRight01Icon);
export const IconArrowLeft = make(ArrowLeft01Icon);
export const IconTick = make(Tick02Icon);
export const IconHeartPulse = make(HeartPulseIcon);
export const IconBrain = make(BrainIcon);
export const IconView = make(ViewIcon);
export const IconClose = make(Cancel01Icon);
export const IconFile = make(File01Icon);
export const IconClock = make(Clock01Icon);
export const IconFileView = make(FileViewIcon);
export const IconFileClock = make(FileClockIcon);
export const IconCheck = make(CheckmarkCircle02Icon);
export const IconMedicalFile = make(MedicalFileIcon); // stands in for "medical-documentation" (not in the free set)

// The "ดูทั้งหมด" chevron is a plain 6 x 12 shape in the spec, not a named icon.
export const Chevron = () => (
  <svg
    width="6"
    height="12"
    viewBox="0 0 6 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M1 1l4 5-4 5" />
  </svg>
);

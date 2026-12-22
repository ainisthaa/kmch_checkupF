import React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon, ArrowRight02Icon, Calendar03Icon, CancelCircleIcon, ChartColumnIcon, CheckmarkCircle02Icon,
  DatabaseSync01Icon, Edit02Icon, Home07Icon, HourglassIcon, Logout03Icon, Chair02Icon, Settings02Icon,
  Task01Icon, Tick02Icon, UserMultipleIcon, ViewIcon,
  Sun03Icon, SunsetIcon, BloodIcon, PencilEdit02Icon, ArrowUpRight01Icon,
  AddCircleIcon, ArrowLeft01Icon, Clock01Icon, Add01Icon, MinusSignIcon, InformationCircleIcon, Call02Icon, Cancel01Icon, MedicalFileIcon, Search01Icon, LayoutTable02Icon,
  RefreshIcon, Delete02Icon, Copy01Icon,
  CalendarRemove01Icon, SquareLock02Icon, Upload04Icon, Download04Icon, Xls01Icon, ArrowDown01Icon,
} from "@hugeicons/core-free-icons";

// Icons for the staff pages (header, Home dashboard). Hugeicons free set, same as the patient pages.
// Colour follows the text (currentColor); decorative, so hidden from screen readers.
const ICONS = {
  home: Home07Icon, bookings: Calendar03Icon, medhis: DatabaseSync01Icon, seats: Chair02Icon, settings: Settings02Icon,
  logout: Logout03Icon, pending: HourglassIcon, confirmed: CheckmarkCircle02Icon, canceled: CancelCircleIcon,
  queue: UserMultipleIcon, chart: ChartColumnIcon, task: Task01Icon, arrow: ArrowRight02Icon, chevron: ArrowRight01Icon,
  view: ViewIcon, edit: Edit02Icon, tick: Tick02Icon,
  table: LayoutTable02Icon, search: Search01Icon, close: Cancel01Icon, prev: ArrowLeft01Icon, call: Call02Icon,
  package: MedicalFileIcon, addon: AddCircleIcon,
  clock: Clock01Icon, plus: Add01Icon, minus: MinusSignIcon, info: InformationCircleIcon,
  sun: Sun03Icon, sunset: SunsetIcon, blood: BloodIcon, pencil: PencilEdit02Icon, upright: ArrowUpRight01Icon,
  refresh: RefreshIcon, trash: Delete02Icon, copy: Copy01Icon,
  holidays: CalendarRemove01Icon, lock: SquareLock02Icon, upload: Upload04Icon, download: Download04Icon,
  file: Xls01Icon, down: ArrowDown01Icon,
};

export default function Ic({ name, size = 18, strokeWidth = 1.8, className = "" }) {
  return (
    <HugeiconsIcon icon={ICONS[name]} size={size} color="currentColor" strokeWidth={strokeWidth}
      className={"ic " + className} aria-hidden="true" />
  );
}

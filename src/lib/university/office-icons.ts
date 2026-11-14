import {
  AwardIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  FileSearchIcon,
  GlobeIcon,
  GraduationCapIcon,
  ListIcon,
  type LucideIcon,
  MessageSquareTextIcon,
  MonitorPlayIcon,
  NotebookPenIcon,
  ScaleIcon,
  ScanSearchIcon,
} from "lucide-react";

/*===== Office Link Icons =====*/

/** A tool's icon, by name, as an office's document stores it. */
export const OFFICE_LINK_ICONS = [
  "system",
  "classroom",
  "courseware",
  "thesis",
  "plagiarism",
  "certificate",
  "regulations",
  "guide",
  "calendar",
  "list",
  "contact",
  "website",
] as const;

export type OfficeLinkIcon = (typeof OFFICE_LINK_ICONS)[number];

/** The Lucide icon for each name an office's link can carry (`OFFICE_LINK_ICONS`). */
export const LINK_ICONS: Record<OfficeLinkIcon, LucideIcon> = {
  system: GraduationCapIcon,
  classroom: MonitorPlayIcon,
  courseware: NotebookPenIcon,
  thesis: FileSearchIcon,
  plagiarism: ScanSearchIcon,
  certificate: AwardIcon,
  regulations: ScaleIcon,
  guide: BookOpenIcon,
  calendar: CalendarDaysIcon,
  list: ListIcon,
  contact: MessageSquareTextIcon,
  website: GlobeIcon,
};

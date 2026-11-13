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

import type { OfficeLinkIcon } from "#/orpc/office/constants";

/*===== Labels =====*/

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

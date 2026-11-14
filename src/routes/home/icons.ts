import {
  BookMarkedIcon,
  FactoryIcon,
  FileTextIcon,
  FlaskConicalIcon,
  type LucideIcon,
  MessagesSquareIcon,
  SproutIcon,
} from "lucide-react";

import type { HOME_ICONS } from "#/content/home";

/*===== Icons =====*/

/** The pictures for the icon names the home page's document stores. */
export const ICONS: Record<(typeof HOME_ICONS)[number], LucideIcon> = {
  "book-marked": BookMarkedIcon,
  sprout: SproutIcon,
  factory: FactoryIcon,
  "flask-conical": FlaskConicalIcon,
  form: FileTextIcon,
  talk: MessagesSquareIcon,
};

import { cva } from "class-variance-authority";
import { composeStyles, defineStyles, joinStyles } from "../styles";

/*===== Shared Styles =====*/

const twSharedStyles = defineStyles({
  layout: "group/toggle inline-flex shrink-0 items-center justify-center gap-1.5",
  typography: "font-semibold whitespace-nowrap",
  interaction: "cursor-pointer transition-colors duration-200",
  focus:
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
  disabled: "disabled:pointer-events-none disabled:opacity-45",
  icon: "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
});

/*===== Appearance =====*/

// `chip` is the filter tag over a list (the phone book's offices, the systems' groups): a hairline pill that fills pine
// when pressed, its count turning gold (`data-slot=toggle-count`). `ghost` is a plain pressed/unpressed button.
const twVariant = defineStyles({
  chip: {
    geometry: "rounded-full border",
    appearance: "border-border bg-card text-heading",
    hover: "hover:border-border-strong hover:bg-accent",
    state:
      "data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:hover:bg-primary-hover",
    stateCount:
      "**:data-[slot=toggle-count]:text-muted-foreground data-pressed:**:data-[slot=toggle-count]:text-highlight",
  },
  ghost: {
    geometry: "rounded-md",
    appearance: "bg-transparent text-muted-foreground",
    hover: "hover:bg-accent hover:text-heading",
    state: "data-pressed:bg-accent data-pressed:text-heading",
  },
  // An answer on a form, one of a row (a scale's points): it carries a control's edge (`input`, 3:1 on paper and card
  // in both themes, where `border` is a 1.3:1 hairline) and the choice card's shape, so it reads as a control beside the
  // form's inputs. Chosen, it fills pine with a `brand-text` edge, which keeps the fill's outline clear on the dark card.
  option: {
    geometry: "rounded-sm border",
    appearance: "border-input bg-background text-heading",
    hover: "hover:border-muted-foreground hover:bg-accent",
    state:
      "data-pressed:border-brand-text data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:hover:bg-primary-hover",
  },
  // A tool for editing, which alone is cyan: the writing page's toolbar.
  edit: {
    geometry: "rounded-sm",
    appearance: "bg-transparent text-heading",
    hover: "hover:bg-accent",
    focus: "focus-visible:outline-edit-edge",
    state: "data-popup-open:bg-edit-surface data-pressed:bg-edit-surface data-pressed:text-edit",
  },
});

// 40px keeps the tap target on phones; `sm` is for a dense row on a desktop-only panel, and `tool` for a toolbar's buttons.
const twSize = defineStyles({
  default: { geometry: "h-10 px-4", typography: "text-caption" },
  sm: { geometry: "h-8 px-3", typography: "text-caption" },
  tool: { geometry: "h-9 min-w-9 px-2", typography: "text-caption", icon: "[&_svg:not([class*='size-'])]:size-4.5" },
});

/*===== Class Composition =====*/

const toggleVariants = cva(joinStyles(twSharedStyles), {
  variants: {
    variant: composeStyles(twVariant),
    size: composeStyles(twSize),
  },
  defaultVariants: { variant: "chip", size: "default" },
});

export { toggleVariants, twVariant, twSize };

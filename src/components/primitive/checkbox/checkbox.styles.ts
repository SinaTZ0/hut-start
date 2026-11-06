import { defineStyles, joinStyles } from "../styles";

/*===== Box Styles =====*/

// The radio item's square sibling: the same border, focus ring and invalid edge, so a list of checkboxes reads like a
// list of radios beside it.
const twBoxStyles = defineStyles({
  layout: "peer relative flex shrink-0 items-center justify-center",
  // `after` widens the tap target past the 18px box without moving the layout.
  geometry: "size-4.5 rounded-xs border after:absolute after:-inset-x-3 after:-inset-y-2",
  appearance: "border-input bg-background shadow-sm",
  interaction: "transition-colors duration-200 outline-none",
  hover: "hover:border-muted-foreground",
  focus:
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
  // Inside a choice card (a FieldLabel wrapping a Field) the card draws the ring instead.
  focusCard: "group-has-focus-visible/field-label:outline-none",
  // The pine fill is 2.5:1 on the dark card; a `brand-text` edge keeps the ticked box's outline clear there.
  state: "data-checked:border-brand-text data-checked:bg-primary data-checked:text-primary-foreground",
  disabled: "disabled:cursor-not-allowed disabled:opacity-45",
  invalid: "aria-invalid:border-destructive aria-invalid:data-checked:border-brand-text",
});

const twIndicatorStyles = defineStyles({
  layout: "grid place-content-center",
  icon: "[&>svg]:size-3.5 [&>svg]:stroke-3",
});

const checkboxClasses = joinStyles(twBoxStyles);
const checkboxIndicatorClasses = joinStyles(twIndicatorStyles);

export { checkboxClasses, checkboxIndicatorClasses };

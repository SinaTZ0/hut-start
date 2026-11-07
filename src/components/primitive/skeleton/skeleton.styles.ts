import { defineStyles, joinStyles } from "../styles";

/*===== Skeleton =====*/

// A placeholder block in the quiet `muted` fill. The pulse is the only motion, and reduced motion holds it still.
const twSkeletonStyles = defineStyles({
  geometry: "rounded-sm",
  appearance: "bg-muted",
  state: "animate-pulse",
  motion: "motion-reduce:animate-none",
});

export const skeletonClasses = joinStyles(twSkeletonStyles);

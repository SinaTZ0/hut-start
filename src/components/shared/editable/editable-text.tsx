import { useEffect, useRef, useState } from "react";

import { cn } from "#/lib/utils";

/*===== Editable Text =====*/

/** What the browser shows as the text; `innerText` because it reads line breaks the way they look. */
function readText(element: HTMLElement): string {
  return element.innerText.trim();
}

/**
 * Text typed in place, keeping the font, size, direction and wrapping of the page around it. Click away or press Enter
 * to commit (Enter is a new line in `multiline` text); Esc puts back what was there.
 *
 * The browser owns the element's text once it is edited: React sets it once, at render, and later changes go through
 * the effect below. A text child that React kept updating would overwrite what's being typed.
 */
export function EditableText({
  value,
  label,
  multiline = false,
  focusOnMount = false,
  pending = false,
  className,
  onCommit,
  onLeaveUnchanged,
}: {
  value: string;
  /** Names the text for screen readers, and shows in its place while it's empty. */
  label: string;
  multiline?: boolean;
  focusOnMount?: boolean;
  /** While a save runs, the typed text stays on screen. After it, the text follows `value`, so a failed save reverts. */
  pending?: boolean;
  className?: string;
  /** Called on leaving with changed text, already trimmed. */
  onCommit: (text: string) => void;
  onLeaveUnchanged?: () => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [initialText] = useState(value);
  // What the text was on focus. A refresh that lands mid-edit can't make untouched text look changed.
  const textOnFocus = useRef(value);

  useEffect(() => {
    const element = ref.current;
    if (element && !pending && document.activeElement !== element) element.textContent = value;
  }, [value, pending]);

  useEffect(() => {
    if (focusOnMount) ref.current?.focus();
  }, [focusOnMount]);

  return (
    <span
      ref={ref}
      tabIndex={0}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- An input can't keep the page's text layout; that's the point of this component.
      role="textbox"
      aria-label={label}
      aria-multiline={multiline}
      data-placeholder={label}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      className={cn(
        "block min-w-8 cursor-text editable-edge whitespace-pre-wrap data-placeholder-when-empty",
        className,
      )}
      // Text inside a link edits instead of navigating.
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onFocus={(event) => {
        textOnFocus.current = readText(event.currentTarget);
      }}
      onBlur={(event) => {
        const text = readText(event.currentTarget);
        if (text !== textOnFocus.current) {
          onCommit(text);
          return;
        }
        event.currentTarget.textContent = value;
        onLeaveUnchanged?.();
      }}
      onKeyDown={(event) => {
        // The arrows and Space move the caret or type here. An accordion or tabs around the text would take them.
        event.stopPropagation();
        // Enter also confirms a Persian or other IME's composition; that one must not save.
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape") {
          event.currentTarget.textContent = textOnFocus.current;
          event.currentTarget.blur();
        } else if (event.key === "Enter" && !multiline) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    >
      {initialText}
    </span>
  );
}

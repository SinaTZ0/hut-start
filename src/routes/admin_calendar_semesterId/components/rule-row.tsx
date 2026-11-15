import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from "lucide-react";

import { Button } from "#/components/primitive/button/button";
import { LocalizedField } from "#/components/shared/localized-field/localized-field";
import type { LocalizedText } from "#/lib/localized-text";
import { CALENDAR_LIMITS } from "#/orpc/calendar/constants";
import { m } from "#/paraglide/messages";
import type { DraftRule } from "./semester-editor";

/*===== Rule Row =====*/

/** One rule, in both languages, numbered as the calendar numbers it; moving it renumbers it, and the dates follow. */
export function RuleRow({
  rule,
  number,
  first,
  last,
  problem,
  onChange,
  onMove,
  onRemove,
}: {
  rule: DraftRule;
  number: number;
  first: boolean;
  last: boolean;
  problem: string | undefined;
  onChange: (text: LocalizedText) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const label = m.calendar_admin_rule_number({ number });

  return (
    <li className="flex items-start gap-3 rounded-lg border bg-card p-4">
      <div className="min-w-0 grow">
        <LocalizedField
          label={label}
          value={rule.text}
          onChange={onChange}
          max={CALENDAR_LIMITS.rule}
          problem={problem}
          multiline
        />
      </div>
      <div className="mt-7 flex flex-col gap-1.5">
        <Button
          type="button"
          variant="edit-outline"
          size="icon-sm"
          aria-label={m.calendar_admin_move_up({ name: label })}
          disabled={first}
          onClick={() => onMove(-1)}
        >
          <ArrowUpIcon />
        </Button>
        <Button
          type="button"
          variant="edit-outline"
          size="icon-sm"
          aria-label={m.calendar_admin_move_down({ name: label })}
          disabled={last}
          onClick={() => onMove(1)}
        >
          <ArrowDownIcon />
        </Button>
        <Button
          type="button"
          variant="edit-quiet"
          size="icon-sm"
          aria-label={m.calendar_admin_remove_rule({ name: label })}
          onClick={onRemove}
        >
          <Trash2Icon />
        </Button>
      </div>
    </li>
  );
}

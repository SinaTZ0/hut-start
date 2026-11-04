import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "#/components/primitive/accordion/accordion";
import { useEditing } from "#/components/shared/editable/edit-mode";
import { EditableListItem } from "#/components/shared/editable/editable";
import type { Office } from "#/orpc/office/contract";

/*===== FAQ List =====*/

/**
 * The questions visitors ask the office most, each opening to its answer. In edit mode a question is typed in place, so
 * the trigger can't be a real button, whose content a browser may not let you type in. The chevron still opens it.
 */
export function FaqList({ officeId, faq }: { officeId: string; faq: Office["faq"] }) {
  const editing = useEditing();

  return (
    <Accordion className="max-w-3xl">
      {faq.map((entry, index) => (
        // By place: that's how an edit names it, and the item stays open while its question changes.
        // oxlint-disable-next-line react/no-array-index-key
        <AccordionItem key={index} value={index}>
          <AccordionTrigger {...(editing ? { nativeButton: false, render: <div /> } : {})}>
            <EditableListItem
              target="office.faq.question"
              id={officeId}
              index={index}
              value={entry.question}
              className="grow"
            />
          </AccordionTrigger>
          <AccordionContent>
            <p>
              <EditableListItem target="office.faq.answer" id={officeId} index={index} value={entry.answer} />
            </p>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

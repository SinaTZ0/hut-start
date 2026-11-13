import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "#/components/primitive/accordion/accordion";
import { useEditing } from "#/components/shared/editable/edit-mode";
import { Editable } from "#/components/shared/editable/editable";
import { at, type LibraryContent } from "../content";

/*===== Questions =====*/

/**
 * The questions visitors ask the library most, each opening to its answer. In edit mode a question is typed in place, so
 * the trigger can't be a real button, whose content a browser may not let you type in. The chevron still opens it.
 */
export function Questions({ entries }: { entries: LibraryContent["faq"]["entries"] }) {
  const editing = useEditing();

  return (
    <Accordion className="max-w-3xl">
      {entries.map((entry) => (
        <AccordionItem key={entry.id} value={entry.id}>
          <AccordionTrigger {...(editing ? { nativeButton: false, render: <div /> } : {})}>
            <Editable target={at(`faq.entries[id=${entry.id}].question`)} value={entry.question} className="grow" />
          </AccordionTrigger>
          <AccordionContent>
            <p>
              <Editable target={at(`faq.entries[id=${entry.id}].answer`)} value={entry.answer} />
            </p>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

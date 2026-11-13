import { LinkIcon } from "lucide-react";

import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "#/components/primitive/item/item";
import { useEditing } from "#/components/shared/editable/edit-mode";
import { Editable, EditableInPopup } from "#/components/shared/editable/editable";
import { hostOf, LinkRow } from "#/components/shared/link-row/link-row";
import { formatNumber } from "#/lib/locale";
import { cn } from "#/lib/utils";
import { m } from "#/paraglide/messages";
import { at, type CardList as List } from "../content";

/*===== Card List =====*/

/**
 * One of the office's lists without pictures (the council). A list whose every entry leads somewhere is a list of link
 * rows that stand on cards on a wide screen; otherwise a numbered index of ruled rows, a link row only where an entry
 * has a page. Names alone are short enough for three columns.
 */
export function CardList({ list }: { list: List }) {
  const editing = useEditing();
  const namesOnly = list.items.every((item) => !item.text);
  const allLinks = list.items.every((item) => item.href);

  return (
    <ItemGroup
      variant={allLinks ? "strips" : namesOnly ? "index-wide" : "index"}
      className={cn(allLinks && namesOnly && "lg:grid-cols-3")}
    >
      {list.items.map((item, index) => {
        const path = `lists[id=${list.id}].items[id=${item.id}]` as const;
        const title = <Editable target={at(`${path}.title`)} value={item.title} />;
        const text = item.text && <Editable target={at(`${path}.text`)} value={item.text} />;
        return item.href ? (
          <LinkRow
            key={item.id}
            href={item.href}
            title={title}
            description={text}
            number={index + 1}
            // An entry that leads off this site is its own page on the office's old site.
            action={hostOf(item.href) ? m.office_list_details() : undefined}
            linkControl={
              editing ? <EditableInPopup target={at(`${path}.href`)} value={item.href} icon={LinkIcon} /> : undefined
            }
          />
        ) : (
          <li key={item.id}>
            <Item className="h-full">
              <ItemMedia variant="number">{formatNumber(index + 1)}</ItemMedia>
              <ItemContent>
                <ItemTitle>{title}</ItemTitle>
                {text && (
                  <ItemDescription>
                    <bdi>{text}</bdi>
                  </ItemDescription>
                )}
              </ItemContent>
            </Item>
          </li>
        );
      })}
    </ItemGroup>
  );
}

import React from "react";
import { useRouter } from "expo-router";
import { Divider, ListRow, Surface, type ListRowProps } from "@/components/ds";

export interface LinkRow extends Pick<ListRowProps, "icon" | "title" | "subtitle"> {
  route: string;
}

/** A card of rows that each open a screen. */
export function LinkList({ rows }: { rows: readonly LinkRow[] }) {
  const router = useRouter();
  return (
    <Surface padding="md">
      {rows.map(({ route, ...row }, i) => (
        <React.Fragment key={i}>
          {i > 0 ? <Divider /> : null}
          <ListRow {...row} onPress={() => router.push(route as never)} />
        </React.Fragment>
      ))}
    </Surface>
  );
}

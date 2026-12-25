import React, { useEffect, useState } from "react";
import * as Clipboard from "expo-clipboard";
import { Button, Notice, Sheet, Surface, Text } from "@/components/ds";
import { describeRun, type Run } from "@/lib/last-steps/last-steps";
import { deleteProblems, lastProblems } from "@/lib/last-steps/phone";

/** After the app closed by itself: what it was doing, to pass on or to delete. */
export function ProblemNotice() {
  const [problems, setProblems] = useState<Run[]>([]);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    lastProblems().then(setProblems, () => {});
  }, []);

  const latest = problems.at(-1);
  if (!latest) return null;
  const text = problems.map(describeRun).join("\n\n");
  return (
    <>
      <Notice
        tone="warning"
        title={latest.onScreen ? "The app closed by itself" : "A page could not be shown"}
        body="The last steps before that are kept on this phone."
        action={{ label: "See the steps", onPress: () => setOpen(true) }}
      />
      <Sheet visible={open} onClose={() => setOpen(false)} title="The last steps">
        <Text tone="muted">Nothing is sent. Copy them to pass them on.</Text>
        <Surface padding="md">
          <Text variant="caption" selectable>{text}</Text>
        </Surface>
        <Button label={copied ? "Copied" : "Copy"} icon="content-copy" confirmed={copied} onPress={() => Clipboard.setStringAsync(text).then(setCopied, () => {})} fullWidth />
        <Button label="Delete" icon="delete-outline" variant="ghost" destructive onPress={() => deleteProblems().then(() => setProblems([]), () => {})} fullWidth />
      </Sheet>
    </>
  );
}

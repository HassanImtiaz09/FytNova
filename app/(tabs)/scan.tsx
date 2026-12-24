/** Body scan: paused. Earlier results can still be read. */
import React from "react";
import { useRouter } from "expo-router";
import { Button, Divider, Header, ListRow, Notice, Screen, SectionHeader, Surface } from "@/components/ds";
import { LinkList } from "@/components/navigation/link-list";
import { dayText } from "@/components/progress/trend-chart";
import { amountText } from "@/lib/progress/trend";
import { useBodyScans } from "@/lib/progress/use-body-scans";

export default function BodyScanScreen() {
  const router = useRouter();
  const scans = useBodyScans();
  return (
    <Screen header={<Header back />} title="Body scan.">
      <Notice
        title="Paused for now"
        body="An AI guessed your body fat from a photo and drew you at other sizes. Nobody has checked how good those guesses are, so it stays off until someone has."
      />
      <LinkList
        rows={[
          { icon: "photo-library", title: "Progress photos", subtitle: "Compare your own photos", route: "/progress-photos" },
          { icon: "monitor-weight", title: "Body trends", subtitle: "Weight and body fat you measure", route: "/progress-dashboard" },
        ]}
      />
      {scans.length > 0 ? (
        <>
          <SectionHeader title="Earlier scans" />
          <Surface padding="md">
            {[...scans].reverse().map((scan, i) => (
              <React.Fragment key={scan.date}>
                {i > 0 ? <Divider /> : null}
                <ListRow title={dayText(new Date(scan.date).getTime())} value={scan.bodyFatPercent ? `AI guess ${amountText(scan.bodyFatPercent, "%")}` : undefined} />
              </React.Fragment>
            ))}
          </Surface>
          {scans.length > 1 ? <Button label="Compare their photos" variant="secondary" onPress={() => router.push("/progress-photos")} /> : null}
        </>
      ) : null}
    </Screen>
  );
}

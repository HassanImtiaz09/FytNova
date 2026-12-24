/** The AI coach: one chat, kept on this phone. */
import React, { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, View } from "react-native";
import { Button, CutBox, Divider, Header, IconButton, ListRow, Notice, Screen, Sheet, Surface, Text, TextField } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { cut, space } from "@/design/tokens";
import type { ChatMessage } from "@/lib/coach/chat-store";
import { useCoachChat, type Trouble } from "@/lib/coach/use-coach-chat";
import { useThemeScheme } from "@/lib/theme-provider";

const LONGEST_QUESTION = 2000;

const TROUBLE: Record<Trouble, { title: string; body: string }> = {
  limit: { title: "This month's answers are used up", body: "You get new ones on the first of next month." },
  failed: { title: "The coach did not answer", body: "Your question is still here. Check your connection, or try again in a few minutes." },
};

function Bubble({ role, content }: ChatMessage) {
  const mine = role === "user";
  return (
    <View accessible accessibilityLabel={`${mine ? "You" : "Coach"}: ${content}`} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "88%" }}>
      <CutBox cut={cut.chip} corners={[mine ? "bl" : "br"]} fill={mine ? UI.raised : UI.surface} stroke={UI.borderDecorative} style={{ padding: space.md }}>
        <Text selectable>{content}</Text>
      </CutBox>
    </View>
  );
}

function Opening({ todayTitle, onAsk }: { todayTitle: string | null; onAsk: (question: string) => void }) {
  const questions = [
    todayTitle ? `What matters most in ${todayTitle} today?` : "What should I do on a rest day?",
    "I only have 20 minutes. What should I do?",
    "How do I know when to add weight?",
  ];
  return (
    <>
      <Notice
        title="An AI answers"
        body="Your messages, goal, today's plan and last five workouts are sent to an AI service. It can be wrong, and it is not medical advice."
      />
      <Surface padding="md">
        {questions.map((question, i) => (
          <React.Fragment key={question}>
            {i > 0 ? <Divider /> : null}
            <ListRow icon="chat-bubble-outline" title={question} onPress={() => onAsk(question)} />
          </React.Fragment>
        ))}
      </Surface>
    </>
  );
}

export default function CoachScreen() {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const { messages, waiting, trouble, todayTitle, send, retry, clear } = useCoachChat();
  const [draft, setDraft] = useState("");
  const [clearing, setClearing] = useState(false);
  const question = draft.trim();
  const started = !!messages?.length;

  const ask = () => {
    if (!question || waiting || !messages) return;
    send(question);
    setDraft("");
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: UI.canvas }}>
      <Screen
        header={<Header back title={started ? "Coach" : undefined} right={started ? <IconButton icon="delete-outline" label="Clear this chat" onPress={() => setClearing(true)} /> : null} />}
        title={started ? undefined : "Ask the coach."}
        followEnd={started}
        footer={
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <View style={{ flex: 1 }}>
              <TextField
                label="Your question"
                hideLabel
                placeholder="Ask about your training"
                value={draft}
                onChange={setDraft}
                maxLength={LONGEST_QUESTION}
                returnKeyType="send"
                submitBehavior="submit"
                onSubmitEditing={ask}
              />
            </View>
            <IconButton icon="send" label="Send" tone="selected" disabled={!question || waiting || !messages} onPress={ask} />
          </View>
        }
      >
        {messages && !started ? <Opening todayTitle={todayTitle} onAsk={send} /> : null}
        {messages?.map((message, index) => <Bubble key={index} {...message} />)}
        {waiting ? (
          <View accessible accessibilityLiveRegion="polite" accessibilityLabel="The coach is thinking" style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <ActivityIndicator color={UI.selected} />
            <Text tone="muted">Thinking</Text>
          </View>
        ) : null}
        {trouble ? <Notice tone="warning" {...TROUBLE[trouble]} action={trouble === "failed" ? { label: "Try again", onPress: retry } : undefined} /> : null}
      </Screen>
      <Sheet visible={clearing} onClose={() => setClearing(false)} title="Clear this chat?">
        <Text tone="muted">It is only kept on this phone, so it cannot be brought back.</Text>
        <Button
          label="Clear chat"
          destructive
          onPress={() => {
            clear();
            setClearing(false);
          }}
        />
        <Button label="Keep it" variant="ghost" onPress={() => setClearing(false)} />
      </Sheet>
    </KeyboardAvoidingView>
  );
}

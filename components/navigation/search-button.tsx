import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { IconButton, ListRow, Sheet, Text, TextField } from "@/components/ds";
import { searchDestinations, type Destination } from "@/lib/navigation/destinations";

/** Search across every screen and tool in the app. */
export function SearchButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const results = searchDestinations(text);
  const close = () => {
    setOpen(false);
    setText("");
  };
  const go = ({ route }: Destination) => {
    close();
    router.push(route as never);
  };
  return (
    <>
      <IconButton icon="search" label="Search" onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={close} title="Search">
        <TextField
          label="Search screens and tools"
          hideLabel
          icon="search"
          placeholder="Where to?"
          value={text}
          onChange={setText}
          onSubmitEditing={() => results[0] && go(results[0])}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="go"
        />
        <View>
          {results.map((result) => (
            <ListRow key={result.route} icon={result.icon} title={result.title} onPress={() => go(result)} />
          ))}
        </View>
        {results.length === 0 ? <Text tone="muted" align="center">Nothing by that name. Try another word.</Text> : null}
      </Sheet>
    </>
  );
}

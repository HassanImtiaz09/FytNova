import React from "react";
import { View } from "react-native";
import { Heading } from "@/components/ds";
import { size } from "@/design/tokens";
import { SearchButton } from "./search-button";

/** The top of Train, Fuel, Progress and You: the tab's name, and search. */
export function TabHeader({ title }: { title: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: size.target }}>
      <Heading slash="before">{title}</Heading>
      <SearchButton />
    </View>
  );
}

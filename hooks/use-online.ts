import { useEffect, useState } from "react";
import NetInfo from "@react-native-community/netinfo";

/** False only while the phone is sure that it has no connection. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => NetInfo.addEventListener(({ isConnected }) => setOnline(isConnected !== false)), []);
  return online;
}

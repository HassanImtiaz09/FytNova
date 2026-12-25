import { useState } from "react";
import { roundTo, typedNumber } from "./format";

export interface TypedNumberProps {
  /** Null while nothing has been entered, which is not the same as 0. */
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  decimals?: number;
}

/**
 * A number someone types. It counts from the first digit: on a phone, tapping a
 * button such as "Log set" does not take the cursor out of the box first.
 */
export function useTypedNumber({ value, onChange, min = 0, max = 9999, decimals = 0 }: TypedNumberProps) {
  const [typing, setTyping] = useState<{ text: string; number: number | null } | null>(null);
  const [before, setBefore] = useState(value);
  if (value !== before) {
    setBefore(value);
    // Changed by something else, such as the clock of a timed set. Show that instead.
    if (typing && typing.number !== null && typing.number !== value) setTyping(null);
  }
  return {
    text: typing ? typing.text : value === null ? "" : String(roundTo(value, decimals)),
    type: (text: string) => {
      const number = typedNumber(text, { min, max, decimals });
      setTyping({ text, number: number === undefined ? value : number });
      if (number !== undefined) onChange(number);
    },
    /** Shows the number the way it was understood. */
    finish: () => setTyping(null),
  };
}

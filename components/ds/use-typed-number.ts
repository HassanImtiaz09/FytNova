import { useState } from "react";
import { roundTo, typedNumber } from "./format";

export interface TypedNumberProps {
  /** Null while nothing has been entered, which is not the same as 0. */
  value: number | null;
  onChange: (value: number | null) => void;
  /** An emptied box keeps the number it had, instead of becoming null. */
  required?: boolean;
  min?: number;
  max?: number;
  decimals?: number;
}

/**
 * A number someone types. It counts from the first digit: on a phone, tapping a
 * button such as "Log set" does not take the cursor out of the box first.
 */
export function useTypedNumber({ value, onChange, required, min = 0, max = 9999, decimals = 0 }: TypedNumberProps) {
  const [typing, setTyping] = useState<{ text: string; number: number | null } | null>(null);
  // Something else can change the number too, such as the clock of a timed set. Then that is shown.
  const text = typing && typing.number === value ? typing.text : value === null ? "" : String(roundTo(value, decimals));
  return {
    text,
    type: (typed: string) => {
      const entered = typedNumber(typed, { min, max, decimals });
      const counts = entered !== undefined && !(required && entered === null);
      // On a busy phone two keystrokes can come before `value` is up to date, so the last one typed goes first.
      setTyping((before) => ({ text: typed, number: counts ? entered : before ? before.number : value }));
      if (counts) onChange(entered);
    },
    /** Shows the number the way it was understood. */
    finish: () => setTyping(null),
  };
}

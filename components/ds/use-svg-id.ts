import { useId } from "react";

/** A name no other drawing on the page uses. Browsers look gradients up across the whole document. */
export const useSvgId = (name: string) => `${name}${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

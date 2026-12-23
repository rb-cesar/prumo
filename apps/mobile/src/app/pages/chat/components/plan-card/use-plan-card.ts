import { useState } from "react";

export function usePlanCard(startsOpen: boolean) {
  const [isAdjusting, setIsAdjusting] = useState(startsOpen);
  return {
    view: { isAdjusting },
    actions: { toggleAdjusting: () => setIsAdjusting((current) => !current) },
  };
}

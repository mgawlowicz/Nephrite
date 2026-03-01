import { useState } from "react";

export function useToast() {
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  return {
    toast,
    showSuccess: (message: string) =>
      setToast({ message, type: "success" }),
    showError: (message: string) =>
      setToast({ message, type: "error" }),
    clear: () => setToast(null),
  };
}

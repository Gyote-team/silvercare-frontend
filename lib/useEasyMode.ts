"use client";
import { useEffect, useState } from "react";

export function useEasyMode() {
  const [easy, setEasy] = useState(false);
  useEffect(() => {
    const sync = () => setEasy(document.documentElement.dataset.easyMode === "true");
    sync(); window.addEventListener("silvercare:display-settings", sync);
    return () => window.removeEventListener("silvercare:display-settings", sync);
  }, []);
  return easy;
}

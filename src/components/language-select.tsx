"use client";

import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function LanguageSelect({ language }: { language: "en" | "th" }) {
  const router = useRouter();

  function changeLanguage(value: string) {
    if (value !== "en" && value !== "th") return;
    document.cookie = `language=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
    router.refresh();
  }

  return (
    <Select value={language} onValueChange={changeLanguage}>
      <SelectTrigger aria-label={language === "th" ? "ภาษา" : "Language"} className="language-select-trigger"><SelectValue>{language === "th" ? "ไทย" : "English"}</SelectValue></SelectTrigger>
      <SelectContent fitContent>
        <SelectItem value="th">ไทย</SelectItem>
        <SelectItem value="en">English</SelectItem>
      </SelectContent>
    </Select>
  );
}

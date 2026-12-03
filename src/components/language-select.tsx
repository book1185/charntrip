"use client";

import { translate } from "@/lib/messages";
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
      <SelectTrigger aria-label={translate(language === "th", "languageSelect", "language")} className="language-select-trigger"><SelectValue>{translate(language === "th", "languageSelect", language === "th" ? "thai" : "english")}</SelectValue></SelectTrigger>
      <SelectContent fitContent>
        <SelectItem value="th">{translate(language === "th", "languageSelect", "thai")}</SelectItem>
        <SelectItem value="en">{translate(language === "th", "languageSelect", "english")}</SelectItem>
      </SelectContent>
    </Select>
  );
}

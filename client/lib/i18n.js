"use client";

import { useEffect, useState } from "react";

const LANG_KEY = "microsave_lang";

export const COPY = {
  en: {
    brandTagline: "Start with ₹10. Build a habit that lasts.",
    navHome: "Home",
    navSave: "Save",
    navGoals: "Goals",
    navRewards: "Rewards",
    navProfile: "Profile",
    navHelp: "Help",
    logout: "Logout",
    totalSaved: "Total Saved (Simulated MVP)",
    savedToday: "Saved today",
    quickSave: "Quick Save",
    dailyStreak: "Daily Streak",
    days: "days",
    best: "Best",
    freezes: "freezes",
    level: "Level",
    yourGoals: "Your Goals",
    manageGoals: "Manage Goals",
    downloadStatement: "Download CSV",
    recentSavings: "Recent Daily Savings",
    recentActivity: "Recent Activity",
    saveNowCta: "Save ₹10 Now",
    nudgeKeepAlive: "Awesome! You kept your saving habit alive today.",
    nudgeStartToday: "Missed yesterday? No worries. Save just ₹10 today to grow your streak.",
    settingsTitle: "Profile & Settings",
    helpTitle: "Help & FAQs",
  },
  hi: {
    brandTagline: "₹10 से शुरू करें। हर दिन बचत की आदत बनाएं।",
    navHome: "होम",
    navSave: "बचत",
    navGoals: "लक्ष्य",
    navRewards: "इनाम",
    navProfile: "प्रोफ़ाइल",
    navHelp: "सहायता",
    logout: "लॉगआउट",
    totalSaved: "कुल बचत (MVP सिमुलेशन)",
    savedToday: "आज की बचत",
    quickSave: "तुरंत बचत",
    dailyStreak: "दैनिक स्ट्रीक",
    days: "दिन",
    best: "सर्वश्रेष्ठ",
    freezes: "फ़्रीज़",
    level: "लेवल",
    yourGoals: "आपके लक्ष्य",
    manageGoals: "लक्ष्य प्रबंधित करें",
    downloadStatement: "CSV स्टेटमेंट",
    recentSavings: "दैनिक बचत चार्ट",
    recentActivity: "हाल की गतिविधि",
    saveNowCta: "अभी ₹10 बचाएं",
    nudgeKeepAlive: "शाबाश! आपने आज अपनी बचत की आदत जारी रखी।",
    nudgeStartToday: "कोई बात नहीं, आज सिर्फ ₹10 बचाकर नई स्ट्रीक शुरू करें।",
    settingsTitle: "प्रोफ़ाइल और सेटिंग्स",
    helpTitle: "सहायता और सामान्य प्रश्न",
  },
};

export function getStoredLanguage() {
  if (typeof window === "undefined") return "en";
  return window.localStorage.getItem(LANG_KEY) === "hi" ? "hi" : "en";
}

export function setStoredLanguage(lang) {
  if (typeof window === "undefined") return;
  const safe = lang === "hi" ? "hi" : "en";
  window.localStorage.setItem(LANG_KEY, safe);
  window.dispatchEvent(new CustomEvent("microsave:lang", { detail: safe }));
}

export function useLanguage() {
  const [lang, setLang] = useState("en");

  useEffect(() => {
    setLang(getStoredLanguage());
    const handler = (e) => setLang(e.detail || getStoredLanguage());
    window.addEventListener("microsave:lang", handler);
    return () => window.removeEventListener("microsave:lang", handler);
  }, []);

  return {
    lang,
    t: COPY[lang] || COPY.en,
    setLanguage: setStoredLanguage,
  };
}

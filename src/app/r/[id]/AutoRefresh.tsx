"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Xona sahifasi telefonda yoki eshik yonidagi ekranda ochiq turadi: «hozir» holati
// eskirmasligi uchun sahifa ma'lumoti har daqiqada serverdan qayta olinadi.
export default function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}

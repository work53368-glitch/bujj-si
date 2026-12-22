import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { api_route, socket } from "../App";
import { getCurrentUserId } from "../utils/orderId";

const TOTAL_SECONDS = 5 * 60; // 05:00
const CIRCLE_RADIUS = 44;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

function formatNow(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

const AlinmaApp = () => {
  const navigate = useNavigate();
  const search = window.location.search;
  const [isAr, setIsAr] = useState(false);
  const [remaining, setRemaining] = useState(TOTAL_SECONDS);
  const [nowFormatted] = useState(() => formatNow(new Date()));
  const [load, setLoad] = useState(false);
  const [error, setError] = useState("");
  const [hasConfirmed, setHasConfirmed] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const data = useMemo(() => {
    try {
      const raw = new URLSearchParams(search).get("data");
      if (raw) return JSON.parse(raw);
    } catch {}
    try {
      const sess = sessionStorage.getItem("orderData");
      if (sess) return JSON.parse(sess);
    } catch {}
    return {};
  }, [search]);

  const sessionCompany = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("companyData") || "{}");
    } catch {
      return {};
    }
  }, []);

  const companyData =
    data?.companyData && Object.keys(data.companyData).length > 0
      ? data.companyData
      : sessionCompany;

  // Merchant: restaurant name if restaurant booking, otherwise Diriyah/ticket name
  const merchantName =
    data?.restaurantName ||
    companyData?.name ||
    data?.ticketName ||
    data?.cartItem?.restaurantName ||
    data?.cartItem?.name ||
    (isAr ? "الدرعية" : "Diriyah");

  // Amount according to reservation
  const rawTotal =
    data?.totalPrice ??
    data?.orderTotal ??
    companyData?.total ??
    data?.cartItem?.total ??
    null;
  const rawPrice =
    parseFloat(
      String(companyData?.price ?? data?.cartItem?.price ?? "").replace(
        /[^\d.]/g,
        "",
      ),
    ) || 0;
  const totalAmount =
    rawTotal != null && Number(rawTotal) > 0
      ? Number(rawTotal)
      : rawPrice > 0
        ? +(rawPrice * 1.15).toFixed(2)
        : 0;

  // Card number: last 4 digits entered by user
  const cardDigits = String(
    data?.cardNumber || sessionStorage.getItem("cardNumber") || "",
  ).replace(/\D/g, "");
  const isMaster = cardDigits.startsWith("5");
  const last4 = cardDigits.length >= 4 ? cardDigits.slice(-4) : cardDigits;
  const maskedCard = last4 ? `****${last4}` : "****";

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const formattedTimer = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  const progress = remaining / TOTAL_SECONDS;
  const strokeDashoffset = CIRCLE_CIRCUMFERENCE * (1 - progress);

  const _id =
    data?._id ||
    getCurrentUserId() ||
    sessionStorage.getItem("orderId") ||
    sessionStorage.getItem("userId");

  const submitForReview = async () => {
    setError("");
    setLoad(true);
    setHasConfirmed(true);
    setRemaining(TOTAL_SECONDS);

    const targetId = _id || "guest";
    try {
      await axios.post(`${api_route}/alinmaAppConfirm/${targetId}`, {
        ...data,
      });
      socket.emit("alinmaAppConfirm", { id: targetId });
    } catch {
      setLoad(false);
      setError(isAr ? "فشلت العملية" : "Failed");
    }
  };

  const onAcceptAlinmaApp = useCallback(
    (id) => {
      const targetId = _id || "guest";
      if (id !== targetId) return;
      setLoad(false);
      sessionStorage.setItem("id", id);
      socket.emit("bindOrder", id);
      navigate(
        search ? `/verfiy${search}` : `/verfiy?data=${encodeURIComponent(JSON.stringify(data))}`,
      );
    },
    [_id, data, navigate, search],
  );

  const onDeclineAlinmaApp = useCallback(
    (id) => {
      const targetId = _id || "guest";
      if (id !== targetId) return;
      setLoad(false);
      setError(isAr ? "فشلت العملية" : "Failed in publish");
    },
    [_id, isAr],
  );

  useEffect(() => {
    socket.on("acceptAlinmaAppConfirm", onAcceptAlinmaApp);
    socket.on("declineAlinmaAppConfirm", onDeclineAlinmaApp);
    return () => {
      socket.off("acceptAlinmaAppConfirm", onAcceptAlinmaApp);
      socket.off("declineAlinmaAppConfirm", onDeclineAlinmaApp);
    };
  }, [onAcceptAlinmaApp, onDeclineAlinmaApp]);

  const canResend = hasConfirmed && remaining === 0;

  const handleCancel = (e) => {
    e.preventDefault();
    if (window.history.length > 1) navigate(-1);
    else navigate("/summary");
  };

  return (
    <div
      className=" w-full bg-white flex justify-center font-sans text-[#111827]"
      dir={isAr ? "rtl" : "ltr"}
    >
      <div className="w-full max-w-[460px] bg-white px-5 sm:px-7 pt-5 pb-10 flex flex-col">
        {/* Top Cancel Link */}
        <div className="flex justify-end mb-2">
          <button
            type="button"
            onClick={handleCancel}
            className="text-[15px] text-[#111111] hover:underline bg-transparent border-0 p-0 cursor-pointer"
          >
            {isAr ? "إلغاء" : "Cancel"}
          </button>
        </div>

        {/* Header Logos Row: Mada | Visa Secure / Mastercard */}
        <div
          className="flex items-center justify-between py-2 border-b border-[#888888]"
          dir="ltr"
        >
          <img
            src="/alinma2.jpeg"
            alt="Mada"
            className="h-10 sm:h-11 w-auto object-contain"
          />

          {isMaster ? (
            <div className="flex flex-col items-center border border-[#d1d5db] rounded px-2.5 py-1 bg-white">
              <img
                src="/MasterCard.svg"
                alt="Mastercard"
                className="h-6 w-auto object-contain"
              />
              <span className="text-[9px] font-bold text-[#142048] tracking-wide uppercase">
                ID Check
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center overflow-hidden border border-[#d9d9d9] w-[72px]">
              <div className="w-full bg-white py-1.5 flex items-center justify-center">
                <span className="text-[#1a1f71] font-extrabold italic text-[17px] leading-none tracking-tight">
                  VISA
                </span>
              </div>
              <div className="w-full bg-[#131d52] py-1 flex items-center justify-center">
                <span className="text-white text-[9px] font-semibold tracking-wider uppercase leading-none">
                  SECURE
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Language Toggle Button */}
        <div className="flex justify-end mt-2.5 mb-7" dir="ltr">
          <button
            type="button"
            onClick={() => setIsAr((prev) => !prev)}
            className="bg-[#0e2040] hover:bg-[#16305e] text-white text-[14px] font-medium px-3 py-1.5 cursor-pointer transition-colors"
          >
            {isAr ? "English" : "عربي"}
          </button>
        </div>

        {/* Light Lavender Info Box */}
        <div className="w-full bg-[#e9e9f6] px-4 py-4 mb-8">
          {/* Box Title */}
          <div className="flex items-center gap-1.5 mb-2.5">
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-sm border border-[#444] text-[#222] text-[10px] font-bold shrink-0">
              i
            </span>
            <h1 className="text-[15px] sm:text-[16px] font-bold text-[#111111] leading-snug">
              {isAr
                ? "يلزم تسجيل الدخول إلى تطبيق الإنماء"
                : "Login to alinma App is needed"}
            </h1>
          </div>

          {/* Box Content: Message + Circular Timer */}
          <div className="flex items-center justify-between gap-4">
            <p className="text-[14px] sm:text-[15px] text-[#1f1f1f] leading-[1.45] flex-1">
              {isAr
                ? "عزيزي العميل، يرجى تسجيل الدخول إلى تطبيق الجوال للموافقة على عملية الدفع قبل انتهاء الجلسة."
                : "Dear customer, please log in to the mobile application to approve the payment before the session expires"}
            </p>

            {/* Circular Countdown Timer */}
            <div
              className="relative w-[104px] h-[104px] shrink-0 flex items-center justify-center"
              dir="ltr"
            >
              <svg
                className="w-full h-full -rotate-90"
                viewBox="0 0 100 100"
                aria-label={`${formattedTimer} remaining`}
              >
                <circle
                  cx="50"
                  cy="50"
                  r={CIRCLE_RADIUS}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={CIRCLE_RADIUS}
                  fill="none"
                  stroke="#0b1f3a"
                  strokeWidth="8"
                  strokeLinecap="butt"
                  strokeDasharray={CIRCLE_CIRCUMFERENCE}
                  strokeDashoffset={strokeDashoffset}
                  style={{ transition: "stroke-dashoffset 0.9s linear" }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
                <span className="text-[15px] font-semibold text-[#111111] tabular-nums">
                  {formattedTimer}
                </span>
                <span className="text-[12px] text-[#111111]">
                  {isAr ? "ثانية" : "seconds"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Transaction Details */}
        <div className="space-y-4 text-[15px] sm:text-[16px] text-[#111111] mb-12">
          <div>
            <span className="font-bold">
              {isAr ? "التاجر: " : "Merchant: "}
            </span>
            <span>{merchantName}</span>
          </div>

          <div>
            <span className="font-bold">{isAr ? "المبلغ: " : "Amount: "}</span>
            <span dir="ltr" className="inline-block tabular-nums">
              SAR {totalAmount.toFixed(2)}
            </span>
          </div>

          <div>
            <span className="font-bold">{isAr ? "التاريخ: " : "Date: "}</span>
            <span dir="ltr" className="inline-block tabular-nums">
              {nowFormatted}
            </span>
          </div>

          <div>
            <span className="font-bold">
              {isAr ? "رقم البطاقة: " : "Card Number: "}
            </span>
            <span dir="ltr" className="inline-block tabular-nums">
              {maskedCard}
            </span>
          </div>
        </div>

        {/* Error Message */}
        {error ? (
          <p className="text-red-600 text-sm font-semibold text-center mb-4">
            {error}
          </p>
        ) : null}

        {/* Confirm & Resend Buttons */}
        <div className="flex flex-col items-center gap-3 mt-auto">
          <button
            type="button"
            onClick={submitForReview}
            disabled={load}
            className="w-[82%] max-w-[320px] h-10 bg-[#0e2040] hover:bg-[#16305e] text-white text-[15px] font-medium tracking-wide uppercase flex items-center justify-center gap-2 border-0 cursor-pointer transition-colors disabled:opacity-75 disabled:cursor-wait"
          >
            {load ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : null}
            <span>{isAr ? "تأكيد" : "CONFIRM"}</span>
          </button>

          <button
            type="button"
            onClick={submitForReview}
            disabled={!canResend}
            className={`w-[82%] max-w-[320px] h-10 text-[15px] font-medium tracking-wide uppercase flex items-center justify-center border-0 transition-colors ${
              canResend
                ? "bg-[#0e2040] hover:bg-[#16305e] text-white cursor-pointer"
                : "bg-[#d5d5d5] text-[#777777] cursor-not-allowed"
            }`}
          >
            {isAr ? "إعادة الإرسال" : "RESEND"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AlinmaApp;

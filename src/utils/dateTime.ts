/**
 * Real-time date and time utility functions and hooks for MUT Shuttle Bus
 */
import { useState, useEffect } from 'react';

const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

const THAI_MONTHS_FULL = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

const THAI_DAYS = [
  'วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'
];

const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

/**
 * Returns today's date in YYYY-MM-DD format using local timezone
 */
export function getTodayDateStr(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns tomorrow's date in YYYY-MM-DD format using local timezone
 */
export function getTomorrowDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns current timestamp in YYYY-MM-DD HH:mm:ss format
 */
export function getCurrentDateTimeStr(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  const secs = String(d.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${mins}:${secs}`;
}

/**
 * Format date string (YYYY-MM-DD) or Date object into Thai format
 */
export function formatThaiDate(
  dateInput: string | Date,
  options: {
    showDayOfWeek?: boolean;
    showYear?: boolean;
    shortMonth?: boolean;
    relative?: boolean;
  } = {}
): string {
  if (!dateInput) return '';

  let d: Date;
  let rawDateStr = '';

  if (typeof dateInput === 'string') {
    rawDateStr = dateInput.substring(0, 10);
    const [year, month, day] = rawDateStr.split('-').map(Number);
    if (!year || !month || !day) return dateInput;
    d = new Date(year, month - 1, day);
  } else {
    d = dateInput;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    rawDateStr = `${year}-${month}-${day}`;
  }

  const today = getTodayDateStr();
  const tomorrow = getTomorrowDateStr();

  const dayOfWeek = THAI_DAYS[d.getDay()];
  const dayNum = d.getDate();
  const monthName = options.shortMonth !== false ? THAI_MONTHS_SHORT[d.getMonth()] : THAI_MONTHS_FULL[d.getMonth()];
  const thaiYear = d.getFullYear() + 543;

  let baseDate = `${dayNum} ${monthName}`;
  if (options.showYear !== false) {
    baseDate += ` ${thaiYear}`;
  }

  if (options.showDayOfWeek) {
    baseDate = `${dayOfWeek}ที่ ${baseDate}`;
  }

  if (options.relative) {
    if (rawDateStr === today) {
      return `วันนี้ (${baseDate})`;
    }
    if (rawDateStr === tomorrow) {
      return `พรุ่งนี้ (${baseDate})`;
    }
  }

  return baseDate;
}

/**
 * Format time to Thai format (HH:mm:ss น. or HH:mm น.)
 */
export function formatThaiTime(dateInput?: Date | string, withSeconds = true): string {
  let d = new Date();
  if (dateInput instanceof Date) {
    d = dateInput;
  } else if (typeof dateInput === 'string') {
    if (dateInput.length === 5) {
      // HH:mm format
      return `${dateInput} น.`;
    }
    d = new Date(dateInput);
  }

  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  const secs = String(d.getSeconds()).padStart(2, '0');

  return withSeconds ? `${hours}:${mins}:${secs} น.` : `${hours}:${mins} น.`;
}

/**
 * React hook that gives a live ticking real-time clock (updates every 1000ms)
 */
export function useRealtimeClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const hours = String(now.getHours()).padStart(2, '0');
  const mins = String(now.getMinutes()).padStart(2, '0');
  const secs = String(now.getSeconds()).padStart(2, '0');

  const timeStr = `${hours}:${mins}:${secs}`;
  const shortTimeStr = `${hours}:${mins}`;
  const todayStr = getTodayDateStr();
  const tomorrowStr = getTomorrowDateStr();

  const thaiDayOfWeek = THAI_DAYS[now.getDay()];
  const thaiDayShort = THAI_DAYS_SHORT[now.getDay()];
  const thaiDateShort = `${now.getDate()} ${THAI_MONTHS_SHORT[now.getMonth()]} ${now.getFullYear() + 543}`;
  const thaiFullDateTime = `${thaiDayOfWeek}ที่ ${now.getDate()} ${THAI_MONTHS_FULL[now.getMonth()]} ${now.getFullYear() + 543} เวลา ${timeStr} น.`;

  return {
    now,
    timeStr,
    shortTimeStr,
    todayStr,
    tomorrowStr,
    thaiDayOfWeek,
    thaiDayShort,
    thaiDateShort,
    thaiFullDateTime,
  };
}

/**
 * Checks if a trip's departure time has already passed relative to current time.
 * If the date is yesterday or earlier, returns true.
 * If the date is tomorrow or in the future, returns false (trips are never departed ahead of time).
 * If the date is today, compares the departure time with current time (HH:mm).
 */
export function isTripDeparted(
  serviceDate: string,
  departureTime: string,
  currentTime?: Date | string
): boolean {
  if (!serviceDate || !departureTime) return false;

  const today = getTodayDateStr();
  // Past date -> already departed
  if (serviceDate < today) return true;
  // Future date (tomorrow or later) -> not departed yet
  if (serviceDate > today) return false;

  // It is today: compare departure time with current time
  let currentHours: number;
  let currentMinutes: number;

  if (currentTime instanceof Date) {
    currentHours = currentTime.getHours();
    currentMinutes = currentTime.getMinutes();
  } else if (typeof currentTime === 'string') {
    const cleanTime = currentTime.replace(' น.', '').trim();
    const parts = cleanTime.split(':').map(Number);
    currentHours = !isNaN(parts[0]) ? parts[0] : 0;
    currentMinutes = !isNaN(parts[1]) ? parts[1] : 0;
  } else {
    const now = new Date();
    currentHours = now.getHours();
    currentMinutes = now.getMinutes();
  }

  const [depHoursStr, depMinutesStr] = departureTime.split(':');
  const depHours = parseInt(depHoursStr, 10);
  const depMinutes = parseInt(depMinutesStr, 10);

  if (isNaN(depHours) || isNaN(depMinutes)) return false;

  if (depHours < currentHours) return true;
  if (depHours === currentHours && depMinutes <= currentMinutes) return true;
  return false;
}

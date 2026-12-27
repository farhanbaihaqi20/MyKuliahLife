/**
 * Menghitung rentang siklus keuangan bulanan berdasarkan tanggal cut-off (startDay)
 * Contoh: Jika startDay = 25 dan hari ini 12 Sep 2026, maka siklusnya 25 Agu - 24 Sep 2026.
 * Jika startDay = 1 dan hari ini 12 Sep 2026, maka siklusnya 1 Sep - 30 Sep 2026.
 */
export const getFinancialCycle = (startDay = 1, referenceDate = new Date()) => {
  const d = new Date(referenceDate);
  const currentYear = d.getFullYear();
  const currentMonth = d.getMonth(); // 0-indexed (0 = Jan, 8 = Sep)
  const currentDay = d.getDate();

  let startYear = currentYear;
  let startMonth = currentMonth;
  let endYear = currentYear;
  let endMonth = currentMonth;

  const safeStartDay = Math.min(Math.max(Math.round(Number(startDay)) || 1, 1), 28);

  if (safeStartDay === 1) {
    // 1st to last day of current month
    startYear = currentYear;
    startMonth = currentMonth;
    endYear = currentYear;
    endMonth = currentMonth;
  } else if (currentDay >= safeStartDay) {
    // Current cycle started this month on startDay
    startMonth = currentMonth;
    startYear = currentYear;
    endMonth = (currentMonth + 1) % 12;
    endYear = currentMonth === 11 ? currentYear + 1 : currentYear;
  } else {
    // Current cycle started last month on startDay
    startMonth = (currentMonth - 1 + 12) % 12;
    startYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    endMonth = currentMonth;
    endYear = currentYear;
  }

  // Clamp start/end day to month lengths to prevent overflow
  const clampedStartDay = Math.min(safeStartDay, new Date(startYear, startMonth + 1, 0).getDate());
  const startDate = new Date(startYear, startMonth, clampedStartDay);
  
  // End date is one day before startDay in next month (or last day of month when startDay === 1)
  const rawEndDay = safeStartDay === 1
    ? new Date(endYear, endMonth + 1, 0).getDate()
    : safeStartDay - 1;
  const endDay = Math.min(rawEndDay, new Date(endYear, endMonth + 1, 0).getDate());

  const endMidnight = new Date(endYear, endMonth, endDay);

  // Total days in this cycle (inclusive of both startDate and endDate)
  const oneDayMs = 24 * 60 * 60 * 1000;
  const totalDays = Math.max(1, Math.round((endMidnight.getTime() - startDate.getTime()) / oneDayMs) + 1);

  // Days remaining from today to endDate (inclusive of today)
  const todayMs = new Date(currentYear, currentMonth, currentDay).getTime();
  const daysRemaining = Math.max(1, Math.round((endMidnight.getTime() - todayMs) / oneDayMs) + 1);

  // Format label: e.g. "1 Sep - 30 Sep 2026" or "25 Agu - 24 Sep 2026"
  const monthNamesId = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const label = `${clampedStartDay} ${monthNamesId[startMonth]} - ${endDay} ${monthNamesId[endMonth]} ${endYear}`;

  const formatIsoDate = (dt) => {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const isoStart = formatIsoDate(startDate);
  const isoEnd = formatIsoDate(endMidnight);

  const isDateInCycle = (dateString) => {
    if (!dateString) return false;
    const dateOnly = String(dateString).split('T')[0];
    return dateOnly >= isoStart && dateOnly <= isoEnd;
  };

  return {
    startDay: safeStartDay,
    startDate: isoStart,
    endDate: isoEnd,
    label,
    totalDays,
    daysRemaining,
    isDateInCycle
  };
};

/**
 * Menghitung siklus keuangan yang digeser mundur sebanyak `monthOffset` siklus penuh
 * tanpa bug overflow tanggal atau meleset 1 bulan ketika startDay > 15.
 */
export const getFinancialCycleForMonthOffset = (startDay = 1, referenceDate = new Date(), monthOffset = 0) => {
  const baseCycle = getFinancialCycle(startDay, referenceDate);
  const safeOffset = Math.max(0, Math.round(Number(monthOffset) || 0));
  if (safeOffset === 0) return baseCycle;

  const [sy, sm] = baseCycle.startDate.split('-').map(Number);
  // safeStartDay dijamin dalam rentang 1..28 sehingga valid di semua bulan termasuk Februari
  const shiftedRef = new Date(sy, (sm - 1) - safeOffset, baseCycle.startDay);
  return getFinancialCycle(baseCycle.startDay, shiftedRef);
};

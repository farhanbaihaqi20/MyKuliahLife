/**
 * Statistik Gaya Hidup — Pure Analytics & Classification Engine
 * Deterministic, zero-schema calculations derived from existing MyKuliahLife data.
 *
 * Anti-double-counting rules:
 * - Primary spend source: data.transactions where type === 'expense'
 *   ('transfer' and 'debt_out' are excluded from lifestyle spend).
 * - Bills (data.bills) are NEVER summed on top of transactions; only used to surface
 *   recurring subscription commitments ('Langganan').
 * - Fuel & maintenance logs are NEVER summed on top of transactions; only used for
 *   mobility efficiency context (km/L).
 * - Semester-level fees (e.g. UKT) are separated by default so monthly ratios stay honest.
 */

export const LIFESTYLE_BUCKETS = {
  lifestyle: {
    id: 'lifestyle',
    label: 'Gaya Hidup & Jajan',
    shortLabel: 'Gaya Hidup',
    color: '#F59E0B',
    softBg: '#FEF3C7',
    border: '#FDE68A',
    text: '#B45309',
    desc: 'Kopi, minuman kekinian, jajan, delivery, nongkrong, hiburan & langganan.'
  },
  academic: {
    id: 'academic',
    label: 'Kebutuhan Kuliah',
    shortLabel: 'Kuliah',
    color: '#1665D8',
    softBg: '#EFF6FF',
    border: '#BFDBFE',
    text: '#1254B7',
    desc: 'Print modul, buku, alat tulis, lab, praktikum & perlengkapan kuliah.'
  },
  essential: {
    id: 'essential',
    label: 'Kebutuhan Pokok',
    shortLabel: 'Pokok',
    color: '#64748B',
    softBg: '#F1F5F9',
    border: '#E2E8F0',
    text: '#334155',
    desc: 'Makan harian, kost, listrik, Wi-Fi, kebutuhan pribadi & skincare.'
  },
  mobility: {
    id: 'mobility',
    label: 'Mobilitas',
    shortLabel: 'Mobilitas',
    color: '#10B981',
    softBg: '#ECFDF5',
    border: '#A7F3D0',
    text: '#047857',
    desc: 'Bensin, transportasi umum, ojol, parkir & perawatan kendaraan.'
  }
};

export const HABIT_GROUPS = {
  coffee: {
    id: 'coffee',
    label: 'Kopi & Minuman Kekinian',
    shortLabel: 'Kopi & Minuman',
    color: '#B45309',
    softBg: '#FEF3C7',
    border: '#FDE68A'
  },
  delivery: {
    id: 'delivery',
    label: 'Pesan Antar (Delivery)',
    shortLabel: 'Delivery',
    color: '#F59E0B',
    softBg: '#FFFBEB',
    border: '#FDE68A'
  },
  snack: {
    id: 'snack',
    label: 'Snack & Jajan Ringan',
    shortLabel: 'Snack & Jajan',
    color: '#64748B',
    softBg: '#F1F5F9',
    border: '#E2E8F0'
  },
  entertainment: {
    id: 'entertainment',
    label: 'Hiburan, Nongkrong & Game',
    shortLabel: 'Hiburan & Game',
    color: '#1665D8',
    softBg: '#EFF6FF',
    border: '#BFDBFE'
  }
};

const KEYWORD_RULES = [
  {
    subType: 'coffee',
    keywords: [
      'kopi', 'coffee', 'ngopi', 'cafe', 'kafe', 'americano', 'latte',
      'cappuccino', 'espresso', 'macchiato', 'mocha', 'cold brew',
      'boba', 'matcha', 'thai tea', 'milk tea', 'es teh', 'bubble tea',
      'starbucks', 'sbux', 'janji jiwa', 'kopi kenangan', 'kenangan',
      'fore', 'tuku', 'tomoro', 'point coffee', 'kopi nako', 'kulo',
      'flash coffee', 'haus', 'chatime', 'koi', 'mixue', 'esteh'
    ]
  },
  {
    subType: 'delivery',
    keywords: [
      'gofood', 'go food', 'grabfood', 'grab food', 'shopeefood', 'shopee food',
      'pesan antar', 'delivery', 'ongkir makanan', 'maxim food'
    ]
  },
  {
    subType: 'snack',
    keywords: [
      'jajan', 'snack', 'cemilan', 'camilan', 'martabak', 'seblak',
      'bakso bakar', 'es krim', 'eskrim', 'ice cream', 'gelato', 'donat',
      'donut', 'croissant', 'waffle', 'crepes', 'gorengan', 'cilok', 'batagor'
    ]
  },
  {
    subType: 'entertainment',
    keywords: [
      'bioskop', 'cinema', 'xxi', 'cgv', 'cinepolis', 'nongkrong', 'hangout',
      'karaoke', 'billiard', 'bowling', 'konser', 'tiket film', 'game',
      'steam', 'valorant', 'mobile legends', 'genshin', 'topup', 'top up',
      'diamond', 'netflix', 'spotify', 'youtube premium', 'disney',
      'icloud', 'viu', 'vidio', 'apple music', 'shopee', 'tokopedia',
      'tiktok shop', 'lazada', 'checkout'
    ]
  }
];

const SEMESTER_FEE_KEYWORDS = [
  'ukt', 'spp semester', 'registrasi semester', 'uang kuliah tunggal',
  'daftar ulang semester', 'biaya semester', 'herregistrasi'
];

const ACADEMIC_KEYWORDS = [
  'print', 'fotokopi', 'fotocopy', 'jilid', 'modul', 'diktat', 'buku kuliah',
  'atk', 'alat tulis', 'kertas', 'materi', 'lab', 'praktikum', 'skripsi',
  'jurnal', 'seminar', 'sertifikasi', 'kursus', 'krs', 'kampus', 'kuliah'
];

const MOBILITY_KEYWORDS = [
  'bensin', 'pertalite', 'pertamax', 'spbu', 'pertamina', 'shell', 'parkir',
  'ojol', 'gojek', 'grab', 'maxim', 'transjakarta', 'krl', 'mrt', 'lrt',
  'angkot', 'kereta', 'bus', 'tol', 'ganti oli', 'servis motor', 'bengkel', 'tambal ban'
];

const INDONESIAN_DAY_NAMES = [
  'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'
];

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const findKeywordMatch = (text, keywords) => {
  if (!text) return null;
  for (const kw of keywords) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(kw)}([^a-z0-9]|$)`, 'i');
    if (pattern.test(text)) {
      return kw;
    }
  }
  return null;
};

const normalizeText = (tx) => {
  const parts = [tx?.merchant || '', tx?.note || '']
    .map((p) => String(p).trim().toLowerCase())
    .filter(Boolean);
  return parts.join(' · ');
};

const median = (values) => {
  const sorted = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : Math.round(sorted[mid]);
};

const parseLocalDate = (dateStr) => {
  if (!dateStr) return null;
  const clean = String(dateStr).split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  const m = Number(parts[1]) - 1;
  const d = Number(parts[2]);
  if (!y || Number.isNaN(m) || !d) return null;
  return new Date(y, m, d);
};

/**
 * Classifies a single expense transaction into one of 4 student buckets.
 * Transparently returns the detection reason so users can trust and verify it.
 */
export const classifyTransaction = (tx) => {
  const catRaw = String(tx?.category || '').trim();
  const cat = catRaw.toLowerCase();
  const text = normalizeText(tx);
  const amount = Number(tx?.amount) || 0;

  // Check explicit semester-level tuition fee first (UKT / SPP Semester)
  const semesterKw = findKeywordMatch(text, SEMESTER_FEE_KEYWORDS);
  const isAcademicOrBill =
    cat.includes('kuliah') || cat.includes('pendidikan') || cat.includes('tagihan') || cat.includes('utilitas');
  if (semesterKw && (isAcademicOrBill || amount >= 1000000)) {
    return {
      bucket: 'academic',
      subType: 'tuition',
      isSemesterFee: true,
      matchReason: `Biaya semesteran (${semesterKw})`,
      matchKeyword: semesterKw
    };
  }

  // 1. Explicit Academic category
  if (cat.includes('kuliah') || cat.includes('pendidikan')) {
    return {
      bucket: 'academic',
      subType: 'academic',
      isSemesterFee: false,
      matchReason: `Kategori: ${catRaw || 'Kebutuhan Kuliah'}`,
      matchKeyword: null
    };
  }

  // 2. Explicit Mobility / Transport category
  if (cat.includes('transport') || cat.includes('bensin') || cat.includes('kendaraan')) {
    return {
      bucket: 'mobility',
      subType: 'mobility',
      isSemesterFee: false,
      matchReason: `Kategori: ${catRaw || 'Transport & Bensin'}`,
      matchKeyword: null
    };
  }

  // 3. Explicit Lifestyle / Entertainment category
  if (cat.includes('hiburan') || cat.includes('jajan') || cat.includes('nongkrong') || cat.includes('ngopi')) {
    for (const rule of KEYWORD_RULES) {
      const kw = findKeywordMatch(text, rule.keywords);
      if (kw) {
        return {
          bucket: 'lifestyle',
          subType: rule.subType,
          isSemesterFee: false,
          matchReason: `Kata kunci: ${kw}`,
          matchKeyword: kw
        };
      }
    }
    return {
      bucket: 'lifestyle',
      subType: 'entertainment',
      isSemesterFee: false,
      matchReason: `Kategori: ${catRaw || 'Hiburan & Jajan'}`,
      matchKeyword: null
    };
  }

  // 4. Bills tagged as subscription inside Tagihan & utilitas (e.g., payBill for Spotify/Netflix)
  if (cat.includes('tagihan') || cat.includes('utilitas') || cat.includes('kost')) {
    const isSubBillNote = text.includes('(langganan)') || text.includes('langganan');
    const entRule = KEYWORD_RULES.find((r) => r.subType === 'entertainment');
    const entKw = entRule ? findKeywordMatch(text, entRule.keywords) : null;
    if (isSubBillNote || entKw) {
      return {
        bucket: 'lifestyle',
        subType: 'entertainment',
        isSemesterFee: false,
        matchReason: entKw
          ? `Langganan: ${entKw}`
          : 'Langganan',
        matchKeyword: entKw || 'langganan'
      };
    }
    return {
      bucket: 'essential',
      subType: 'bills',
      isSemesterFee: false,
      matchReason: `Kategori: ${catRaw || 'Tagihan & utilitas'}`,
      matchKeyword: null
    };
  }

  // 5. Personal care / skincare -> essential
  if (cat.includes('pribadi') || cat.includes('skincare') || cat.includes('kesehatan')) {
    return {
      bucket: 'essential',
      subType: 'personal',
      isSemesterFee: false,
      matchReason: `Kategori: ${catRaw}`,
      matchKeyword: null
    };
  }

  // 6. Food & Beverage or uncategorized: inspect keywords for coffee / delivery / snack / entertainment
  for (const rule of KEYWORD_RULES) {
    const kw = findKeywordMatch(text, rule.keywords);
    if (kw) {
      return {
        bucket: 'lifestyle',
        subType: rule.subType,
        isSemesterFee: false,
        matchReason: `Kata kunci: ${kw}`,
        matchKeyword: kw
      };
    }
  }

  // Secondary keyword check for uncategorized items
  if (!cat.includes('makan') && !cat.includes('minum')) {
    const acadKw = findKeywordMatch(text, ACADEMIC_KEYWORDS);
    if (acadKw) {
      return {
        bucket: 'academic',
        subType: 'academic',
        isSemesterFee: false,
        matchReason: `Kata kunci: ${acadKw}`,
        matchKeyword: acadKw
      };
    }
    const mobKw = findKeywordMatch(text, MOBILITY_KEYWORDS);
    if (mobKw) {
      return {
        bucket: 'mobility',
        subType: 'mobility',
        isSemesterFee: false,
        matchReason: `Kata kunci: ${mobKw}`,
        matchKeyword: mobKw
      };
    }
  }

  return {
    bucket: 'essential',
    subType: cat.includes('makan') || cat.includes('minum') ? 'meal' : 'other',
    isSemesterFee: false,
    matchReason: `Kategori: ${catRaw || 'Kebutuhan Pokok'}`,
    matchKeyword: null
  };
};

/**
 * Computes real fuel efficiency (km/L) from fuel logs if valid odometer deltas exist.
 */
const computeAvgFuelEfficiency = (fuelLogs = []) => {
  const valid = [...(fuelLogs || [])]
    .filter((l) => l && Number(l.odometer) > 0 && Number(l.liters) > 0)
    .sort((a, b) =>
      String(a.date || '').localeCompare(String(b.date || '')) ||
      (Number(a.odometer) - Number(b.odometer))
    );

  let totalDist = 0;
  let totalLiters = 0;
  for (let i = 1; i < valid.length; i++) {
    const dist = Number(valid[i].odometer) - Number(valid[i - 1].odometer);
    const liters = Number(valid[i].liters) || 0;
    if (dist > 0 && liters > 0) {
      totalDist += dist;
      totalLiters += liters;
    }
  }
  if (totalDist <= 0 || totalLiters <= 0) return null;
  return Number((totalDist / totalLiters).toFixed(1));
};

/**
 * Builds the complete Statistik Gaya Hidup report for a selected financial cycle.
 */
export const buildLifestyleReport = ({
  transactions = [],
  budget = null,
  bills = [],
  savingsTargets = [],
  courses = [],
  activeSemester = null,
  assignments = [],
  fuelLogs = [],
  sleepLogs = [],
  moodLogs = [],
  cycle = null,
  includeSemesterFees = false
} = {}) => {
  const inCycle = (dateStr) => {
    if (!cycle || typeof cycle.isDateInCycle !== 'function') return true;
    return cycle.isDateInCycle(dateStr);
  };

  // Strict filtering: only expense transactions inside selected cycle
  const cycleRaw = (transactions || []).filter((t) => t && inCycle(t.date));
  const excludedDebtOutTx = cycleRaw.filter((t) => t.type === 'debt_out');
  const expenseTx = cycleRaw
    .filter((t) => t.type === 'expense' && (Number(t.amount) || 0) > 0)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const classifiedAll = expenseTx.map((tx) => ({
    ...tx,
    classification: classifyTransaction(tx)
  }));

  const semesterFeeTx = classifiedAll.filter((t) => t.classification.isSemesterFee);
  const semesterFeesTotal = semesterFeeTx.reduce((s, t) => s + (Number(t.amount) || 0), 0);

  const activeItems = includeSemesterFees
    ? classifiedAll
    : classifiedAll.filter((t) => !t.classification.isSemesterFee);

  const buckets = {
    lifestyle: { ...LIFESTYLE_BUCKETS.lifestyle, amount: 0, count: 0, transactions: [] },
    academic: { ...LIFESTYLE_BUCKETS.academic, amount: 0, count: 0, transactions: [] },
    essential: { ...LIFESTYLE_BUCKETS.essential, amount: 0, count: 0, transactions: [] },
    mobility: { ...LIFESTYLE_BUCKETS.mobility, amount: 0, count: 0, transactions: [] }
  };

  const habits = {
    coffee: { ...HABIT_GROUPS.coffee, amount: 0, count: 0, avgTicket: 0, transactions: [] },
    delivery: { ...HABIT_GROUPS.delivery, amount: 0, count: 0, avgTicket: 0, transactions: [] },
    snack: { ...HABIT_GROUPS.snack, amount: 0, count: 0, avgTicket: 0, transactions: [] },
    entertainment: { ...HABIT_GROUPS.entertainment, amount: 0, count: 0, avgTicket: 0, transactions: [] }
  };

  const regularMealAmounts = [];
  const printAmounts = [];
  const merchantMap = new Map();

  activeItems.forEach((item) => {
    const amt = Number(item.amount) || 0;
    const { bucket, subType } = item.classification;

    if (buckets[bucket]) {
      buckets[bucket].amount += amt;
      buckets[bucket].count += 1;
      buckets[bucket].transactions.push(item);
    }

    if (bucket === 'lifestyle') {
      const targetHabit = habits[subType] || habits.entertainment;
      targetHabit.amount += amt;
      targetHabit.count += 1;
      targetHabit.transactions.push(item);

      const merchantName = String(item.merchant || '').trim();
      if (merchantName && merchantName.toLowerCase() !== 'lainnya') {
        const key = merchantName.toLowerCase();
        if (!merchantMap.has(key)) {
          merchantMap.set(key, {
            name: merchantName,
            amount: 0,
            count: 0,
            subType,
            transactions: []
          });
        }
        const entry = merchantMap.get(key);
        entry.amount += amt;
        entry.count += 1;
        entry.transactions.push(item);
      }
    }

    if (subType === 'meal') {
      regularMealAmounts.push(amt);
    }
    if (bucket === 'academic') {
      const text = normalizeText(item);
      if (text.includes('print') || text.includes('fotokopi') || text.includes('fotocopy')) {
        printAmounts.push(amt);
      }
    }
  });

  Object.values(habits).forEach((h) => {
    h.avgTicket = h.count > 0 ? Math.round(h.amount / h.count) : 0;
  });

  const sortedHabits = Object.values(habits).sort((a, b) => b.amount - a.amount || b.count - a.count);
  const topMerchants = Array.from(merchantMap.values())
    .sort((a, b) => b.count - a.count || b.amount - a.amount)
    .slice(0, 4);

  const allExpense = activeItems.reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totals = {
    allExpense,
    lifestyle: buckets.lifestyle.amount,
    academic: buckets.academic.amount,
    essential: buckets.essential.amount,
    mobility: buckets.mobility.amount,
    needsTotal: buckets.essential.amount + buckets.academic.amount + buckets.mobility.amount,
    semesterFees: semesterFeesTotal,
    semesterFeeCount: semesterFeeTx.length,
    excludedDebtOut: excludedDebtOutTx.reduce((s, t) => s + (Number(t.amount) || 0), 0),
    excludedDebtOutCount: excludedDebtOutTx.length,
    txCount: activeItems.length
  };

  // Percentage shares summing safely for display
  const pct = (val) => (allExpense > 0 ? Math.round((val / allExpense) * 100) : 0);
  const lifestyleSharePct = pct(totals.lifestyle);
  const academicSharePct = pct(totals.academic);
  const essentialSharePct = pct(totals.essential);
  const mobilitySharePct = pct(totals.mobility);

  // Jajan & Coffee vs Academic ratio (safe from zero division)
  const coffeeVsAcademicRatio =
    totals.academic > 0 && totals.lifestyle > 0
      ? Number((totals.lifestyle / totals.academic).toFixed(1))
      : null;

  // Healthy lifestyle budget guardrail
  const jajanCategory = (budget?.categories || []).find((c) => {
    const lower = String(c?.name || '').toLowerCase();
    return lower.includes('hiburan') || lower.includes('jajan');
  });
  const catBudgetLimit = Number(jajanCategory?.budget) || 0;
  const fallbackLimit = allExpense > 0
    ? Math.round(allExpense * 0.2)
    : Number(budget?.totalBudget) > 0
      ? Math.round(Number(budget.totalBudget) * 0.2)
      : 0;

  const limit = catBudgetLimit > 0 ? catBudgetLimit : fallbackLimit;
  const remaining = limit > 0 ? limit - totals.lifestyle : 0;
  const jajanBudget = {
    limit,
    spent: totals.lifestyle,
    remaining,
    usedPct: limit > 0 ? Math.round((totals.lifestyle / limit) * 100) : 0,
    source: catBudgetLimit > 0 ? 'budget_category' : 'guideline_20pct',
    categoryName: jajanCategory?.name || 'Hiburan & Jajan'
  };

  // Status tone & calm, friendly professional headline
  let statusTone = 'neutral'; // 'neutral' | 'safe' | 'warning' | 'high'
  let statusLabel = 'Belum Ada Data';
  let headline = 'Belum ada pengeluaran di siklus ini';

  if (totals.txCount > 0) {
    if (totals.lifestyle === 0) {
      statusTone = 'safe';
      statusLabel = 'Terkendali';
      headline = 'Belum ada pengeluaran gaya hidup';
    } else if (lifestyleSharePct <= 15) {
      statusTone = 'safe';
      statusLabel = 'Terkendali';
      headline = `Pengeluaran gaya hidup terjaga di ${lifestyleSharePct}%`;
    } else if (lifestyleSharePct <= 25) {
      statusTone = 'warning';
      statusLabel = 'Perlu Dipantau';
      headline = coffeeVsAcademicRatio !== null && coffeeVsAcademicRatio > 1
        ? `Porsi gaya hidup ${lifestyleSharePct}% — ${coffeeVsAcademicRatio}× kebutuhan kuliah`
        : `Porsi gaya hidup berada di ${lifestyleSharePct}%`;
    } else {
      statusTone = 'high';
      statusLabel = 'Tinggi';
      headline = coffeeVsAcademicRatio !== null && coffeeVsAcademicRatio > 1
        ? `Gaya hidup mencapai ${lifestyleSharePct}% (${coffeeVsAcademicRatio}× kebutuhan kuliah)`
        : `Porsi gaya hidup cukup tinggi di ${lifestyleSharePct}%`;
    }
  }

  // Concrete relatable equivalences
  const mealUnit = median(regularMealAmounts) || 15000;
  const printUnit = median(printAmounts) || 10000;
  const equivalences = {
    mealUnit,
    printUnit,
    isMealFromUser: regularMealAmounts.length > 0,
    isPrintFromUser: printAmounts.length > 0,
    mealCount: totals.lifestyle > 0 ? Math.floor(totals.lifestyle / mealUnit) : 0,
    printCount: totals.lifestyle > 0 ? Math.floor(totals.lifestyle / printUnit) : 0
  };

  // Recurring subscriptions (displayed separately — never double counted!)
  const subscriptionBills = (bills || []).filter((b) => {
    const cat = String(b?.category || '').toLowerCase();
    return cat.includes('langganan') || cat.includes('subscription') || cat.includes('hiburan');
  });
  const subscriptions = {
    items: subscriptionBills,
    totalMonthly: subscriptionBills.reduce((s, b) => {
      const rec = String(b?.recurrence || 'Bulanan').toLowerCase();
      const amt = Number(b?.amount) || 0;
      if (rec.includes('tahun')) return s + Math.round(amt / 12);
      if (rec.includes('semester')) return s + Math.round(amt / 6);
      return s + amt;
    }, 0),
    paidCount: subscriptionBills.filter((b) => b?.isPaid).length,
    totalCount: subscriptionBills.length
  };

  // Schedule-aware spending pattern: Hari Kuliah vs Hari Kosong vs Akhir Pekan
  const relevantCourses = (courses || []).filter((c) => {
    if (!activeSemester || !c?.semester) return true;
    return Number(c.semester) === Number(activeSemester);
  });
  const courseDayNames = new Set(
    relevantCourses
      .map((c) => String(c?.dayOfWeek || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const hasCourseSchedule = courseDayNames.size > 0;

  const dailyTotals = new Map();
  activeItems.forEach((item) => {
    const dateKey = String(item.date || '').split('T')[0];
    if (!dateKey) return;
    if (!dailyTotals.has(dateKey)) {
      dailyTotals.set(dateKey, { total: 0, lifestyle: 0, count: 0 });
    }
    const d = dailyTotals.get(dateKey);
    d.total += Number(item.amount) || 0;
    if (item.classification.bucket === 'lifestyle') {
      d.lifestyle += Number(item.amount) || 0;
    }
    d.count += 1;
  });

  const groupAgg = {
    campus: { id: 'campus', label: hasCourseSchedule ? 'Hari Kuliah' : 'Hari Kerja (Sen–Jum)', total: 0, lifestyle: 0, days: 0 },
    free: { id: 'free', label: 'Hari Kosong', total: 0, lifestyle: 0, days: 0 },
    weekend: { id: 'weekend', label: 'Akhir Pekan', total: 0, lifestyle: 0, days: 0 }
  };

  dailyTotals.forEach((stat, dateKey) => {
    const dateObj = parseLocalDate(dateKey);
    if (!dateObj) return;
    const dow = dateObj.getDay();
    const dayNameLower = INDONESIAN_DAY_NAMES[dow].toLowerCase();
    const isWeekend = dow === 0 || dow === 6;

    let targetKey = 'campus';
    if (isWeekend) {
      targetKey = 'weekend';
    } else if (hasCourseSchedule) {
      targetKey = courseDayNames.has(dayNameLower) ? 'campus' : 'free';
    } else {
      targetKey = 'campus';
    }

    groupAgg[targetKey].total += stat.total;
    groupAgg[targetKey].lifestyle += stat.lifestyle;
    groupAgg[targetKey].days += 1;
  });

  const patternRows = (hasCourseSchedule
    ? [groupAgg.campus, groupAgg.free, groupAgg.weekend]
    : [groupAgg.campus, groupAgg.weekend]
  ).map((g) => ({
    ...g,
    avgPerDay: g.days > 0 ? Math.round(g.total / g.days) : 0,
    avgLifestylePerDay: g.days > 0 ? Math.round(g.lifestyle / g.days) : 0
  }));
  const maxPatternAvg = Math.max(...patternRows.map((r) => r.avgPerDay), 0);

  // Pending assignments count in current cycle for subtle context
  const pendingAssignmentsCount = (assignments || []).filter(
    (a) => a && a.status !== 'completed' && (!activeSemester || !a.semester || Number(a.semester) === Number(activeSemester))
  ).length;

  // Cross-module pulse (Mobility + Bills + Savings + Optional SehatKu)
  const avgKmPerLiter = computeAvgFuelEfficiency(fuelLogs);
  const fuelSpendInCycle = activeItems
    .filter((i) => i.classification.bucket === 'mobility')
    .reduce((s, i) => s + (Number(i.amount) || 0), 0);

  const cycleSleep = (sleepLogs || []).filter((l) => l && inCycle(l.date) && Number(l.durationHours) > 0);
  const cycleMood = (moodLogs || []).filter((l) => l && inCycle(l.date) && Number(l.mood) > 0);

  let wellnessInsight = { available: false, avgSleep: null, avgMood: null, note: null };
  if (cycleSleep.length >= 3 || cycleMood.length >= 3) {
    const avgSleep = cycleSleep.length >= 3
      ? Number((cycleSleep.reduce((s, l) => s + Number(l.durationHours), 0) / cycleSleep.length).toFixed(1))
      : null;
    const avgMood = cycleMood.length >= 3
      ? Number((cycleMood.reduce((s, l) => s + Number(l.mood), 0) / cycleMood.length).toFixed(1))
      : null;

    let note = 'Data tidur & mood sudah tercatat';
    if (avgSleep !== null && avgMood !== null) {
      note = `Rata-rata tidur ${avgSleep} jam · mood ${avgMood}/5`;
    } else if (avgSleep !== null) {
      note = `Rata-rata tidur ${avgSleep} jam per malam`;
    } else if (avgMood !== null) {
      note = `Rata-rata mood ${avgMood}/5 di siklus ini`;
    }
    wellnessInsight = {
      available: true,
      avgSleep,
      avgMood,
      sleepDays: cycleSleep.length,
      moodDays: cycleMood.length,
      note
    };
  }

  const paidBillsCount = (bills || []).filter((b) => b?.isPaid).length;
  const totalBillsCount = (bills || []).length;
  const activeTargets = (savingsTargets || []).filter(
    (t) => Number(t?.targetAmount) > Number(t?.currentAmount || 0)
  );

  const crossPulse = {
    mobility: {
      amount: fuelSpendInCycle,
      avgKmPerLiter,
      logCount: (fuelLogs || []).filter((l) => l && inCycle(l.date)).length
    },
    bills: {
      paidCount: paidBillsCount,
      totalCount: totalBillsCount
    },
    savings: {
      activeTargetsCount: activeTargets.length,
      primaryTarget: activeTargets[0] || savingsTargets?.[0] || null
    },
    wellness: wellnessInsight,
    pendingAssignmentsCount
  };

  return {
    buckets,
    totals,
    ratios: {
      lifestyleSharePct,
      academicSharePct,
      essentialSharePct,
      mobilitySharePct,
      coffeeVsAcademicRatio,
      statusTone,
      statusLabel,
      headline
    },
    jajanBudget,
    habits: sortedHabits,
    topMerchants,
    subscriptions,
    equivalences,
    semesterFeeTx,
    excludedDebtOutTx,
    schedulePattern: {
      hasCourseSchedule,
      rows: patternRows,
      maxAvg: maxPatternAvg
    },
    crossPulse
  };
};

/**
 * Simulates the savings impact of trimming lifestyle spending by reductionPct%.
 * Connects directly to the user's active savings target when available.
 */
export const simulateSavingsImpact = ({
  monthlyLifestyleSpend = 0,
  reductionPct = 25,
  savingsTargets = [],
  baseMonthlySaving = 0
} = {}) => {
  const safeSpend = Math.max(0, Number(monthlyLifestyleSpend) || 0);
  const safePct = Math.max(0, Math.min(80, Number(reductionPct) || 0));

  const monthlySaved = Math.round((safeSpend * safePct) / 100);
  const semesterSaved = monthlySaved * 6;
  const yearlySaved = monthlySaved * 12;

  const activeTargets = (savingsTargets || []).filter(
    (t) => (Number(t?.targetAmount) || 0) > (Number(t?.currentAmount) || 0)
  );
  const target = activeTargets[0] || null;

  let targetImpact = null;
  if (target && monthlySaved > 0) {
    const remaining = Math.max(0, Number(target.targetAmount) - Number(target.currentAmount || 0));
    const currentProgressPct = Math.min(
      100,
      Math.round(((Number(target.currentAmount) || 0) / Number(target.targetAmount)) * 100)
    );
    const addedPctSemester = Math.min(
      100 - currentProgressPct,
      Math.round((semesterSaved / Number(target.targetAmount)) * 100)
    );
    const monthsOnlyExtra = remaining > 0 ? Math.max(1, Math.ceil(remaining / monthlySaved)) : 0;

    let monthsFaster = null;
    if (baseMonthlySaving > 0) {
      const beforeMonths = remaining / baseMonthlySaving;
      const afterMonths = remaining / (baseMonthlySaving + monthlySaved);
      const diff = beforeMonths - afterMonths;
      if (diff >= 0.5) {
        monthsFaster = Number(diff.toFixed(1));
      }
    }

    targetImpact = {
      title: target.title,
      remaining,
      currentProgressPct,
      addedPctSemester,
      monthsOnlyExtra,
      monthsFaster,
      coversTargetInMonths: monthsOnlyExtra <= 12 ? monthsOnlyExtra : null
    };
  }

  return {
    reductionPct: safePct,
    monthlySaved,
    semesterSaved,
    yearlySaved,
    targetImpact
  };
};

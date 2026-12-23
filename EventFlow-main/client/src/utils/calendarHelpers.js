export const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const padTwo = (n) => String(n).padStart(2, '0');

export const formatMonthKey = (year, month) => `${year}-${padTwo(month)}`;

export const formatDateKey = (year, month, day) =>
  `${year}-${padTwo(month)}-${padTwo(day)}`;

export const parseMonthKey = (monthKey) => {
  const [y, m] = monthKey.split('-').map(Number);
  return { year: y, month: m };
};

export const addMonths = (monthKey, delta) => {
  const { year, month } = parseMonthKey(monthKey);
  const d = new Date(year, month - 1 + delta, 1);
  return formatMonthKey(d.getFullYear(), d.getMonth() + 1);
};

export const getLocalToday = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  return {
    year,
    month,
    day,
    dateStr: formatDateKey(year, month, day),
    monthKey: formatMonthKey(year, month),
  };
};

export const getMonthHeading = (monthKey) => {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
};

export const formatLongDate = (dateStr) => {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return String(dateStr);
  const [year, month, day] = parts;
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

export const normalizeDateStr = (value) => {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().split('T')[0];
  return String(value).split('T')[0];
};

export const buildSixRowGrid = (monthKey, todayStr) => {
  const { year, month } = parseMonthKey(monthKey);
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay(); // 0 (Sun) - 6 (Sat)
  const daysInMonth = new Date(year, month, 0).getDate();
  const daysInPrevMonth = new Date(year, month - 1, 0).getDate();

  const prevMonthKey = addMonths(monthKey, -1);
  const nextMonthKey = addMonths(monthKey, 1);
  const prevParsed = parseMonthKey(prevMonthKey);
  const nextParsed = parseMonthKey(nextMonthKey);

  const cells = [];

  for (let i = 0; i < 42; i++) {
    let cellYear;
    let cellMonth;
    let dayNumber;
    let isCurrentMonth = false;

    if (i < firstDayOfWeek) {
      cellYear = prevParsed.year;
      cellMonth = prevParsed.month;
      dayNumber = daysInPrevMonth - firstDayOfWeek + 1 + i;
    } else if (i < firstDayOfWeek + daysInMonth) {
      cellYear = year;
      cellMonth = month;
      dayNumber = i - firstDayOfWeek + 1;
      isCurrentMonth = true;
    } else {
      cellYear = nextParsed.year;
      cellMonth = nextParsed.month;
      dayNumber = i - (firstDayOfWeek + daysInMonth) + 1;
    }

    const dateStr = formatDateKey(cellYear, cellMonth, dayNumber);
    cells.push({
      dateStr,
      dayNumber,
      isCurrentMonth,
      isToday: dateStr === todayStr,
      isPast: dateStr < todayStr,
    });
  }

  return { cells, daysInMonth };
};


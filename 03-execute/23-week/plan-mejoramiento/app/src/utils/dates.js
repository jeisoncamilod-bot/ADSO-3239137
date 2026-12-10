// =====================================================
// PLANS ARCHIVE
// CENTRALIZED DATE AND TIME UTILITIES
// =====================================================

// =====================================================
// GLOBAL CONFIGURATION
// =====================================================

export const TIME_ZONE = "America/Bogota";

export const LOCALE = "es-CO";

export const DAY_IN_MS = 86400000;

export const HOUR_IN_MS = 3600000;

export const MINUTE_IN_MS = 60000;

// =====================================================
// REUSABLE DATE FORMATTERS
// =====================================================

const DATE_FORMATTER = new Intl.DateTimeFormat(
  LOCALE,
  {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIME_ZONE,
  }
);

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(
  LOCALE,
  {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TIME_ZONE,
  }
);

const LONG_DATE_FORMATTER = new Intl.DateTimeFormat(
  LOCALE,
  {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: TIME_ZONE,
  }
);

const TIME_FORMATTER = new Intl.DateTimeFormat(
  LOCALE,
  {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }
);

const DATE_KEY_FORMATTER = new Intl.DateTimeFormat(
  "en-CA",
  {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIME_ZONE,
  }
);

const MONTH_FORMATTER = new Intl.DateTimeFormat(
  LOCALE,
  {
    month: "long",
    year: "numeric",
    timeZone: TIME_ZONE,
  }
);

// =====================================================
// DATE VALIDATION
// =====================================================

export function isEmptyDate(value) {
  return (
    value === null ||
    value === undefined ||
    (typeof value === "string" &&
      value.trim() === "")
  );
}

export function isValidDateKey(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const timestamp = Date.parse(
    `${value}T00:00:00Z`
  );

  if (!Number.isFinite(timestamp)) {
    return false;
  }

  return (
    new Date(timestamp)
      .toISOString()
      .slice(0, 10) === value
  );
}

// =====================================================
// DATE NORMALIZATION
// =====================================================

export function getTimestamp(value) {
  if (isEmptyDate(value)) {
    return null;
  }

  if (value instanceof Date) {
    const timestamp = value.getTime();

    return Number.isFinite(timestamp)
      ? timestamp
      : null;
  }

  if (typeof value === "number") {
    const timestamp = new Date(value).getTime();

    return Number.isFinite(timestamp)
      ? timestamp
      : null;
  }

  if (typeof value !== "string") {
    return null;
  }

  let normalizedValue = value.trim();

  // Interpret calendar dates in Colombia.

  if (/^\d{4}-\d{2}-\d{2}$/.test(normalizedValue)) {
    if (!isValidDateKey(normalizedValue)) {
      return null;
    }

    normalizedValue =
      `${normalizedValue}T00:00:00-05:00`;
  } else {
    // Accept ISO timestamps and Laravel date strings.

    normalizedValue = normalizedValue.replace(
      /^(\d{4}-\d{2}-\d{2})\s+/,
      "$1T"
    );

    const dateKey = normalizedValue.slice(0, 10);

    if (!isValidDateKey(dateKey)) {
      return null;
    }

    const validDateTime =
      /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?$/i;

    if (!validDateTime.test(normalizedValue)) {
      return null;
    }

    // Laravel timestamps without an offset
    // are interpreted as UTC.

    const hasTimeZone =
      /(?:Z|[+-]\d{2}:?\d{2})$/i.test(
        normalizedValue
      );

    if (!hasTimeZone) {
      normalizedValue += "Z";
    }
  }

  const timestamp = Date.parse(normalizedValue);

  return Number.isFinite(timestamp)
    ? timestamp
    : null;
}

export function isValidDate(value) {
  return getTimestamp(value) !== null;
}

export function parseDate(value) {
  const timestamp = getTimestamp(value);

  return timestamp === null
    ? null
    : new Date(timestamp);
}

// =====================================================
// DATE FORMATTING
// =====================================================

function formatWithFormatter(
  value,
  formatter,
  fallback = "Sin fecha"
) {
  if (isEmptyDate(value)) {
    return fallback;
  }

  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "Fecha inválida";
  }

  return formatter.format(timestamp);
}

export function formatDate(
  value,
  fallback = "Sin fecha"
) {
  return formatWithFormatter(
    value,
    DATE_FORMATTER,
    fallback
  );
}

export function formatDateTime(
  value,
  fallback = "Sin fecha"
) {
  return formatWithFormatter(
    value,
    DATE_TIME_FORMATTER,
    fallback
  );
}

export function formatLongDate(
  value,
  fallback = "Sin fecha"
) {
  return formatWithFormatter(
    value,
    LONG_DATE_FORMATTER,
    fallback
  );
}

export function formatTime(
  value,
  fallback = "Sin hora"
) {
  return formatWithFormatter(
    value,
    TIME_FORMATTER,
    fallback
  );
}

export function formatMonth(
  value,
  fallback = "Sin fecha"
) {
  return formatWithFormatter(
    value,
    MONTH_FORMATTER,
    fallback
  );
}

// =====================================================
// LOCAL DATE KEYS
// =====================================================

export function getDateKey(value) {
  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "";
  }

  const parts =
    DATE_KEY_FORMATTER.formatToParts(timestamp);

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

export function getTodayKey(
  referenceTime = Date.now()
) {
  return getDateKey(referenceTime);
}

export function isToday(
  value,
  referenceTime = Date.now()
) {
  const dateKey = getDateKey(value);

  const todayKey = getTodayKey(referenceTime);

  return Boolean(
    dateKey &&
    todayKey &&
    dateKey === todayKey
  );
}

export function isSameDay(first, second) {
  const firstKey = getDateKey(first);

  const secondKey = getDateKey(second);

  return Boolean(
    firstKey &&
    secondKey &&
    firstKey === secondKey
  );
}

// =====================================================
// DATE COMPARISON
// =====================================================

export function compareDates(first, second) {
  const firstTimestamp = getTimestamp(first);

  const secondTimestamp = getTimestamp(second);

  if (
    firstTimestamp === null ||
    secondTimestamp === null
  ) {
    return null;
  }

  if (firstTimestamp < secondTimestamp) {
    return -1;
  }

  if (firstTimestamp > secondTimestamp) {
    return 1;
  }

  return 0;
}

export function isBefore(first, second) {
  return compareDates(first, second) === -1;
}

export function isAfter(first, second) {
  return compareDates(first, second) === 1;
}

// =====================================================
// DATE RANGE VALIDATION
// =====================================================

export function isValidDateRange(
  dateFrom = "",
  dateTo = ""
) {
  if (
    !isEmptyDate(dateFrom) &&
    !isValidDateKey(dateFrom)
  ) {
    return false;
  }

  if (
    !isEmptyDate(dateTo) &&
    !isValidDateKey(dateTo)
  ) {
    return false;
  }

  if (
    isEmptyDate(dateFrom) ||
    isEmptyDate(dateTo)
  ) {
    return true;
  }

  return dateFrom <= dateTo;
}

export function isWithinDateRange(
  value,
  dateFrom = "",
  dateTo = ""
) {
  if (!isValidDateRange(dateFrom, dateTo)) {
    return false;
  }

  const dateKey = getDateKey(value);

  if (!dateKey) {
    return false;
  }

  if (
    !isEmptyDate(dateFrom) &&
    dateKey < dateFrom
  ) {
    return false;
  }

  if (
    !isEmptyDate(dateTo) &&
    dateKey > dateTo
  ) {
    return false;
  }

  return true;
}

// =====================================================
// DATE DIFFERENCE UTILITIES
// =====================================================

export function differenceInMilliseconds(
  startDate,
  endDate
) {
  const start = getTimestamp(startDate);

  const end = getTimestamp(endDate);

  if (start === null || end === null) {
    return null;
  }

  return end - start;
}

export function differenceInDays(
  startDate,
  endDate
) {
  const difference = differenceInMilliseconds(
    startDate,
    endDate
  );

  return difference === null
    ? null
    : Math.trunc(difference / DAY_IN_MS);
}

export function differenceInHours(
  startDate,
  endDate
) {
  const difference = differenceInMilliseconds(
    startDate,
    endDate
  );

  return difference === null
    ? null
    : Math.trunc(difference / HOUR_IN_MS);
}

export function differenceInMinutes(
  startDate,
  endDate
) {
  const difference = differenceInMilliseconds(
    startDate,
    endDate
  );

  return difference === null
    ? null
    : Math.trunc(difference / MINUTE_IN_MS);
}

// =====================================================
// DATE ARITHMETIC
// =====================================================

export function addDays(value, days) {
  const timestamp = getTimestamp(value);

  if (
    timestamp === null ||
    !Number.isSafeInteger(days)
  ) {
    return null;
  }

  return parseDate(
    timestamp + days * DAY_IN_MS
  );
}

export function addHours(value, hours) {
  const timestamp = getTimestamp(value);

  if (
    timestamp === null ||
    !Number.isFinite(hours)
  ) {
    return null;
  }

  return parseDate(
    timestamp + hours * HOUR_IN_MS
  );
}

// =====================================================
// DEADLINE MANAGEMENT
// =====================================================

export function isOverdue(
  dueDate,
  referenceTime = Date.now()
) {
  return isBefore(
    dueDate,
    referenceTime
  );
}

export function getDelayDays(
  dueDate,
  referenceTime = Date.now()
) {
  const difference = differenceInMilliseconds(
    dueDate,
    referenceTime
  );

  if (difference === null) {
    return null;
  }

  return Math.max(
    0,
    Math.ceil(difference / DAY_IN_MS)
  );
}

export function getRemainingDays(
  dueDate,
  referenceTime = Date.now()
) {
  const difference = differenceInMilliseconds(
    referenceTime,
    dueDate
  );

  if (difference === null) {
    return null;
  }

  return Math.max(
    0,
    Math.ceil(difference / DAY_IN_MS)
  );
}

export function getRemainingHours(
  dueDate,
  referenceTime = Date.now()
) {
  const difference = differenceInMilliseconds(
    referenceTime,
    dueDate
  );

  if (difference === null) {
    return null;
  }

  return Math.max(
    0,
    Math.ceil(difference / HOUR_IN_MS)
  );
}

export function isUpcomingDeadline(
  dueDate,
  hours = 24,
  referenceTime = Date.now()
) {
  if (
    !Number.isFinite(hours) ||
    hours < 0
  ) {
    return false;
  }

  const difference = differenceInMilliseconds(
    referenceTime,
    dueDate
  );

  return (
    difference !== null &&
    difference >= 0 &&
    difference <= hours * HOUR_IN_MS
  );
}

// =====================================================
// RETURN COMPLIANCE
// =====================================================

export function getReturnCompliance(
  dueDate,
  returnedAt
) {
  const comparison = compareDates(
    returnedAt,
    dueDate
  );

  if (comparison === null) {
    return "unknown";
  }

  return comparison === 1
    ? "late"
    : "on_time";
}

// =====================================================
// DEADLINE STATUS
// =====================================================

export function getDeadlineStatus(
  dueDate,
  referenceTime = Date.now(),
  warningHours = 24
) {
  const comparison = compareDates(
    dueDate,
    referenceTime
  );

  if (comparison === null) {
    return "unknown";
  }

  if (comparison === -1) {
    return "overdue";
  }

  if (
    isUpcomingDeadline(
      dueDate,
      warningHours,
      referenceTime
    )
  ) {
    return "upcoming";
  }

  return "active";
}

// =====================================================
// DEADLINE INFORMATION
// =====================================================

export function getDeadlineInformation(
  dueDate,
  referenceTime = Date.now()
) {
  const status = getDeadlineStatus(
    dueDate,
    referenceTime
  );

  return {
    status,

    isValid: status !== "unknown",

    isOverdue: status === "overdue",

    isUpcoming: status === "upcoming",

    delayDays: getDelayDays(
      dueDate,
      referenceTime
    ),

    remainingDays: getRemainingDays(
      dueDate,
      referenceTime
    ),

    remainingHours: getRemainingHours(
      dueDate,
      referenceTime
    ),

    formattedDate: formatDateTime(dueDate),
  };
}

// =====================================================
// DATE SERIALIZATION
// =====================================================

export function toISOString(value) {
  const date = parseDate(value);

  return date
    ? date.toISOString()
    : null;
}

export function getCurrentTimestamp() {
  return Date.now();
}

export function getCurrentDateTime() {
  return new Date().toISOString();
}
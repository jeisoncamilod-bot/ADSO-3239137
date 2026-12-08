import { useEffect, useRef, useState } from "react";

import StatCard from "../ui/StatCard";
import SearchInput from "../search/SearchInput";

import {
  getTimestamp,
  getDateKey,
  getTodayKey,
  formatDateTime,
  isValidDateRange,
  isWithinDateRange,
  isOverdue as isDeadlineOverdue,
  getReturnCompliance as calculateReturnCompliance,
  addDays,
} from "../../utils/dates";

// =====================================================
// PLANS ARCHIVE
// REPORTS AND ANALYTICS MODULE
// =====================================================

const REFRESH_INTERVAL = 30000;

const PAGE_SIZE = 10;

const CHART_COLORS = [
  "#2563eb",
  "#0d9488",
  "#7c3aed",
  "#ea580c",
  "#0891b2",
  "#64748b",
];

const COLORS = {
  primary: "#2563eb",
  success: "#15803d",
  warning: "#b45309",
  danger: "#b91c1c",
  neutral: "#64748b",
  operator: "#0f766e",
  background: "#e2e8f0",
};

const MONTH_NAMES = [
  "Ene", "Feb", "Mar", "Abr",
  "May", "Jun", "Jul", "Ago",
  "Sep", "Oct", "Nov", "Dic",
];

const NUMBER_FORMATTER = new Intl.NumberFormat(
  "es-CO",
  {
    maximumFractionDigits: 1,
  }
);

const CHART_GRID_STYLE = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
  gap: "20px",
};

const EMPTY_FILTERS = {
  dateFrom: "",
  dateTo: "",
};

// =====================================================
// GENERAL DATA HELPERS
// =====================================================

function getRecords(value) {
  if (Array.isArray(value)) {
    return value;
  }

  return Array.isArray(value?.data)
    ? value.data
    : [];
}

function getNumber(value) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(0, number)
    : 0;
}

function getUnits(value) {
  const number = Number(value);

  return Number.isSafeInteger(number) &&
    number >= 0
    ? number
    : 0;
}

function formatNumber(value) {
  return NUMBER_FORMATTER.format(
    getNumber(value)
  );
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isActiveRecord(record) {
  return (
    record?.is_active === true ||
    record?.is_active === 1 ||
    record?.is_active === "1"
  );
}

function getPercentage(value, total) {
  if (total <= 0) {
    return null;
  }

  return Number(
    ((value / total) * 100).toFixed(1)
  );
}

function getPercentageVariant(value) {
  if (value === null) {
    return "neutral";
  }

  if (value >= 80) {
    return "success";
  }

  if (value >= 40) {
    return "warning";
  }

  return "danger";
}

function getPercentageColor(value) {
  const variant = getPercentageVariant(value);

  return COLORS[variant] || COLORS.neutral;
}

function formatPercentage(value) {
  return value === null
    ? "—"
    : `${formatNumber(value)}%`;
}

// =====================================================
// LOAN DATA HELPERS
// =====================================================

function isReturned(loan) {
  return Boolean(
    loan?.loan_return ||
    loan?.loanReturn ||
    loan?.returned_at ||
    loan?.return
  );
}

function getReturnDate(loan) {
  return (
    loan?.loan_return?.returned_at ||
    loan?.loanReturn?.returned_at ||
    loan?.returned_at ||
    loan?.return?.returned_at ||
    null
  );
}

function getPlanCode(loan) {
  return (
    loan?.plan_code_snapshot ||
    loan?.plan?.code ||
    "Sin código"
  );
}

function getPlanTitle(loan) {
  return (
    loan?.plan_title_snapshot ||
    loan?.plan?.title ||
    "Sin nombre"
  );
}

function getEngineerName(loan, engineerMap) {
  return (
    loan?.engineer?.full_name ||
    engineerMap.get(
      String(loan?.engineer_id)
    )?.full_name ||
    "Sin identificar"
  );
}

function getLoanStatus(loan, currentTime) {
  if (isReturned(loan)) {
    return "returned";
  }

  if (getTimestamp(loan.due_at) === null) {
    return "unknown";
  }

  return isDeadlineOverdue(
    loan.due_at,
    currentTime
  )
    ? "overdue"
    : "active";
}

function getLoanStatusLabel(status) {
  const labels = {
    returned: "Devuelto",
    overdue: "Vencido",
    active: "Activo",
    unknown: "Sin fecha verificable",
  };

  return labels[status] || "Desconocido";
}

function getLoanCompliance(loan) {
  if (!isReturned(loan)) {
    return "pending";
  }

  return calculateReturnCompliance(
    loan.due_at,
    getReturnDate(loan)
  );
}

function getComplianceLabel(status) {
  const labels = {
    pending: "Pendiente",
    on_time: "A tiempo",
    late: "Fuera de plazo",
    unknown: "Sin fecha verificable",
  };

  return labels[status] || "Desconocido";
}

function matchesDateRange(
  value,
  dateFrom,
  dateTo
) {
  // Preserve undated records in unfiltered reports.

  if (!dateFrom && !dateTo) {
    return true;
  }

  return isWithinDateRange(
    value,
    dateFrom,
    dateTo
  );
}

// =====================================================
// INVENTORY ANALYTICS
// =====================================================

function calculateInventory(plans) {
  const activePlans = plans.filter(
    isActiveRecord
  );

  let totalUnits = 0;
  let availableUnits = 0;
  let inconsistentPlans = 0;

  activePlans.forEach((plan) => {
    const total = getUnits(plan.total_units);

    const available = getUnits(
      plan.available_units
    );

    if (
      available > total ||
      plan.total_units == null ||
      plan.available_units == null ||
      !Number.isSafeInteger(
        Number(plan.total_units)
      ) ||
      !Number.isSafeInteger(
        Number(plan.available_units)
      ) ||
      Number(plan.total_units) < 0 ||
      Number(plan.available_units) < 0
    ) {
      inconsistentPlans += 1;
    }

    totalUnits += total;

    availableUnits += Math.min(
      total,
      available
    );
  });

  return {
    activePlans,

    totalPlans: activePlans.length,

    totalUnits,

    availableUnits,

    unavailableUnits:
      totalUnits - availableUnits,

    availablePlans: activePlans.filter(
      (plan) =>
        Math.min(
          getUnits(plan.total_units),
          getUnits(plan.available_units)
        ) > 0
    ).length,

    inconsistentPlans,

    availabilityPercentage: getPercentage(
      availableUnits,
      totalUnits
    ),
  };
}

// =====================================================
// CATEGORY ANALYTICS
// =====================================================

function buildCategoryDistribution(
  plans,
  categories
) {
  const categoryMap = new Map();

  categories.forEach((category, index) => {
    categoryMap.set(
      String(category.id),
      {
        id: category.id,
        label: category.name,
        value: 0,
        color:
          CHART_COLORS[
            index % CHART_COLORS.length
          ],
      }
    );
  });

  let uncategorized = 0;

  plans.forEach((plan) => {
    const category = categoryMap.get(
      String(plan.category_id)
    );

    if (category) {
      category.value += 1;
    } else {
      uncategorized += 1;
    }
  });

  const distribution = [
    ...categoryMap.values(),
  ];

  if (uncategorized > 0) {
    distribution.push({
      id: "uncategorized",
      label: "Sin categoría identificada",
      value: uncategorized,
      color: COLORS.neutral,
    });
  }

  return distribution.sort(
    (first, second) =>
      second.value - first.value
  );
}

// =====================================================
// RANKING ANALYTICS
// =====================================================

function normalizeRanking(report) {
  return getRecords(report)
    .map((record, index) => ({
      id:
        record.plan_id ??
        record.id ??
        `ranking-${index}`,

      code: String(
        record.code ??
        record.plan_code ??
        "—"
      ),

      title: String(
        record.title ??
        record.plan_title ??
        "Sin nombre"
      ),

      loanCount: getUnits(
        record.loan_count ??
        record.loans_count ??
        record.total_loans ??
        record.request_count
      ),
    }))
    .sort(
      (first, second) =>
        second.loanCount - first.loanCount ||
        first.code.localeCompare(
          second.code,
          "es"
        )
    )
    .map((record, index) => ({
      ...record,
      position: index + 1,
    }));
}

function filterRanking(records, search) {
  const normalizedSearch =
    normalizeText(search);

  if (!normalizedSearch) {
    return records;
  }

  return records.filter((record) =>
    normalizeText(
      `${record.code} ${record.title}`
    ).includes(normalizedSearch)
  );
}

// =====================================================
// OPERATIONAL ANALYTICS
// =====================================================

function calculateLoanStatistics(
  loans,
  currentTime
) {
  const statistics = {
    total: loans.length,
    active: 0,
    overdue: 0,
    returned: 0,
    unknown: 0,
    pending: 0,
  };

  loans.forEach((loan) => {
    const status = getLoanStatus(
      loan,
      currentTime
    );

    statistics[status] += 1;

    if (status !== "returned") {
      statistics.pending += 1;
    }
  });

  return statistics;
}

function calculateCompliance(returns) {
  let onTime = 0;
  let late = 0;
  let unknown = 0;

  returns.forEach((loan) => {
    const compliance =
      getLoanCompliance(loan);

    if (compliance === "on_time") {
      onTime += 1;
    } else if (compliance === "late") {
      late += 1;
    } else {
      unknown += 1;
    }
  });

  const verified = onTime + late;

  return {
    total: returns.length,
    onTime,
    late,
    unknown,
    verified,
    percentage: getPercentage(
      onTime,
      verified
    ),
  };
}

// =====================================================
// MONTHLY MOVEMENT ANALYTICS
// =====================================================

function getMonthIndex(dateKey) {
  const [year, month] = dateKey
    .split("-")
    .map(Number);

  return year * 12 + month - 1;
}

function buildMonthlyData(
  loans,
  currentTime,
  dateFrom,
  dateTo
) {
  const currentDate =
    getTodayKey(currentTime);

  const referenceDate =
    dateTo ||
    (
      dateFrom && dateFrom > currentDate
        ? dateFrom
        : currentDate
    );

  const endMonth =
    getMonthIndex(referenceDate);

  const startMonth = dateFrom
    ? getMonthIndex(dateFrom)
    : endMonth - 5;

  const monthCount = Math.min(
    12,
    Math.max(
      1,
      endMonth - startMonth + 1
    )
  );

  const months = Array.from(
    { length: monthCount },
    (_, index) => {
      const monthIndex =
        endMonth - monthCount + 1 + index;

      const year = Math.floor(
        monthIndex / 12
      );

      const month =
        monthIndex - year * 12;

      return {
        key:
          `${String(year).padStart(4, "0")}-${String(
            month + 1
          ).padStart(2, "0")}`,

        label:
          `${MONTH_NAMES[month]} ${String(
            year
          ).slice(-2)}`,

        loans: 0,
        returns: 0,
      };
    }
  );

  const monthMap = new Map(
    months.map((month) => [
      month.key,
      month,
    ])
  );

  loans.forEach((loan) => {
    if (
      matchesDateRange(
        loan.loaned_at,
        dateFrom,
        dateTo
      )
    ) {
      const month = monthMap.get(
        getDateKey(
          loan.loaned_at
        ).slice(0, 7)
      );

      if (month) {
        month.loans += 1;
      }
    }

    if (!isReturned(loan)) {
      return;
    }

    const returnedAt = getReturnDate(loan);

    if (
      matchesDateRange(
        returnedAt,
        dateFrom,
        dateTo
      )
    ) {
      const month = monthMap.get(
        getDateKey(
          returnedAt
        ).slice(0, 7)
      );

      if (month) {
        month.returns += 1;
      }
    }
  });

  return months;
}

// =====================================================
// CSV EXPORT SERVICE
// =====================================================

function escapeCsv(value) {
  let text = String(value ?? "");

  // Prevent spreadsheet formula injection.

  if (
    typeof value === "string" &&
    /^[\s\uFEFF]*[=+\-@]/.test(text)
  ) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(
  filename,
  headers,
  rows
) {
  const content = [
    headers.map(escapeCsv).join(";"),

    ...rows.map((row) =>
      row.map(escapeCsv).join(";")
    ),
  ].join("\r\n");

  const blob = new Blob(
    ["\uFEFF", content],
    {
      type: "text/csv;charset=utf-8;",
    }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  try {
    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();
  } finally {
    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

// =====================================================
// SECTION HEADER
// =====================================================

function SectionHeader({
  title,
  description,
  actions,
}) {
  return (
    <div className="pa-catalog__heading">
      <div>
        <h2>{title}</h2>

        {description && (
          <p>{description}</p>
        )}
      </div>

      {actions}
    </div>
  );
}

// =====================================================
// EMPTY REPORT STATE
// =====================================================

function EmptyReport({
  message = "No hay información disponible.",
}) {
  return (
    <div
      role="status"
      style={{
        padding: "30px 16px",
        textAlign: "center",
        color: COLORS.neutral,
        backgroundColor: "#f8fafc",
        borderRadius: "10px",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "block",
          fontSize: "30px",
          marginBottom: "10px",
        }}
      >
        ▥
      </span>

      <p>{message}</p>
    </div>
  );
}

// =====================================================
// INVENTORY SUMMARY
// =====================================================

function InventorySummary({
  inventory,
  categoryCount,
  rankingRequests,
}) {
  return (
    <div className="pa-stats-grid">

      <StatCard
        title="Planos activos"
        value={inventory.totalPlans}
        description="Documentos registrados"
        icon="▤"
        variant="info"
      />

      <StatCard
        title="Unidades totales"
        value={inventory.totalUnits}
        description="Inventario activo"
        icon="▦"
      />

      <StatCard
        title="Unidades disponibles"
        value={inventory.availableUnits}
        description="Disponibles para préstamo"
        icon="✓"
        variant="success"
      />

      <StatCard
        title="Unidades no disponibles"
        value={inventory.unavailableUnits}
        description="Unidades fuera de disponibilidad"
        icon="⇄"
        variant="warning"
      />

      <StatCard
        title="Disponibilidad"
        value={formatPercentage(
          inventory.availabilityPercentage
        )}
        description="Sobre el inventario activo"
        icon="%"
        variant={getPercentageVariant(
          inventory.availabilityPercentage
        )}
      />

      <StatCard
        title="Categorías"
        value={categoryCount}
        description="Clasificaciones documentales"
        icon="▣"
        variant="operator"
      />

      <StatCard
        title="Planos con disponibilidad"
        value={inventory.availablePlans}
        description="Con al menos una unidad"
        icon="✓"
        variant="success"
      />

      <StatCard
        title="Solicitudes del ranking"
        value={rankingRequests}
        description="Suma histórica del ranking recibido"
        icon="▥"
        variant="info"
      />

    </div>
  );
}

// =====================================================
// INVENTORY AVAILABILITY
// =====================================================

function InventoryAvailability({
  inventory,
}) {
  const percentage =
    inventory.availabilityPercentage;

  const color =
    getPercentageColor(percentage);

  return (
    <section className="pa-panel">

      <SectionHeader
        title="Disponibilidad documental"
        description="Estado actual de las unidades de planos activos."
      />

      {percentage === null ? (
        <EmptyReport
          message="No hay unidades registradas para calcular la disponibilidad."
        />
      ) : (
        <>
          <strong
            style={{
              fontSize: "36px",
              color,
            }}
          >
            {formatPercentage(percentage)}
          </strong>

          <progress
            value={percentage}
            max={100}
            aria-label="Disponibilidad del inventario"
            style={{
              display: "block",
              width: "100%",
              height: "18px",
              margin: "16px 0",
              accentColor: color,
            }}
          />

          <p>
            {formatNumber(
              inventory.availableUnits
            )}
            {" de "}
            {formatNumber(
              inventory.totalUnits
            )}
            {" unidades están disponibles."}
          </p>
        </>
      )}

      {inventory.inconsistentPlans > 0 && (
        <p
          role="alert"
          style={{
            color: COLORS.warning,
            backgroundColor: "#fffbeb",
            padding: "14px",
            borderRadius: "8px",
          }}
        >
          Se encontraron{" "}
          {inventory.inconsistentPlans}
          {" planos con cantidades inconsistentes. "}
          Revisa los registros del inventario.
        </p>
      )}

    </section>
  );
}

// =====================================================
// HORIZONTAL BAR CHART
// =====================================================

function HorizontalBarChart({
  title,
  description,
  records,
  unit = "",
}) {
  const maximum = Math.max(
    1,
    ...records.map(
      (record) => getNumber(record.value)
    )
  );

  return (
    <section className="pa-panel">

      <SectionHeader
        title={title}
        description={description}
      />

      {records.length === 0 ? (
        <EmptyReport />
      ) : (
        <div
          style={{
            display: "grid",
            gap: "20px",
            padding: "12px 0",
          }}
        >
          {records.map((record, index) => (
            <div key={record.id ?? index}>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                  marginBottom: "8px",
                }}
              >
                <strong
                  style={{
                    overflowWrap: "anywhere",
                  }}
                >
                  {record.label}
                </strong>

                <span
                  style={{
                    color: COLORS.neutral,
                    fontSize: "13px",
                  }}
                >
                  {formatNumber(record.value)}
                  {" "}{unit}
                </span>
              </div>

              <div
                role="img"
                aria-label={
                  `${record.label}: ${record.value} ${unit}`
                }
                style={{
                  height: "14px",
                  backgroundColor: COLORS.background,
                  borderRadius: "8px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${
                      getNumber(record.value) /
                      maximum * 100
                    }%`,
                    backgroundColor:
                      record.color ||
                      CHART_COLORS[
                        index % CHART_COLORS.length
                      ],
                    borderRadius: "8px",
                  }}
                />
              </div>

            </div>
          ))}
        </div>
      )}

    </section>
  );
}

// =====================================================
// DONUT CHART
// =====================================================

function DonutChart({
  title,
  description,
  records,
  centerLabel,
}) {
  const total = records.reduce(
    (sum, record) =>
      sum + getNumber(record.value),
    0
  );

  const radius = 65;

  const circumference =
    2 * Math.PI * radius;

  let offset = 0;

  const segments = records
    .filter(
      (record) => getNumber(record.value) > 0
    )
    .map((record, index) => {
      const length =
        getNumber(record.value) /
        total *
        circumference;

      const segment = {
        ...record,

        length,

        offset: -offset,

        color:
          record.color ||
          CHART_COLORS[
            index % CHART_COLORS.length
          ],
      };

      offset += length;

      return segment;
    });

  return (
    <section className="pa-panel">

      <SectionHeader
        title={title}
        description={description}
      />

      {total === 0 ? (
        <EmptyReport
          message="No hay datos para generar el gráfico."
        />
      ) : (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: "24px",
            padding: "16px 0",
          }}
        >
          <svg
            viewBox="0 0 180 180"
            width="200"
            height="200"
            role="img"
            aria-label={
              `${title}. Total: ${total}`
            }
            style={{
              maxWidth: "100%",
            }}
          >
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke={COLORS.background}
              strokeWidth="24"
            />

            {segments.map((segment, index) => (
              <circle
                key={segment.id ?? index}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth="24"
                strokeDasharray={
                  `${segment.length} ${
                    Math.max(
                      0,
                      circumference - segment.length
                    )
                  }`
                }
                strokeDashoffset={segment.offset}
                transform="rotate(-90 90 90)"
              >
                <title>
                  {segment.label}: {segment.value}
                </title>
              </circle>
            ))}

            <text
              x="90"
              y="86"
              textAnchor="middle"
              fontSize="27"
              fontWeight="700"
              fill="currentColor"
            >
              {formatNumber(total)}
            </text>

            <text
              x="90"
              y="108"
              textAnchor="middle"
              fontSize="11"
              fill="currentColor"
            >
              {centerLabel}
            </text>

          </svg>

          <div
            style={{
              display: "grid",
              gap: "12px",
              flex: "1 1 160px",
            }}
          >
            {records.map((record, index) => (
              <div
                key={record.id ?? index}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: "12px",
                    height: "12px",
                    borderRadius: "3px",
                    backgroundColor:
                      record.color ||
                      CHART_COLORS[
                        index % CHART_COLORS.length
                      ],
                    flexShrink: 0,
                  }}
                />

                <div>
                  <strong>{record.label}</strong>

                  <div>
                    <small>
                      {formatNumber(record.value)}
                      {" — "}
                      {formatPercentage(
                        getPercentage(
                          record.value,
                          total
                        )
                      )}
                    </small>
                  </div>
                </div>

              </div>
            ))}
          </div>

        </div>
      )}

    </section>
  );
}

// =====================================================
// MONTHLY MOVEMENT CHART
// =====================================================

function MonthlyMovementChart({
  records,
}) {
  const chartWidth = Math.max(
    640,
    records.length * 85 + 70
  );

  const chartHeight = 280;

  const left = 48;
  const top = 28;
  const bottom = 230;

  const plotWidth = chartWidth - 70;
  const plotHeight = bottom - top;

  const maximum = Math.max(
    1,
    ...records.flatMap((record) => [
      record.loans,
      record.returns,
    ])
  );

  const scaleMaximum = Math.max(
    4,
    Math.ceil(maximum / 4) * 4
  );

  const groupWidth =
    plotWidth / Math.max(
      1,
      records.length
    );

  const barWidth = Math.min(
    26,
    groupWidth * 0.3
  );

  const totalLoans = records.reduce(
    (sum, record) => sum + record.loans,
    0
  );

  const totalReturns = records.reduce(
    (sum, record) => sum + record.returns,
    0
  );

  return (
    <section className="pa-panel">

      <SectionHeader
        title="Movimientos mensuales"
        description="Comparación de préstamos registrados y devoluciones realizadas."
      />

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "20px",
          margin: "16px 0",
        }}
      >
        <span>
          <span
            style={{
              color: COLORS.primary,
            }}
          >
            ■
          </span>
          {" "}Préstamos
        </span>

        <span>
          <span
            style={{
              color: COLORS.operator,
            }}
          >
            ■
          </span>
          {" "}Devoluciones
        </span>
      </div>

      {totalLoans === 0 &&
        totalReturns === 0 && (
          <p>
            No hay movimientos con fechas
            verificables en los meses mostrados.
          </p>
        )}

      <div
        style={{
          width: "100%",
          overflowX: "auto",
        }}
      >
        <svg
          viewBox={
            `0 0 ${chartWidth} ${chartHeight}`
          }
          width="100%"
          role="img"
          aria-label="Movimientos mensuales de préstamos y devoluciones"
          style={{
            minWidth: `${chartWidth}px`,
          }}
        >
          {Array.from(
            { length: 5 },
            (_, index) => {
              const value =
                scaleMaximum / 4 * index;

              const y =
                bottom -
                value / scaleMaximum *
                plotHeight;

              return (
                <g key={index}>

                  <line
                    x1={left}
                    x2={left + plotWidth}
                    y1={y}
                    y2={y}
                    stroke="#cbd5e1"
                    strokeDasharray="4 4"
                  />

                  <text
                    x={left - 10}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="currentColor"
                  >
                    {value}
                  </text>

                </g>
              );
            }
          )}

          {records.map((record, index) => {
            const center =
              left +
              index * groupWidth +
              groupWidth / 2;

            const loanHeight =
              record.loans /
              scaleMaximum *
              plotHeight;

            const returnHeight =
              record.returns /
              scaleMaximum *
              plotHeight;

            return (
              <g key={record.key}>

                <rect
                  x={center - barWidth - 3}
                  y={bottom - loanHeight}
                  width={barWidth}
                  height={loanHeight}
                  rx="4"
                  fill={COLORS.primary}
                >
                  <title>
                    {record.label}:{" "}
                    {record.loans} préstamos
                  </title>
                </rect>

                <rect
                  x={center + 3}
                  y={bottom - returnHeight}
                  width={barWidth}
                  height={returnHeight}
                  rx="4"
                  fill={COLORS.operator}
                >
                  <title>
                    {record.label}:{" "}
                    {record.returns} devoluciones
                  </title>
                </rect>

                <text
                  x={
                    center - barWidth / 2 - 3
                  }
                  y={bottom - loanHeight - 7}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                >
                  {record.loans}
                </text>

                <text
                  x={
                    center + barWidth / 2 + 3
                  }
                  y={bottom - returnHeight - 7}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                >
                  {record.returns}
                </text>

                <text
                  x={center}
                  y={bottom + 24}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                >
                  {record.label}
                </text>

              </g>
            );
          })}

        </svg>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "20px",
          margin: "12px 0",
        }}
      >
        <strong>
          {formatNumber(totalLoans)}
          {" préstamos mostrados"}
        </strong>

        <strong>
          {formatNumber(totalReturns)}
          {" devoluciones mostradas"}
        </strong>
      </div>

      <small>
        El gráfico muestra hasta doce meses.
        Sin fecha inicial, muestra seis meses.
        Los totales del periodo pueden incluir
        registros anteriores a los meses mostrados.
      </small>

      <details
        style={{
          marginTop: "16px",
        }}
      >
        <summary>
          Consultar datos del gráfico
        </summary>

        <div className="pa-catalog__table-wrap">
          <table className="pa-catalog__table">

            <thead>
              <tr>
                <th>Mes</th>
                <th>Préstamos</th>
                <th>Devoluciones</th>
              </tr>
            </thead>

            <tbody>
              {records.map((record) => (
                <tr key={record.key}>
                  <td>{record.label}</td>
                  <td>{record.loans}</td>
                  <td>{record.returns}</td>
                </tr>
              ))}
            </tbody>

          </table>
        </div>
      </details>

    </section>
  );
}

// =====================================================
// RANKING TABLE
// =====================================================

function RankingTable({
  records,
  search,
  onSearchChange,
  totalCount,
}) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(
    1,
    Math.ceil(records.length / PAGE_SIZE)
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const start =
    (currentPage - 1) * PAGE_SIZE;

  const visibleRecords = records.slice(
    start,
    start + PAGE_SIZE
  );

  function handleSearchChange(value) {
    setPage(1);
    onSearchChange(value);
  }

  return (
    <section className="pa-panel">

      <SectionHeader
        title="Ranking de planos más solicitados"
        description="Clasificación histórica generada por la API de Laravel."
      />

      <SearchInput
        name="report-ranking-search"
        label="Buscar en el ranking"
        value={search}
        onChange={handleSearchChange}
        placeholder="Código o nombre del plano..."
        helperText="Busca dentro de los planos del ranking recibido."
        resultCount={records.length}
        totalCount={totalCount}
        clearable
      />

      <div
        className="pa-catalog__table-wrap"
        style={{
          marginTop: "20px",
        }}
      >
        <table className="pa-catalog__table">

          <thead>
            <tr>
              <th>Posición</th>
              <th>Código</th>
              <th>Nombre del plano</th>
              <th>Solicitudes</th>
            </tr>
          </thead>

          <tbody>
            {visibleRecords.map((record) => (
              <tr key={record.id}>

                <td>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "6px 10px",
                      borderRadius: "8px",
                      fontWeight: 700,
                      backgroundColor:
                        record.position <= 3
                          ? "#eff6ff"
                          : "#f1f5f9",
                      color:
                        record.position <= 3
                          ? COLORS.primary
                          : COLORS.neutral,
                    }}
                  >
                    #{record.position}
                  </span>
                </td>

                <td>
                  <strong>{record.code}</strong>
                </td>

                <td>{record.title}</td>

                <td>
                  <strong>
                    {formatNumber(record.loanCount)}
                  </strong>
                </td>

              </tr>
            ))}

            {visibleRecords.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="pa-catalog__empty"
                >
                  No se encontraron planos
                  para la búsqueda realizada.
                </td>
              </tr>
            )}
          </tbody>

        </table>
      </div>

      {records.length > 0 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "20px",
          }}
        >
          <small>
            Mostrando {start + 1} a{" "}
            {Math.min(
              start + PAGE_SIZE,
              records.length
            )}
            {" de "}
            {records.length} registros
          </small>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            <button
              type="button"
              className="pa-secondary-button"
              disabled={currentPage <= 1}
              onClick={() =>
                setPage(currentPage - 1)
              }
            >
              Anterior
            </button>

            <small>
              Página {currentPage} de{" "}
              {totalPages}
            </small>

            <button
              type="button"
              className="pa-secondary-button"
              disabled={
                currentPage >= totalPages
              }
              onClick={() =>
                setPage(currentPage + 1)
              }
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

    </section>
  );
}

// =====================================================
// OPERATIONAL SUMMARY
// =====================================================

function OperationalSummary({
  statistics,
  activeEngineers,
}) {
  return (
    <div className="pa-stats-grid">

      <StatCard
        title="Ingenieros activos"
        value={activeEngineers}
        description="Ingenieros habilitados"
        icon="♙"
        variant="operator"
      />

      <StatCard
        title="Préstamos históricos"
        value={statistics.total}
        description="Total de registros"
        icon="▤"
        variant="info"
      />

      <StatCard
        title="Pendientes de devolución"
        value={statistics.pending}
        description="Todos los préstamos abiertos"
        icon="⇄"
        variant="warning"
      />

      <StatCard
        title="Activos sin vencer"
        value={statistics.active}
        description="Dentro del plazo establecido"
        icon="✓"
        variant="info"
      />

      <StatCard
        title="Préstamos vencidos"
        value={statistics.overdue}
        description="Requieren seguimiento"
        icon="!"
        variant={
          statistics.overdue > 0
            ? "danger"
            : "success"
        }
      />

      <StatCard
        title="Préstamos devueltos"
        value={statistics.returned}
        description="Movimientos finalizados"
        icon="↶"
        variant="success"
      />

      <StatCard
        title="Fechas no verificables"
        value={statistics.unknown}
        description="Préstamos abiertos sin fecha límite válida"
        icon="?"
        variant={
          statistics.unknown > 0
            ? "warning"
            : "neutral"
        }
      />

    </div>
  );
}

// =====================================================
// OPERATIONAL ALERT
// =====================================================

function OperationalAlert({
  statistics,
}) {
  const hasOverdue =
    statistics.overdue > 0;

  const hasUnknown =
    statistics.unknown > 0;

  const color = hasOverdue
    ? COLORS.danger
    : hasUnknown
      ? COLORS.warning
      : COLORS.success;

  const backgroundColor = hasOverdue
    ? "#fef2f2"
    : hasUnknown
      ? "#fffbeb"
      : "#f0fdf4";

  return (
    <section
      role="status"
      style={{
        backgroundColor,
        border: `1px solid ${color}33`,
        borderLeft: `4px solid ${color}`,
        borderRadius: "12px",
        padding: "20px",
        color,
      }}
    >
      <strong>
        {hasOverdue
          ? "Atención: préstamos vencidos"
          : hasUnknown
            ? "Fechas pendientes de verificación"
            : "Estado operativo sin vencimientos detectados"}
      </strong>

      <p
        style={{
          marginBottom: 0,
        }}
      >
        {hasOverdue
          ? `Actualmente hay ${statistics.overdue} préstamos fuera del plazo establecido.`
          : "No se detectaron préstamos vencidos con fechas verificables."}
      </p>

      {hasUnknown && (
        <p>
          Existen {statistics.unknown} préstamos
          pendientes cuya fecha límite debe
          verificarse.
        </p>
      )}

    </section>
  );
}

// =====================================================
// PERIOD FILTERS
// =====================================================

function PeriodFilters({
  filters,
  onChange,
  onClear,
  onPreset,
  invalidRange,
  currentTime,
}) {
  const today = getTodayKey(currentTime);

  return (
    <section className="pa-panel">

      <SectionHeader
        title="Reportes por periodo"
        description="Selecciona las fechas para consultar los movimientos operativos."
      />

      <div
        className="pa-form-actions"
        style={{
          marginBottom: "20px",
        }}
      >
        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onPreset("today")}
        >
          Hoy
        </button>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onPreset("week")}
        >
          Últimos 7 días
        </button>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onPreset("month")}
        >
          Este mes
        </button>

        <button
          type="button"
          className="pa-secondary-button"
          onClick={() => onPreset("year")}
        >
          Este año
        </button>
      </div>

      <div className="pa-create-form">

        <label>
          Fecha inicial

          <input
            type="date"
            name="report-date-from"
            value={filters.dateFrom}
            max={filters.dateTo || today}
            aria-invalid={invalidRange}
            onChange={(event) =>
              onChange(
                "dateFrom",
                event.target.value
              )
            }
          />
        </label>

        <label>
          Fecha final

          <input
            type="date"
            name="report-date-to"
            value={filters.dateTo}
            min={filters.dateFrom || undefined}
            max={today}
            aria-invalid={invalidRange}
            onChange={(event) =>
              onChange(
                "dateTo",
                event.target.value
              )
            }
          />
        </label>

        <div className="pa-form-actions pa-create-full">
          <button
            type="button"
            className="pa-secondary-button"
            onClick={onClear}
            disabled={
              !filters.dateFrom &&
              !filters.dateTo
            }
          >
            Limpiar filtros
          </button>
        </div>

      </div>

      {invalidRange && (
        <p
          className="pa-create-error"
          role="alert"
        >
          Selecciona un rango válido.
          La fecha inicial no puede ser
          posterior a la fecha final y no
          se permiten fechas futuras.
        </p>
      )}

      <small>
        Los filtros afectan los préstamos y
        devoluciones del periodo. El inventario,
        el estado operativo actual y el ranking
        histórico permanecen independientes.
      </small>

    </section>
  );
}

// =====================================================
// PERIOD STATISTICS
// =====================================================

function PeriodSummary({
  loanCount,
  compliance,
}) {
  return (
    <div className="pa-stats-grid">

      <StatCard
        title="Préstamos del periodo"
        value={loanCount}
        description="Según fecha de registro"
        icon="⇄"
        variant="info"
      />

      <StatCard
        title="Devoluciones del periodo"
        value={compliance.total}
        description="Según fecha de entrega"
        icon="↶"
        variant="operator"
      />

      <StatCard
        title="Devoluciones a tiempo"
        value={compliance.onTime}
        description="Dentro del plazo establecido"
        icon="✓"
        variant="success"
      />

      <StatCard
        title="Devoluciones tardías"
        value={compliance.late}
        description="Fuera del plazo establecido"
        icon="!"
        variant={
          compliance.late > 0
            ? "danger"
            : "success"
        }
      />

      <StatCard
        title="Devoluciones no verificables"
        value={compliance.unknown}
        description="Sin fechas suficientes"
        icon="?"
        variant={
          compliance.unknown > 0
            ? "warning"
            : "neutral"
        }
      />

      <StatCard
        title="Cumplimiento"
        value={formatPercentage(
          compliance.percentage
        )}
        description="Sobre devoluciones verificables"
        icon="%"
        variant={getPercentageVariant(
          compliance.percentage
        )}
      />

    </div>
  );
}

// =====================================================
// COMPLIANCE INDICATOR
// =====================================================

function ComplianceIndicator({
  compliance,
}) {
  const color = getPercentageColor(
    compliance.percentage
  );

  return (
    <section className="pa-panel">

      <SectionHeader
        title="Indicador de cumplimiento"
        description="Puntualidad de las devoluciones realizadas."
      />

      {compliance.percentage === null ? (
        <EmptyReport
          message="No hay devoluciones con fechas verificables para calcular el indicador."
        />
      ) : (
        <>
          <strong
            style={{
              fontSize: "38px",
              color,
            }}
          >
            {formatPercentage(
              compliance.percentage
            )}
          </strong>

          <progress
            value={compliance.percentage}
            max={100}
            aria-label="Porcentaje de cumplimiento"
            style={{
              display: "block",
              width: "100%",
              height: "18px",
              margin: "16px 0",
              accentColor: color,
            }}
          />

          <p>
            {compliance.onTime}
            {" de "}
            {compliance.verified}
            {" devoluciones verificables fueron realizadas a tiempo."}
          </p>
        </>
      )}

      {compliance.unknown > 0 && (
        <p
          style={{
            color: COLORS.warning,
          }}
        >
          {compliance.unknown}
          {" devoluciones fueron excluidas del cálculo por falta de fechas verificables."}
        </p>
      )}

    </section>
  );
}

// =====================================================
// PERIOD MOVEMENT TABLE
// =====================================================

function PeriodMovementTable({
  loans,
  returns,
  engineerMap,
  currentTime,
}) {
  const [view, setView] =
    useState("loans");

  const [search, setSearch] =
    useState("");

  const [page, setPage] =
    useState(1);

  const source = view === "loans"
    ? loans
    : returns;

  const normalizedSearch =
    normalizeText(search);

  const filteredRecords = source
    .filter((loan) =>
      normalizeText(
        [
          loan.id,
          getPlanCode(loan),
          getPlanTitle(loan),
          getEngineerName(
            loan,
            engineerMap
          ),
        ].join(" ")
      ).includes(normalizedSearch)
    )
    .sort((first, second) => {
      const firstDate =
        view === "loans"
          ? first.loaned_at
          : getReturnDate(first);

      const secondDate =
        view === "loans"
          ? second.loaned_at
          : getReturnDate(second);

      return (
        (getTimestamp(secondDate) ??
          -Infinity) -
        (getTimestamp(firstDate) ??
          -Infinity)
      );
    });

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredRecords.length / PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const start =
    (currentPage - 1) * PAGE_SIZE;

  const visibleRecords =
    filteredRecords.slice(
      start,
      start + PAGE_SIZE
    );

  function changeView(value) {
    setView(value);
    setSearch("");
    setPage(1);
  }

  return (
    <section className="pa-panel">

      <SectionHeader
        title="Detalle de movimientos"
        description="Consulta los registros que respaldan los indicadores del periodo."
      />

      <div
        className="pa-form-actions"
        style={{
          marginBottom: "20px",
        }}
      >
        <button
          type="button"
          className={
            view === "loans"
              ? "pa-primary-button"
              : "pa-secondary-button"
          }
          aria-pressed={view === "loans"}
          onClick={() => changeView("loans")}
        >
          Préstamos ({loans.length})
        </button>

        <button
          type="button"
          className={
            view === "returns"
              ? "pa-primary-button"
              : "pa-secondary-button"
          }
          aria-pressed={view === "returns"}
          onClick={() => changeView("returns")}
        >
          Devoluciones ({returns.length})
        </button>
      </div>

      <SearchInput
        name="report-movement-search"
        label="Buscar movimientos"
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        placeholder="Préstamo, plano o ingeniero..."
        resultCount={filteredRecords.length}
        totalCount={source.length}
        clearable
      />

      <div
        className="pa-catalog__table-wrap"
        style={{
          marginTop: "20px",
        }}
      >
        <table className="pa-catalog__table">

          <thead>
            <tr>
              <th>Préstamo</th>
              <th>Plano</th>
              <th>Ingeniero</th>
              <th>Fecha del movimiento</th>
              <th>Fecha límite</th>
              <th>
                {view === "loans"
                  ? "Estado actual"
                  : "Cumplimiento"}
              </th>
            </tr>
          </thead>

          <tbody>
            {visibleRecords.map((loan) => {
              const status =
                view === "loans"
                  ? getLoanStatus(
                      loan,
                      currentTime
                    )
                  : getLoanCompliance(loan);

              const label =
                view === "loans"
                  ? getLoanStatusLabel(status)
                  : getComplianceLabel(status);

              const color =
                status === "overdue" ||
                status === "late"
                  ? COLORS.danger
                  : status === "returned" ||
                    status === "on_time"
                    ? COLORS.success
                    : status === "unknown"
                      ? COLORS.warning
                      : COLORS.primary;

              return (
                <tr key={loan.id}>

                  <td>#{loan.id}</td>

                  <td>
                    <strong>
                      {getPlanCode(loan)}
                    </strong>

                    <div>
                      <small>
                        {getPlanTitle(loan)}
                      </small>
                    </div>
                  </td>

                  <td>
                    {getEngineerName(
                      loan,
                      engineerMap
                    )}
                  </td>

                  <td>
                    {formatDateTime(
                      view === "loans"
                        ? loan.loaned_at
                        : getReturnDate(loan),
                      "—"
                    )}
                  </td>

                  <td>
                    {formatDateTime(
                      loan.due_at,
                      "—"
                    )}
                  </td>

                  <td>
                    <span
                      style={{
                        display: "inline-block",
                        color,
                        fontWeight: 600,
                        backgroundColor: `${color}12`,
                        padding: "6px 10px",
                        borderRadius: "20px",
                        fontSize: "12px",
                      }}
                    >
                      {label}
                    </span>
                  </td>

                </tr>
              );
            })}

            {visibleRecords.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="pa-catalog__empty"
                >
                  No hay movimientos que coincidan
                  con la búsqueda y el periodo.
                </td>
              </tr>
            )}

          </tbody>

        </table>
      </div>

      {filteredRecords.length > 0 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "20px",
          }}
        >
          <small>
            Página {currentPage} de {totalPages}
          </small>

          <div
            style={{
              display: "flex",
              gap: "10px",
            }}
          >
            <button
              type="button"
              className="pa-secondary-button"
              disabled={currentPage <= 1}
              onClick={() =>
                setPage(currentPage - 1)
              }
            >
              Anterior
            </button>

            <button
              type="button"
              className="pa-secondary-button"
              disabled={
                currentPage >= totalPages
              }
              onClick={() =>
                setPage(currentPage + 1)
              }
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

    </section>
  );
}

// =====================================================
// MAIN REPORTS COMPONENT
// =====================================================

export default function Reports({
  report = [],
  plans = [],
  categories = [],
  engineers = [],
  loans = [],
  authenticated = false,
  onRefresh,
}) {
  // ===================================================
  // COMPONENT STATE
  // ===================================================

  const [filters, setFilters] =
    useState(EMPTY_FILTERS);

  const [rankingSearch, setRankingSearch] =
    useState("");

  const [refreshing, setRefreshing] =
    useState(false);

  const [refreshRequired, setRefreshRequired] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [lastUpdated, setLastUpdated] =
    useState(null);

  const [currentTime, setCurrentTime] =
    useState(() => Date.now());

  const operationRef = useRef(false);

  // ===================================================
  // CURRENT TIME MANAGEMENT
  // ===================================================

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, REFRESH_INTERVAL);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  // ===================================================
  // NORMALIZED DATA
  // ===================================================

  const planRecords = getRecords(plans);

  const categoryRecords =
    getRecords(categories);

  const privateLoans = authenticated
    ? getRecords(loans)
    : [];

  const privateEngineers = authenticated
    ? getRecords(engineers)
    : [];

  const engineerMap = new Map(
    privateEngineers.map((engineer) => [
      String(engineer.id),
      engineer,
    ])
  );

  const categoryMap = new Map(
    categoryRecords.map((category) => [
      String(category.id),
      category,
    ])
  );

  const today = getTodayKey(currentTime);

  const invalidDateRange =
    !isValidDateRange(
      filters.dateFrom,
      filters.dateTo
    ) ||
    Boolean(
      filters.dateFrom &&
      filters.dateFrom > today
    ) ||
    Boolean(
      filters.dateTo &&
      filters.dateTo > today
    );

  // ===================================================
  // PUBLIC REPORT DATA
  // ===================================================

  const ranking = normalizeRanking(report);

  const filteredRanking = filterRanking(
    ranking,
    rankingSearch
  );

  const totalRankingRequests =
    ranking.reduce(
      (sum, record) =>
        sum + record.loanCount,
      0
    );

  const inventory =
    calculateInventory(planRecords);

  const categoryDistribution =
    buildCategoryDistribution(
      inventory.activePlans,
      categoryRecords
    );

  // ===================================================
  // PRIVATE REPORT DATA
  // ===================================================

  const loanStatistics =
    calculateLoanStatistics(
      privateLoans,
      currentTime
    );

  const activeEngineers =
    privateEngineers.filter(
      isActiveRecord
    ).length;

  const periodLoans =
    authenticated && !invalidDateRange
      ? privateLoans.filter((loan) =>
          matchesDateRange(
            loan.loaned_at,
            filters.dateFrom,
            filters.dateTo
          )
        )
      : [];

  const periodReturns =
    authenticated && !invalidDateRange
      ? privateLoans.filter(
          (loan) =>
            isReturned(loan) &&
            matchesDateRange(
              getReturnDate(loan),
              filters.dateFrom,
              filters.dateTo
            )
        )
      : [];

  const compliance =
    calculateCompliance(periodReturns);

  // ===================================================
  // CHART DATA
  // ===================================================

  const rankingChart =
    filteredRanking.map((record) => ({
      id: record.id,
      label:
        `#${record.position} ${record.code} — ${record.title}`,
      value: record.loanCount,
    }));

  const inventoryChart = [
    {
      id: "available",
      label: "Disponibles",
      value: inventory.availableUnits,
      color: COLORS.success,
    },
    {
      id: "unavailable",
      label: "No disponibles",
      value: inventory.unavailableUnits,
      color: COLORS.warning,
    },
  ];

  const loanStatusChart = [
    {
      id: "active",
      label: "Activos sin vencer",
      value: loanStatistics.active,
      color: COLORS.primary,
    },
    {
      id: "overdue",
      label: "Vencidos",
      value: loanStatistics.overdue,
      color: COLORS.danger,
    },
    {
      id: "returned",
      label: "Devueltos",
      value: loanStatistics.returned,
      color: COLORS.success,
    },
    {
      id: "unknown",
      label: "Sin fecha verificable",
      value: loanStatistics.unknown,
      color: COLORS.neutral,
    },
  ];

  const complianceChart = [
    {
      id: "on-time",
      label: "A tiempo",
      value: compliance.onTime,
      color: COLORS.success,
    },
    {
      id: "late",
      label: "Fuera de plazo",
      value: compliance.late,
      color: COLORS.danger,
    },
    {
      id: "unknown",
      label: "Sin fecha verificable",
      value: compliance.unknown,
      color: COLORS.neutral,
    },
  ];

  const monthlyData =
    authenticated && !invalidDateRange
      ? buildMonthlyData(
          privateLoans,
          currentTime,
          filters.dateFrom,
          filters.dateTo
        )
      : [];

  const exportsDisabled =
    refreshing || refreshRequired;

  // ===================================================
  // FILTER MANAGEMENT
  // ===================================================

  function handleFilterChange(name, value) {
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));

    setSuccess("");
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setSuccess("");
  }

  function applyPreset(preset) {
    const currentDate = getTodayKey();

    let dateFrom = currentDate;

    if (preset === "week") {
      dateFrom = getDateKey(
        addDays(currentDate, -6)
      );
    }

    if (preset === "month") {
      dateFrom =
        `${currentDate.slice(0, 7)}-01`;
    }

    if (preset === "year") {
      dateFrom =
        `${currentDate.slice(0, 4)}-01-01`;
    }

    setFilters({
      dateFrom,
      dateTo: currentDate,
    });

    setSuccess("");
  }

  // ===================================================
  // REFRESH MANAGEMENT
  // ===================================================

  async function refreshReports() {
    if (
      operationRef.current ||
      typeof onRefresh !== "function"
    ) {
      return;
    }

    operationRef.current = true;

    setRefreshing(true);
    setError("");
    setSuccess("");

    try {
      await onRefresh();

      const timestamp = Date.now();

      setCurrentTime(timestamp);
      setLastUpdated(timestamp);
      setRefreshRequired(false);

      setSuccess(
        "Los reportes se actualizaron correctamente."
      );
    } catch (err) {
      setRefreshRequired(true);

      setError(
        err?.message ||
        "No fue posible actualizar los reportes."
      );
    } finally {
      operationRef.current = false;

      setRefreshing(false);
    }
  }

  // ===================================================
  // EXPORT MANAGEMENT
  // ===================================================

  function executeExport(
    filename,
    headers,
    rows,
    message
  ) {
    if (
      operationRef.current ||
      exportsDisabled ||
      rows.length === 0
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      downloadCsv(
        filename,
        headers,
        rows
      );

      setSuccess(message);
    } catch {
      setError(
        "No fue posible generar el archivo CSV."
      );
    }
  }

  // ===================================================
  // EXPORT PUBLIC RANKING
  // ===================================================

  function exportRanking() {
    executeExport(
      `plans-archive-ranking-${getTodayKey()}.csv`,

      [
        "Posición",
        "Código",
        "Plano",
        "Solicitudes",
      ],

      filteredRanking.map((record) => [
        record.position,
        record.code,
        record.title,
        record.loanCount,
      ]),

      "Se solicitó la descarga del ranking CSV."
    );
  }

  // ===================================================
  // EXPORT PUBLIC INVENTORY
  // ===================================================

  function exportInventory() {
    executeExport(
      `plans-archive-inventory-${getTodayKey()}.csv`,

      [
        "Código",
        "Plano",
        "Categoría",
        "Unidades totales",
        "Unidades disponibles",
        "Unidades no disponibles",
      ],

      inventory.activePlans.map((plan) => {
        const total = getUnits(
          plan.total_units
        );

        const available = Math.min(
          total,
          getUnits(plan.available_units)
        );

        const category = categoryMap.get(
          String(plan.category_id)
        );

        return [
          plan.code,
          plan.title,

          plan.category?.name ||
            category?.name ||
            "Sin categoría",

          total,
          available,
          total - available,
        ];
      }),

      "Se solicitó la descarga del inventario CSV."
    );
  }

  // ===================================================
  // EXPORT PRIVATE LOANS
  // ===================================================

  function exportLoans() {
    if (
      !authenticated ||
      invalidDateRange
    ) {
      return;
    }

    executeExport(
      `plans-archive-loans-${getTodayKey()}.csv`,

      [
        "Préstamo",
        "Código del plano",
        "Nombre del plano",
        "Ingeniero",
        "Fecha de préstamo",
        "Fecha límite",
        "Fecha de devolución",
        "Estado actual",
      ],

      periodLoans.map((loan) => [
        loan.id,

        getPlanCode(loan),

        getPlanTitle(loan),

        getEngineerName(
          loan,
          engineerMap
        ),

        formatDateTime(
          loan.loaned_at,
          "—"
        ),

        formatDateTime(
          loan.due_at,
          "—"
        ),

        formatDateTime(
          getReturnDate(loan),
          "—"
        ),

        getLoanStatusLabel(
          getLoanStatus(
            loan,
            Date.now()
          )
        ),
      ]),

      "Se solicitó la descarga del reporte de préstamos."
    );
  }

  // ===================================================
  // EXPORT PRIVATE RETURNS
  // ===================================================

  function exportReturns() {
    if (
      !authenticated ||
      invalidDateRange
    ) {
      return;
    }

    executeExport(
      `plans-archive-returns-${getTodayKey()}.csv`,

      [
        "Préstamo",
        "Código del plano",
        "Nombre del plano",
        "Ingeniero",
        "Fecha límite",
        "Fecha de devolución",
        "Cumplimiento",
      ],

      periodReturns.map((loan) => [
        loan.id,

        getPlanCode(loan),

        getPlanTitle(loan),

        getEngineerName(
          loan,
          engineerMap
        ),

        formatDateTime(
          loan.due_at,
          "—"
        ),

        formatDateTime(
          getReturnDate(loan),
          "—"
        ),

        getComplianceLabel(
          getLoanCompliance(loan)
        ),
      ]),

      "Se solicitó la descarga del reporte de devoluciones."
    );
  }

  // ===================================================
  // REPORTS INTERFACE
  // ===================================================

  return (
    <section
      className="pa-catalog"
      aria-busy={refreshing}
    >

      {/* Module heading */}

      <SectionHeader
        title="Reportes y estadísticas"
        description="Centro de análisis documental y seguimiento de la gestión operativa."
        actions={
          typeof onRefresh === "function" && (
            <button
              type="button"
              className="pa-secondary-button"
              onClick={refreshReports}
              disabled={refreshing}
            >
              {refreshing
                ? "Actualizando..."
                : "Actualizar reportes"}
            </button>
          )
        }
      />

      {/* Last successful manual refresh */}

      <small
        style={{
          display: "block",
          color: COLORS.neutral,
          marginBottom: "20px",
        }}
      >
        {lastUpdated
          ? `Última actualización manual: ${formatDateTime(
              lastUpdated
            )}`
          : "Información correspondiente a los registros cargados."}
        {" · Zona horaria de Colombia"}
      </small>

      {/* System messages */}

      {error && (
        <p
          className="pa-create-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {success && (
        <div
          className="pa-success-message"
          role="status"
        >
          ✓ {success}
        </div>
      )}

      {refreshRequired && (
        <div
          role="alert"
          style={{
            padding: "16px",
            backgroundColor: "#fffbeb",
            border: "1px solid #fde68a",
            borderRadius: "10px",
            color: COLORS.warning,
            marginBottom: "20px",
          }}
        >
          Los reportes podrían estar
          desactualizados. Actualiza la
          información antes de exportar.
        </div>
      )}

      {/* Public inventory statistics */}

      <SectionHeader
        title="Resumen del inventario"
        description="Indicadores generales de los planos activos."
      />

      <InventorySummary
        inventory={inventory}
        categoryCount={categoryRecords.length}
        rankingRequests={totalRankingRequests}
      />

      <InventoryAvailability
        inventory={inventory}
      />

      {/* Public inventory charts */}

      <div style={CHART_GRID_STYLE}>

        <DonutChart
          title="Distribución por categorías"
          description="Cantidad de planos activos por categoría."
          records={categoryDistribution}
          centerLabel="Planos"
        />

        <DonutChart
          title="Disponibilidad del inventario"
          description="Distribución de unidades de planos activos."
          records={inventoryChart}
          centerLabel="Unidades"
        />

      </div>

      {/* Historical ranking */}

      <RankingTable
        records={filteredRanking}
        search={rankingSearch}
        onSearchChange={setRankingSearch}
        totalCount={ranking.length}
      />

      <HorizontalBarChart
        title="Demanda de planos"
        description="Solicitudes históricas de los planos que coinciden con la búsqueda del ranking."
        records={rankingChart}
        unit="préstamos"
      />

      {/* Public exports */}

      <section className="pa-panel">

        <SectionHeader
          title="Exportar reportes públicos"
          description="Descarga información en formato CSV compatible con aplicaciones de hojas de cálculo."
        />

        <div className="pa-form-actions">

          <button
            type="button"
            className="pa-secondary-button"
            onClick={exportRanking}
            disabled={
              exportsDisabled ||
              filteredRanking.length === 0
            }
          >
            Descargar ranking CSV
          </button>

          <button
            type="button"
            className="pa-secondary-button"
            onClick={exportInventory}
            disabled={
              exportsDisabled ||
              inventory.activePlans.length === 0
            }
          >
            Descargar inventario CSV
          </button>

        </div>

        <small>
          El archivo del ranking respeta la
          búsqueda aplicada. El inventario
          incluye todos los planos activos.
        </small>

      </section>

      {/* Private operational reports */}

      {authenticated && (
        <>

          <SectionHeader
            title="Gestión operativa"
            description="Estado actual de ingenieros, préstamos y devoluciones."
          />

          <OperationalSummary
            statistics={loanStatistics}
            activeEngineers={activeEngineers}
          />

          <OperationalAlert
            statistics={loanStatistics}
          />

          <DonutChart
            title="Estado general de préstamos"
            description="Clasificación histórica según el estado actual de cada préstamo."
            records={loanStatusChart}
            centerLabel="Préstamos"
          />

          {/* Operational date filters */}

          <PeriodFilters
            filters={filters}
            onChange={handleFilterChange}
            onClear={clearFilters}
            onPreset={applyPreset}
            invalidRange={invalidDateRange}
            currentTime={currentTime}
          />

          {!invalidDateRange && (
            <>

              <PeriodSummary
                loanCount={periodLoans.length}
                compliance={compliance}
              />

              <MonthlyMovementChart
                records={monthlyData}
              />

              <div style={CHART_GRID_STYLE}>

                <DonutChart
                  title="Cumplimiento de devoluciones"
                  description="Clasificación de las entregas realizadas durante el periodo."
                  records={complianceChart}
                  centerLabel="Devoluciones"
                />

                <ComplianceIndicator
                  compliance={compliance}
                />

              </div>

              <PeriodMovementTable
                loans={periodLoans}
                returns={periodReturns}
                engineerMap={engineerMap}
                currentTime={currentTime}
              />

            </>
          )}

          {/* Private exports */}

          <section className="pa-panel">

            <SectionHeader
              title="Exportar reportes operativos"
              description="Descarga todos los movimientos correspondientes al periodo seleccionado."
            />

            <div className="pa-form-actions">

              <button
                type="button"
                className="pa-primary-button"
                onClick={exportLoans}
                disabled={
                  exportsDisabled ||
                  invalidDateRange ||
                  periodLoans.length === 0
                }
              >
                Descargar préstamos CSV
              </button>

              <button
                type="button"
                className="pa-secondary-button"
                onClick={exportReturns}
                disabled={
                  exportsDisabled ||
                  invalidDateRange ||
                  periodReturns.length === 0
                }
              >
                Descargar devoluciones CSV
              </button>

            </div>

            <small>
              Las exportaciones operativas
              respetan el periodo seleccionado,
              independientemente de la búsqueda
              o paginación de la tabla.
            </small>

          </section>

        </>
      )}

      {/* Guest access information */}

      {!authenticated && (
        <section
          className="pa-panel"
          style={{
            borderLeft:
              `4px solid ${COLORS.primary}`,
          }}
        >
          <h3>Reportes operativos restringidos</h3>

          <p>
            Inicia sesión con una cuenta autorizada
            para consultar los reportes privados de
            ingenieros, préstamos y devoluciones.
          </p>

        </section>
      )}

    </section>
  );
}
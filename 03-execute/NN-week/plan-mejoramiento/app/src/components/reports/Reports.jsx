import { useEffect, useState } from "react";

// =====================================================
// REPORT CONFIGURATION
// =====================================================

const CHART_COLORS = [
  "#2563eb",
  "#0d9488",
  "#7c3aed",
  "#ea580c",
  "#0891b2",
  "#64748b",
];

const TIME_ZONE = "America/Bogota";

const MONTH_NAMES = [
  "Ene", "Feb", "Mar", "Abr",
  "May", "Jun", "Jul", "Ago",
  "Sep", "Oct", "Nov", "Dic",
];

// =====================================================
// DATA HELPERS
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

function getTimestamp(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp)
    ? timestamp
    : null;
}

function getDateKey(value) {
  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIME_ZONE,
  }).formatToParts(new Date(timestamp));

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

function formatDate(value) {
  const timestamp = getTimestamp(value);

  if (timestamp === null) {
    return "—";
  }

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TIME_ZONE,
  }).format(new Date(timestamp));
}

function isReturned(loan) {
  return Boolean(
    loan.loan_return ||
    loan.loanReturn ||
    loan.returned_at ||
    loan.return
  );
}

function getReturnDate(loan) {
  return (
    loan.loan_return?.returned_at ||
    loan.loanReturn?.returned_at ||
    loan.returned_at ||
    loan.return?.returned_at ||
    null
  );
}

function isOverdue(loan, currentTime) {
  const dueDate = getTimestamp(loan.due_at);

  return (
    !isReturned(loan) &&
    dueDate !== null &&
    dueDate < currentTime
  );
}

function getLoanStatus(loan, currentTime) {
  if (isReturned(loan)) {
    return "Devuelto";
  }

  return isOverdue(loan, currentTime)
    ? "Vencido"
    : "Activo";
}

function getReturnCompliance(loan) {
  if (!isReturned(loan)) {
    return "Pendiente";
  }

  const returnedAt = getTimestamp(
    getReturnDate(loan)
  );

  const dueAt = getTimestamp(loan.due_at);

  if (returnedAt === null || dueAt === null) {
    return "Sin fecha verificable";
  }

  return returnedAt <= dueAt
    ? "A tiempo"
    : "Fuera de plazo";
}

function getPercentage(value, total) {
  if (total <= 0) {
    return 0;
  }

  return Number(
    ((value / total) * 100).toFixed(1)
  );
}

function matchesDateRange(value, dateFrom, dateTo) {
  const dateKey = getDateKey(value);

  if (!dateFrom && !dateTo) {
    return true;
  }

  if (!dateKey) {
    return false;
  }

  return (
    (!dateFrom || dateKey >= dateFrom) &&
    (!dateTo || dateKey <= dateTo)
  );
}

// =====================================================
// CSV EXPORT SERVICE
// =====================================================

function escapeCsv(value) {
  let text = String(value ?? "");

  // Prevent spreadsheet formula injection.

  if (
    typeof value === "string" &&
    /^[\s]*[=+\-@]/.test(text)
  ) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(filename, headers, rows) {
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

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

// =====================================================
// STATISTIC CARD
// =====================================================

function ReportStat({
  title,
  value,
  description,
  icon,
}) {
  return (
    <div className="pa-category-tile">
      <span aria-hidden="true">
        {icon}
      </span>

      <div>
        <small>{title}</small>

        <h2>{value}</h2>

        {description && (
          <small>{description}</small>
        )}
      </div>
    </div>
  );
}

// =====================================================
// HORIZONTAL BAR CHART
// =====================================================

function HorizontalBarChart({
  title,
  description,
  records,
  unit,
}) {
  const maximum = Math.max(
    1,
    ...records.map(
      (record) => getNumber(record.value)
    )
  );

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>

      {records.length === 0 ? (
        <p>No hay información disponible.</p>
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
                  gap: "12px",
                  marginBottom: "8px",
                }}
              >
                <span>
                  <strong>{record.label}</strong>
                </span>

                <span>
                  {record.value} {unit}
                </span>
              </div>

              <div
                role="img"
                aria-label={
                  `${record.label}: ${record.value} ${unit}`
                }
                style={{
                  height: "14px",
                  background: "#e2e8f0",
                  borderRadius: "8px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${
                      (getNumber(record.value) /
                        maximum) * 100
                    }%`,
                    background:
                      CHART_COLORS[
                        index % CHART_COLORS.length
                      ],
                    borderRadius: "8px",
                    transition: "width 200ms ease",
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
  const circumference = 2 * Math.PI * radius;

  const segments = records
    .filter(
      (record) => getNumber(record.value) > 0
    )
    .map((record, index, items) => {
      const previousValue = items
        .slice(0, index)
        .reduce(
          (sum, item) =>
            sum + getNumber(item.value),
          0
        );

      return {
        ...record,

        length:
          (getNumber(record.value) / total) *
          circumference,

        offset:
          -(previousValue / total) *
          circumference,

        color:
          record.color ||
          CHART_COLORS[
            index % CHART_COLORS.length
          ],
      };
    });

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>

      {total === 0 ? (
        <p>No hay datos para generar el gráfico.</p>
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
          >

            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="25"
            />

            {segments.map((segment, index) => (
              <circle
                key={segment.id ?? index}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth="25"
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
              fontSize="30"
              fontWeight="700"
              fill="currentColor"
            >
              {total}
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
              minWidth: "180px",
            }}
          >

            {segments.map((segment, index) => (
              <div
                key={segment.id ?? index}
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
                    background: segment.color,
                    flexShrink: 0,
                  }}
                />

                <div>
                  <strong>{segment.label}</strong>

                  <div>
                    <small>
                      {segment.value}
                      {" — "}
                      {getPercentage(
                        segment.value,
                        total
                      )}%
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
// MONTHLY MOVEMENT DATA
// =====================================================

function buildMonthlyData(
  loans,
  currentTime,
  dateFrom,
  dateTo
) {
  const referenceDate =
    dateTo ||
    getDateKey(currentTime);

  const [year, month] = referenceDate
    .split("-")
    .map(Number);

  const months = Array.from(
    { length: 6 },
    (_, index) => {
      const date = new Date(
        Date.UTC(
          year,
          month - 1 - (5 - index),
          1
        )
      );

      const monthNumber =
        date.getUTCMonth();

      const monthYear =
        date.getUTCFullYear();

      return {
        key:
          `${monthYear}-${String(
            monthNumber + 1
          ).padStart(2, "0")}`,

        label:
          `${MONTH_NAMES[monthNumber]} ${String(
            monthYear
          ).slice(-2)}`,

        loans: 0,
        returns: 0,
      };
    }
  );

  const monthMap = new Map(
    months.map(
      (item) => [item.key, item]
    )
  );

  loans.forEach((loan) => {
    const loanDate = loan.loaned_at;

    if (
      matchesDateRange(
        loanDate,
        dateFrom,
        dateTo
      )
    ) {
      const loanMonth = getDateKey(
        loanDate
      ).slice(0, 7);

      const loanRecord = monthMap.get(
        loanMonth
      );

      if (loanRecord) {
        loanRecord.loans += 1;
      }
    }

    if (isReturned(loan)) {
      const returnedAt = getReturnDate(loan);

      if (
        matchesDateRange(
          returnedAt,
          dateFrom,
          dateTo
        )
      ) {
        const returnMonth = getDateKey(
          returnedAt
        ).slice(0, 7);

        const returnRecord = monthMap.get(
          returnMonth
        );

        if (returnRecord) {
          returnRecord.returns += 1;
        }
      }
    }
  });

  return months;
}

// =====================================================
// MONTHLY MOVEMENT CHART
// =====================================================

function MonthlyMovementChart({ records }) {
  const width = 640;
  const height = 270;

  const chartLeft = 45;
  const chartTop = 20;
  const chartBottom = 225;
  const chartWidth = 570;

  const chartHeight =
    chartBottom - chartTop;

  const maximum = Math.max(
    1,

    ...records.flatMap(
      (record) => [
        record.loans,
        record.returns,
      ]
    )
  );

  const scaleMaximum =
    Math.max(
      4,
      Math.ceil(maximum / 4) * 4
    );

  const groupWidth =
    chartWidth / Math.max(1, records.length);

  const barWidth = 25;

  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">
        <div>
          <h2>Movimientos mensuales</h2>

          <p>
            Comparación de préstamos registrados
            y devoluciones realizadas.
          </p>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "20px",
          margin: "16px 0",
        }}
      >

        <span>
          <span style={{ color: "#2563eb" }}>
            ■
          </span>
          {" "}Préstamos
        </span>

        <span>
          <span style={{ color: "#0d9488" }}>
            ■
          </span>
          {" "}Devoluciones
        </span>

      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label="Gráfico mensual de préstamos y devoluciones"
      >

        {Array.from(
          { length: 5 },
          (_, index) => {
            const value =
              (scaleMaximum / 4) * index;

            const y =
              chartBottom -
              (value / scaleMaximum) *
              chartHeight;

            return (
              <g key={index}>

                <line
                  x1={chartLeft}
                  x2={chartLeft + chartWidth}
                  y1={y}
                  y2={y}
                  stroke="#cbd5e1"
                  strokeDasharray="4 4"
                />

                <text
                  x={chartLeft - 10}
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
            chartLeft +
            index * groupWidth +
            groupWidth / 2;

          const loanHeight =
            (record.loans / scaleMaximum) *
            chartHeight;

          const returnHeight =
            (record.returns / scaleMaximum) *
            chartHeight;

          return (
            <g key={record.key}>

              <rect
                x={center - barWidth - 3}
                y={chartBottom - loanHeight}
                width={barWidth}
                height={loanHeight}
                rx="4"
                fill="#2563eb"
              >
                <title>
                  {record.label}: {record.loans}
                  {" "}préstamos
                </title>
              </rect>

              <rect
                x={center + 3}
                y={chartBottom - returnHeight}
                width={barWidth}
                height={returnHeight}
                rx="4"
                fill="#0d9488"
              >
                <title>
                  {record.label}: {record.returns}
                  {" "}devoluciones
                </title>
              </rect>

              <text
                x={center - barWidth / 2 - 3}
                y={chartBottom - loanHeight - 7}
                fontSize="11"
                textAnchor="middle"
                fill="currentColor"
              >
                {record.loans}
              </text>

              <text
                x={center + barWidth / 2 + 3}
                y={chartBottom - returnHeight - 7}
                fontSize="11"
                textAnchor="middle"
                fill="currentColor"
              >
                {record.returns}
              </text>

              <text
                x={center}
                y={chartBottom + 24}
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

      <small>
        Se muestran seis meses hasta el mes
        de la fecha final seleccionada,
        o hasta el mes actual.
      </small>

    </section>
  );
}

// =====================================================
// RANKING TABLE
// =====================================================

function RankingTable({ records }) {
  return (
    <section className="pa-panel">

      <div className="pa-catalog__heading">
        <div>
          <h2>Ranking de planos más solicitados</h2>

          <p>
            Clasificación histórica generada
            por la API de Laravel.
          </p>
        </div>
      </div>

      <div className="pa-catalog__table-wrap">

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

            {records.map((record, index) => (
              <tr key={record.id}>

                <td>
                  <strong>#{index + 1}</strong>
                </td>

                <td>{record.code}</td>

                <td>{record.title}</td>

                <td>
                  <strong>
                    {record.loanCount}
                  </strong>
                </td>

              </tr>
            ))}

            {records.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="pa-catalog__empty"
                >
                  No hay solicitudes registradas.
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </div>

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
  // Filter state

  const [dateFrom, setDateFrom] =
    useState("");

  const [dateTo, setDateTo] =
    useState("");

  // Operation state

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [currentTime, setCurrentTime] =
    useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 30000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const invalidDateRange = Boolean(
    dateFrom &&
    dateTo &&
    dateFrom > dateTo
  );

  // ===================================================
  // PUBLIC RANKING DATA
  // ===================================================

  const ranking = getRecords(report)
    .map((record, index) => ({
      id:
        record.plan_id ??
        record.id ??
        `ranking-${index}`,

      code:
        record.code ??
        record.plan_code ??
        "—",

      title:
        record.title ??
        record.plan_title ??
        "Sin nombre",

      loanCount: getNumber(
        record.loan_count ??
        record.loans_count ??
        record.total_loans ??
        record.request_count
      ),
    }))
    .sort(
      (first, second) =>
        second.loanCount - first.loanCount ||
        first.code.localeCompare(second.code)
    );

  const totalRankingRequests = ranking.reduce(
    (total, record) =>
      total + record.loanCount,
    0
  );

  // ===================================================
  // INVENTORY STATISTICS
  // ===================================================

  const activePlans = plans.filter(
    (plan) => plan.is_active
  );

  const totalUnits = activePlans.reduce(
    (total, plan) =>
      total + getNumber(plan.total_units),
    0
  );

  const availableUnits = activePlans.reduce(
    (total, plan) =>
      total + getNumber(plan.available_units),
    0
  );

  const borrowedUnits = activePlans.reduce(
    (total, plan) =>
      total +
      Math.max(
        0,
        getNumber(plan.total_units) -
        getNumber(plan.available_units)
      ),
    0
  );

  const availabilityPercentage =
    getPercentage(
      availableUnits,
      totalUnits
    );

  // ===================================================
  // CATEGORY DISTRIBUTION
  // ===================================================

  const categoryDistribution = categories.map(
    (category, index) => ({
      id: category.id,

      label: category.name,

      value: activePlans.filter(
        (plan) =>
          String(plan.category_id) ===
          String(category.id)
      ).length,

      color:
        CHART_COLORS[
          index % CHART_COLORS.length
        ],
    })
  );

  const uncategorizedPlans = activePlans.filter(
    (plan) =>
      !categories.some(
        (category) =>
          String(category.id) ===
          String(plan.category_id)
      )
  ).length;

  if (uncategorizedPlans > 0) {
    categoryDistribution.push({
      id: "uncategorized",
      label: "Sin categoría identificada",
      value: uncategorizedPlans,
      color: "#94a3b8",
    });
  }

  // ===================================================
  // PRIVATE OPERATIONAL DATA
  // ===================================================

  const privateLoans = authenticated
    ? loans
    : [];

  const privateEngineers = authenticated
    ? engineers
    : [];

  const activeEngineers =
    privateEngineers.filter(
      (engineer) => engineer.is_active
    );

  const pendingLoans = privateLoans.filter(
    (loan) => !isReturned(loan)
  );

  const overdueLoans = pendingLoans.filter(
    (loan) => isOverdue(loan, currentTime)
  );

  const currentLoans =
    pendingLoans.length - overdueLoans.length;

  // Loans registered within the selected period.

  const periodLoans = invalidDateRange
    ? []
    : privateLoans.filter(
        (loan) =>
          matchesDateRange(
            loan.loaned_at,
            dateFrom,
            dateTo
          )
      );

  // Returns completed within the selected period.

  const periodReturns = invalidDateRange
    ? []
    : privateLoans.filter(
        (loan) =>
          isReturned(loan) &&
          matchesDateRange(
            getReturnDate(loan),
            dateFrom,
            dateTo
          )
      );

  const onTimeReturns = periodReturns.filter(
    (loan) =>
      getReturnCompliance(loan) === "A tiempo"
  );

  const lateReturns = periodReturns.filter(
    (loan) =>
      getReturnCompliance(loan) === "Fuera de plazo"
  );

  const unknownReturns =
    periodReturns.length -
    onTimeReturns.length -
    lateReturns.length;

  const verifiedReturns =
    onTimeReturns.length +
    lateReturns.length;

  const compliancePercentage =
    verifiedReturns > 0
      ? getPercentage(
          onTimeReturns.length,
          verifiedReturns
        )
      : null;

  // ===================================================
  // CHART DATA
  // ===================================================

  const rankingChart = ranking.map(
    (record) => ({
      id: record.id,

      label:
        `${record.code} — ${record.title}`,

      value: record.loanCount,
    })
  );

  const inventoryChart = [
    {
      id: "available",
      label: "Disponibles",
      value: availableUnits,
      color: "#0d9488",
    },
    {
      id: "borrowed",
      label: "No disponibles",
      value: borrowedUnits,
      color: "#2563eb",
    },
  ];

  const loanStatusChart = [
    {
      id: "current",
      label: "Activos sin vencer",
      value: currentLoans,
      color: "#2563eb",
    },
    {
      id: "overdue",
      label: "Vencidos",
      value: overdueLoans.length,
      color: "#dc2626",
    },
    {
      id: "returned",
      label: "Devueltos",
      value: privateLoans.filter(isReturned).length,
      color: "#0d9488",
    },
  ];

  const complianceChart = [
    {
      id: "on-time",
      label: "A tiempo",
      value: onTimeReturns.length,
      color: "#0d9488",
    },
    {
      id: "late",
      label: "Fuera de plazo",
      value: lateReturns.length,
      color: "#dc2626",
    },
    {
      id: "unknown",
      label: "Sin fecha verificable",
      value: unknownReturns,
      color: "#94a3b8",
    },
  ];

  const monthlyData =
    authenticated && !invalidDateRange
      ? buildMonthlyData(
          privateLoans,
          currentTime,
          dateFrom,
          dateTo
        )
      : [];

  // ===================================================
  // FILTER MANAGEMENT
  // ===================================================

  function clearFilters() {
    setDateFrom("");
    setDateTo("");
    setError("");
    setSuccess("");
  }

  // ===================================================
  // REFRESH REPORTS
  // ===================================================

  async function refreshReports() {
    if (
      refreshing ||
      typeof onRefresh !== "function"
    ) {
      return;
    }

    setRefreshing(true);
    setError("");
    setSuccess("");

    try {
      await onRefresh();

      setCurrentTime(Date.now());

      setSuccess(
        "Los reportes se actualizaron correctamente."
      );
    } catch (err) {
      setError(
        err.message ||
        "No fue posible actualizar los reportes."
      );
    } finally {
      setRefreshing(false);
    }
  }

  // ===================================================
  // EXPORT RANKING
  // ===================================================

  function exportRanking() {
    if (ranking.length === 0) {
      return;
    }

    downloadCsv(
      `plans-archive-ranking-${getDateKey(
        Date.now()
      )}.csv`,

      [
        "Posición",
        "Código",
        "Plano",
        "Solicitudes",
      ],

      ranking.map((record, index) => [
        index + 1,
        record.code,
        record.title,
        record.loanCount,
      ])
    );

    setError("");
    setSuccess(
      "Se generó el archivo CSV del ranking."
    );
  }

  // ===================================================
  // EXPORT INVENTORY
  // ===================================================

  function exportInventory() {
    if (activePlans.length === 0) {
      return;
    }

    downloadCsv(
      `plans-archive-inventory-${getDateKey(
        Date.now()
      )}.csv`,

      [
        "Código",
        "Plano",
        "Categoría",
        "Unidades totales",
        "Unidades disponibles",
        "Unidades no disponibles",
      ],

      activePlans.map((plan) => {
        const category = categories.find(
          (item) =>
            String(item.id) ===
            String(plan.category_id)
        );

        return [
          plan.code,

          plan.title,

          plan.category?.name ||
            category?.name ||
            "Sin categoría",

          getNumber(plan.total_units),

          getNumber(plan.available_units),

          Math.max(
            0,
            getNumber(plan.total_units) -
            getNumber(plan.available_units)
          ),
        ];
      })
    );

    setError("");
    setSuccess(
      "Se generó el archivo CSV del inventario."
    );
  }

  // ===================================================
  // EXPORT LOANS
  // ===================================================

  function exportLoans() {
    if (
      !authenticated ||
      invalidDateRange ||
      periodLoans.length === 0
    ) {
      return;
    }

    downloadCsv(
      `plans-archive-loans-${getDateKey(
        Date.now()
      )}.csv`,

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

        loan.plan_code_snapshot ||
          loan.plan?.code ||
          "—",

        loan.plan_title_snapshot ||
          loan.plan?.title ||
          "—",

        loan.engineer?.full_name ||
          privateEngineers.find(
            (engineer) =>
              String(engineer.id) ===
              String(loan.engineer_id)
          )?.full_name ||
          "—",

        formatDate(loan.loaned_at),

        formatDate(loan.due_at),

        formatDate(getReturnDate(loan)),

        getLoanStatus(
          loan,
          currentTime
        ),
      ])
    );

    setError("");
    setSuccess(
      "Se generó el archivo CSV de préstamos."
    );
  }

  // ===================================================
  // EXPORT RETURNS
  // ===================================================

  function exportReturns() {
    if (
      !authenticated ||
      invalidDateRange ||
      periodReturns.length === 0
    ) {
      return;
    }

    downloadCsv(
      `plans-archive-returns-${getDateKey(
        Date.now()
      )}.csv`,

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

        loan.plan_code_snapshot ||
          loan.plan?.code ||
          "—",

        loan.plan_title_snapshot ||
          loan.plan?.title ||
          "—",

        loan.engineer?.full_name ||
          privateEngineers.find(
            (engineer) =>
              String(engineer.id) ===
              String(loan.engineer_id)
          )?.full_name ||
          "—",

        formatDate(loan.due_at),

        formatDate(getReturnDate(loan)),

        getReturnCompliance(loan),
      ])
    );

    setError("");
    setSuccess(
      "Se generó el archivo CSV de devoluciones."
    );
  }

  // ===================================================
  // REPORTS INTERFACE
  // ===================================================

  return (
    <section className="pa-catalog">

      {/* Module heading */}

      <div className="pa-catalog__heading">

        <div>
          <h2>Reportes y estadísticas</h2>

          <p>
            Analiza el inventario documental,
            la demanda de planos y los indicadores
            de gestión del sistema.
          </p>
        </div>

        {typeof onRefresh === "function" && (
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
        )}

      </div>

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

      {/* Public inventory statistics */}

      <div className="pa-catalog__heading">
        <div>
          <h2>Resumen del inventario</h2>

          <p>
            Estado actual de los planos activos.
          </p>
        </div>
      </div>

      <div className="pa-category-grid">

        <ReportStat
          title="Planos activos"
          value={activePlans.length}
          description="Documentos registrados"
          icon="▤"
        />

        <ReportStat
          title="Unidades totales"
          value={totalUnits}
          description="Inventario activo"
          icon="▦"
        />

        <ReportStat
          title="Unidades disponibles"
          value={availableUnits}
          description="Disponibles para préstamo"
          icon="✓"
        />

        <ReportStat
          title="Disponibilidad"
          value={
            totalUnits > 0
              ? `${availabilityPercentage}%`
              : "—"
          }
          description="Porcentaje del inventario activo"
          icon="%"
        />

        <ReportStat
          title="Categorías"
          value={categories.length}
          description="Clasificaciones documentales"
          icon="▣"
        />

        <ReportStat
          title="Solicitudes del ranking"
          value={totalRankingRequests}
          description="Suma histórica de los planos del ranking"
          icon="▥"
        />

      </div>

      {/* Inventory charts */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
          gap: "20px",
        }}
      >

        <DonutChart
          title="Distribución por categorías"
          description="Cantidad de planos activos por categoría."
          records={categoryDistribution}
          centerLabel="Planos"
        />

        <DonutChart
          title="Disponibilidad del inventario"
          description="Unidades disponibles y no disponibles de planos activos."
          records={inventoryChart}
          centerLabel="Unidades"
        />

      </div>

      {/* Historical ranking */}

      <HorizontalBarChart
        title="Planos más solicitados"
        description="Ranking histórico obtenido directamente de Laravel."
        records={rankingChart}
        unit="préstamos"
      />

      <RankingTable records={ranking} />

      {/* Public exports */}

      <section className="pa-panel">

        <h2>Exportar reportes públicos</h2>

        <p>
          Descarga los reportes en formato CSV,
          compatible con Microsoft Excel.
        </p>

        <div className="pa-form-actions">

          <button
            type="button"
            className="pa-secondary-button"
            onClick={exportRanking}
            disabled={ranking.length === 0}
          >
            Descargar ranking CSV
          </button>

          <button
            type="button"
            className="pa-secondary-button"
            onClick={exportInventory}
            disabled={activePlans.length === 0}
          >
            Descargar inventario CSV
          </button>

        </div>

      </section>

      {/* Private operational reports */}

      {authenticated && (
        <>

          <div className="pa-catalog__heading">

            <div>
              <h2>Gestión operativa</h2>

              <p>
                Estado actual de préstamos,
                ingenieros y devoluciones.
              </p>
            </div>

          </div>

          <div className="pa-category-grid">

            <ReportStat
              title="Ingenieros activos"
              value={activeEngineers.length}
              description="Ingenieros habilitados"
              icon="♙"
            />

            <ReportStat
              title="Préstamos históricos"
              value={privateLoans.length}
              description="Total de registros"
              icon="▤"
            />

            <ReportStat
              title="Pendientes de devolución"
              value={pendingLoans.length}
              description="Incluye préstamos vencidos"
              icon="⇄"
            />

            <ReportStat
              title="Préstamos vencidos"
              value={overdueLoans.length}
              description="Requieren seguimiento"
              icon="!"
            />

          </div>

          <DonutChart
            title="Estado general de préstamos"
            description="Distribución histórica según el estado actual."
            records={loanStatusChart}
            centerLabel="Préstamos"
          />

          {/* Date filters */}

          <section className="pa-panel">

            <div className="pa-form-heading">

              <h2>Reportes por periodo</h2>

              <p>
                Filtra los movimientos por fecha
                de préstamo o fecha de devolución,
                según el reporte correspondiente.
                Los indicadores de inventario y el
                ranking histórico no cambian.
              </p>

            </div>

            <div className="pa-create-form">

              <label>
                Fecha inicial

                <input
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(event) =>
                    setDateFrom(event.target.value)
                  }
                />
              </label>

              <label>
                Fecha final

                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(event) =>
                    setDateTo(event.target.value)
                  }
                />
              </label>

              <div className="pa-form-actions pa-create-full">

                <button
                  type="button"
                  className="pa-secondary-button"
                  onClick={clearFilters}
                >
                  Limpiar filtros
                </button>

              </div>

            </div>

            {invalidDateRange && (
              <p
                className="pa-create-error"
                role="alert"
              >
                La fecha inicial no puede ser
                posterior a la fecha final.
              </p>
            )}

          </section>

          {!invalidDateRange && (
            <>

              {/* Period statistics */}

              <div className="pa-category-grid">

                <ReportStat
                  title="Préstamos del periodo"
                  value={periodLoans.length}
                  description="Según fecha de registro"
                  icon="⇄"
                />

                <ReportStat
                  title="Devoluciones del periodo"
                  value={periodReturns.length}
                  description="Según fecha de entrega"
                  icon="✓"
                />

                <ReportStat
                  title="Devoluciones a tiempo"
                  value={onTimeReturns.length}
                  description="Dentro del plazo establecido"
                  icon="✓"
                />

                <ReportStat
                  title="Devoluciones tardías"
                  value={lateReturns.length}
                  description="Fuera del plazo establecido"
                  icon="!"
                />

                <ReportStat
                  title="Cumplimiento"
                  value={
                    compliancePercentage === null
                      ? "—"
                      : `${compliancePercentage}%`
                  }
                  description="Sobre devoluciones con fechas verificables"
                  icon="%"
                />

              </div>

              {/* Monthly movement chart */}

              <MonthlyMovementChart
                records={monthlyData}
              />

              {/* Return compliance chart */}

              <DonutChart
                title="Cumplimiento de devoluciones"
                description="Puntualidad de las entregas realizadas durante el periodo."
                records={complianceChart}
                centerLabel="Devoluciones"
              />

              {/* Compliance progress */}

              <section className="pa-panel">

                <h2>Indicador de cumplimiento</h2>

                {compliancePercentage === null ? (
                  <p>
                    No hay devoluciones con fechas
                    verificables para calcular
                    el indicador.
                  </p>
                ) : (
                  <>

                    <h2
                      style={{
                        fontSize: "36px",
                        color: "#0d9488",
                      }}
                    >
                      {compliancePercentage}%
                    </h2>

                    <progress
                      value={compliancePercentage}
                      max={100}
                      aria-label="Porcentaje de cumplimiento"
                      style={{
                        width: "100%",
                        height: "18px",
                        accentColor: "#0d9488",
                      }}
                    />

                    <p>
                      {onTimeReturns.length}
                      {" "}de{" "}
                      {verifiedReturns}
                      {" "}devoluciones verificables
                      fueron realizadas a tiempo.
                    </p>

                  </>
                )}

                {unknownReturns > 0 && (
                  <small>
                    {unknownReturns} devoluciones
                    fueron excluidas del cálculo
                    por falta de fechas verificables.
                  </small>
                )}

              </section>

            </>
          )}

          {/* Private exports */}

          <section className="pa-panel">

            <h2>Exportar reportes operativos</h2>

            <p>
              Descarga los registros correspondientes
              al periodo seleccionado.
            </p>

            <div className="pa-form-actions">

              <button
                type="button"
                className="pa-primary-button"
                onClick={exportLoans}
                disabled={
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
                  invalidDateRange ||
                  periodReturns.length === 0
                }
              >
                Descargar devoluciones CSV
              </button>

            </div>

          </section>

        </>
      )}

      {/* Guest information */}

      {!authenticated && (
        <section className="pa-panel">

          <h3>Reportes operativos restringidos</h3>

          <p>
            Inicia sesión para consultar las
            estadísticas privadas de préstamos,
            ingenieros y devoluciones.
          </p>

        </section>
      )}

    </section>
  );
}
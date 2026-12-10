import StatCard from "../ui/StatCard";

// =====================================================
// PLANS ARCHIVE
// USER PROFILE MODULE
// =====================================================

const ROLE_CONFIG = {
  admin: {
    name: "Administrador",
    title: "Administrador del sistema",
    description:
      "Responsable de la administración documental y la supervisión de las operaciones del sistema.",
    color: "#1d4ed8",
    secondaryColor: "#1e40af",
    background: "#eff6ff",
    border: "#bfdbfe",
    variant: "info",
  },

  operator: {
    name: "Planotecario",
    title: "Planotecario del sistema",
    description:
      "Responsable de la gestión de préstamos, devoluciones y atención de ingenieros.",
    color: "#0f766e",
    secondaryColor: "#115e59",
    background: "#f0fdfa",
    border: "#99f6e4",
    variant: "operator",
  },

  engineer: {
    name: "Ingeniero",
    title: "Ingeniero del sistema",
    description:
      "Responsable de consultar los planos disponibles, controlar sus préstamos personales y cumplir los plazos de devolución establecidos.",
    color: "#7c3aed",
    secondaryColor: "#5b21b6",
    background: "#f5f3ff",
    border: "#ddd6fe",
    variant: "info",
  },
};

const UNKNOWN_ROLE = {
  name: "Rol no reconocido",
  title: "Usuario autenticado",
  description:
    "La cuenta no tiene un rol reconocido por la aplicación.",
  color: "#475569",
  secondaryColor: "#334155",
  background: "#f8fafc",
  border: "#cbd5e1",
  variant: "neutral",
};

const STAFF_ROLES = ["admin", "operator"];

const AUTHENTICATED_ROLES = [
  "admin",
  "operator",
  "engineer",
];

// =====================================================
// ROLE PERMISSIONS
// =====================================================

const PERMISSIONS = [
  {
    id: "dashboard",
    title: "Panel principal",
    description:
      "Consultar los indicadores correspondientes al rol asignado.",
    roles: AUTHENTICATED_ROLES,
  },
  {
    id: "catalog",
    title: "Consultar catálogo",
    description:
      "Buscar planos y consultar su disponibilidad.",
    roles: AUTHENTICATED_ROLES,
  },
  {
    id: "manage-plans",
    title: "Administrar planos",
    description:
      "Crear, actualizar y desactivar planos.",
    roles: ["admin"],
  },
  {
    id: "categories",
    title: "Consultar categorías",
    description:
      "Consultar las clasificaciones documentales.",
    roles: AUTHENTICATED_ROLES,
  },
  {
    id: "engineers",
    title: "Gestionar ingenieros",
    description:
      "Registrar, actualizar y gestionar ingenieros.",
    roles: STAFF_ROLES,
  },
  {
    id: "loans",
    title: "Registrar préstamos",
    description:
      "Gestionar la entrega de planos disponibles.",
    roles: STAFF_ROLES,
  },
  {
    id: "returns",
    title: "Registrar devoluciones",
    description:
      "Registrar entregas y consultar vencimientos.",
    roles: STAFF_ROLES,
  },
  {
    id: "personal-loans",
    title: "Consultar préstamos personales",
    description:
      "Consultar exclusivamente los préstamos asociados a la cuenta del ingeniero.",
    roles: ["engineer"],
  },
  {
    id: "personal-returns",
    title: "Consultar devoluciones personales",
    description:
      "Consultar el historial propio de devoluciones y cumplimiento.",
    roles: ["engineer"],
  },
  {
    id: "reports",
    title: "Consultar reportes públicos",
    description:
      "Consultar estadísticas públicas del inventario documental.",
    roles: AUTHENTICATED_ROLES,
  },
  {
    id: "operational-reports",
    title: "Consultar reportes operativos",
    description:
      "Consultar estadísticas administrativas y operativas del sistema.",
    roles: STAFF_ROLES,
  },
  {
    id: "profile",
    title: "Consultar perfil personal",
    description:
      "Consultar los datos de la cuenta autenticada.",
    roles: AUTHENTICATED_ROLES,
  },
];

// =====================================================
// QUICK ACCESS CONFIGURATION
// =====================================================

const QUICK_ACTIONS = [
  {
    id: "dashboard",
    permissionId: "dashboard",
    title: "Panel principal",
    description: "Consultar indicadores generales.",
    icon: "▦",
    color: "#2563eb",
    roles: STAFF_ROLES,
  },
  {
    id: "dashboard",
    permissionId: "dashboard",
    title: "Mi panel",
    description: "Consultar mis indicadores personales.",
    icon: "▦",
    color: "#7c3aed",
    roles: ["engineer"],
  },
  {
    id: "catalog",
    permissionId: "catalog",
    title: "Catálogo de planos",
    description: "Consultar el inventario documental.",
    icon: "▤",
    color: "#0369a1",
    roles: AUTHENTICATED_ROLES,
  },
  {
    id: "categories",
    permissionId: "categories",
    title: "Categorías",
    description: "Consultar clasificaciones.",
    icon: "▣",
    color: "#64748b",
    roles: AUTHENTICATED_ROLES,
  },
  {
    id: "engineers",
    permissionId: "engineers",
    title: "Ingenieros",
    description: "Gestionar ingenieros registrados.",
    icon: "♙",
    color: "#0f766e",
    roles: STAFF_ROLES,
  },
  {
    id: "loans",
    permissionId: "loans",
    title: "Préstamos",
    description: "Gestionar entregas de planos.",
    icon: "⇄",
    color: "#b45309",
    roles: STAFF_ROLES,
  },
  {
    id: "returns",
    permissionId: "returns",
    title: "Devoluciones",
    description: "Registrar devoluciones de planos.",
    icon: "↶",
    color: "#15803d",
    roles: STAFF_ROLES,
  },
  {
    id: "loans",
    permissionId: "personal-loans",
    title: "Mis préstamos",
    description: "Consultar mis préstamos y vencimientos.",
    icon: "⇄",
    color: "#b45309",
    roles: ["engineer"],
  },
  {
    id: "returns",
    permissionId: "personal-returns",
    title: "Mis devoluciones",
    description: "Consultar mi historial de devoluciones.",
    icon: "↶",
    color: "#15803d",
    roles: ["engineer"],
  },
  {
    id: "reports",
    permissionId: "operational-reports",
    title: "Reportes",
    description: "Consultar estadísticas operativas.",
    icon: "▥",
    color: "#7c3aed",
    roles: STAFF_ROLES,
  },
  {
    id: "reports",
    permissionId: "reports",
    title: "Reportes públicos",
    description: "Consultar estadísticas del catálogo.",
    icon: "▥",
    color: "#7c3aed",
    roles: ["engineer"],
  },
];

// =====================================================
// SHARED STYLES
// =====================================================

const STYLES = {
  profile: {
    display: "flex",
    flexDirection: "column",
    gap: "24px",
  },

  grid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
    gap: "24px",
  },

  section: {
    backgroundColor: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "24px",
    minWidth: 0,
  },

  sectionTitle: {
    margin: "0 0 6px",
    fontSize: "20px",
    color: "#172b4d",
  },

  sectionDescription: {
    margin: "0 0 20px",
    fontSize: "14px",
    color: "#64748b",
    lineHeight: 1.6,
  },

  informationRow: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    padding: "16px 0",
    borderBottom: "1px solid #e2e8f0",
  },

  informationLabel: {
    fontSize: "13px",
    color: "#64748b",
  },

  informationValue: {
    fontSize: "15px",
    color: "#172b4d",
    fontWeight: 600,
    overflowWrap: "anywhere",
    margin: 0,
  },

  permissionRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "16px 0",
    borderBottom: "1px solid #e2e8f0",
  },

  actionGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
    gap: "16px",
  },

  notice: {
    marginTop: "20px",
    padding: "14px",
    borderRadius: "8px",
    backgroundColor: "#f8fafc",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: 1.6,
  },
};

// =====================================================
// USER DATA HELPERS
// =====================================================

function getRoleConfiguration(role) {
  return Object.hasOwn(ROLE_CONFIG, role)
    ? ROLE_CONFIG[role]
    : UNKNOWN_ROLE;
}

function getUserName(user) {
  const name = String(
    user?.role === "engineer"
      ? user.engineer?.full_name ||
          user.name ||
          user.full_name ||
          ""
      : user?.name || user?.full_name || ""
  ).trim();

  return name || "Usuario";
}

function getUserEmail(user) {
  const email = String(user?.email || "").trim();

  return email || "Correo no registrado";
}

function getUserInitials(user) {
  return (
    getUserName(user)
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word.charAt(0))
      .join("")
      .toUpperCase() || "U"
  );
}

function getUserPermissions(role) {
  return PERMISSIONS.map((permission) => ({
    ...permission,
    allowed: permission.roles.includes(role),
  }));
}

function getAuthorizedActions(role) {
  return QUICK_ACTIONS.filter(
    (action) =>
      action.roles.includes(role) &&
      PERMISSIONS.some(
        (permission) =>
          permission.id === action.permissionId &&
          permission.roles.includes(role)
      )
  );
}

function getEngineerStatus(engineer) {
  if (!engineer) {
    return "No disponible";
  }

  if (engineer.is_active === true) {
    return "Activo";
  }

  if (engineer.is_active === false) {
    return "Inactivo";
  }

  return "No disponible";
}

// =====================================================
// SECTION HEADER
// =====================================================

function SectionHeader({ title, description }) {
  return (
    <div>
      <h2 style={STYLES.sectionTitle}>
        {title}
      </h2>

      {description && (
        <p style={STYLES.sectionDescription}>
          {description}
        </p>
      )}
    </div>
  );
}

// =====================================================
// PROFILE AVATAR
// =====================================================

function ProfileAvatar({ user }) {
  const roleConfiguration =
    getRoleConfiguration(user?.role);

  return (
    <div
      aria-hidden="true"
      style={{
        width: "96px",
        height: "96px",
        borderRadius: "50%",
        backgroundColor: "#ffffff",
        color: roleConfiguration.color,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "34px",
        fontWeight: 700,
        flexShrink: 0,
        border: "4px solid #ffffff66",
        boxShadow:
          "0 8px 24px rgba(0, 0, 0, 0.12)",
      }}
    >
      {getUserInitials(user)}
    </div>
  );
}

// =====================================================
// PROFILE HEADER
// =====================================================

function ProfileHeader({
  user,
  roleConfiguration,
}) {
  return (
    <section
      aria-label="Resumen de mi cuenta"
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "24px",
        padding: "32px",
        borderRadius: "16px",
        color: "#ffffff",
        background:
          `linear-gradient(135deg, ${roleConfiguration.color}, ${roleConfiguration.secondaryColor})`,
      }}
    >
      <ProfileAvatar user={user} />

      <div
        style={{
          flex: "1 1 220px",
          minWidth: 0,
        }}
      >
        <span
          style={{
            fontSize: "12px",
            fontWeight: 700,
            letterSpacing: "1.2px",
            textTransform: "uppercase",
            opacity: 0.85,
          }}
        >
          Mi cuenta · Plans Archive
        </span>

        <h2
          style={{
            margin: "8px 0",
            fontSize: "clamp(24px, 4vw, 32px)",
            color: "#ffffff",
            overflowWrap: "anywhere",
          }}
        >
          {getUserName(user)}
        </h2>

        <p
          style={{
            margin: "0 0 16px",
            color: "#ffffff",
            overflowWrap: "anywhere",
          }}
        >
          {getUserEmail(user)}
        </p>

        {user.role === "engineer" &&
          user.engineer?.employee_code && (
            <p
              style={{
                margin: "0 0 16px",
                color: "#ffffff",
                fontSize: "14px",
              }}
            >
              Código: {user.engineer.employee_code}
            </p>
          )}

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <span
            style={{
              padding: "7px 14px",
              borderRadius: "20px",
              backgroundColor: "#ffffff",
              color: roleConfiguration.color,
              fontSize: "13px",
              fontWeight: 700,
            }}
          >
            {roleConfiguration.name}
          </span>

          <span
            style={{
              padding: "7px 14px",
              borderRadius: "20px",
              backgroundColor: "#ffffff22",
              border: "1px solid #ffffff55",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            ● Sesión iniciada
          </span>
        </div>
      </div>
    </section>
  );
}

// =====================================================
// PROFILE STATISTICS
// =====================================================

function ProfileStatistics({
  permissions,
  actions,
  roleConfiguration,
}) {
  const allowedPermissions = permissions.filter(
    (permission) => permission.allowed
  ).length;

  const restrictedPermissions =
    permissions.length - allowedPermissions;

  return (
    <div className="pa-stats-grid">
      <StatCard
        title="Rol asignado"
        value={roleConfiguration.name}
        description="Perfil de acceso al sistema"
        icon="♙"
        variant={roleConfiguration.variant}
      />

      <StatCard
        title="Módulos disponibles"
        value={actions.length}
        description="Accesos directos autorizados"
        icon="▦"
        variant="info"
      />

      <StatCard
        title="Permisos habilitados"
        value={allowedPermissions}
        description="Funciones asignadas al rol"
        icon="✓"
        variant="success"
      />

      <StatCard
        title="Permisos restringidos"
        value={restrictedPermissions}
        description="Funciones no asignadas al rol"
        icon="⊘"
        variant={
          restrictedPermissions > 0
            ? "warning"
            : "neutral"
        }
      />
    </div>
  );
}

// =====================================================
// INFORMATION ROW
// =====================================================

function InformationRow({ label, value }) {
  return (
    <div style={STYLES.informationRow}>
      <dt style={STYLES.informationLabel}>
        {label}
      </dt>

      <dd style={STYLES.informationValue}>
        {value}
      </dd>
    </div>
  );
}

// =====================================================
// ACCOUNT INFORMATION
// =====================================================

function AccountInformation({
  user,
  roleConfiguration,
}) {
  return (
    <section style={STYLES.section}>
      <SectionHeader
        title="Información de la cuenta"
        description="Datos asociados a tu cuenta registrada en Plans Archive."
      />

      <dl style={{ margin: 0 }}>
        <InformationRow
          label="Identificador de usuario"
          value={
            user.id != null
              ? `#${user.id}`
              : "No disponible"
          }
        />

        <InformationRow
          label="Nombre completo"
          value={getUserName(user)}
        />

        <InformationRow
          label="Correo electrónico"
          value={getUserEmail(user)}
        />

        <InformationRow
          label="Rol asignado"
          value={roleConfiguration.title}
        />

        <InformationRow
          label="Aplicación"
          value="Plans Archive"
        />
      </dl>

      <p style={STYLES.notice}>
        Los datos de esta cuenta se presentan
        en modo de consulta. Las modificaciones
        deben gestionarse mediante los mecanismos
        autorizados del sistema.
      </p>
    </section>
  );
}

// =====================================================
// ENGINEER INFORMATION
// =====================================================

function EngineerInformation({ user }) {
  const engineer = user.engineer;

  const engineerId =
    engineer?.id ?? user.engineer_id;

  return (
    <section style={STYLES.section}>
      <SectionHeader
        title="Información del ingeniero"
        description="Datos del registro profesional asociado a tu cuenta."
      />

      <dl style={{ margin: 0 }}>
        <InformationRow
          label="Identificador del ingeniero"
          value={
            engineerId != null
              ? `#${engineerId}`
              : "No disponible"
          }
        />

        <InformationRow
          label="Código del ingeniero"
          value={
            engineer?.employee_code ||
            "No disponible"
          }
        />

        <InformationRow
          label="Nombre registrado"
          value={
            engineer?.full_name ||
            "No disponible"
          }
        />

        <InformationRow
          label="Correo de contacto"
          value={
            engineer?.email ||
            "No registrado"
          }
        />

        <InformationRow
          label="Estado del registro"
          value={
            <span
              style={{
                color:
                  engineer?.is_active === true
                    ? "#15803d"
                    : engineer?.is_active === false
                      ? "#b91c1c"
                      : "#64748b",
              }}
            >
              {getEngineerStatus(engineer)}
            </span>
          }
        />

        <InformationRow
          label="Modalidad de acceso"
          value="Consulta personal"
        />
      </dl>

      {!engineer && (
        <p role="status" style={STYLES.notice}>
          La información detallada del ingeniero
          no está disponible en la sesión actual.
          Intenta iniciar sesión nuevamente.
        </p>
      )}

      <p style={STYLES.notice}>
        Tu cuenta permite consultar únicamente
        los préstamos y devoluciones asociados
        a tu registro de ingeniero.
      </p>
    </section>
  );
}

// =====================================================
// ENGINEER RESPONSIBILITIES
// =====================================================

function EngineerResponsibilities() {
  return (
    <section style={STYLES.section}>
      <SectionHeader
        title="Condiciones de préstamo"
        description="Responsabilidades relacionadas con el uso de los planos."
      />

      <div
        style={{
          display: "grid",
          gap: "16px",
        }}
      >
        <div
          style={{
            padding: "18px",
            borderRadius: "10px",
            backgroundColor: "#f5f3ff",
            border: "1px solid #ddd6fe",
          }}
        >
          <strong style={{ color: "#7c3aed" }}>
            Límite de préstamos
          </strong>

          <p style={{ color: "#475569" }}>
            Puedes tener un máximo de tres
            préstamos activos simultáneamente.
          </p>
        </div>

        <div
          style={{
            padding: "18px",
            borderRadius: "10px",
            backgroundColor: "#fffbeb",
            border: "1px solid #fde68a",
          }}
        >
          <strong style={{ color: "#92400e" }}>
            Cumplimiento de plazos
          </strong>

          <p style={{ color: "#475569" }}>
            Debes devolver los planos dentro
            de la fecha límite establecida.
            Los préstamos vencidos impiden
            realizar nuevas solicitudes de préstamo.
          </p>
        </div>

        <div
          style={{
            padding: "18px",
            borderRadius: "10px",
            backgroundColor: "#eff6ff",
            border: "1px solid #bfdbfe",
          }}
        >
          <strong style={{ color: "#1d4ed8" }}>
            Gestión autorizada
          </strong>

          <p style={{ color: "#475569" }}>
            El registro de préstamos y devoluciones
            debe ser realizado por el personal
            autorizado del sistema.
          </p>
        </div>
      </div>
    </section>
  );
}

// =====================================================
// ROLE INFORMATION
// =====================================================

function RoleInformation({
  roleConfiguration,
}) {
  return (
    <section style={STYLES.section}>
      <SectionHeader
        title="Responsabilidades del rol"
        description="Información sobre el perfil de acceso asignado."
      />

      <div
        style={{
          padding: "24px",
          borderRadius: "12px",
          backgroundColor:
            roleConfiguration.background,
          border:
            `1px solid ${roleConfiguration.border}`,
        }}
      >
        <div
          aria-hidden="true"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "54px",
            height: "54px",
            borderRadius: "12px",
            backgroundColor:
              roleConfiguration.color,
            color: "#ffffff",
            fontSize: "28px",
            marginBottom: "16px",
          }}
        >
          ♙
        </div>

        <h3
          style={{
            color: roleConfiguration.color,
            margin: "0 0 12px",
          }}
        >
          {roleConfiguration.title}
        </h3>

        <p
          style={{
            color: "#475569",
            lineHeight: 1.7,
            margin: 0,
          }}
        >
          {roleConfiguration.description}
        </p>
      </div>

      <div
        style={{
          marginTop: "20px",
          color: "#64748b",
          fontSize: "14px",
          lineHeight: 1.7,
        }}
      >
        <strong style={{ color: "#172b4d" }}>
          Control de acceso
        </strong>

        <p>
          Las operaciones disponibles dependen
          del rol asignado a la cuenta.
          El servidor valida la autorización
          de las solicitudes protegidas.
        </p>
      </div>
    </section>
  );
}

// =====================================================
// PERMISSION INDICATOR
// =====================================================

function PermissionIndicator({ allowed }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "34px",
        height: "34px",
        borderRadius: "10px",
        flexShrink: 0,
        backgroundColor: allowed
          ? "#dcfce7"
          : "#fef2f2",
        color: allowed
          ? "#15803d"
          : "#b91c1c",
        fontSize: "18px",
        fontWeight: 700,
      }}
    >
      {allowed ? "✓" : "×"}
    </span>
  );
}

// =====================================================
// USER PERMISSIONS
// =====================================================

function PermissionList({ permissions }) {
  return (
    <section style={STYLES.section}>
      <SectionHeader
        title="Permisos de acceso"
        description="Funciones habilitadas y restringidas según el rol de tu cuenta."
      />

      <div>
        {permissions.map((permission) => (
          <div
            key={permission.id}
            style={STYLES.permissionRow}
          >
            <PermissionIndicator
              allowed={permission.allowed}
            />

            <div
              style={{
                flex: 1,
                minWidth: 0,
              }}
            >
              <strong
                style={{
                  color: "#172b4d",
                  fontSize: "15px",
                }}
              >
                {permission.title}
              </strong>

              <p
                style={{
                  margin: "5px 0 8px",
                  fontSize: "13px",
                  color: "#64748b",
                  lineHeight: 1.5,
                }}
              >
                {permission.description}
              </p>

              <span
                style={{
                  display: "inline-block",
                  padding: "4px 10px",
                  borderRadius: "20px",
                  fontSize: "11px",
                  fontWeight: 700,
                  backgroundColor:
                    permission.allowed
                      ? "#dcfce7"
                      : "#fef2f2",
                  color: permission.allowed
                    ? "#15803d"
                    : "#b91c1c",
                }}
              >
                {permission.allowed
                  ? "Autorizado"
                  : "Restringido"}
              </span>
            </div>
          </div>
        ))}
      </div>

      <small
        style={{
          display: "block",
          marginTop: "16px",
          color: "#64748b",
        }}
      >
        Los permisos mostrados corresponden
        a la configuración de roles de la aplicación.
        La autorización efectiva se valida
        en el servidor.
      </small>
    </section>
  );
}

// =====================================================
// QUICK ACCESS ACTION
// =====================================================

function QuickAccessAction({
  action,
  onNavigate,
  disabled,
}) {
  return (
    <button
      type="button"
      className="pa-secondary-button"
      disabled={disabled}
      onClick={() => {
        if (
          !disabled &&
          typeof onNavigate === "function"
        ) {
          onNavigate(action.id);
        }
      }}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        textAlign: "left",
        gap: "12px",
        padding: "20px",
        minHeight: "160px",
        backgroundColor: "#ffffff",
        border: "1px solid #e2e8f0",
        borderTop: `3px solid ${action.color}`,
        borderRadius: "12px",
        whiteSpace: "normal",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "42px",
          height: "42px",
          borderRadius: "10px",
          backgroundColor: `${action.color}12`,
          color: action.color,
          fontSize: "24px",
        }}
      >
        {action.icon}
      </span>

      <strong
        style={{
          color: "#172b4d",
          fontSize: "15px",
        }}
      >
        {action.title}
      </strong>

      <span
        style={{
          color: "#64748b",
          fontSize: "13px",
          fontWeight: 400,
          lineHeight: 1.5,
        }}
      >
        {action.description}
      </span>

      <span
        style={{
          color: action.color,
          fontSize: "13px",
          marginTop: "auto",
          fontWeight: 600,
        }}
      >
        Abrir módulo →
      </span>
    </button>
  );
}

// =====================================================
// QUICK ACCESS MODULES
// =====================================================

function QuickAccess({
  actions,
  onNavigate,
  disabled,
}) {
  const navigationAvailable =
    typeof onNavigate === "function";

  return (
    <section style={STYLES.section}>
      <SectionHeader
        title="Accesos rápidos"
        description="Ingresa directamente a los módulos autorizados para tu cuenta."
      />

      {actions.length === 0 ? (
        <p role="status">
          No hay módulos asignados a este perfil.
        </p>
      ) : (
        <div style={STYLES.actionGrid}>
          {actions.map((action) => (
            <QuickAccessAction
              key={action.permissionId}
              action={action}
              onNavigate={onNavigate}
              disabled={
                disabled ||
                !navigationAvailable
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}

// =====================================================
// SECURITY INFORMATION
// =====================================================

function SecurityInformation({
  onLogout,
  loggingOut,
}) {
  const logoutAvailable =
    typeof onLogout === "function";

  return (
    <section style={STYLES.section}>
      <SectionHeader
        title="Seguridad de la cuenta"
        description="Información relacionada con tu sesión y las buenas prácticas de acceso."
      />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "14px",
          padding: "18px",
          backgroundColor: "#f0fdf4",
          border: "1px solid #bbf7d0",
          borderRadius: "10px",
        }}
      >
        <span
          aria-hidden="true"
          style={{
            fontSize: "28px",
            color: "#15803d",
          }}
        >
          ✓
        </span>

        <div>
          <strong style={{ color: "#15803d" }}>
            Sesión autenticada
          </strong>

          <p
            style={{
              color: "#475569",
              fontSize: "13px",
              margin: "6px 0 0",
            }}
          >
            Has ingresado mediante una cuenta
            registrada en el sistema.
          </p>
        </div>
      </div>

      <h3
        style={{
          fontSize: "16px",
          marginTop: "24px",
          color: "#172b4d",
        }}
      >
        Recomendaciones de seguridad
      </h3>

      <ul
        style={{
          paddingLeft: "20px",
          color: "#475569",
          fontSize: "14px",
          lineHeight: 1.9,
        }}
      >
        <li>No compartas tus credenciales.</li>

        <li>Utiliza una contraseña segura.</li>

        <li>Cierra sesión al finalizar tu trabajo.</li>

        <li>
          No compartas información del sistema
          con personas no autorizadas.
        </li>

        <li>Reporta cualquier acceso sospechoso.</li>
      </ul>

      <div
        style={{
          borderTop: "1px solid #e2e8f0",
          paddingTop: "20px",
          marginTop: "24px",
        }}
      >
        <h3
          style={{
            fontSize: "16px",
            color: "#172b4d",
          }}
        >
          Finalizar sesión
        </h3>

        <p
          style={{
            fontSize: "13px",
            color: "#64748b",
            lineHeight: 1.6,
          }}
        >
          Cierra tu sesión cuando termines
          de utilizar Plans Archive,
          especialmente en equipos compartidos.
        </p>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={
            loggingOut || !logoutAvailable
          }
          onClick={() => {
            if (
              !loggingOut &&
              logoutAvailable
            ) {
              onLogout();
            }
          }}
          style={{
            color: "#b91c1c",
            borderColor: "#fecaca",
            backgroundColor: "#fff1f2",
            marginTop: "10px",
          }}
        >
          {loggingOut
            ? "Cerrando sesión..."
            : "Cerrar sesión"}
        </button>
      </div>
    </section>
  );
}

// =====================================================
// UNAUTHENTICATED PROFILE
// =====================================================

function UnauthenticatedProfile() {
  return (
    <section
      style={STYLES.section}
      role="status"
    >
      <SectionHeader
        title="Acceso restringido"
        description="Debes iniciar sesión para consultar la información de tu perfil."
      />

      <p>
        Esta sección está disponible únicamente
        para usuarios autenticados.
      </p>
    </section>
  );
}

// =====================================================
// MAIN USER PROFILE COMPONENT
// =====================================================

export default function UserProfile({
  user = null,
  onNavigate,
  onLogout,
  loggingOut = false,
}) {
  if (
    !user ||
    typeof user !== "object" ||
    Array.isArray(user) ||
    user.id == null
  ) {
    return <UnauthenticatedProfile />;
  }

  const role = user.role;

  const isEngineer = role === "engineer";

  const roleConfiguration =
    getRoleConfiguration(role);

  const permissions =
    getUserPermissions(role);

  const authorizedActions =
    getAuthorizedActions(role);

  return (
    <section
      className="pa-user-profile"
      style={STYLES.profile}
      aria-label="Mi perfil de usuario"
      aria-busy={loggingOut}
    >
      {/* Profile identification */}

      <ProfileHeader
        user={user}
        roleConfiguration={roleConfiguration}
      />

      {/* Profile statistics */}

      <ProfileStatistics
        permissions={permissions}
        actions={authorizedActions}
        roleConfiguration={roleConfiguration}
      />

      {/* Account and role information */}

      <div style={STYLES.grid}>
        <AccountInformation
          user={user}
          roleConfiguration={roleConfiguration}
        />

        <RoleInformation
          roleConfiguration={roleConfiguration}
        />
      </div>

      {/* Engineer-specific information */}

      {isEngineer && (
        <div style={STYLES.grid}>
          <EngineerInformation user={user} />

          <EngineerResponsibilities />
        </div>
      )}

      {/* Authorized navigation */}

      <QuickAccess
        actions={authorizedActions}
        onNavigate={onNavigate}
        disabled={loggingOut}
      />

      {/* Permissions and account security */}

      <div style={STYLES.grid}>
        <PermissionList
          permissions={permissions}
        />

        <SecurityInformation
          onLogout={onLogout}
          loggingOut={loggingOut}
        />
      </div>

      {/* Profile footer */}

      <footer
        style={{
          padding: "16px",
          textAlign: "center",
          color: "#64748b",
          fontSize: "13px",
          borderTop: "1px solid #e2e8f0",
        }}
      >
        <strong>Plans Archive</strong>

        <p style={{ margin: "6px 0 0" }}>
          Sistema de gestión y control documental
        </p>
      </footer>
    </section>
  );
}
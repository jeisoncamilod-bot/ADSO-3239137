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
};

const UNKNOWN_ROLE = {
  name: "Rol no reconocido",
  title: "Usuario autenticado",
  description:
    "La cuenta no tiene un rol operativo reconocido por la aplicación.",
  color: "#475569",
  secondaryColor: "#334155",
  background: "#f8fafc",
  border: "#cbd5e1",
  variant: "neutral",
};

const PERMISSIONS = [
  {
    id: "dashboard",
    title: "Panel principal",
    description:
      "Consultar el resumen general del sistema.",
    roles: ["admin", "operator"],
  },
  {
    id: "catalog",
    title: "Consultar catálogo",
    description:
      "Buscar planos y consultar su disponibilidad.",
    roles: ["admin", "operator"],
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
    roles: ["admin", "operator"],
  },
  {
    id: "engineers",
    title: "Gestionar ingenieros",
    description:
      "Registrar, actualizar y gestionar ingenieros.",
    roles: ["admin", "operator"],
  },
  {
    id: "loans",
    title: "Registrar préstamos",
    description:
      "Gestionar la entrega de planos disponibles.",
    roles: ["admin", "operator"],
  },
  {
    id: "returns",
    title: "Registrar devoluciones",
    description:
      "Registrar entregas y consultar vencimientos.",
    roles: ["admin", "operator"],
  },
  {
    id: "reports",
    title: "Consultar reportes",
    description:
      "Consultar estadísticas públicas y operativas.",
    roles: ["admin", "operator"],
  },
];

const QUICK_ACTIONS = [
  {
    id: "dashboard",
    title: "Panel principal",
    description: "Consultar indicadores generales.",
    icon: "▦",
    color: "#2563eb",
  },
  {
    id: "catalog",
    title: "Catálogo de planos",
    description: "Consultar el inventario documental.",
    icon: "▤",
    color: "#0369a1",
  },
  {
    id: "categories",
    title: "Categorías",
    description: "Consultar clasificaciones.",
    icon: "▣",
    color: "#64748b",
  },
  {
    id: "engineers",
    title: "Ingenieros",
    description: "Gestionar ingenieros registrados.",
    icon: "♙",
    color: "#0f766e",
  },
  {
    id: "loans",
    title: "Préstamos",
    description: "Gestionar entregas de planos.",
    icon: "⇄",
    color: "#b45309",
  },
  {
    id: "returns",
    title: "Devoluciones",
    description: "Registrar devoluciones de planos.",
    icon: "↶",
    color: "#15803d",
  },
  {
    id: "reports",
    title: "Reportes",
    description: "Consultar estadísticas operativas.",
    icon: "▥",
    color: "#7c3aed",
  },
];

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
};

// =====================================================
// USER DATA HELPERS
// =====================================================

function getRoleConfiguration(role) {
  if (
    Object.prototype.hasOwnProperty.call(
      ROLE_CONFIG,
      role
    )
  ) {
    return ROLE_CONFIG[role];
  }

  return UNKNOWN_ROLE;
}

function getUserName(user) {
  const name = String(
    user?.name || user?.full_name || ""
  ).trim();

  return name || "Usuario";
}

function getUserEmail(user) {
  const email = String(
    user?.email || ""
  ).trim();

  return email || "Correo no registrado";
}

function getUserInitials(user) {
  const name = getUserName(user);

  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase() || "U";
}

function getUserPermissions(role) {
  return PERMISSIONS.map((permission) => ({
    ...permission,

    allowed: permission.roles.includes(role),
  }));
}

function getAuthorizedActions(role) {
  return QUICK_ACTIONS.filter((action) =>
    PERMISSIONS.some(
      (permission) =>
        permission.id === action.id &&
        permission.roles.includes(role)
    )
  );
}

// =====================================================
// REUSABLE SECTION HEADER
// =====================================================

function SectionHeader({
  title,
  description,
}) {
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
  return (
    <div
      aria-hidden="true"
      style={{
        width: "96px",
        height: "96px",
        borderRadius: "50%",
        backgroundColor: "#ffffff",
        color: getRoleConfiguration(
          user?.role
        ).color,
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
          `linear-gradient(135deg, ${
            roleConfiguration.color
          }, ${
            roleConfiguration.secondaryColor
          })`,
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
        description="Accesos operativos autorizados"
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
// ACCOUNT INFORMATION
// =====================================================

function InformationRow({
  label,
  value,
}) {
  return (
    <div style={STYLES.informationRow}>
      <dt style={STYLES.informationLabel}>
        {label}
      </dt>

      <dd
        style={{
          ...STYLES.informationValue,
          margin: 0,
        }}
      >
        {value}
      </dd>
    </div>
  );
}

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

      <p
        style={{
          marginTop: "20px",
          padding: "14px",
          borderRadius: "8px",
          backgroundColor: "#f8fafc",
          color: "#64748b",
          fontSize: "13px",
          lineHeight: 1.6,
        }}
      >
        Los datos de esta cuenta se presentan
        en modo de consulta. Las modificaciones
        deben gestionarse mediante los
        mecanismos autorizados del sistema.
      </p>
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
        <strong
          style={{
            color: "#172b4d",
          }}
        >
          Control de acceso
        </strong>

        <p>
          Las operaciones disponibles dependen
          del rol asignado a la cuenta. El
          servidor valida la autorización de
          las solicitudes protegidas.
        </p>
      </div>
    </section>
  );
}

// =====================================================
// PERMISSION INDICATOR
// =====================================================

function PermissionIndicator({
  allowed,
}) {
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

function PermissionList({
  permissions,
}) {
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
        a la configuración de roles de la
        aplicación.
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
      onClick={() => onNavigate(action.id)}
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
        borderTop:
          `3px solid ${action.color}`,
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
          backgroundColor:
            `${action.color}12`,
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
          No hay módulos operativos asignados
          a este perfil.
        </p>
      ) : (
        <div style={STYLES.actionGrid}>
          {actions.map((action) => (
            <QuickAccessAction
              key={action.id}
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
          <strong
            style={{
              color: "#15803d",
            }}
          >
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
        <li>
          No compartas tus credenciales.
        </li>

        <li>
          Utiliza una contraseña segura.
        </li>

        <li>
          Cierra sesión al finalizar tu trabajo.
        </li>

        <li>
          No compartas información operativa
          con personas no autorizadas.
        </li>

        <li>
          Reporta cualquier acceso sospechoso.
        </li>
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
          Cierra tu sesión cuando termines de
          utilizar Plans Archive, especialmente
          en equipos compartidos.
        </p>

        <button
          type="button"
          className="pa-secondary-button"
          disabled={
            loggingOut ||
            !logoutAvailable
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
  // Validate authenticated user.

  if (!user || typeof user !== "object") {
    return <UnauthenticatedProfile />;
  }

  // Resolve role configuration.

  const role = user.role;

  const roleConfiguration =
    getRoleConfiguration(role);

  // Resolve role-based permissions.

  const permissions =
    getUserPermissions(role);

  const authorizedActions =
    getAuthorizedActions(role);

  // Render profile interface.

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

        <p
          style={{
            margin: "6px 0 0",
          }}
        >
          Sistema de gestión y control documental
        </p>
      </footer>
    </section>
  );
}
// =====================================================
// PLANS ARCHIVE
// REUSABLE ROLE-BASED NAVIGATION MENU
// =====================================================

const AUTHORIZED_ROLES = Object.freeze([
  "admin",
  "operator",
  "engineer",
]);

const STAFF_ROLES = Object.freeze([
  "admin",
  "operator",
]);

const NAVIGATION_VARIANTS = Object.freeze({
  default: "#60a5fa",
  admin: "#60a5fa",
  operator: "#5eead4",
  engineer: "#c4b5fd",
  success: "#86efac",
  warning: "#fcd34d",
  danger: "#fca5a5",
  info: "#7dd3fc",
  neutral: "#cbd5e1",
  profile: "#c4b5fd",
});

// =====================================================
// NAVIGATION GROUP CONFIGURATION
// =====================================================

const NAVIGATION_GROUPS = [
  {
    id: "general",
    title: "General",
    modules: ["dashboard"],
  },
  {
    id: "inventory",
    title: "Gestión documental",
    modules: ["catalog", "categories"],
  },
  {
    id: "operations",
    title: "Operaciones",
    modules: [
      "engineers",
      "loans",
      "returns",
    ],
  },
  {
    id: "analytics",
    title: "Análisis de información",
    modules: ["reports"],
  },
  {
    id: "account",
    title: "Mi cuenta",
    modules: ["profile"],
  },
];

const KNOWN_MODULES = new Set(
  NAVIGATION_GROUPS.flatMap(
    (group) => group.modules
  )
);

// =====================================================
// MODULE ACCESS CONFIGURATION
// =====================================================

const PUBLIC_MODULES = new Set([
  "dashboard",
  "catalog",
  "categories",
  "reports",
]);

const MODULE_PERMISSIONS = Object.freeze({
  engineers: STAFF_ROLES,

  loans: AUTHORIZED_ROLES,

  returns: AUTHORIZED_ROLES,

  profile: AUTHORIZED_ROLES,
});

// =====================================================
// ENGINEER NAVIGATION LABELS
// =====================================================

const ENGINEER_LABELS = Object.freeze({
  dashboard: "Mi panel",
  catalog: "Catálogo de planos",
  categories: "Categorías",
  loans: "Mis préstamos",
  returns: "Mis devoluciones",
  reports: "Reportes públicos",
  profile: "Mi perfil",
});

const ENGINEER_GROUP_LABELS = Object.freeze({
  general: "General",
  inventory: "Consulta documental",
  operations: "Mis operaciones",
  analytics: "Información pública",
  account: "Mi cuenta",
});

// =====================================================
// DEFAULT MODULE ICONS
// =====================================================

const MODULE_ICONS = Object.freeze({
  dashboard: "▦",
  catalog: "▤",
  categories: "▣",
  engineers: "♙",
  loans: "⇄",
  returns: "↶",
  reports: "▥",
});

// =====================================================
// NAVIGATION STYLES
// =====================================================

const STYLES = {
  navigation: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    width: "100%",
    minWidth: 0,
  },

  group: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    minWidth: 0,
  },

  accountGroup: {
    borderTop:
      "1px solid rgba(148, 163, 184, 0.18)",
    marginTop: "12px",
    paddingTop: "6px",
  },

  groupTitle: {
    margin: "16px 12px 8px",
    color: "#94a3b8",
    fontSize: "10px",
    fontWeight: 700,
    letterSpacing: "1.1px",
    textTransform: "uppercase",
    lineHeight: 1.5,
  },

  button: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: "12px",
    width: "100%",
    minHeight: "46px",
    padding: "10px 12px",
    border: "1px solid transparent",
    borderRadius: "8px",
    textAlign: "left",
    boxSizing: "border-box",
    transition:
      "background-color 160ms ease, color 160ms ease, border-color 160ms ease",
  },

  icon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "26px",
    height: "26px",
    flexShrink: 0,
    fontSize: "19px",
  },

  label: {
    flex: 1,
    minWidth: 0,
    width: "auto",
    fontSize: "14px",
    lineHeight: 1.4,
    overflowWrap: "anywhere",
  },

  activeIndicator: {
    width: "7px",
    height: "7px",
    flexShrink: 0,
    borderRadius: "50%",
  },

  emptyState: {
    padding: "12px",
    color: "#94a3b8",
    fontSize: "13px",
    lineHeight: 1.5,
  },
};

// =====================================================
// ROLE VALIDATION
// =====================================================

function isAuthorizedRole(role) {
  return AUTHORIZED_ROLES.includes(role);
}

function isStaffRole(role) {
  return STAFF_ROLES.includes(role);
}

function isEngineerRole(role) {
  return role === "engineer";
}

// =====================================================
// NAVIGATION COLOR RESOLUTION
// =====================================================

function getNavigationColor(variant) {
  if (
    typeof variant === "string" &&
    Object.hasOwn(
      NAVIGATION_VARIANTS,
      variant
    )
  ) {
    return NAVIGATION_VARIANTS[variant];
  }

  return NAVIGATION_VARIANTS.default;
}

// =====================================================
// ACTIVE MODULE BACKGROUND
// =====================================================

function getActiveBackground(role) {
  if (role === "operator") {
    return "rgba(20, 184, 166, 0.18)";
  }

  if (role === "engineer") {
    return "rgba(139, 92, 246, 0.18)";
  }

  return "rgba(59, 130, 246, 0.18)";
}

// =====================================================
// MODULE ACCESS VALIDATION
// =====================================================

function canAccessModule(item, role) {
  if (!item || typeof item.id !== "string") {
    return false;
  }

  // Respect explicit role restrictions.

  if (
    Array.isArray(item.roles) &&
    !item.roles.includes(role)
  ) {
    return false;
  }

  // Validate protected modules.

  if (
    Object.hasOwn(
      MODULE_PERMISSIONS,
      item.id
    )
  ) {
    return MODULE_PERMISSIONS[
      item.id
    ].includes(role);
  }

  // Allow public modules.

  if (PUBLIC_MODULES.has(item.id)) {
    return (
      !item.private ||
      isAuthorizedRole(role)
    );
  }

  // Prevent unknown modules from granting
  // implicit access to guests or engineers.

  if (!isStaffRole(role)) {
    return false;
  }

  // Preserve compatibility with future staff modules.

  return true;
}

// =====================================================
// MODULE LABEL RESOLUTION
// =====================================================

function getModuleLabel(item, role) {
  if (
    isEngineerRole(role) &&
    Object.hasOwn(
      ENGINEER_LABELS,
      item.id
    )
  ) {
    return ENGINEER_LABELS[item.id];
  }

  return item.name;
}

// =====================================================
// GROUP LABEL RESOLUTION
// =====================================================

function getGroupLabel(group, role) {
  if (
    isEngineerRole(role) &&
    Object.hasOwn(
      ENGINEER_GROUP_LABELS,
      group.id
    )
  ) {
    return ENGINEER_GROUP_LABELS[group.id];
  }

  return group.title;
}

// =====================================================
// MODULE VARIANT RESOLUTION
// =====================================================

function getModuleVariant(item, role) {
  const usesRoleVariant =
    item.id === "dashboard" ||
    item.id === "profile";

  if (
    usesRoleVariant &&
    isAuthorizedRole(role)
  ) {
    return role;
  }

  if (isEngineerRole(role)) {
    if (item.id === "loans") {
      return "warning";
    }

    if (item.id === "returns") {
      return "success";
    }

    if (item.id === "reports") {
      return "engineer";
    }
  }

  if (item.id === "profile") {
    return "profile";
  }

  return item.variant || "default";
}

// =====================================================
// MODULE NORMALIZATION
// =====================================================

function normalizeModules(items, role) {
  if (!Array.isArray(items)) {
    return [];
  }

  const registeredIds = new Set();

  const normalizedModules = [];

  items.forEach((item) => {
    // Validate the module structure.

    if (
      !item ||
      typeof item.id !== "string" ||
      typeof item.name !== "string"
    ) {
      return;
    }

    const id = item.id.trim();

    const name = item.name.trim();

    if (!id || !name) {
      return;
    }

    // Prevent duplicated module identifiers.

    if (registeredIds.has(id)) {
      return;
    }

    const normalizedItem = {
      ...item,
      id,
      name,
    };

    // Validate role-based access.

    if (
      !canAccessModule(
        normalizedItem,
        role
      )
    ) {
      return;
    }

    registeredIds.add(id);

    normalizedModules.push({
      ...normalizedItem,

      name: getModuleLabel(
        normalizedItem,
        role
      ),

      variant: getModuleVariant(
        normalizedItem,
        role
      ),
    });
  });

  return normalizedModules;
}

// =====================================================
// NAVIGATION GROUP GENERATION
// =====================================================

function createNavigationGroups(
  modules,
  role
) {
  const moduleMap = new Map(
    modules.map((item) => [
      item.id,
      item,
    ])
  );

  const groups = NAVIGATION_GROUPS.map(
    (group) => ({
      id: group.id,

      title: getGroupLabel(
        group,
        role
      ),

      items: group.modules
        .map((moduleId) =>
          moduleMap.get(moduleId)
        )
        .filter(Boolean),
    })
  );

  // Preserve compatibility with future modules.

  const additionalModules = modules.filter(
    (item) =>
      !KNOWN_MODULES.has(item.id)
  );

  if (
    isStaffRole(role) &&
    additionalModules.length > 0
  ) {
    groups.push({
      id: "settings",
      title: "Configuración",
      items: additionalModules,
    });
  }

  // Hide groups without authorized modules.

  return groups.filter(
    (group) => group.items.length > 0
  );
}

// =====================================================
// PROFILE ICON
// =====================================================

function ProfileIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="12"
        cy="8"
        r="4"
      />

      <path
        d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"
      />
    </svg>
  );
}

// =====================================================
// MODULE ICON COMPONENT
// =====================================================

function ModuleIcon({
  item,
  color,
}) {
  const defaultIcon = Object.hasOwn(
    MODULE_ICONS,
    item.id
  )
    ? MODULE_ICONS[item.id]
    : "▦";

  return (
    <span
      aria-hidden="true"
      style={{
        ...STYLES.icon,
        color,
      }}
    >
      {item.id === "profile" ? (
        <ProfileIcon />
      ) : (
        item.icon || defaultIcon
      )}
    </span>
  );
}

// =====================================================
// ACTIVE MODULE INDICATOR
// =====================================================

function ActiveIndicator({ color }) {
  return (
    <span
      aria-hidden="true"
      style={{
        ...STYLES.activeIndicator,
        backgroundColor: color,
      }}
    />
  );
}

// =====================================================
// NAVIGATION ITEM COMPONENT
// =====================================================

function NavigationItem({
  item,
  active,
  disabled,
  role,
  onChange,
}) {
  const isActive =
    active === item.id;

  const color = getNavigationColor(
    item.variant
  );

  const isDisabled =
    disabled ||
    typeof onChange !== "function" ||
    !canAccessModule(item, role);

  function handleClick() {
    if (
      isDisabled ||
      isActive ||
      !canAccessModule(item, role)
    ) {
      return;
    }

    onChange(item.id);
  }

  return (
    <button
      type="button"
      className={
        isActive
          ? "is-active"
          : ""
      }
      aria-current={
        isActive
          ? "page"
          : undefined
      }
      disabled={isDisabled}
      title={item.name}
      onClick={handleClick}
      data-module={item.id}
      style={{
        ...STYLES.button,

        borderLeft: isActive
          ? `3px solid ${color}`
          : "3px solid transparent",

        backgroundColor: isActive
          ? getActiveBackground(role)
          : undefined,

        color: isActive
          ? "#ffffff"
          : "#cbd5e1",

        fontWeight: isActive
          ? 600
          : 500,

        cursor: isDisabled
          ? "not-allowed"
          : "pointer",

        opacity: isDisabled
          ? 0.65
          : 1,
      }}
    >
      {/* Module icon */}

      <ModuleIcon
        item={item}
        color={color}
      />

      {/* Module label */}

      <span style={STYLES.label}>
        {item.name}
      </span>

      {/* Active module indicator */}

      {isActive && (
        <ActiveIndicator
          color={color}
        />
      )}
    </button>
  );
}

// =====================================================
// NAVIGATION GROUP COMPONENT
// =====================================================

function NavigationGroup({
  group,
  active,
  disabled,
  role,
  onChange,
}) {
  if (group.items.length === 0) {
    return null;
  }

  const isAccountGroup =
    group.id === "account";

  return (
    <div
      role="group"
      aria-label={group.title}
      data-navigation-group={group.id}
      style={{
        ...STYLES.group,

        ...(isAccountGroup
          ? STYLES.accountGroup
          : {}),
      }}
    >
      {/* Group heading */}

      <p style={STYLES.groupTitle}>
        {group.title}
      </p>

      {/* Authorized navigation items */}

      {group.items.map((item) => (
        <NavigationItem
          key={item.id}
          item={item}
          active={active}
          disabled={disabled}
          role={role}
          onChange={onChange}
        />
      ))}
    </div>
  );
}

// =====================================================
// EMPTY NAVIGATION STATE
// =====================================================

function EmptyNavigation() {
  return (
    <p
      role="status"
      style={STYLES.emptyState}
    >
      No hay módulos disponibles para
      este perfil.
    </p>
  );
}

// =====================================================
// MAIN NAVIGATION COMPONENT
// =====================================================

export default function NavigationMenu({
  items = [],
  active,
  onChange,
  disabled = false,
  role = "guest",
}) {
  // Normalize modules and validate access.

  const visibleModules = normalizeModules(
    items,
    role
  );

  // Organize authorized modules.

  const navigationGroups =
    createNavigationGroups(
      visibleModules,
      role
    );

  // Validate the navigation callback.

  const navigationDisabled =
    disabled ||
    typeof onChange !== "function";

  // ===================================================
  // NAVIGATION INTERFACE
  // ===================================================

  return (
    <nav
      className="pa-sidebar-nav"
      aria-label="Menú principal"
      aria-disabled={
        navigationDisabled
          ? true
          : undefined
      }
      data-role={role}
      style={STYLES.navigation}
    >
      {/* Navigation groups */}

      {navigationGroups.map((group) => (
        <NavigationGroup
          key={group.id}
          group={group}
          active={active}
          disabled={navigationDisabled}
          role={role}
          onChange={onChange}
        />
      ))}

      {/* Empty navigation fallback */}

      {navigationGroups.length === 0 && (
        <EmptyNavigation />
      )}
    </nav>
  );
}
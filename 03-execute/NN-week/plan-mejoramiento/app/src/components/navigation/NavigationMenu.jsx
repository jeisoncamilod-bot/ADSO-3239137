// =====================================================
// PLANS ARCHIVE
// REUSABLE ROLE-BASED NAVIGATION MENU
// =====================================================

const NAVIGATION_VARIANTS = Object.freeze({
  default: "#60a5fa",
  admin: "#60a5fa",
  operator: "#5eead4",
  success: "#86efac",
  warning: "#fcd34d",
  danger: "#fca5a5",
  info: "#7dd3fc",
  neutral: "#cbd5e1",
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
    modules: ["engineers", "loans", "returns"],
  },
  {
    id: "analytics",
    title: "Análisis de información",
    modules: ["reports"],
  },
];

const KNOWN_MODULES = new Set(
  NAVIGATION_GROUPS.flatMap(
    (group) => group.modules
  )
);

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
// NAVIGATION HELPERS
// =====================================================

function getNavigationColor(variant) {
  if (
    typeof variant === "string" &&
    Object.prototype.hasOwnProperty.call(
      NAVIGATION_VARIANTS,
      variant
    )
  ) {
    return NAVIGATION_VARIANTS[variant];
  }

  return NAVIGATION_VARIANTS.default;
}

function canAccessModule(item, role) {
  if (!item.private) {
    return true;
  }

  return (
    role === "admin" ||
    role === "operator"
  );
}

function normalizeModules(items, role) {
  if (!Array.isArray(items)) {
    return [];
  }

  const registeredIds = new Set();

  return items
    .filter((item) => {
      if (
        !item ||
        typeof item.id !== "string" ||
        typeof item.name !== "string" ||
        !item.id.trim() ||
        !item.name.trim()
      ) {
        return false;
      }

      if (registeredIds.has(item.id)) {
        return false;
      }

      if (!canAccessModule(item, role)) {
        return false;
      }

      registeredIds.add(item.id);

      return true;
    })
    .map((item) => ({
      ...item,

      variant:
        item.id === "dashboard" &&
        role === "operator"
          ? "operator"
          : item.id === "dashboard" &&
              role === "admin"
            ? "admin"
            : item.variant || "default",
    }));
}

function createNavigationGroups(modules) {
  const groups = NAVIGATION_GROUPS.map(
    (group) => ({
      id: group.id,
      title: group.title,

      items: group.modules
        .map((moduleId) =>
          modules.find(
            (item) => item.id === moduleId
          )
        )
        .filter(Boolean),
    })
  );

  const additionalModules = modules.filter(
    (item) =>
      !KNOWN_MODULES.has(item.id)
  );

  if (additionalModules.length > 0) {
    groups.push({
      id: "settings",
      title: "Configuración",
      items: additionalModules,
    });
  }

  return groups.filter(
    (group) => group.items.length > 0
  );
}

// =====================================================
// NAVIGATION ITEM COMPONENT
// =====================================================

function NavigationItem({
  item,
  active,
  disabled,
  onChange,
}) {
  const isActive = active === item.id;

  const color = getNavigationColor(
    item.variant
  );

  function handleClick() {
    if (
      disabled ||
      isActive ||
      typeof onChange !== "function"
    ) {
      return;
    }

    onChange(item.id);
  }

  return (
    <button
      type="button"
      className={
        isActive ? "is-active" : ""
      }
      aria-current={
        isActive ? "page" : undefined
      }
      disabled={disabled}
      title={item.name}
      onClick={handleClick}
      style={{
        ...STYLES.button,

        borderLeft: isActive
          ? `3px solid ${color}`
          : "3px solid transparent",

        backgroundColor: isActive
          ? "rgba(59, 130, 246, 0.18)"
          : undefined,

        color: isActive
          ? "#ffffff"
          : "#cbd5e1",

        fontWeight: isActive
          ? 600
          : 500,

        cursor: disabled
          ? "not-allowed"
          : "pointer",
      }}
    >
      {/* Module icon */}

      <span
        aria-hidden="true"
        style={{
          ...STYLES.icon,
          color,
        }}
      >
        {item.icon || "▦"}
      </span>

      {/* Module label */}

      <span style={STYLES.label}>
        {item.name}
      </span>

      {/* Active module indicator */}

      {isActive && (
        <span
          aria-hidden="true"
          style={{
            ...STYLES.activeIndicator,
            backgroundColor: color,
          }}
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
  onChange,
}) {
  if (group.items.length === 0) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label={group.title}
      style={STYLES.group}
    >
      {/* Group heading */}

      <p style={STYLES.groupTitle}>
        {group.title}
      </p>

      {/* Navigation items */}

      {group.items.map((item) => (
        <NavigationItem
          key={item.id}
          item={item}
          active={active}
          disabled={disabled}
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
  // Normalize modules and apply role permissions.

  const visibleModules = normalizeModules(
    items,
    role
  );

  // Organize modules into navigation groups.

  const navigationGroups =
    createNavigationGroups(
      visibleModules
    );

  // ===================================================
  // NAVIGATION INTERFACE
  // ===================================================

  return (
    <nav
      className="pa-sidebar-nav"
      aria-label="Menú principal"
      style={STYLES.navigation}
    >
      {navigationGroups.map((group) => (
        <NavigationGroup
          key={group.id}
          group={group}
          active={active}
          disabled={disabled}
          onChange={onChange}
        />
      ))}

      {navigationGroups.length === 0 && (
        <EmptyNavigation />
      )}
    </nav>
  );
}
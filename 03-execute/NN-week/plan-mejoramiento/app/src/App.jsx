
import { useEffect, useRef, useState } from "react";

import Login from "./components/Login";
import PageHeader from "./components/layout/PageHeader";
import NavigationMenu from "./components/navigation/NavigationMenu";

import PlanCatalog from "./components/plans/PlanCatalog";
import Engineers from "./components/engineers/Engineers";
import Loans from "./components/loans/Loans";
import Returns from "./components/returns/Returns";
import Reports from "./components/reports/Reports";
import OperatorDashboard from "./components/dashboard/OperatorDashboard";
import EngineerDashboard from "./components/dashboard/EngineerDashboard";
import EngineerLoans from "./components/loans/EngineerLoans";
import EngineerReturns from "./components/returns/EngineerReturns";
import UserProfile from "./components/profile/UserProfile";

import StatCard from "./components/ui/StatCard";
import LoadingState from "./components/ui/LoadingState";
import ErrorMessage from "./components/ui/ErrorMessage";

import {
  apiRequest,
  fetchCollection,
  getToken,
  getCurrentUser,
  logout,
  clearToken,
} from "./services/auth";

import {
  getTimestamp,
  getDateKey,
  formatDateTime,
  isOverdue as isDeadlineOverdue,
  getReturnCompliance as calculateReturnCompliance,
} from "./utils/dates";

// =====================================================
// PLANS ARCHIVE
// APPLICATION CONFIGURATION
// =====================================================

const REFRESH_INTERVAL = 30000;

const MENU_ITEMS = [
  {
    id: "dashboard",
    name: "Panel principal",
    icon: "▦",
    private: false,
    variant: "default",
    eyebrow: "Consulta pública",
    description:
      "Consulta la disponibilidad y los indicadores del inventario documental.",
  },
  {
    id: "catalog",
    name: "Catálogo de planos",
    icon: "▤",
    private: false,
    variant: "default",
    eyebrow: "Gestión documental",
    description:
      "Consulta el inventario y la disponibilidad de los planos de ingeniería.",
  },
  {
    id: "categories",
    name: "Categorías",
    icon: "▣",
    private: false,
    variant: "neutral",
    eyebrow: "Clasificación documental",
    description:
      "Consulta las categorías y la distribución del inventario.",
  },
  {
    id: "engineers",
    name: "Ingenieros",
    icon: "♙",
    private: true,
    variant: "operator",
    eyebrow: "Gestión de ingenieros",
    description:
      "Administra los registros y consulta los ingenieros habilitados.",
  },
  {
    id: "loans",
    name: "Préstamos",
    icon: "⇄",
    private: true,
    variant: "warning",
    eyebrow: "Gestión operativa",
    description:
      "Gestiona la entrega de planos, los préstamos pendientes y sus vencimientos.",
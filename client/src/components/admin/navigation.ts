import {
  Building2,
  CalendarClock,
  CarFront,
  FileText,
  HandCoins,
  Image,
  Info,
  LayoutDashboard,
  MessageSquareText,
  ScrollText,
  Plus,
  SearchCheck,
  Settings,
  Star,
  UserRound,
  Users,
  type LucideIcon
} from "lucide-react";
import type { UserRole } from "@rcbmotors/shared";

export interface AdminNavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
  ownerOnly?: boolean;
  roles?: UserRole[];
  description: string;
  /** Sidebar group heading the item belongs to ("" = no heading). */
  group: string;
  /** Copy shown on pages whose tools are scheduled for a later phase. */
  availability: "ready" | "planned";
}

/** Admin-only panel: every signed-in account is a full admin (OWNER). */
const ADMIN_ONLY: UserRole[] = ["OWNER"];

export const adminNavItems: AdminNavItem[] = [
  {
    label: "Dashboard",
    to: "/admin",
    icon: LayoutDashboard,
    end: true,
    description: "Stock, lead flow and the numbers that need attention.",
    group: "",
    availability: "ready"
  },
  {
    label: "Cars",
    to: "/admin/inventory",
    icon: CarFront,
    description: "Add, price and publish vehicles with photos and history.",
    group: "Inventory",
    availability: "ready"
  },
  {
    label: "Add car",
    to: "/admin/inventory/new",
    icon: Plus,
    roles: ADMIN_ONLY,
    description: "Create a new vehicle record.",
    group: "Inventory",
    availability: "ready"
  },
  {
    label: "Enquiries",
    to: "/admin/leads?type=ENQUIRY",
    icon: MessageSquareText,
    description: "Enquiries, follow-ups and customer conversations.",
    group: "Leads",
    availability: "ready"
  },
  {
    label: "Test drives",
    to: "/admin/test-drives",
    icon: CalendarClock,
    description: "Confirm and schedule test drive appointments.",
    group: "Leads",
    availability: "ready"
  },
  {
    label: "Sell requests",
    to: "/admin/sell-requests",
    icon: HandCoins,
    description: "Valuations and leads from owners selling their cars.",
    group: "Leads",
    availability: "ready"
  },
  {
    label: "About",
    to: "/admin/about",
    icon: Info,
    roles: ADMIN_ONLY,
    description: "About page text, promises, story and principles.",
    group: "Website",
    availability: "ready"
  },
  {
    label: "Founders",
    to: "/admin/founders",
    icon: UserRound,
    roles: ADMIN_ONLY,
    description: "Founder profiles for the founders page.",
    group: "Website",
    availability: "ready"
  },
  {
    label: "Clients",
    to: "/admin/clients",
    icon: Building2,
    roles: ADMIN_ONLY,
    description: "Client logos and clients page text.",
    group: "Website",
    availability: "ready"
  },
  {
    label: "Reviews",
    to: "/admin/reviews",
    icon: Star,
    roles: ADMIN_ONLY,
    description: "Manual reviews, Google settings and sync.",
    group: "Website",
    availability: "ready"
  },
  {
    label: "Banners",
    to: "/admin/content?tab=banners",
    icon: Image,
    roles: ADMIN_ONLY,
    description: "Homepage banners and their display windows.",
    group: "Website",
    availability: "ready"
  },
  {
    label: "Content",
    to: "/admin/content",
    icon: FileText,
    roles: ADMIN_ONLY,
    description: "Showrooms, banners, testimonials, FAQs and the journal.",
    group: "Website",
    availability: "ready"
  },
  {
    label: "SEO",
    to: "/admin/seo",
    icon: SearchCheck,
    roles: ADMIN_ONLY,
    description: "Page titles, descriptions and social images.",
    group: "Website",
    availability: "ready"
  },
  {
    label: "Settings",
    to: "/admin/settings",
    icon: Settings,
    description: "Your profile, password and workspace preferences.",
    group: "Website",
    availability: "ready"
  },
  {
    label: "Audit log",
    to: "/admin/audit-log",
    icon: ScrollText,
    ownerOnly: true,
    description: "Latest sign-ins and admin actions.",
    group: "Team",
    availability: "ready"
  },
  {
    label: "Users",
    to: "/admin/users",
    icon: Users,
    ownerOnly: true,
    description: "Create admin accounts, reset passwords and control access.",
    group: "Team",
    availability: "ready"
  }
];

/** Pathname part of a nav target (query strings drive tabs, not routes). */
export function navPath(to: string): string {
  return to.split("?")[0] ?? to;
}

export function findNavItem(pathname: string): AdminNavItem | undefined {
  return [...adminNavItems]
    .sort((a, b) => navPath(b.to).length - navPath(a.to).length)
    .find((item) => {
      const path = navPath(item.to);
      const isCarsList = path === "/admin/inventory";
      if (isCarsList && pathname === "/admin/inventory/new") return false;
      return pathname === path || (path !== "/admin" && pathname.startsWith(`${path}/`));
    });
}

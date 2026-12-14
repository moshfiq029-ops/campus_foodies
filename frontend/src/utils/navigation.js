import {
  Store,
  ClipboardCheck,
  UserShield,
  GraduationCap,
  LayoutDashboard,
  UtensilsCrossed,
  MessageSquareWarning,
  Star,
  Tag,
  Truck,
  Search,
  Image as ImageIcon,
  MapPin,
  Users,
  BarChart3,
  Settings,
  FileWarning,
  ShieldCheck,
  Sparkles,
  Activity,
  Megaphone,
  Film,
  CircleUserRound,
  Eye,
  Bell,
} from "lucide-react";

/**
 * Per-role navigation. `portal` labels reproduce the badges from the
 * original mockup navbars; `icon` on the portal replaces the Font Awesome glyph.
 */
export const PORTALS = {
  student: {
    label: "Student Portal",
    badgeClass: "bg-slate-800 text-slate-300 border-slate-700",
    icon: GraduationCap,
    accent: "bg-emerald-500 text-slate-900",
    nav: [
      { to: "/student", label: "Discover", icon: Search, end: true },
      { to: "/student/complaints", label: "My Complaints", icon: MessageSquareWarning },
      { to: "/student/reviews", label: "My Reviews", icon: Star },
      { to: "/student/offers", label: "Live Offers", icon: Tag },
    ],
  },
  owner: {
    label: "Restaurant Partner Portal",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    icon: Store,
    accent: "bg-emerald-500 text-slate-900",
    // Too many destinations for a top bar: the layout renders these as a sidebar.
    sections: [
      {
        title: "My restaurant",
        items: [
          { to: "/owner", label: "Overview", icon: LayoutDashboard, end: true },
          { to: "/owner/public-profile", label: "My restaurant profile", icon: Eye },
          { to: "/owner/profile", label: "Edit profile", icon: CircleUserRound },
          { to: "/owner/outlets", label: "My outlets", icon: Store },
        ],
      },
      {
        title: "Content",
        items: [
          { to: "/owner/posts", label: "Posts", icon: Megaphone },
          { to: "/owner/media", label: "Media gallery", icon: Film },
          { to: "/owner/photos", label: "Official photos", icon: ImageIcon },
          { to: "/owner/menu", label: "Food menu", icon: UtensilsCrossed },
        ],
      },
      {
        title: "Customers",
        items: [
          { to: "/owner/reviews", label: "Reviews & ratings", icon: Star },
          { to: "/owner/complaints", label: "Complaints", icon: MessageSquareWarning },
          { to: "/owner/offers", label: "Offers & discounts", icon: Tag },
        ],
      },
      {
        title: "Compliance",
        items: [
          { to: "/owner/safety", label: "Food safety", icon: ShieldCheck },
          { to: "/owner/suppliers", label: "Suppliers", icon: Truck },
        ],
      },
      {
        title: "Account",
        items: [
          { to: "/notifications", label: "Notifications", icon: Bell },
          { to: "/profile", label: "Account settings", icon: Settings },
        ],
      },
    ],
  },

  monitoring: {
    label: "Field Monitoring Team",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    icon: ClipboardCheck,
    accent: "bg-amber-500 text-slate-900",
    nav: [
      { to: "/monitoring", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/monitoring/grievances", label: "Grievance Queue", icon: FileWarning },
      { to: "/monitoring/evidence", label: "Evidence", icon: ImageIcon },
      { to: "/monitoring/inspections", label: "Inspections", icon: ClipboardCheck },
      { to: "/monitoring/safety", label: "Safety Records", icon: ShieldCheck },
      { to: "/monitoring/suppliers", label: "Supplier Audit", icon: Truck },
    ],
  },
  admin: {
    label: "University System Admin",
    badgeClass: "bg-rose-500/20 text-rose-300 border-rose-500/30",
    icon: UserShield,
    accent: "bg-rose-600 text-white",
    nav: [
      { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/admin/approvals", label: "Approvals", icon: ShieldCheck },
      { to: "/admin/outlets", label: "All Outlets", icon: Store },
      { to: "/admin/users", label: "Users", icon: Users },
      { to: "/admin/reports", label: "Reports", icon: BarChart3 },
      { to: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
};

export const ROLE_ICON = {
  student: GraduationCap,
  owner: Store,
  monitoring: ClipboardCheck,
  admin: UserShield,
};

/** Portals declare either a flat `nav` or grouped `sections`; this always gives the flat list. */
export const navItemsOf = (portal) =>
  portal.sections ? portal.sections.flatMap((section) => section.items) : portal.nav;

export const portalFor = (role) => PORTALS[role] || PORTALS.student;

export const QUICK_ACTIONS = {
  student: { label: "Report / Complain", to: "/student/complaints?new=1", tone: "danger", icon: Sparkles },
  owner: { label: "Add menu item", to: "/owner/menu?new=1", tone: "primary", icon: UtensilsCrossed },
  monitoring: { label: "New inspection", to: "/monitoring/inspections?new=1", tone: "primary", icon: Activity },
  admin: { label: "Review approvals", to: "/admin/approvals", tone: "primary", icon: ShieldCheck },
};

export const ID_LABEL = {
  student: "Student ID",
  owner: "Trade / NID No.",
  monitoring: "Officer ID",
  admin: "Staff ID",
};

export const MAP_PIN_ICON = MapPin;

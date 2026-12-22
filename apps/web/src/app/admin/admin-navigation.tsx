import Link from "next/link";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/items", label: "Catalogue" },
  { href: "/admin/stock", label: "Inventory" },
  { href: "/admin/rates", label: "Metal rates" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/pos", label: "POS estimate" },
  { href: "/admin/invoices", label: "Invoices" },
  { href: "/admin/online-orders", label: "Online orders" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/returns", label: "Returns" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/notifications", label: "Notifications" },
  { href: "/admin/users", label: "Staff users" },
  { href: "/admin/roles", label: "Roles" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/audit-logs", label: "Audit log" },
  { href: "/admin/security", label: "Security" },
];

export function AdminNavigation({ active }: { active: string }) {
  return (
    <aside className="admin-sidebar">
      <Link className="admin-logo" href="/admin">S.P Jwellers</Link>
      <nav className="admin-nav" aria-label="Admin navigation">
        {links.map((link) => (
          <Link className={link.href === active ? "active" : ""} href={link.href} key={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

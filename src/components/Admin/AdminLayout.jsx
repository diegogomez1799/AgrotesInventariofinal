import "./AdminLayout.css";

import AdminHeader from "./AdminHeader";

function AdminLayout({ children }) {
  return (
    <div className="admin-layout">
      <AdminHeader />

      <main className="admin-layout-content">{children}</main>
    </div>
  );
}

export default AdminLayout;

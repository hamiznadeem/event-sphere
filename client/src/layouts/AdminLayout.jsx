import { navigation } from "../constants/navigation.js";
import DashboardLayout from "./DashboardLayout.jsx";

function AdminLayout({ demonstration = false, ...props }) {
  const items = demonstration
    ? navigation.admin.map((item) => ({
        ...item,
        unavailable: item.to !== "/admin",
      }))
    : navigation.admin;
  return (
    <DashboardLayout
      role="admin"
      items={items}
      demonstration={demonstration}
      {...props}
    />
  );
}

export default AdminLayout;

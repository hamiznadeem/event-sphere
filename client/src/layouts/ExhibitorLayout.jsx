import { navigation } from "../constants/navigation.js";
import DashboardLayout from "./DashboardLayout.jsx";

function ExhibitorLayout(props) {
  return (
    <DashboardLayout role="exhibitor" items={navigation.exhibitor} {...props} />
  );
}

export default ExhibitorLayout;

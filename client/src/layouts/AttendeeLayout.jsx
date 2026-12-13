import { navigation } from "../constants/navigation.js";
import DashboardLayout from "./DashboardLayout.jsx";

function AttendeeLayout(props) {
  return (
    <DashboardLayout role="attendee" items={navigation.attendee} {...props} />
  );
}

export default AttendeeLayout;

import { body, checkExact } from "express-validator";
import {
  allocationTypes,
  reservationStatus,
} from "../constants/boothStatus.js";
import {
  listLayoutValidator,
  queryChoice,
  queryId,
  textField,
} from "./floorPlanValidator.js";

const booth = () => body("boothId").isString().bail().isMongoId();
const notes = () => textField("notes", 0, 1000, true);

export const reserveValidator = checkExact([booth(), notes()], {
  locations: ["body"],
});
export const allocateValidator = checkExact(
  [booth(), body("applicationId").isString().bail().isMongoId(), notes()],
  { locations: ["body"] },
);

export const rejectReservationValidator = checkExact(
  [textField("rejectionReason", 2, 1000)],
  { locations: ["body"] },
);
export const cancelReservationValidator = checkExact(
  [textField("cancellationReason", 2, 1000)],
  { locations: ["body"] },
);

const reservationFilters = [
  queryId("expoId"),
  queryChoice("status", Object.values(reservationStatus)),
];
export const ownReservationListValidator =
  listLayoutValidator(reservationFilters);
export const adminReservationListValidator = listLayoutValidator([
  ...reservationFilters,
  queryId("floorPlanId"),
  queryId("boothId"),
  queryId("exhibitorId"),
  queryChoice("allocationType", allocationTypes),
]);

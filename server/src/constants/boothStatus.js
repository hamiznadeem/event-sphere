export const boothStatus = {
  AVAILABLE: "available",
  RESERVED: "reserved",
  ALLOCATED: "allocated",
  UNAVAILABLE: "unavailable",
};

export const boothTypes = ["standard", "premium", "corner", "custom"];
export const maxBoothsPerFloor = 300;

export const reservationStatus = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  CANCELLED: "cancelled",
};

export const activeReservationStatuses = [
  reservationStatus.PENDING,
  reservationStatus.APPROVED,
];

export const allocationTypes = ["self", "manual"];

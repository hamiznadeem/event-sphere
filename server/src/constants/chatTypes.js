export const chatTypes = {
  ATTENDEE_EXHIBITOR: "attendee_exhibitor",
  EXHIBITOR_ORGANIZER: "exhibitor_organizer",
  EXHIBITOR_EXHIBITOR: "exhibitor_exhibitor",
};

export const maxMessageLength = 2000;
export const messageIdPattern =
  /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;

import cron from "node-cron";

function interval(value, fallback, name, maximum) {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > maximum) {
    throw new Error(name + " must be an integer from 1 to " + maximum + ".");
  }
  return Number(value);
}

export function reminderConfig(env = process.env) {
  const enabled =
    env.REMINDERS_ENABLED ?? (env.NODE_ENV === "test" ? "false" : "true");
  const expression = env.REMINDER_CRON ?? "*/5 * * * *";
  if (!["true", "false"].includes(enabled))
    throw new Error("REMINDERS_ENABLED must be true or false.");
  if (!cron.validate(expression))
    throw new Error("REMINDER_CRON must be a valid cron expression.");
  return {
    enabled: enabled === "true",
    expression,
    expoHours: interval(
      env.EXPO_REMINDER_HOURS,
      24,
      "EXPO_REMINDER_HOURS",
      8760,
    ),
    sessionMinutes: interval(
      env.SESSION_REMINDER_MINUTES,
      60,
      "SESSION_REMINDER_MINUTES",
      525600,
    ),
  };
}

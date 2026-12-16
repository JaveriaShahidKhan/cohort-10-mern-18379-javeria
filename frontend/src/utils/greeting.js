// Time-of-day greeting based on the visitor's local clock: morning from 05:00,
// afternoon from 12:00, evening from 17:00 (and through the night).
export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good Morning";
  if (hour >= 12 && hour < 17) return "Good Afternoon";
  return "Good Evening";
}

export function getFirstName(user) {
  const name = user?.name?.trim();
  if (name) return name.split(/\s+/)[0];
  const email = user?.email?.trim() ?? "";
  return email.split("@")[0] || "there";
}

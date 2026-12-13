import AnalyticsEvent, {
  analyticsEventType,
  viewRetentionDays,
} from "../../src/models/AnalyticsEvent.js";
import Bookmark from "../../src/models/Bookmark.js";
import EventRegistration from "../../src/models/EventRegistration.js";
import Session from "../../src/models/Session.js";
import SessionRegistration from "../../src/models/SessionRegistration.js";
import Speaker from "../../src/models/Speaker.js";

const hour = 3600000;
const speakers = [
  ["Hina Tariq", "Design Lead", "Studio Gul", "prototyping", "design research"],
  [
    "Adeel Noor",
    "Program Director",
    "Karachi Works",
    "mentoring",
    "community building",
  ],
  [
    "Rabia Shah",
    "Founder",
    "River Labs",
    "product testing",
    "business strategy",
  ],
  [
    "Daniyal Asif",
    "Creative Director",
    "Frame House",
    "visual storytelling",
    "branding",
  ],
  [
    "Sana Mazhar",
    "Research Lead",
    "Indus Learning",
    "user interviews",
    "education",
  ],
  [
    "Omar Raza",
    "Partnerships Manager",
    "Bridge Collective",
    "partnerships",
    "sales",
  ],
];

function agenda({ title, theme, city }) {
  return [
    [
      "keynote",
      "Main stage",
      title + " in focus",
      `Meet the teams shaping ${theme} in ${city} and see how their first ideas evolved into working projects.`,
    ],
    [
      "workshop",
      "Studio A",
      `Prototype lab: ${theme}`,
      "Bring one challenge from the exhibition floor. Sketch a solution, test it with a partner and use their feedback to improve your next version.",
    ],
    [
      "panel",
      "Forum hall",
      `Building partnerships in ${city}`,
      `Exhibitors at ${title} share how they found their first collaborators. Bring a question for the closing discussion.`,
    ],
  ];
}

async function seedSessions(event, index, people, insert) {
  const { expo, booths, ongoing } = event;
  // Use the final day of multi-day expos so visitors still see upcoming sessions.
  const first = ongoing
    ? expo.endDate.getTime() - 7 * hour
    : expo.startDate.getTime() + hour;
  const sessions = [];
  for (const [slot, [sessionType, venue, title, description]] of agenda(
    expo,
  ).entries()) {
    const startTime = new Date(first + slot * 2 * hour);
    const endTime = new Date(startTime.getTime() + 45 * 60000);
    if (startTime < expo.startDate || endTime > expo.endDate) {
      throw new Error(`Schedule outside opening hours for ${expo.title}`);
    }
    const available = people.filter(
      (person) =>
        !person.bookings.some(
          (session) =>
            session.startTime < endTime && session.endTime > startTime,
        ),
    );
    const count = sessionType === "panel" ? 2 : 1;
    if (available.length < count)
      throw new Error("No free speakers for " + title);
    const hosts = Array.from(
      { length: count },
      (_, i) => available[(index + slot + i) % available.length],
    );
    const session = await insert(Session, `session:${expo.id}:${slot}`, {
      expo: expo._id,
      title: title.slice(0, 120),
      description,
      sessionType,
      venue,
      floorPlan: booths[0].floorPlan,
      startTime,
      endTime,
      speakers: hosts.map((host) => host.id),
      capacity: [40, 18, 30][slot],
      status: "published",
      publishedAt: expo.publishedAt ?? new Date(),
      createdBy: expo.createdBy,
    });
    for (const host of hosts) host.bookings.push(session);
    sessions.push(session);
  }
  return sessions;
}

async function seedViews({ expo, booths, companies }, attendee, index, insert) {
  const createdAt = new Date();
  const bucketDay = new Date(createdAt);
  bucketDay.setUTCHours(0, 0, 0, 0);
  for (const [i, booth] of booths.slice(0, 1 + (index % 4)).entries()) {
    if (booth.status !== "allocated" || !booth.currentReservation) continue;
    await insert(AnalyticsEvent, `view:${attendee.id}:${booth.id}`, {
      user: attendee._id,
      expo: expo._id,
      booth: booth._id,
      floorPlan: booth.floorPlan,
      exhibitor: companies[i]._id,
      reservation: booth.currentReservation,
      eventType: analyticsEventType,
      bucketDay,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + viewRetentionDays * 24 * hour),
    });
  }
}

export async function seedProgram({ admin, attendees, events, insert }) {
  const people = [];
  for (const [
    name,
    designation,
    organization,
    subject,
    specialty,
  ] of speakers) {
    const speaker = await insert(Speaker, "speaker:" + name, {
      name,
      designation,
      organization,
      expertise: [subject, specialty],
      biography: `${name} leads practical sessions on ${subject} and ${specialty}, drawing on work with emerging teams at ${organization}.`,
      createdBy: admin._id,
    });
    people.push({ id: speaker._id, bookings: [] });
  }

  const schedules = attendees.map(() => []);
  const firstOngoing = events.find((event) => event.ongoing);
  for (const [index, event] of events.entries()) {
    const { expo } = event;
    const sessions = await seedSessions(event, index, people, insert);
    const limit = Math.min(
      expo.attendeeCapacity ?? attendees.length,
      13 + (index % 5),
    );
    let total = 0;
    for (const [i, attendee] of attendees.entries()) {
      // Reserve fresh expos for a live registration by the presentation account.
      if (i === 0 && index !== 0 && event !== firstOngoing) continue;
      if (i > 6 && (i + index) % 17 >= limit - 6) continue;
      if (total >= limit) break;
      total++;
      const key = `${expo.id}:${attendee.id}`;
      const cutoff = Math.min(
        Date.now(),
        expo.startDate,
        expo.registrationDeadline ?? Infinity,
      );
      const registeredAt = new Date(cutoff - (i + 1) * 60000);
      const registration = await insert(
        EventRegistration,
        "registration:" + key,
        {
          attendee: attendee._id,
          expo: expo._id,
          registeredAt,
          createdAt: registeredAt,
        },
      );
      const owner = { attendee: attendee._id, expo: expo._id };
      const choices = sessions.filter(
        (session) =>
          !schedules[i].some(
            (booked) =>
              booked.startTime < session.endTime &&
              booked.endTime > session.startTime,
          ),
      );
      if (choices.length) {
        const session = choices[i % choices.length];
        await insert(SessionRegistration, "seat:" + key, {
          ...owner,
          session: session._id,
          eventRegistration: registration._id,
          registeredAt,
          createdAt: registeredAt,
        });
        schedules[i].push(session);
      }
      if (i === 0 || (i + index) % 3 === 0) {
        await insert(Bookmark, "savedExpo:" + key, {
          ...owner,
          bookmarkType: "expo",
        });
        await insert(Bookmark, "savedSession:" + key, {
          ...owner,
          bookmarkType: "session",
          session: sessions[(i + 1) % sessions.length]._id,
        });
      }
      if (i >= 1 && i <= 6 && attendee.analyticsConsent) {
        await seedViews(event, attendee, i, insert);
      }
    }
  }
}

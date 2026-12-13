import { randomBytes, randomUUID } from "node:crypto";
import { chatTypes } from "../../src/constants/chatTypes.js";
import Conversation from "../../src/models/Conversation.js";
import Message from "../../src/models/Message.js";
import Notification from "../../src/models/Notification.js";
import Feedback from "../../src/models/Feedback.js";
import SupportTicket from "../../src/models/SupportTicket.js";
import SupportReply from "../../src/models/SupportReply.js";

export async function seedCommunication({
  admin,
  attendees,
  exhibitors,
  events,
  insert,
}) {
  const now = Date.now();
  const ago = (minutes) => new Date(now - minutes * 60000);
  const ongoing = events.filter((event) => event.ongoing);

  async function notify(
    recipient,
    sender,
    expo,
    relatedType,
    record,
    type,
    title,
    message,
    createdAt,
    readAt = null,
  ) {
    await insert(Notification, "notice-" + type + "-" + record.id, {
      recipient,
      sender,
      expo: expo.id,
      relatedType,
      relatedId: record.id,
      type,
      title,
      message,
      createdAt,
      readAt,
      isRead: Boolean(readAt),
    });
  }

  async function chat(expo, conversationType, first, second, lines, minutes) {
    const key = [expo.id, first.id, second.id].join("-");
    const participants = [first.id, second.id];
    const thread = await insert(Conversation, "thread-" + key, {
      expo: expo.id,
      participants,
      createdBy: first.id,
      conversationType,
      createdAt: ago(minutes),
    });
    // Keep a newer conversation intact when the presentation is seeded again.
    if (thread.lastMessage) return;
    for (const [index, content] of lines.entries()) {
      const last = index === lines.length - 1;
      const sender = participants[index % 2];
      const message = await insert(Message, "message-" + key + "-" + index, {
        conversation: thread.id,
        sender,
        content,
        clientMessageId: randomUUID(),
        createdAt: ago(minutes - index * 2),
        readAt: last ? null : ago(minutes - index * 2 - 1),
      });
      if (last) {
        thread.lastMessage = message.id;
        thread.lastMessageAt = message.createdAt;
        thread.updatedAt = message.createdAt;
        await thread.save({ timestamps: false });
        await notify(
          participants[(index + 1) % 2],
          sender,
          expo,
          "conversation",
          thread,
          "NEW_MESSAGE",
          "New chat message",
          "You received a new message in an Expo conversation.",
          message.createdAt,
        );
      }
    }
  }

  for (const [index, { expo, companies }] of ongoing.entries()) {
    const visitor = attendees[index === 0 ? 0 : 1];
    const [host, neighbor] = companies.map((company) =>
      exhibitors.find((user) => company.user.equals(user.id)),
    );
    await chat(
      expo,
      chatTypes.ATTENDEE_EXHIBITOR,
      visitor,
      host,
      [
        "Can I bring a classmate to your booth for a short walkthrough?",
        "Of course. We have a group starting in ten minutes. Ask for me at the counter.",
      ],
      6,
    );
    await chat(
      expo,
      chatTypes.ATTENDEE_EXHIBITOR,
      attendees[2],
      host,
      [
        "Do you have a brochure I can share with my team?",
        "Yes, we have printed copies at the booth.",
        "Thanks! Could you set aside two copies for us?",
      ],
      14,
    );
    await chat(
      expo,
      chatTypes.EXHIBITOR_ORGANIZER,
      host,
      admin,
      [
        "Our team has finished setting up. Where can we collect staff badges?",
        "Please bring your team to the registration desk by the main entrance.",
        "We have collected them. Can we also pick up a printed hall map there?",
      ],
      20,
    );
    if (neighbor) {
      await chat(
        expo,
        chatTypes.EXHIBITOR_EXHIBITOR,
        host,
        neighbor,
        [
          "We are next door. Could we stagger our demos to keep the aisle clear?",
          "Good idea. We can start on the half hour if you take the hour.",
        ],
        26,
      );
    }

    const reviews = [
      [visitor, 5, "The floor map helped me find every booth on my list."],
      [
        attendees[2],
        4,
        "The sessions were useful. A longer break between talks would help.",
      ],
      [
        attendees[3],
        3,
        "The registration line moved slowly, but the volunteers were helpful.",
      ],
      [
        host,
        4,
        "Setup went smoothly and our booth has had steady foot traffic.",
      ],
      [
        visitor,
        5,
        "The team explained the demo clearly and welcomed questions.",
        companies[0],
      ],
      [
        attendees[4],
        4,
        "The walkthrough was helpful. I would love a take-home guide.",
        companies[1],
      ],
    ];
    for (const [i, [user, rating, comment, company]] of reviews.entries()) {
      const review = await insert(Feedback, "review-" + expo.id + "-" + i, {
        user: user.id,
        expo: expo.id,
        feedbackType: company ? "exhibitor" : "expo",
        exhibitor: company?.id,
        rating,
        comment,
        createdAt: ago(28 + i),
      });
      await notify(
        admin.id,
        user.id,
        expo,
        "feedback",
        review,
        "FEEDBACK_SUBMITTED",
        "New Expo feedback",
        "A participant submitted feedback for your Expo.",
        review.createdAt,
        i ? ago(22) : null,
      );
    }
  }

  const { expo } = ongoing[0];
  const exhibitor = exhibitors[0];
  const requests = [
    [
      attendees[0],
      "registration",
      "Finding my registration",
      "Where can I check my Expo registration before I enter?",
      "Open My Registrations and select this Expo to see your registration details.",
    ],
    [
      exhibitor,
      "booth",
      "Power at the display counter",
      "Could someone check the power outlet behind our display?",
      "A member of the venue team is on the way. Please keep the outlet clear.",
    ],
    [
      attendees[3],
      "session",
      "Finding the session room",
      "How do I find the room for my next session?",
    ],
    [
      attendees[0],
      "expo",
      "Step-free access to the hall",
      "Which entrance has step-free access to the exhibition floor?",
      "The main entrance has a ramp beside the registration desk.",
      "Step-free route confirmed with venue staff.",
    ],
    [
      exhibitor,
      "expo",
      "Collecting staff badges",
      "Where can our staff collect their badges?",
      "Please visit the registration desk at the main entrance.",
      "The team collected their badges.",
    ],
  ];
  for (const [
    i,
    [user, category, subject, description, answer, resolutionNote],
  ] of requests.entries()) {
    const createdAt = ago(50 + i * 3);
    const lastReplyAt = answer ? ago(12 + i * 3) : null;
    const ticket = await insert(SupportTicket, "ticket-" + i, {
      ticketNumber: "ES-TKT-" + randomBytes(6).toString("hex").toUpperCase(),
      createdBy: user.id,
      expo: expo.id,
      category,
      subject,
      description,
      createdAt,
      priority: category === "booth" ? "high" : "medium",
      status: resolutionNote ? "resolved" : answer ? "in_progress" : "open",
      assignedTo: answer ? admin.id : null,
      lastReplyAt,
      resolutionNote,
      resolvedAt: resolutionNote ? ago(10) : null,
      resolvedBy: resolutionNote ? admin.id : null,
    });
    await notify(
      admin.id,
      user.id,
      expo,
      "supportTicket",
      ticket,
      "SUPPORT_TICKET_CREATED",
      "New support ticket",
      "A support request is available in your authorized queue.",
      createdAt,
      answer ? ago(30) : null,
    );
    if (answer) {
      await insert(SupportReply, "reply-" + i, {
        ticket: ticket.id,
        sender: admin.id,
        senderRole: admin.role,
        message: answer,
        createdAt: lastReplyAt,
      });
      await notify(
        user.id,
        admin.id,
        expo,
        "supportTicket",
        ticket,
        "SUPPORT_REPLY_RECEIVED",
        "New support reply",
        "A participant replied to a support ticket.",
        lastReplyAt,
        resolutionNote ? ago(8) : null,
      );
    }
  }
}

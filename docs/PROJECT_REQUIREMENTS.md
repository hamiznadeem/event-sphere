# EventSphere requirements analysis

The [final traceability matrix](FINAL_REQUIREMENTS_TRACEABILITY.md) maps each original Aptech requirement to the finished application, its permission boundary, verified evidence and any contract or external limitation. The planning analysis below retains the original requirement identifiers. See the [final acceptance report](FINAL_PROJECT_ACCEPTANCE_REPORT.md) for the acceptance decision.


The Aptech project brief is the source of product and submission requirements. The project owner's foundation brief specifies the approved stack, development order, architecture, coding standards, and project exclusions. The IDs below identify requirements throughout the design documents.

## Business and education objectives

- Replace manual expo and session registration with a shared online workflow.
- Give organizers a single place to manage expo information, booths, exhibitors, schedules, and performance.
- Help exhibitors reserve space and coordinate with organizers and peers.
- Give attendees timely schedules, exhibitor information, floor plans, and contact options.
- Apply MERN training in a phased eProject and submit complete documentation and source code to the eProjects Team.

## Roles in the Aptech brief

| Role | Main responsibility |
| --- | --- |
| Admin / Organizer | Manage expo events, applicant decisions, booth allocation, schedules, and reporting. |
| Exhibitor | Maintain a company profile, apply to expos, reserve and manage booths, and communicate. |
| Attendee | Discover events, register for expos and sessions or workshops, bookmark sessions, and contact exhibitors. |

## Functional requirements from Aptech

The following capabilities are baseline scope. The source's explicit alternative channels are listed below the table.

| ID | Requirement | Delivery module |
| --- | --- | --- |
| FR-01 | Provide secure registration and login for each role, role differentiation, and forgot/reset password. | 03 |
| FR-02 | Organizers create, edit, and delete expo events, including title, dates, location, description, and theme. | 05 |
| FR-03 | Organizers view exhibitor registrations and applications and approve or reject them. Exhibitors apply with company details, products/services, and required documents, and update their profile, logo, description, and contact details. | 06 |
| FR-04 | Organizers allocate spaces on a floor plan, assign booths and manage details. Exhibitors view availability, select and reserve space, and manage showcased products/services and staff information. | 07 |
| FR-05 | Organizers manage schedule time slots, sessions, speakers, topics, locations, and updates. | 08 |
| FR-06 | Attendees access expo details, schedules, workshops, exhibitor lists, and floor plans, and register for events, sessions, or workshops. | 05–10 |
| FR-07 | Attendees search/filter exhibitors by category, products, or keyword and view profiles and booth locations. | 06–07 |
| FR-08 | Attendees initiate exhibitor inquiries or appointment requests by chat/email. Exhibitors contact organizers for support and collaborate with neighboring exhibitors via messaging or contact information exchange. | 11 |
| FR-09 | Attendees browse schedules, bookmark or register for sessions, and receive reminders for bookmarked sessions. | 08, 10, 12 |
| FR-10 | Provide real-time changes to schedules, booth allocations, and event details. | 12 |
| FR-11 | Generate attendee-engagement, booth-traffic, and session-popularity reports and display live expo performance analytics. | 13 and frontend integration |
| FR-12 | Enable users to send suggestions and report issues. Provide private participant ratings and tracked support conversations. | 14 |

The brief includes organizer account creation. EventSphere implements that through trusted operator provisioning. Exhibitors and attendees register through the public API. Module 04's shared account profiles support all three roles. Expo-specific participation, company logos and private application documents are implemented under FR-03.

## Optional features and alternative channels

The source labels no functional feature as optional. FR-08 offers alternative communication channels. The proposed baseline uses chat for participant communication and handles appointment inquiries in conversation. Contact exchange can occur by mutual choice. A public email address, separate email inquiry workflow, and formal appointment booking remain open product choices. See Q-08.

The project owner excludes payment gateways, paid ticket booking, SaaS multi-tenancy, subscriptions, AI chat or recommendations, native mobile applications, and advanced drag-and-drop floor-plan editing unless explicitly requested.

## Nonfunctional and submission requirements from Aptech

| ID | Requirement | Planned acceptance evidence |
| --- | --- | --- |
| NFR-01 | Most interactions respond within 1–2 seconds. Handle growing data and hundreds of concurrent users and support horizontal scaling. | Load test agreed scenarios and document scenario mix, percentiles, and scaling behavior. |
| NFR-02 | Protect sensitive data at rest and in transit, including personal information. Use secure authentication and limit access to permitted personal and public data. The source describes password protection as encryption. | HTTPS and storage protection checks, bcrypt password hashing, safe responses, and an authorization test matrix. |
| NFR-03 | Handle personal information in line with applicable privacy requirements, including GDPR where applicable. Give users informed consent and control over data sharing and processing. | Record approved notices, data choices, and handling procedures. Obtain owner review before any compliance claim. |
| NFR-04 | Aim for at least 99% uptime, announce scheduled maintenance in advance, and run regular automated backups. | Monitor actual uptime over an agreed window, document notification procedure, and demonstrate restore from a scheduled backup. |
| NFR-05 | Provide intuitive, consistent, responsive navigation and accessibility aligned with standards such as WCAG. | Keyboard and screen reader checks, forms, charts and map alternatives, and a responsive layout review. |
| NFR-06 | Support Chrome, Firefox, Safari, and Edge and varied mobile screen sizes. | Browser and device matrix with actual results. |
| NFR-07 | Monitor performance, errors, and user activity for troubleshooting and analysis. | Exercise monitoring and redacted application logs. |
| NFR-08 | Maintain unit, integration, and end-to-end tests and conduct recurring security assessments, including penetration testing. | Record automated and guided defensive checks. Confirm the assessment arrangement with the course owner. |
| NFR-09 | Provide user guides, FAQs, tutorials, developer documentation, a complete working video, and source code with the submission. | Review submission package and full application walkthrough. |

The hardware/software section describes a legacy Windows baseline and lists the MERN components. Confirm any submission-machine compatibility requirements with the course owner before fixing runtime versions or hosting.

## Open requirements and provisional decisions

| ID | Question | Proposed basis for planning | Resolve before |
| --- | --- | --- | --- |
| Q-01 | How do organizers obtain accounts, and can organizers collaborate across events? | Module 03 uses trusted admin provisioning. For Module 05, the owner confirmed that admins can read all expos and each creator controls changes to their own expos. | Confirmed for Module 05 |
| Q-02 | Which event content is public, and what is the deletion policy? | Module 05 exposes upcoming and ongoing published expos. The creator can delete a current draft. Completed and cancelled records are retained. Later modules must add checks for linked records and their public views. | Confirmed for Module 05 |
| Q-03 | Which exhibitor documents, formats, limits, categories, application deadlines and reapplication rules are required? | The owner confirmed at least one private supporting upload of any accepted category, PDF/JPEG/PNG, one application per expo and exhibitor, and no resubmission. The expo's registration deadline applies. Safe admin reads are shared. Decisions and attached-file downloads are limited to the expo creator. | Confirmed for Module 06 |
| Q-04 | How are booth preferences, multiple booths, release and adjacency handled? | The owner chose one active request per exhibitor per expo, admin review of self-service requests, manual allocation, and separate history. Module 11 implements adjacent-booth communication. Profile-wide company catalogs and staff are implemented, while booth-specific showcase controls remain a separate product decision. | Reservation rule confirmed in Module 07 |
| Q-05 | Are speakers reusable profiles, are room conflicts disallowed, and do sessions have capacities? | Owner confirmed reusable Speaker records, room overlap checks within an expo, cross-expo speaker overlap checks, and a required session capacity. Capacity enforcement belongs to session registration in Module 10. | Resolved for Module 08 |
| Q-06 | Can attendees withdraw, when does registration close, and how should existing session activity respond? | The owner confirmed attendee registration closes at the expo start unless an earlier deadline applies. Attendees may cancel their own registration before start. Re-registration creates a new record and preserves every past cancellation. Cancelling an Expo registration also cancels its active Session bookings in the same transaction. | Resolved for Modules 09–10 |
| Q-07 | Which analytics events, definitions and privacy choices are acceptable, especially for physical booth traffic? | The owner approved opt-in digital booth views for registered attendees, deduped by attendee, booth and UTC day. Retention is 90 days and withdrawal deletes the user's captured records. Engagement uses registered booking, saved Session, conversation initiation and retained view counts. Physical attendance and traffic are unmeasured. | Resolved for Module 13 |
| Q-08 | Are formal appointments, email inquiries, message moderation or exhibitor contact exchange required? | Module 11 implements Expo-scoped authenticated one-to-one chat. The owner confirmed organizer chat for pending and approved exhibitors. Rejected or withdrawn applicants retain read-only history. Booth neighbors share a positive-length edge on the same floor. Contact data stays private. | Resolved for Module 11 chat |
| Q-09 | What reminder lead time, delivery channels and notice preferences apply? | Module 12 stores in-app notices and delivers live hints through Socket.IO. Registered Expo reminders default to 24 hours. Registered and bookmarked Session reminders default to one hour, confirmed by the owner for bookmarks. Bookmarks are opt-in. Registered reminders and chat alerts start enabled. Email is used for password reset. | Resolved for Module 12 |
| Q-10 | Who handles feedback, is anonymous feedback needed, and is a response SLA required? | Use signed-in participant ratings and private tickets. Expo creators moderate ratings and manage Expo tickets. Admins share general tickets. Track replies, status and resolution. Anonymous posts and an SLA are outside Module 14. | 14 |
| Q-11 | Which hosting, retention, consent, backup, encryption, audit and accessibility requirements apply? | Confirm data ownership, sharing policy and hosting controls. Plan TLS, encrypted storage and backups, retention rules, and WCAG 2.2 AA as a verification target subject to approval. | 2.1 for runtime, before affected data workflows, Module 15 backend review and deployment acceptance |
| Q-12 | Which load mix, uptime window, assessment scope, and submission format apply? | Plan for 200 concurrent users, a two-second p95 for common operations, a 30-day uptime window, and a local or staging demonstration. Confirm grading expectations and assessment ownership. | 14.2 and 16.1 |

Provisional decisions are used consistently across this planning set. Record approved changes before the relevant phase is implemented.

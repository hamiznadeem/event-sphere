# EventSphere user manual

| I want to… | Start here |
| --- | --- |
| Find an event or sign up | [Public visitor](#public-visitor) |
| Publish an Expo, approve a booth or admit a visitor | [Administrator](#administrator) |
| Apply for a booth and track the decision | [Exhibitor](#exhibitor) |
| Register, save a session or download a pass | [Attendee](#attendee) |
| Reset a password or ask for help | [Account and support](#account-and-support) |

The [screenshot index](FINAL_SCREENSHOT_INDEX.md) shows the screens captured during local acceptance. Some controls have since moved. Open the navigation menu to see the names beside the icons.

Use a disposable local instance for walkthroughs. Enter synthetic details and upload sample documents that contain no personal information. See the [installation instructions](../README.md).

## Public visitor

1. Open the home page and choose **Explore Expos**. Search or filter, then open a published Expo.
2. Use the Expo’s exhibitor directory, floor plan and schedule to plan your visit. The floor plan includes a booth list for keyboard access.
3. Choose **Register** to create an attendee or exhibitor account. Sign in separately with the credentials you entered.

**Full** means there are no places left. **Ended** means the Expo has finished. Find previous events in **Past Expos** on the home page. Registration can close before the Expo starts, even when space remains.

## Administrator

1. Sign in with an administrator account provisioned through the local seed script. Dashboard metrics distinguish platform totals and Expos owned by your account.
2. Create a future Expo, configure registration, create or publish the floor plan, and manage booths, speakers and sessions. Publish the Expo so visitors can find it.
3. Open the applications and reservation queues for your Expo. Review the submitted records before approving or rejecting them.
4. Use registrations and analytics to review activity. Use the feedback queue for moderation and support for ticket replies.

### Review a company and its booth

1. Open **Pending applications** on the dashboard and select **Details**. Check the Expo, company, requested booth and supporting documents. Preview the documents before deciding.
2. Choose **Approve & allocate** for a combined request or **Approve** for a company-only application. To decline, select the rejection action and explain what needs attention.
3. Confirm the decision once. If the requested booth has become unavailable, refresh the application and check the floor plan before continuing.
4. Verify the decision in the Expo's applications list. For combined approval, also verify the assigned booth.

### Check in an attendee

1. As the Expo creator, select **Scan QR** on the admin dashboard. Alternatively, open the Expo schedule, select the attendees tab and choose **Check in attendee**.
2. Allow camera access on localhost or HTTPS. You can also select a QR image or enter the complete registration number.
3. Compare the displayed name and Expo with the visitor's pass. Select **Confirm check-in** only after the details match.
4. Filter the attendee list by **Checked in** or **Not checked in**. Admission is available during the Expo. A used or cancelled pass cannot admit another visitor.

### Manage accounts

Open user management from the dashboard. Choose the administrator, exhibitor or attendee list. Review the email and account status before confirming an activation or deactivation. Use **Add admin** to create a new administrator. Public registration offers only attendee and exhibitor accounts.

## Exhibitor

1. Open **Company profile** and record public company information. Add products and staff. Upload a permitted logo and a separate supporting business document.
2. Open **Applications**, choose an upcoming Expo, select a floor and an available booth, then choose **Continue to application**. Enter your purpose and submit once. If no booth is available, you can apply without one.
3. Open **Participation progress** on the dashboard to track the organizer decision and allocation for each Expo. The Expo creator can choose **Approve & allocate** or **Reject both**. For an approved application without a booth, choose **Select booth** to request one separately.
4. Open **Messages** for eligible organizer, neighboring exhibitor or attendee communication. Use **Notifications** to see decisions and **Support** for help.

**Example walkthrough.** Select your country before the city. The business phone prefix follows the selected country. Enter the remaining number and save the profile. Under **Documents**, preview the uploaded file. Then open **Find Expos**, choose an Expo and select an available booth on a published floor. Review the company, document list and booth number before choosing **Submit application**.

| What you see | What to do |
| --- | --- |
| Pending | Open **My applications** to track the request. The selected booth is still subject to approval. |
| Approved with an allocation | Check the floor and booth number in **My booths**. |
| Approved without an allocation | Use **Select booth** if available and follow the separate reservation decision. |
| Rejected | Read the organizer's reason before making changes. Contact support if you need clarification. |

## Attendee

1. Find a published Expo and register while registration is open. Open an eligible session and register where capacity and timing permit.
2. Save Expos and sessions with bookmarks. Find your registrations and personal schedule in the workspace.
3. Open an eligible exhibitor conversation, and review notifications through the header or inbox.
4. Use **Account → Privacy** to control optional booth analytics. With consent enabled and an active Expo registration, selecting an eligible booth can create a digital view. You can withdraw consent at any time.
5. Submit feedback when eligible, or open a support ticket and follow replies. A cancellation can affect associated session participation, so review the confirmation.

### Get your entry pass

1. Open an upcoming Expo and choose **Register for Expo**. Check the account name and email. Enter your phone number and visit purpose. Company or university and profession are optional.
2. Review the terms and privacy policy, accept them and choose **Confirm registration**. Wait for confirmation. Saving an Expo as a bookmark does not reserve a place.
3. Open **My registrations → View entry pass → Download PDF**. Save the file on your phone before travelling. If the confirmation email arrives, the inline QR and attached PDF are also usable at the entrance.
4. Show the QR at the correct Expo. Keep it private. If email delivery is delayed, check **My registrations** before trying again.

### Plan your sessions

Open the Expo schedule and choose a session. Check the time and remaining capacity. Register if eligible, then verify the session in your personal schedule. A bookmark saves a session for later. To leave a session, review the cancellation prompt carefully before confirming.

## Account and support

- **Account settings** — Select your name or avatar, open **Account**, edit your profile and save. Review notification preferences there. Use **Sign out** on a shared computer.
- **Forgotten password** — From **Sign in**, choose **Forgot password**, enter your registered email and open the newest reset link. Enter and confirm a new password, then sign in again. Keep the reset link private.
- **Messages** — Open the message icon, select an eligible conversation and send a message. Use the bell to review decisions and reminders.
- **Contact us** — Sign in as an attendee or exhibitor. Open **Contact**, select a category, enter a subject and describe the issue. Choose **Create ticket** and follow replies under **Support**. Include the Expo name and what happened. Leave out passwords, reset links and QR codes.

## Common questions

- **Why do I see a restriction?** The server checks the signed-in role, resource ownership and current eligibility. Use the role and Expo owner appropriate to the action.
- **Why does a new account need sign-in?** Registration creates the account. Login starts the cookie-backed session.
- **Why is the reset message generic?** The same confirmation avoids disclosing whether an account exists. A real email needs working SMTP.
- **Why can’t I book a booth immediately?** The Expo owner confirms the requested booth when approving the application. A pending selection does not hold the booth.
- **Why did an analytics number change?** Views track eligible intentional online booth selections. Daily deduplication and consent withdrawal can affect the total.

## Prepare for the viva

Trace one flow from a React form through its service, Express middleware, controller and MongoDB model. Explain why the role guard helps navigation and the server permission check protects the operation. Use application and booth decisions to explain transactions. Use a notification and REST refresh to explain how the socket layer complements the API. Be ready to distinguish locally measured performance, digital analytics and external verification. [Technical handover](FINAL_PROJECT_CONTEXT.md)


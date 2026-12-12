# Complete Frontend Prompt

Copy and paste this prompt into your coding assistant:

```text
Act as a senior frontend engineer working in the existing Freelancer Management Platform repository. Build, polish, and verify the COMPLETE frontend that already exists here—not only the dashboard. Include every existing screen, route, button, form, dialog, filter, and user workflow listed below, especially Add/Edit Service. Do not create a separate demo app or replace the current stack.

## 1. Inspect before changing anything
- Read `src/App.jsx`, every page module under `src/pages/`, `src/components/DashboardLayout.jsx`, shared UI components, `src/context/AppContext.jsx`, `src/context/api.js`, and the CSS files.
- Treat the current routes and working features as the source of truth. Keep every existing route and feature. Do not omit a page or action just because it is not on the dashboard.
- Reuse existing components, styles, context actions, API helpers, and project conventions. Make focused changes and keep all current API/backend integrations working.

## 2. Product and visual design
This is a Freelancer Management Platform with two account roles:
- Business / freelancer: publish and manage services, maintain a business profile, showcase projects, and answer customer enquiries.
- Customer / client: discover services and businesses, save services, maintain a customer profile, and message freelancers.

Keep the current brand and visual system: purple/indigo palette, DM Sans and Manrope typography, clear hierarchy, generous spacing, readable contrast, restrained shadows, rounded cards, and consistent icons. Make all screens work at 320px mobile width, tablet, and desktop. Use responsive navigation and avoid horizontal overflow. Preserve accessible labels, semantic HTML, keyboard focus, contrast, and `prefers-reduced-motion`. Do not rebrand the product or add unrelated colors.

## 3. Preserve and implement every existing route

### Public and account setup
- `/`: existing entry/intro behavior and correct redirect based on the signed-in user's role and onboarding status.
- `/landing`: public marketing page, platform explanation, real featured services/businesses, service search, and clear get-started/sign-in actions.
- `/login`: email/password sign-in and name/email/password account creation with visible loading and actionable failure states.
- `/select-role`: choose Business or Customer and save the selected role.
- `/onboarding`: role-specific profile setup, validation, save, and continue to the correct workspace.
- `/profile/:id`: public profile view with a working back link and correct profile not-found state.

### Business workspace
- `/business/dashboard`: account-backed service/project/message metrics, engagement overview, category chart, recent enquiries, quick actions, and recent activity. Use real account data; never hardcode a greeting name, date, analytics, or activity.
- `/business/profile`: view and edit full name, business name, category, location, about, skills, technologies, and website; display saved projects and active services; link to all projects.
- `/business/projects`: show the business's portfolio and its empty state. Add a project using title, category, project type, description, technologies, role, image URL, live URL, and GitHub URL. Validate and save to the backend.
- `/business/services`: show the business's services; filter All, Active, Draft, and Unpublished; show counts; allow Add, Edit, Publish/Unpublish, and confirmed Delete actions.
- `/business/services/add`: complete Add Service form with title, category, description, cover image URL and preview, included items, technologies, customer requirements, starting price, delivery time, Save as draft, and Publish service.
- `/business/services/edit/:id`: load the selected owned service into the same form, save edits, preserve validation, and handle missing/not-owned services.

### Customer workspace
- `/customer/dashboard`: customer shortcuts to Explore Services, Find Businesses, My Profile, Messages, and Notifications; show only truthful account-backed information.
- `/customer/explore`: real services with text search, category, technology, maximum budget, delivery time, and location filters; recommended/newest, price low-to-high, price high-to-low, and popularity sorting; clear filters and no-results states.
- `/customer/services/:id`: service image/category, description, included items, technologies, requirements, price, delivery estimate, service/business details, view count, Save/Unsave, and Message Business actions.
- `/customer/businesses`: searchable business directory with real profile details, skills, location, and a working View Profile action.
- `/customer/profile`: view and edit name, location, interests, preferred technologies, and about; show the customer's saved services and allow opening them.

### Shared authenticated workspace
- `DashboardLayout`: role-specific sidebar links, responsive open/close menu, global customer service search, unread notification badge, profile shortcut, sign-out, and persisted light/dark theme toggle.
- `/messages`: searchable conversation list, selected conversation, stored message history, unread/read state, message sending, live Socket.IO incoming messages and online presence, mobile chat navigation, and honest empty/error states. Avoid duplicate messages. Attachment UI must not imply uploads; only existing HTTP(S) links are supported.
- `/notifications`: show real notifications, mark one read, mark all read, clear all with confirmation, and show an empty state.
- `/help`: expandable FAQs and a support request form that saves to the backend, reports errors, and confirms success.
- `/settings`: account details (email used for sign-in), editable profile name, notification preferences, profile visibility, and appearance settings; persist settings.
- Unknown routes: preserve a useful not-found page and a working route back home.

## 4. Data, behavior, and error handling
- Keep email/password authentication, securely hashed passwords, JWT authentication, protected routes, MongoDB-backed API calls, and Socket.IO working. Never expose secrets or add credentials to frontend code.
- Use the existing AppContext methods and API routes. Respect Business/Customer authorization and load account data only after authentication.
- Every user-entered or user-changed app data item must follow a complete round trip: frontend form/action → authenticated API request → backend validation and database persistence → API response → frontend state/UI. Do not treat component state as saved data.
- Apply this round trip to every applicable form and action, including onboarding, Business and Customer profiles, projects, services (create/edit/draft/publish/unpublish/delete), saved services, conversations/messages, notifications, support tickets, and settings.
- After a successful save, display the backend's returned record in the relevant list/detail/profile/dashboard. When a screen is reopened or the page is refreshed, fetch the saved record from the backend and show the same data. Update related counts and views from backend results; do not rely on a hard refresh or fabricated local fallback.
- Use the appropriate GET/POST/PUT/PATCH/DELETE API operation for each feature. If a required API operation is missing, implement it consistently in the backend and connect the frontend to it; do not leave a form as UI-only.
- Add end-to-end verification for representative create → read/refetch → update → delete flows, including confirming a saved item remains visible after reload and a deleted item no longer appears. For messages, verify persisted history and delivery to the other authorized conversation member.
- Backend data is the source of truth. Do not use mock users, fake metrics, fabricated activity, demo conversations, or localStorage as a substitute for server records. Local storage may hold only the existing session token and appearance preference.
- After create/update/delete/read actions, update the UI only from successful responses. Do not silently hide errors or show success when a request fails.
- Every data-driven screen must handle loading, empty, error/retry, and success states. Forms must validate input, prevent duplicate submissions, preserve user input on failure, and provide clear feedback.
- Use safe rendering for user-provided text and validate external URLs. Do not claim unsupported behavior such as file upload, payments, or reviews.

## 5. Finish and report
- Verify every route above and test its key interactions, including Add Service, Save Draft, Edit, Publish/Unpublish, Delete, project creation, profile updates, discovery filters, saved services, message send/receive, notifications, support, settings, and sign-out.
- Run the existing lint and production build. Fix regressions introduced by your work.
- If browser testing is available, check mobile and desktop layouts and confirm key pages load.
- In your final response, list what changed, the verification results, any warnings, and any external configuration blockers. Never claim a flow passed unless it was actually verified.
```

# Cougar Tech Repair: Work Order App — PLAN

## Problem

The Cougar Tech repair desk tracks every repair on a handwritten form pinned to a four-lane board. Contact info is illegible, forms fall off the board, shift handoffs depend on reading someone else's handwriting, and nobody tracks when a customer was last called, so laptops sit for days in silence. Apple jobs pile up behind the one Apple-certified tech with no visible queue. The app replaces the form and the board: structured intake, a shared four-lane board, a timestamped per-tech log, and a follow-up timer that turns a card red before the shop's 48-hour contact rule is broken. The shop's real goal is drop-off to pickup in about 48 hours, so the clock starts at intake and keeps nagging until the laptop leaves the building.

## Stack & persistence

| Choice | Why |
|---|---|
| Expo SDK 58 + React Native + TypeScript + Expo Router | Fastest stack for us; runs in the iOS Simulator and Expo Go; an Expo share link earns the Shipped bonus. iPhone is the target. |
| Supabase Postgres, project `cougar-tech-repair` (us-west-1) | Real database that survives restart and shows the same board on every device, so the front desk can answer "where's my laptop?" Created, migrated and seeded with the Supabase CLI during planning, so the 45 build minutes are features only. |
| Supabase Realtime (Bonus) | One channel; board refetches on any change. Two simulators show a move live. |
| Who-am-I: Sign in with a technician email (demo mode, see Sign-in), stored on device; header avatar opens Appearance and End shift | Supabase Auth is Tier 3 Bonus. `technicians.user_id` is nullable so Auth layers on later. |
| Web target (Expo web) | Checked last, first thing cut. Earns nothing alone (rules accept web only inside a native WebView). |

## Data model

```
technicians
  id                   uuid pk
  name                 text            -- Alex, Sam, Morgan
  is_apple_certified   bool
  user_id              uuid null       -- reserved for Auth (Bonus)

work_orders
  id                   uuid pk
  customer_name        text  required
  phone                text  null      -- check: phone or email present
  email                text  null
  device_type          enum(laptop, desktop, phone, tablet, other) default laptop
  device_make          text  required  -- canonical name from device_makes
  device_model         text  required
  serial_number        text  null      -- optional; brief lists missing serials as a pain point
  problem              text  required
  under_warranty       bool  null      -- null = unverified (E23)
  lane                 enum(ready, in_progress, contact_owner, complete) default ready
  assigned_tech_id     uuid null -> technicians
  apple_escalated      bool default false
  escalated_from_tech_id uuid null -> technicians   -- who to hand back to
  last_contacted_at    timestamptz     -- set to created_at at intake
  completed_at         timestamptz null -- set on entering Complete, cleared on leaving
  picked_up_at         timestamptz null -- Bonus: customer collected it
  archived_at          timestamptz null -- R4 soft delete
  created_by           uuid null -> technicians  -- intake tech; trigger writes the check-in entry
  created_at, updated_at timestamptz

device_makes
  name                 text pk         -- unique on lower(name); new makes added at intake
  created_at           timestamptz

log_entries
  id                   uuid pk
  work_order_id        uuid -> work_orders (on delete cascade)
  technician_id        uuid null -> technicians   -- null = front desk/system
  kind                 enum(note, contact, system, customer_update) default note
  note                 text
  created_at           timestamptz
```

- A work order has many log entries. A technician authors many log entries and is assigned many work orders.
- Diagnosis is a `note` log entry, not a field.
- Board shows `archived_at is null and picked_up_at is null`.

## Screens & user flows

Mockups: [Cougar Tech Repair: main screens](https://claude.ai/artifact/Ezq4ygTJTfP3bupdA7Cvhp)

Three bottom tabs (Board, Follow-ups, History), shown on every screen after Sign in except the intake form. Order detail is pushed inside the Board tab and keeps the tab bar. New order and Edit open as a full-screen modal form with Cancel and Save, which hides the tab bar (iOS convention). Each screen has a standard header only (Board: logo, title, avatar). The app has no demo UI; captions are added to the video afterward.

1. **Board** (R2, R3 move, R6 colors): tech picker pill ("acting as"), 4-segment lane control with counts, cards show customer, device, problem, warranty chip, assignee chip, follow-up chip. Swipe a card right/left to move it one lane. "New order" button.
2. **New work order** (R1): name, phone, email, make, model, serial (optional), problem, warranty toggle. Saves into Ready.
3. **Order detail** (R3 edit, R4, R5, R6, handoff): summary card with contact chip; dark "Last left off" card with the newest note; Record contact, Take over, Escalate to Morgan / Hand back; log list; note composer labeled with the acting tech. Edit reuses the intake form; Archive lives in Edit.
4. **Follow-ups** (Bonus): open orders sorted by time since last contact; All / Apple (Morgan) toggle is Morgan's queue; "Ready for pickup" group for Complete orders.
5. **Sign in** (Bonus): launch screen with the Cougar Tech Repair wordmark; type a technician email to start a shift (originally "tap your name"; see Deviations). The header pill opens Appearance and End shift.
6. **Search** (Bonus): search field on the Board filters cards across all lanes by customer name, phone or device.
7. **History** (Bonus): third tab; picked-up orders (with drop-off to pickup time against the 48h goal) and archived orders with Restore.

Brand: logo navy (~#002E5D) is the primary/accent color; logo green stays in the wordmark only, so it never reads as a timer state. Wordmark on Sign in (full width) and small above the Board title.

Journey: intake (Ready, clock starts) → swipe to In Progress (auto-assigns) + diagnostic note → shift change: Sam takes over, adds note → escalate to Morgan, Morgan hands back → swipe to Contact Owner → Record contact (timer resets) → swipe to Complete (confetti) → Mark picked up.

## Authorization & copy

- The UI shows only the actions the signed-in tech may take. Nothing is shown disabled, and nothing explains itself.
  - Assignee sees: swipe to move, Escalate to Morgan (if not already escalated), Record contact, Edit, Archive.
  - Non-assignee sees: Take over, add note, Record contact. Their swipe on that card does nothing (rubber-band pull, error haptic).
  - Morgan on an escalated order sees: Hand back.
- There is no in-app user switcher. The header avatar opens one action, End shift, which returns to Sign in. The demo changes tech that way.
- No helper or instructional text on screens: no swipe hints, no sort explanations, no "phone or email required" until a save fails validation.

### Sign-in

Shift start becomes an email sign-in. Only demo mode exists in code; link mode would be switched on by an `EXPO_PUBLIC_AUTH_MODE` setting when it is built.

| Mode | Behavior |
|---|---|
| `demo` (default, built) | The tech types an email and taps Sign in. The app matches it to `technicians.email` and signs that tech in. No email is sent |
| `link` (production, not built) | Supabase `signInWithOtp` with `shouldCreateUser: false` emails a sign-in link. The link opens the app (`cougartech://auth`), which sets the session and matches the auth user to a technician by email. RLS then moves from `demo_all` to rules keyed on `auth.uid()`. Apple and Google sign-in come later |

Seed emails: `alex@cougartech.example`, `sam@cougartech.example`, `morgan@cougartech.example`.

## Motion & feel

Reanimated + react-native-gesture-handler + expo-haptics. Motion goes where tension and payoff are: the swipe and the finish.

| Moment | Animation | Tier | Min |
|---|---|---|---|
| Swipe a card | Card follows the finger and tilts slightly; the target lane tab glows once past the threshold, with a haptic tick; on release the card flies off and that lane's count bumps. Below the threshold it springs back. A locked card (not yours) resists with a rubber-band pull and an error haptic. | In (part of swipe) | +2 |
| Take over | Assignee avatar flips from Alex to Sam | Bonus | +1 |
| Escalate | Apple badge stamps onto the card with a spring | Bonus | +1 |
| Enter Complete | Confetti in logo navy and green + success haptic | Bonus | 4 |
| Reduce Motion on | `useReducedMotion`: tilt, flip, stamp and confetti become fades; haptics stay | Bonus | 1 |

## Accessibility

Applies to every screen. The theme file owns all colors, so both modes come from one place.

| Setting | Behavior | Tier | Min |
|---|---|---|---|
| Dark mode | `useColorScheme` picks a light or dark palette from the theme. `app.json` `userInterfaceStyle` becomes `automatic`. Logo navy text becomes white on dark; lane, timer and warranty chips keep their hue with dark-safe tints. Status bar follows the mode | Bonus | 20 |
| Appearance choice | The account menu (header avatar) gains Appearance. It opens System, Light, Dark, with the current one checked. The choice is saved on the device (AsyncStorage) and applied at launch with `Appearance.setColorScheme`. System is the default | Bonus | 10 |
| Dynamic Type | Text scales with the iPhone text size setting, capped with `maxFontSizeMultiplier` (1.4 all text, 1.3 chips and lane tabs) so lane tabs and chips stay on screen. Rows grow in height instead of truncating; chip rows wrap | Bonus | 15 |
| VoiceOver | Labels and roles on buttons, lane tabs, cards and chips (built) | In | 0 |
| Reduce Motion | See E12 (built) | In | 0 |

## Lane & timer rules

**Moving cards**
- Swipe a card on the board to move it one lane left or right.
- Only the assigned tech can move a card. Anyone can move an unassigned card.
- Moving an unassigned card into In Progress assigns it to the mover. Assignee can be changed by hand on the detail screen.
- A non-assignee taps **Take over** to reassign the order to themselves; this logs "Sam took over from Alex". Then they can move it.
- Every move writes a `system` log entry ("Alex moved to In Progress").
- Entering Complete sets `completed_at`; leaving Complete clears it.
- Entering Complete requires confirming the customer was told it's ready; that confirmation is a recorded contact (E16).

**Follow-up timer**
- Clock starts at intake: `last_contacted_at = created_at` (the customer was just at the desk).
- Only a confirmed contact resets it: Record contact marked **Reached**, or a Text/Email the tech confirms was sent (E15). Unanswered calls log an attempt only. Notes and lane moves do not reset it.
- Colors from time since `last_contacted_at`: green under 24h, amber 24h to under 48h, red at 48h or more.
- In Complete the contact chip is replaced by a neutral "2d since done" chip, and the order leaves the overdue list.
- Uncollected Complete orders get a pickup reminder every 24h until `picked_up_at` is set (chip now; local push is Bonus).

**Apple escalation**
- Only the assignee can escalate (same lock as moving). A non-assignee takes over first.
- Escalate sets `apple_escalated`, saves the current assignee in `escalated_from_tech_id`, assigns Morgan, logs it.
- Morgan's **Hand back** clears the flag, reassigns to `escalated_from_tech_id`, logs it.
- While escalated, no one gets **Take over**. The tech who escalated can **Cancel escalation**, with the same effect as a hand-back (E17).

## Decisions & edge cases

| # | Question | Decision |
|---|---|---|
| 1 | Stack | Expo + TS; web checked last |
| 2 | Storage | Supabase; Realtime as Bonus |
| 3 | Log storage | Separate `log_entries` table, so concurrent appends don't overwrite each other |
| 4 | Delete | Soft archive (`archived_at`); log survives, recoverable |
| 5 | Contact recording | Log entry (`kind=contact`) + `last_contacted_at`, so the call history records who and when |
| 6 | Identity | Tech picker; Auth deferred to Bonus |
| 7 | Move permissions | Gated to the assignee; anyone may move unassigned cards |
| 8 | Auto-assign | Moving to In Progress assigns the mover if unassigned; reassignable |
| 9 | Lane moves logged | Yes, as `system` entries, so the log tells the full story |
| 10 | Apple queue | A filter on Follow-ups, not a separate screen |
| E1 | Shift change: Alex went home, Sam can't move Alex's order | **Take over** button reassigns to Sam and logs the handoff |
| E2 | Timer once Complete | Stops; shows time since done; 24h pickup reminders until Picked Up |
| E3 | When the clock starts | At intake, so drop-off to pickup targets 48h |
| E4 | Customer collects the laptop, but the brief has only 4 lanes | `picked_up_at` field + "Mark picked up" button, not a 5th lane |
| E5 | Apple part is done, Morgan shouldn't own the rest | **Hand back** returns it to the tech who escalated |
| E6 | Card moved out of Complete (customer says it's still broken) | Allowed; `completed_at` clears and the contact timer applies again |
| E7 | Intake with neither phone nor email | Blocked: at least one required (database check + form validation) |
| E8 | Message sent from the app | Counts as a contact and resets the timer (Bonus feature) |
| E9 | Who can escalate to Morgan | Only the assignee, matching the move lock; others Take over first |
| E10 | Role lock vs. demo script: after escalation Morgan owns Jane's order, so Sam can't move it in step 7 | Demo script fixes the actor per step: Morgan hands back to Sam before step 7 |
| E13 | Does an automatic status update count as customer contact? | No. Only two-way contact (Record contact, or a text/email the tech sends) resets the 48h timer |
| E14 | Which changes notify the customer? | Lane changes only, naming the current assignee. Reassignments, escalations and notes stay internal |
| 11 | Demo captions | Burned into the video afterward, not an in-app banner, so the app has no demo-only UI. Deviates from the brief's suggested "seed + caption banner" first step on purpose |
| E12 | User has iPhone Reduce Motion on | Motion swaps to fades; haptics stay |
| E11 | Serial number missing at intake | Required. An **Unreadable** chip under the field records "Unreadable" for a dead device or worn label, so a missing serial is a recorded fact, not a blank (changed on exam day, see Deviations) |
| E15 | A call goes unanswered, or a text/email draft is canceled | Record contact asks **Reached** or **No answer**. No answer logs an attempt and leaves the timer alone. Text and Email open the composer, then ask "Sent?"; only **Sent** logs contact and resets the timer |
| E16 | Repair finished before the customer is told | Moving to Complete asks "Has {first name} been told it's ready?". **Yes** records the contact, then completes. **Not yet** cancels the move. The 48h contact rule and the drop-off-to-pickup time stay separate measures |
| E17 | Another tech tries to take over while Morgan owns an escalated repair | No **Take over** on an escalated order. Morgan hands back; the tech who escalated may **Cancel escalation**, which clears the flag and returns the order to them |
| E18 | Tech swipes toward Complete, then picks **Not yet** | The card springs back to its lane; it also springs back if the save fails |
| E19 | Customer was already told before the move to Complete | The prompt offers **Already recorded** when a contact exists after intake, so no duplicate entry is written. **Yes, record it** is only for a call made now |
| E20 | The filtered device type leaves the board | The filter falls back to All when the selected type has no open orders |
| E21 | Two devices log contacts out of order | The database sets `last_contacted_at` from the contact entry in the same insert (trigger keeps the latest). The client no longer writes it |
| E22 | Intake insert succeeds but the response is lost, and the tech retries | The form keeps one intake id; retrying reuses it (insert ignores the duplicate). The check-in entry is written by a trigger in the same transaction |
| E23 | Warranty not checked at drop-off | Three choices: **Unverified** (default), **Under warranty**, **Out of warranty**. `under_warranty` is null until verified |
| E24 | Phone is in dark mode | Every screen uses the dark palette. Timer colors (green, amber, red) keep 4.5:1 contrast on the dark card |
| E25 | Text size at the largest accessibility setting | Lane tabs and chips stop growing at their cap; card text wraps to more lines; buttons grow taller, never clip |
| E26 | Confetti and logo on a dark background | Confetti keeps navy and green, with navy swapped to light blue so it shows. The wordmark gets a dark-mode copy (navy letters recolored white, green kept); none exists yet |
| E31 | Tech picks Dark, then the phone switches to light at sunset | The app stays dark until the tech picks System |
| E32 | A different tech signs in on the same phone | Appearance belongs to the phone, not the tech, so it carries over |
| E27 | Email typed with capitals or spaces | Trimmed and lowercased before matching. Field uses the email keyboard, no autocorrect, no auto-capitalize |
| E28 | Email matches no technician | Inline error under the field: "No technician uses that email." Field keeps the text |
| E29 | Two technicians share an email | Unique index on `lower(email)` prevents it |
| E30 | Tech signs in, then ends shift | End shift returns to sign-in with an empty field (the next person is usually someone else) |

## Scope

Seed data and the schema are applied during planning, so they cost no build minutes.

**In (Required + cheap Tier 2):** ~41 minutes. That is 6 over our own 35-minute target, because Vin kept swipe as the only move control. It still fits the 45-minute build the rubric grades against, with 4 minutes of slack.

| # | Feature | Covers | Why this tier | Min |
|---|---|---|---|---|
| 2 | Shift start (logo, tap your name) + End shift | R5 author, gating | R5 needs a tech name on every entry; no switcher, so this is the only way in | 3 |
| 3 | Board: lane tabs, cards, chips, follow-up colors | R2, R6, Tier 2 assigned tech | Required; assignee chip is nearly free | 8 |
| 4 | Intake form | R1 | Required | 6 |
| 5 | Detail + edit (reuses form) | R3 edit | Required | 4 |
| 6 | Log list, composer, "Last left off" card | R5, Tier 2 handoff | Required; handoff card is one extra view of data we already load | 5 |
| 7 | Record contact | R6 reset | Required | 2 |
| 8 | Swipe move (with swipe feel, see Motion) + gate + auto-assign + Take over + system log | R3 move, Tier 2 swipe | Moving is required; swipe is Vin's chosen move control | 11 |
| 9 | Archive | R4 | Required | 2 |
| | **Total** | | | **41** |

**Bonus (in this order):**

| Feature | Points | Why Bonus, why this rank | Min |
|---|---|---|---|
| Escalate to Morgan + Hand back, with avatar flip and badge stamp (demo step 5) | Tier 2 (cap already reached; demo step) | Not required, but demo step 5 needs it | 7 |
| Confetti + success haptic on entering Complete, Reduce Motion fallback | Delight +3 | Cheapest route to +3 | 5 |
| Expo share link (`eas update`), after recording | Shipped +3 | +3 for 5 min; done after recording so it can't eat build time | 5 |
| Text / Email buttons opening the native composer, prefilled; records contact | Tier 3 (polish) | Serves the 48h rule directly; native composer avoids a paid SMS service | 4 |
| Follow-ups tab: overdue sort, Apple filter, Ready for pickup | Tier 2 (polish) | Board colors already satisfy R6 | 6 |
| Mark picked up | Edge case E4 shown | Plan already earns E4; this only shows it | 2 |
| Search on board | Tier 3 (polish; "where is my computer?") | Answers a success criterion; feature cap already reached | 4 |
| History: picked up + archived, Restore | Polish; shows E4 and R4 | R4 is met without it | 5 |
| Realtime board | Polish | Single-simulator demo doesn't need it | 3 |
| Local push pickup/overdue reminders | Tier 3 | Permission prompt mid-demo; 8 min | 8 |
| Supabase Auth with roles | Tier 3 | 15 min; picker covers identity | 15 |
| Mock customer updates: each lane change writes a `customer_update` log entry with the exact text the customer would receive ("Your MacBook Pro is now In Progress. Sam is working on it.") and shows an "Update sent" toast. Nothing is sent | Tier 3 customer notification (mock allowed) | Shows the idea with no provider setup | 3 |
| Accessibility pass: VoiceOver labels on cards ("Jane Doe, MacBook Pro 14, Ready, contacted 2 hours ago"), swipe alternatives via accessibilityActions (Move to next/previous lane) since VoiceOver users can't swipe a card, timer state spoken as text not color alone, Dynamic Type on card text, 44pt touch targets, 4.5:1 contrast on chips | Polish; Delight discretion | Lane colors and swipe are the app's two inaccessible spots; this closes both | 6 |
| More motion: list reflow, press scale, red-chip pulse, contact chip morph | Polish | Vin passed on these for now | 5 |

Note: extra features cap at +6 (three features). Swipe, assigned tech and the handoff card reach that cap from the In list, so Bonus work targets Delight, Shipped and demo completeness.

**Out (future work):** real automatic SMS/email on lane changes (Supabase database webhook → edge function → Twilio/Resend), customer opt-in captured at intake, customer-facing status page, camera/QR, metrics dashboard, standalone web app, TestFlight.

## Build order

Done during planning: Expo scaffold (`app/`), Supabase project, migration + seed (Alex, Sam, Morgan; Jane is entered live; Priya contacted 30h ago (amber); Tom 3 days ago (red); one Complete order 2 days uncollected; a "Test Order" duplicate of Priya to archive in step 8).

1. Supabase client, types, data hooks. (2)
2. Shift start + End shift. (3)
3. Board with lanes, cards, chips. Check: seed shows green/amber/red. (8)
4. Intake form → Ready. Check: Jane appears in Ready after restart. (6)
5. Detail + edit. (4)
6. Log + "Last left off" card. (5)
7. Record contact. (2)
8. Swipe move with swipe feel, gate, auto-assign, Take over, system log. Swipe gets no fallback by Vin's choice. (11)
9. Archive. (2)
10. Bonus list in order until 8:45.
11. 8:45: Claude drives the simulator through the 8 demo steps while `xcrun simctl io booted recordVideo` records and logs each step's start time; captions are burned in afterward (see Demo script).
12. After recording: `eas update` share link if time remains.

## Demo script

Recorded at 8:45. Claude drives the simulator while `xcrun simctl io booted recordVideo` records, and writes down the clock time at the start of each step. Target 3–4 minutes (cap 5).

Captions (pipeline tested during planning): a Python/Pillow script renders one 1000×1080 caption card per step ("Step 1 of 8" + caption in 56pt). ffmpeg places the phone recording on the left of a 1920×1080 navy frame and overlays each card on the right with `enable='between(t,start,end)'` from the logged step times. This build of ffmpeg has no text/subtitle filters, so overlaying images is the route. Output: `demo.mp4`, checked for length and spot-checked frames.

| Step | Acting as | Action | Caption |
|---|---|---|---|
| Intro | Alex | Shift start: tap Alex | Cougar Tech work orders, start of shift |
| 1 | Alex | New order: Jane Doe, (801) 555-0142, jane.doe@example.com, Apple MacBook Pro 14", cracked screen, under warranty | Front desk takes in Jane's MacBook |
| 2 | Alex | Board, Ready lane: Jane's card, green chip, Warranty chip | Jane's MacBook lands in Ready |
| 3 | Alex | Swipe Jane to In Progress (auto-assigns Alex); open; add note "Display cable reseated, still flickers. Panel cracked at hinge." | Alex starts the job and logs a diagnosis |
| 4 | Sam | End shift, Sam starts shift; open Jane; read "Last left off"; Take over; add note "Ordered replacement panel." | Shift change: Sam reads where Alex left off |
| 5 | Sam → Morgan | Sam escalates to Morgan; End shift, Morgan starts shift; Apple filter on Follow-ups; Morgan adds note "Panel installed under warranty."; Hand back to Sam; End shift, Sam starts shift | Apple repair goes to Morgan, then back to Sam |
| 6 | Sam | Board colors (green Jane, amber Priya, red Tom); Follow-ups list with Tom on top | Tom is past the 48-hour rule |
| 7 | Sam | Swipe Jane to Contact Owner; Record contact (chip shows "Contacted just now", contact log entry); swipe to Complete, confirm "Yes, record it" (confetti) | Sam calls Jane, then marks it done |
| 8 | Sam | Edit Priya's phone number; save; archive a seeded "Test Order"; open History to show it | Fix a typo, delete a mistake |
| End | Sam | Board overview | Every order, one board |
| Added | Sam | Sign in with sam@cougartech.example; account menu, Appearance, Dark | Sign in with a work email, then pick System, Light or Dark |

A step that breaks gets the caption "Step N: not built, see PLAN.md" and the take continues.

## Submission

- PLAN.md (with Deviations) and the mp4 to Learning Suite by 9:00.
- GitHub (optional, ungraded): `git init` and commit locally during the build. Push to a new repo only after Vin approves, then paste the link in the submission comment.
- Expo share link (Bonus): `eas update`; Expo CLI is logged in.

## Subagents

The build is one app with shared screens and a shared data layer, so most features run inline in one session; parallel writers would collide on the same files. Subagents fit where the work is independent:

| When | Subagent | Model | Why it's independent |
|---|---|---|---|
| Planning | SQL migration + seed against the agreed schema | Sonnet | Only touches `supabase/`, no app code |
| Build, while features finish | Caption card renderer + ffmpeg compose script, fed by a step-timing file | Sonnet | Touches only `demo/`, no app code |
| Build, after R1–R6 | Web target check (`expo start --web`), report breakage | Sonnet | Read-only report; fixes happen inline |
| Record | Run compose script, check length < 5 min, spot-check caption frames | Sonnet | Works on the video file only |

Inline, not delegated: data layer, board, detail screen, swipe gestures, design artifact, `eas update` (needs Vin's Expo login).

## Deviations

| When | Change | Why |
|---|---|---|
| Build | Built most Bonus items alongside the In list (escalate/hand back, confetti, Text/Email, Follow-ups, History, Mark picked up, search, realtime, mock customer updates, VoiceOver labels and swipe actions, Reduce Motion) | Each one was a few lines once the shared data layer and detail screen existed; the In list finished early |
| Build | Edit and Delete live on one form; Delete is a soft archive with a confirm, then the order shows under History > Deleted with Restore | Matches R4 and E4 without a separate screen |
| Build | Taps that end a swipe are ignored | Lifting a finger after a swipe also opened the order |
| Build | `supabase/reset-demo.sql` re-seeds orders and logs before each recording take | Test runs change the data; every take starts from the same board |
| Build | Logo white background made transparent with ffmpeg | The white box showed on the grey screen background |
| Build | RLS is on with a permissive demo policy for the publishable key | No Auth yet; replace with role policies when Auth lands |
| Demo | New-order form changed from full-screen to a sheet, and each form row focuses its input on tap | The full-screen form sat under the status bar |
| Demo | Record contact changed from a one-line alert to a sheet with a multi-line box | Calls need room for more than one line |
| Demo | Record contact takes a time (Just now, 15 min, 1 hr, 3 hr ago), limited to after intake; a backdated call never moves last-contacted backward | A call logged late would otherwise reset the 48-hour clock to the wrong time |
| Demo | Detail actions get SF Symbols and tones: green Mark picked up, orange Apple escalation, indigo take over / hand back | Actions that change the order stand out from Text and Email |
| Build | No in-app demo caption banner; captions are burned into the video with ffmpeg | Keeps the app UI clean; the video carries the step captions |
| Demo | Expo share link published with EAS Update (runtime `exposdk:58.0.0`, branch `main`) | Shipped-build bonus |
| Polish | Added required Device type (Laptop, Desktop, Phone, Tablet, Other) with a board filter | Filtering by type without typing; type is a fixed list because filters and icons depend on it |
| Polish | Make is a pick-list from a new `device_makes` table, ranked by how often the shop sees each make; "Other" adds a new make, matched case-insensitively | No hard-coded makes, no "dell" vs "Dell" duplicates |
| Polish | Model shows up to four suggestions from past orders with the same type and make | Repeat devices need no typing |
| Polish | Serial number stays optional | Dead devices, worn labels, and customers without the device in hand; a required field would collect "N/A" |
| Polish (exam day) | Serial number is now required, with an "Unreadable" chip under the field | Reverses the row above at Vin's request. The chip records "Unreadable" for dead devices and worn labels, so a missing serial is a recorded fact, not a blank. Chip got 10 pt of space above it after review |
| Demo (exam day) | Demo v5 (4:20) = v4 plus a 52 s dark-mode update clip showing email sign-in and a typed serial number | v4 showed the old tap-your-name sign-in and an optional serial. A full re-record did not fit before the 9:00 deadline |
| Polish | Built E15-E17: Record contact has Reached / No answer (no answer logs an attempt, timer unchanged); Text and Email ask "Sent?" before counting; moving to Complete asks whether the customer was told; no Take over on escalated orders, and the escalating tech gets Cancel escalation | Edge cases found after the build; the timer must only reset on real contact |
| Polish | Demo step 7 gains the "Has Jane been told it's ready?" confirm | Follows from E16 |
| Polish | Built E18-E23: swipe springs back on cancel; "Already recorded" option at Complete; type filter falls back to All; DB triggers own `last_contacted_at` and the intake check-in entry; client intake id makes retries safe; warranty is Unverified / Under / Out (`under_warranty` nullable, new `created_by`) | Review findings; the timer and intake must hold up to retries and out-of-order writes |
| Polish | Lane tabs show counts as "Ready (2)" | "Ready 2" read as a label, not a count |
| Polish | App icon set to `cougar-app-icon.png` (adaptive and favicon variants alongside) | Shows in standalone builds; Expo Go keeps its own icon |
| Demo | Video sped up 1.2x and framed in an iPhone outline (superseded by v4 below) | Raw take ran 5:40, over the 5:00 cap |
| Demo | Captions reworded: step 4 "Shift change: Sam reads where Alex left off, then takes over", step 7 "Sam calls Jane, then marks it done", step 8 "Fix a typo, delete a mistake" | Match what each step shows after E15-E17 |
| Polish | Built dark mode and Dynamic Type (E24-E26). Colors use iOS `DynamicColorIOS` in the theme file, so styles switch without re-rendering. Text cap is 1.4, not the planned 1.6 | At 1.6 the board title pushed the account pill off screen at the largest size |
| Build | Built the in-app Appearance choice (E31-E32) in the account menu |  Vin asked for an in-app setting, not only the iPhone one |
| Build | Shift start replaced by email sign-in (demo mode, E27-E30). `technicians.email` added and seeded. Magic-link mode is planned, not built | Vin asked for real sign-in; the demo keeps it to typing a tech email |
| Demo | v3 appends a 13 s clip: email sign-in and Appearance → Dark. The main take still shows the old tech picker. Dynamic Type is not in the video | No time to re-record the full take before 9:00; text size did not redraw live in the recording |
| Demo | v4 (3:28) speeds up only idle stretches (freezedetect), at most 1.55x | The 3-5 minute window; v3 ran 4:56 with long waits between inputs |
| Build | Android APK via EAS Build (`preview` profile, `com.cougartech.repair`). Dark mode stays light on Android (`DynamicColorIOS` is iOS-only) | APK requested; iPhone is the required platform |
| Build | Sign-in read the field one keystroke behind when Return was pressed right after typing; it now reads the field's current text | Found while recording: "sam@..." failed to match |
| Build | Supabase URL and publishable key added as EAS environment variables (preview, production) | Cloud builds cannot read the local `.env` |
| Build | Not built: local push reminders, magic-link sign-in and role-based RLS, list-reflow and red-chip pulse motion, web target check, Dynamic Type in the video | Lowest on the Bonus list, or no time before 9:00 |

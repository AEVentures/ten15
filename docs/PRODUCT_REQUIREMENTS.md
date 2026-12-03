# Ten15 Men's Prayer Group — Product Requirements

Source: `Ten15 Men executive summary 10 8 26.pdf`, authored by David Valentin. The located PDF is 14 pages although it was described as a 9-page document.

## Mission

Create a safe, daily, Christ-centered space where men can be open, honest, and vulnerable; receive prayer and discipleship; build deep relationships; and never feel isolated or hopeless.

## Daily cadence

1. **5:30 AM devotional, Monday-Saturday**
   - Praise/worship song
   - Supporting scripture
   - Topic image
   - Discussion question(s)
   - Facilitator reflection
2. **10:15 AM group call**
   - Facilitator starts the call and reads the devotional
   - Open in prayer
   - Round-robin sharing
   - Each man may close his share with a prayer request
   - Close in prayer
   - Prayer requests may optionally be added to a regional/national prayer board

## Group model

- Groups are small: maximum **6 men**, reserving the seventh seat for the Holy Spirit.
- Men are assigned by geography, demographics, group interest, and believer status.
- Examples of group interests: veterans, single dads, grieving men, men seeking to learn about Jesus, men returning to Jesus, and regional groups.
- Church partners may adopt and white-label the format for their congregations.

## App requirements

### Identity and access

- Free download/use; no ads; no sale of member information.
- Each participant receives a unique member ID.
- Each group receives a unique group ID.
- Profile creation requires only first name and last initial; optional preferred name, city, ZIP code, age, faith status, and confidential prayer request.
- Member access should be simple enough for non-technical users while protecting private prayer content.
- Admin review is required before group assignment.

### Onboarding

- Welcome experience must foster hope, communicate “you are not alone,” show community/testimonials, and make crisis help visible.
- Prominent crisis copy: anyone who may harm themselves or someone else should call or text **988** or call **911**.
- Intake should request geographic and demographic information needed for assignment.
- After submission, the app tells the man that a group leader will contact him within 24 hours.

### Meetings

- Live meeting menu organized by group type.
- Password/access-code protected meeting rooms.
- WhatsApp-style video call behavior, screen sharing, and chat are desired product capabilities.
- Optional AI notes/reporting after calls, specifically for prayer requests, is a later enhancement and must be opt-in.

### Content and resources

- 365 preset daily devotionals, with manual override/input by leaders.
- Devotionals may align with the Christian calendar.
- Built-in Bible access or Bible app integration.
- Integrated worship audio/video, preferably configurable per devotional.
- Discipleship paths for:
  - Unbeliever seeking Christ
  - New believer
  - Strayed believer returning to Christ
- Resource hub including mental-health/suicide-prevention support, local church/pastor connection, food, shelter, and basic-needs resources.
- Testimonials tab for “when I came to Christ” moments and Ten15 experiences.

### Prayer board

- Timestamped prayer requests.
- Prayer updates and praise reports.
- Local/regional/national visibility controls.
- Confidential prayer requests must not appear publicly.

### Community boundaries

- Prayer group remains strictly Christ-centered.
- Marketplace/networking conversations belong in separate breakout rooms or an external CRM/networking hub so business does not dilute the ministry.
- Chat rooms may be organized by geography, topic, vocation, or other demographics.

### Admin workflow

1. New man submits intake.
2. Admin reviews the request.
3. Admin assigns him to an appropriate group.
4. Group leader is alerted and engages the new man.
5. New man plugs into the group.
6. Group leader confirms attendance and response.

### Metrics

- Invited → attended → retained
- Souls saved
- Breakthroughs/answered prayers
- Testimonials and transformation stories

## MVP implementation boundary

The first production slice should implement:

- Intake/profile creation with secure member access
- Admin review and group assignment
- Daily devotional publishing
- Group meeting information and access links
- Timestamped prayer board with privacy controls
- Testimony submission/approval
- Resource/discipleship hub
- Foundation for tenants/white-labeling

Not in the first slice:

- Native iOS/Android shells
- In-app video calling/screen share
- AI call notes
- CRM integration
- Full 365-devotional content library

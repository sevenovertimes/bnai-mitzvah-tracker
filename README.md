# Dor L'Dor — B'nai Mitzvah Preparation Hub

A collaborative B'nai Mitzvah preparation platform designed for congregations, enabling **multiple rabbis, cantors, temple administrators, parents/guardians, and students** to coordinate preparation with dedicated Admin and Student/Parent portals, a shareable Intake site, and ShulCloud integration.

## Live Application

- **Main Portal**: `https://sevenovertimes.com/bnai-mitzvah-tracker/`
- **Shareable B'nai Mitzvah Intake Site**: `https://sevenovertimes.com/bnai-mitzvah-tracker/?view=intake`
- **Student / Parent Portal**: `https://sevenovertimes.com/bnai-mitzvah-tracker/?view=family`

## Key Features

- **Dedicated Admin & Clergy View**: Congregation-wide **Cohort Dashboard** showing all B'nai Mitzvah students, ceremony countdowns, Torah portions, assigned clergy, pending intakes, and ShulCloud sync status—with a one-click **Student / Parent View** toggle to inspect the exact family experience.
- **Dedicated Student & Parent Portal**: Streamlined, distraction-free portal tailored for families and students (My Journey, Prayers, Torah & D'var Torah, Tutoring & Homework, Mitzvah Project, Family Calendar, Messages & Notes, and Family Intake Form).
- **B'nai Mitzvah Intake Portal (`?view=intake`)**: Captures starting details—student English/Hebrew names, ceremony date, service type, Parasha/Haftarah, parent contacts, Hebrew reading level, learning accommodations, mitzvah project ideas, family logistics, and ShulCloud IDs. Temple Admins can review submissions and onboard students with one click (auto-generating starter prayers, Torah milestones, ceremony calendar event, and Parent/Student portal invitations).
- **ShulCloud Integration**:
  - **CSV Import**: Upload ShulCloud People / Lifecycles exports with automatic column mapping, B'nai Mitzvah date-range filtering, duplicate detection by ShulCloud Person ID, and optional starter checklist + family invite creation.
  - **ShulCloud API Connector**: Step-by-step setup for ShulCloud's `accountList` API keys (`Admin > My Lists > SC API Keys`) with secure HTTPS sync proxy support (never storing ShulCloud API secrets in browser code).
  - **Export Back**: Download a ShulCloud-ready cohort CSV or a standard `.ics` iCalendar feed of ceremonies, rehearsals, and events.
- **Multi-Level Access Control**: Strictly enforced in Firestore Security Rules across 5 roles (`Temple Admin`, `Rabbi`, `Cantor`, `Parent / Guardian`, `Student`) and 4 data tiers (`Student & Team`, `Parents & Clergy`, `Clergy & Admin`, `Temple Admin Only`).

## Local Development

```bash
bun install
bun run dev
bun run build
bun run lint:rules
```

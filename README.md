# Dor L'Dor — B'nai Mitzvah Preparation Hub

A collaborative B'nai Mitzvah preparation platform designed for congregations, enabling **multiple rabbis, cantors, temple administrators, parents/guardians, and students** to coordinate preparation with role-scoped multi-level access.

## Live Application

Published via GitHub Pages at:
`https://sevenovertimes.github.io/bnai-mitzvah-tracker/`

## Key Features

- **Prayers & Blessings Tracker**: Organize prayers by service section (*Shacharit*, *Torah Service*, *Musaf*, *Blessings*, *Chanting*) with Hebrew titles, daily practice logging, 1–5 student confidence ratings, and clergy sign-off.
- **Torah Portion & D'var Torah Workspace**: Track Aliyot, Maftir, Haftarah, and trope milestones alongside an inline editable D'var Torah draft and Rabbi/Cantor commentary.
- **Tutoring & Mentoring Sessions**: Log and schedule Rabbi/Cantor sessions with attendance tracking, homework assignments, and visibility levels (`Student & Team`, `Parents & Clergy`, `Clergy & Admin`, `Temple Admin Only`).
- **Mitzvah Project Tracker**: Track service hour progress toward a Chai goal, project proposals, volunteer hours logs, reflections, and clergy approvals.
- **Unified Preparation Calendar**: Interactive monthly calendar and day agenda combining student-specific rehearsals, tutoring, deadlines, and congregation-wide Shabbat events.
- **Multi-Level Access Control**:
  - **Temple Admin**: Congregation-wide oversight, student onboarding, collaborator invitations, pending access approvals, and `Temple Admin Only` notes/events.
  - **Rabbi & Cantor**: Congregation-wide student mentoring, clergy approvals, and `Clergy & Admin` confidential notes.
  - **Parent / Guardian**: Strictly scoped to their linked child(ren), able to log practice/hours, add family schedule events, and read/write `Student & Team` and `Parents & Clergy` notes.
  - **Student**: Strictly scoped to their own workspace, able to log prayer practice & confidence, draft their D'var Torah, record mitzvah hours/reflections, and view `Student & Team` content only.

## Local Development

```bash
bun install
bun run dev
```

Build for production:

```bash
bun run build
```

Lint Firestore security rules:

```bash
bun run lint:rules
```

# SKULORA — feature verification checklist

**For:** KJT TECHNOLOGIES product owner, before the SKULORA page is published.
**Page:** `/products/skulora` · content file: `src/data/skulora.ts`

## Why this checklist exists

The SKULORA application's source code and deployment are **not** in this repository and
were not reachable from the development environment. Nothing on the product page has been
verified against the running product. All public copy comes from the product brief
supplied by KJT TECHNOLOGIES, written in careful "designed to" language.

Before the page goes live, please confirm each row below against the real product, then
update the module's `status` in `src/data/skulora.ts`.

| Status | Meaning on the page | Brief category |
|---|---|---|
| `available` | Shown as a current capability | A – fully implemented and tested |
| `designed` | Shown with "designed to" wording, no production-readiness claim | B / C – implemented, still being tested |
| `developing` | Amber "In development" badge | C – partially implemented |
| `planned` | Amber "On the roadmap" badge | D – planned |

## Current classification on the page

| Area | Current status | Please confirm |
|---|---|---|
| School administration and management | designed | Which capabilities are live; multi-campus management in particular |
| Student admissions and learner management | designed | Digital admission forms, document uploads, transfers, promotion, QR-code identity |
| Academic management | designed | Timetables, examination management, report-card generation |
| Teacher management and teacher portal | designed | Leave management, substitute teachers, lesson preparation |
| Student portal | designed | Whether the student portal is live |
| Director of Studies and academic intelligence | designed | Dashboards and assessment-completeness monitoring |
| School calendar and timetables | designed | Calendar generation, timetable conflict detection |
| Communication and notifications | designed | In-app notifications only. SMS, email and WhatsApp are **not** mentioned |
| School operations (library, transport, boarding, meals, inventory, visitors, helpdesk) | **developing** | Which of these modules exist |
| Management intelligence and analytics | designed | "Early intervention insights": the page says insights support judgement and are not automated decisions |
| Uganda national curriculum (Primary, O-Level, A-Level; PLE/UCE/UACE reporting) | listed as supported | Which levels have tested assessment and report configurations |
| Cambridge International (Early Years to A Level) | listed as supported | Which stages are configured and tested |
| Other systems (Kenya, Tanzania, Rwanda, Burundi, South Sudan, Sudan, IB, Canadian) | **On the roadmap** | Keep as roadmap until a configuration is tested |
| NCDC competency-based assessment (AoIs, rubrics, evidence, moderation, CBA report cards) | listed as capabilities | Each item in `ncdc.features` |
| UNEB export | not claimed | The page says export formats are configured only where requirements are verified |
| School finance (fee structures, individual arrangements, invoices, receipts, statements, reconciliation) | listed as capabilities | Each item in `finance.features`; family fees statement; multi-child accounts |
| Payment gateways / mobile money | **not claimed** | The page says so explicitly. Add only after a provider integration is live and tested |
| Parent portal | listed as capabilities | Proof-of-payment submission, project material notices, multi-child linking |
| Offline / PWA | "selected workflows" | Which workflows work offline (attendance? assessment capture?). Then name them on the page |
| EduConnect | **In development** | Keep as is until launch; video lessons are not mentioned |
| Security list (authentication, RBAC, per-school isolation, audit trails, backups) | listed | Confirm backup and recovery arrangements exist |
| Technology stack (React, Supabase, RLS, PWA) | **not shown** | The brief allows it only if it matches the deployed app; add once confirmed |

## Content deliberately not published

- No customer numbers, testimonials, ratings, awards or statistics.
- No NCDC, UNEB or government endorsement. The FAQ states that SKULORA is not endorsed.
- No prices. The page uses "Flexible plans designed around your school's needs".
- No fixed onboarding timeline.
- No "100% secure" claims.

## Interface previews

The previews on the homepage and product page are **HTML/CSS illustrations with
fictional sample data**. Each one carries the caption "Illustration with fictional sample
data — not a screenshot of a live school". They are in
`src/components/skulora/ProductPreviews.tsx`.

To use real screenshots:
1. Capture them from a demo school with anonymised data (no real learner names, photos or balances).
2. Save them under `public/images/products/skulora/screens/`, named for example `admin-dashboard.webp`.
3. Replace the matching preview component with an `<img>` that has descriptive alt text, and remove the illustration caption.

## Legal pages still needed

The page links to KJT's existing Privacy Policy and Terms. It states that
SKULORA-specific terms of service and data-processing documents will be published once
reviewed. These still need to be drafted and legally reviewed (Uganda Data Protection
and Privacy Act, 2019):
- Terms of Service
- Data Processing Agreement
- Acceptable Use Policy
- Security and Data Backup Overview

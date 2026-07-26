# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.3.0] - Sprint 3 Milestone (Security Operations Center)

### Added
- **Alert Lifecycle Management**: Fully managed alert state machine (New → Acknowledged → Investigating → Resolved → Closed) with strict transition enforcement.
- **Assignment & Auditing**: Analysts can assign alerts. System records comprehensive history and audit logs for every state change or assignment.
- **Detection Rule Foundation**: New `DetectionRule` SQLAlchemy models and strictly validated Pydantic schemas utilizing `Literal` typing for SIEM priorities and severities.
- **Rule CRUD API**: Full REST lifecycle management for detection rules (`GET`, `POST`, `PATCH`, `DELETE`) secured behind Admin/Analyst RBAC roles.
- **Rule Execution Engine**: A high-performance, non-blocking evaluation engine that processes incoming `SecurityEvent` payloads against active detection rules dynamically using a recursive JSON DSL.
- **Rule Testing & Simulation Engine**: A dedicated `/api/rules/test` endpoint allowing admins to dry-run logic against mocked events to receive detailed evaluation traces without database persistence or side-effects.
- **Rule Execution History & Analytics**: High-precision tracking of every rule evaluation. Built-in analytics API serving metrics such as execution times, total matches, and match rates.

### Changed
- **Database Architecture**: Split monolithic `models.py` and `schemas.py` into distinct domains (`app/models/` and `app/schemas/`) for scalable domain-driven development.
- **Event Ingestion Pipeline**: Upgraded to automatically pipe events through the dynamic Detection Rule Execution Engine.
- **Pagination & Auditing Utilities**: Enhanced to strictly rely on generic fallback IDs (e.g., `SYSTEM_ACTOR_ID`) without assuming arbitrary database user records.

### Fixed
- Addressed mutable default parameters in schemas (`Field(default_factory=list)`).
- Hardened database schemas with targeted composite indexing for high-frequency queries.

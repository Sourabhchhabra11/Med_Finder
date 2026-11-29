# Weekly Progress Journal — Madhav Gupta (Roll No: 1024030436)

**Project Name:** MedFinder (Real-Time Medicine Availability & Store Locator)
**Role:** Database Architect, Git Coordinator, & Frontend Animation Engineer

---

## Week 1 (Aug 3 - Aug 9): Project Inception & Requirement Research
- Collaborated with Sourabh Chhabra to finalize the problem statement and core project objectives for **MedFinder**, scoping the real-time medicine availability and store-locator concept.
- Partnered with Arpit Yadav to research existing medicine availability and pharmacy-locator systems, benchmarking their features and identifying the gaps our platform would address.
- Consolidated research findings into talking points to support the upcoming project proposal.

## Week 2 (Aug 10 - Aug 16): Project Proposal & Idea Disclosure
- Worked with the full team to prepare and submit the **Project Proposal**, articulating MedFinder's concept, scope, and technical approach.
- Contributed to preparing and delivering the **Presentation for idea disclosure**, helping align the panel on the problem statement, target users, and expected outcomes.
- Reviewed the team's finalized technology stack and development plan to align backend and database decisions with upcoming design work.

## Week 3 (Aug 17 - Aug 23): Transition into System Design
- Began laying the groundwork for the **Activity Diagrams**, mapping out the medicine search, availability-check, and store-locator user flows ahead of full diagram development.
- Coordinated with Arpit Yadav on the parallel Data Flow and ER diagramming effort to keep design artifacts consistent across the team.

## Week 4 (Aug 24 - Aug 30): Activity Diagram Design
- Designed and finalized the **Activity Diagrams**, modeling end-to-end user and system workflows across search, availability verification, and nearby-store discovery.
- Ensured the activity flows accounted for edge cases (out-of-stock medicines, no nearby stores) to guide robust backend logic later in development.

## Week 5 (Aug 31 - Sep 6): MySQL Database Schema Design
- Designed the comprehensive **MySQL relational database schema** for MedFinder, modeling entities for medicines, inventory, stores, and users along with their relationships and constraints.
- Structured the schema to support fast availability lookups and distance-based store queries, in coordination with Sourabh Chhabra's parallel system architecture and module design work.
- Finalized the schema for handoff into backend implementation.

## Week 6 (Sep 7 - Sep 13): Backend API Development & 3D Animation Integration
- Implemented the **MySQL tables, entities, and repository layers** in the Spring Boot backend, translating the finalized schema into working database infrastructure.
- Developed the **medicine search and inventory APIs**, powering the core search functionality that returns real-time medicine availability data.
- Integrated a **complex 3D animation** into the frontend experience, enhancing the visual polish of the application's landing/interaction flow.
- Coordinated with Sourabh Chhabra and Arpit Yadav on backend infrastructure and API integration to ensure the search, availability, and locator features worked cohesively end-to-end for the prototype build.

## Week 7 (Sep 14 - Sep 20): Backend Consolidation & Repository Management
- Reviewed and consolidated the **MySQL entities, repositories, and the medicine search and inventory APIs** built in the previous phase, confirming they stayed consistent with the finalized database schema.
- Acted as **Git Coordinator** by merging the backend, frontend, and animation work into the shared repository and resolving conflicts so the whole team worked from a stable baseline.
- Refined the **3D animation integration** to keep the landing and interaction flow smooth alongside the newly merged frontend components.

## Week 8 (Sep 21 - Sep 27): Prototype Stabilization
- Continued maintaining the shared **Git repository**, keeping branches organized and the main build stable as the team's prototype work settled.
- Verified the **database queries behind medicine availability lookups** against the schema, checking that results stayed accurate for the existing inventory and store data.

## Week 9 (Sep 28 - Oct 4): Preparation for UML Modeling
- Reviewed the earlier **Activity Diagrams** and the database schema to identify the key interactions (medicine search, stock check, reservation, and store notification) that the upcoming state and sequence diagrams would need to capture.
- Aligned with Arpit Yadav on the scope and notation for the next set of design diagrams before modeling began.

## Week 10 (Oct 5 - Oct 11): State & Sequence Diagrams
- Worked with Arpit Yadav to design the **State Diagrams and Sequence Diagrams**, modeling how the system behaves across the search and reservation flows.
- Designed the **Sequence Diagram** covering the Patient, WebClient, RestAPI, Database, and Store staff lifelines, including the search flow (`GET /api/search`, inventory query, result ranking) and the reserve flow (`POST /reserve`, stock check, stock hold, store notification).
- Modeled the **alternative paths** (results found / no results, and in stock / out of stock) so the diagrams reflect the edge cases identified earlier in the activity flows.

## Week 11 (Oct 12 - Oct 18): Class Diagram Review
- Supported Arpit Yadav's **Class Diagram** work by reviewing the entity classes for medicines, inventory, stores, and users against the MySQL schema and relationships.
- Flagged and helped resolve mismatches between class attributes and database columns so the class model matched the implemented data layer.

## Week 12 (Oct 19 - Oct 25): Class Diagram Finalization & Next-Diagram Planning
- Reviewed the finalized **Class Diagrams** and confirmed they were consistent with the backend entities and repositories.
- Gathered the inputs needed for the **Collaboration and Deployment Diagrams**, including the object interactions in search and reservation and the main deployment components (React client, Spring Boot REST API, and MySQL database).

## Week 13 (Oct 26 - Nov 1): Collaboration & Deployment Diagrams
- Collaborated with Sourabh Chhabra to design the **Collaboration Diagrams**, showing how objects interact and exchange messages during medicine search and item reservation.
- Co-designed the **Deployment Diagram**, mapping the React frontend, Spring Boot REST API, and MySQL database to their runtime nodes and the connections between them.

## Week 14 (Nov 2 - Nov 8): Diagram Finalization & Consolidation
- Finalized the **Collaboration and Deployment Diagrams** with Sourabh Chhabra and made sure they matched the sequence and class diagrams.
- Consolidated the full set of design diagrams (Activity, State, Sequence, Class, Collaboration, and Deployment) into a consistent, version-controlled collection in the repository.

## Week 15 (Nov 9 - Nov 15): Test Data & Database Readiness
- Prepared **sample medicine, inventory, and store data** in the MySQL database so the upcoming test cases could be run against realistic records.
- Verified table constraints and relationships, including in-stock, low-stock, and out-of-stock inventory states, to make sure the data layer was ready for testing.

## Week 16 (Nov 16 - Nov 22): Test Case Support
- Supported Sourabh Chhabra's **Test Case** preparation by contributing the database and API scenarios, including successful search, no-results search, in-stock reservation, and out-of-stock reservation.
- Drew on the edge cases from the Activity and Sequence Diagrams so the test cases covered the same alternative paths the system was designed to handle.

## Week 17 (Nov 23 - Nov 29): Testing, Bug Fixing & Final Submission
- Joined the team review to **finalize all diagrams and test cases**, checking that they were consistent with the implemented system.
- Carried out **integration testing of the frontend, backend, and database** with Sourabh Chhabra, verifying the search, availability, and reservation flows end to end.
- Worked with Sourabh Chhabra to **fix bugs and optimize search performance**, tuning the database queries behind medicine search and availability lookups.
- Contributed to the **final project report and documentation** with the full team and took part in the **final project submission** on Nov 29.

# Weekly Progress Journal — Arpit Yadav (Roll No: 1024030446)

**Project Name:** MedFinder (Real-Time Medicine Availability & Store Locator)
**Role:** System Analyst & UML Designer, Location/Store-Distance Developer, & Presentation Lead

---

## Week 1 (Aug 3 - Aug 9): Project Inception & Requirement Research
- Took part in the team discussions with Sourabh Chhabra and Madhav Gupta that shaped the problem statement for **MedFinder**: patients cannot tell which nearby pharmacy stocks a medicine before travelling.
- Partnered with Madhav Gupta to research existing medicine availability and pharmacy-locator options (visiting or calling stores, online pharmacy platforms), comparing what each offers and noting that none gives store-level availability with distance.
- Wrote up the research as a short list of gaps (no shared inventory view, no stock check before travel, no hold on stock) that became the basis of the proposal's problem statement.

## Week 2 (Aug 10 - Aug 16): Project Proposal & Idea Disclosure
- Worked with the full team to prepare and submit the **Project Proposal**, contributing to the problem statement, the proposed solution and the evaluation criteria (time-to-find as the primary metric).
- Helped prepare and deliver the **presentation for idea disclosure**, covering the problem, the target users (patients and pharmacy owners) and the expected outcome.
- Reviewed the technology stack and development plan finalized by Sourabh Chhabra so the analysis and design work would match the planned Spring Boot and MySQL implementation.

## Week 3 (Aug 17 - Aug 23): Data Flow, UML and ER Diagrams
- Prepared the **Data Flow Diagrams** (level 0 context diagram, level 1 and level 2), showing how patients, store staff and the admin exchange data with the MedFinder system and its data stores.
- Designed the **Entity–Relationship diagram** covering users, stores, medicines, inventory and reservations, with keys and relationships.
- Drew the first version of the **Use Case diagram** for the patient, store staff and admin roles (search, filter, check availability, reserve, manage inventory, register and verify store).

## Week 4 (Aug 24 - Aug 30): Diagram Refinement & Consistency
- Refined the DFD processes and data store names so they matched the flows Madhav Gupta was modelling in the **Activity Diagrams**.
- Cross-checked the ER diagram against the planned search and reservation flows to make sure every entity used in a flow had a place in the data model.
- Kept all diagram files organised in the repository's `docs/diagrams` folder for the team to reuse.

## Week 5 (Aug 31 - Sep 6): Schema Review & Location Planning
- Reviewed Madhav Gupta's **MySQL schema design** against the ER diagram and confirmed that store latitude and longitude were included, since distance ranking depends on them.
- Planned the approach for the nearby-store feature: use the browser's location, compute the great-circle (haversine) distance to each store, and let the user sort results by distance.
- Listed the cases the location logic had to handle: location permission denied, stores with missing coordinates, and a user far from every store.

## Week 6 (Sep 7 - Sep 13): Availability, Store-Distance & Location Logic
- Implemented the **availability, store-distance and location logic**: the haversine distance calculation between the user's coordinates and each pharmacy, and a "km away" label shown with each search result.
- Built the **nearby store locator**, using the browser Geolocation API to detect the user's position and a Leaflet map to show verified pharmacies as markers.
- Added sorting of search results by distance alongside Sourabh Chhabra's price sorting, and tested it with the seeded pharmacies and known coordinates.
- Coordinated with Sourabh Chhabra and Madhav Gupta so the locator worked with the `/api/search` results end to end in the prototype.

## Week 7 (Sep 14 - Sep 20): Integration & Locator Refinement
- Integrated the locator with the merged repository and fixed small issues found when the search results, map and sort controls were used together.
- Made the interface behave sensibly when location access is denied, so search still works and only distance sorting is unavailable.
- Helped the team check that the displayed distances were reasonable against hand-checked coordinates.

## Week 8 (Sep 21 - Sep 27): Prototype Stabilization
- Re-tested search, price sorting, distance sorting and the map after each merge to keep the prototype stable.
- Noted open issues and improvement ideas (fuzzy medicine matching, reservation handling) for discussion with the team after the prototype stage.
- Supported the preparation of the **prototype stage report**, reviewing the architecture and module descriptions for accuracy.

## Week 9 (Sep 28 - Oct 4): Preparation for UML Modeling
- Reviewed the Activity Diagrams, DFDs and database schema to identify the interactions that the remaining UML diagrams had to capture: medicine search, stock check, reservation and store notification.
- Agreed with Madhav Gupta on the scope, lifelines and notation to use for the next set of diagrams before modelling began.

## Week 10 (Oct 5 - Oct 11): Sequence Diagrams
- Worked with Madhav Gupta to design the **Sequence Diagram** with the Patient, WebClient, REST API, Database and Store staff lifelines.
- Modelled the search flow (search request, inventory query, ranked results) and the reserve flow (availability check, stock hold, store notification), including the alternative paths for results found or not found and for in stock or out of stock.

## Week 11 (Oct 12 - Oct 18): Class Diagram Design
- Designed the **Class Diagram**, with a `User` base class specialised into Patient, Store Staff and Admin, and with Store, Medicine, Inventory and Reservation classes.
- Defined attributes and operations for each class (for example searching and reserving for patients, managing inventory for store staff, and verifying stores for admins) and the multiplicities between them.

## Week 12 (Oct 19 - Oct 25): Class Diagram Finalization
- Finalized the **Class Diagram** after review with Madhav Gupta, aligning attribute names and relationships with the implemented entities and the database tables.
- Started gathering the object interactions and runtime components needed for the Collaboration and Deployment Diagrams.

## Week 13 (Oct 26 - Nov 1): Collaboration & Deployment Diagrams
- Worked with Madhav Gupta to design the **Collaboration Diagram**, showing how the patient, web client, system, inventory and reservation objects exchange numbered messages during search and reservation.
- Co-designed the **Deployment Diagram**, mapping the browser client, the Spring Boot application server and the MySQL database server to their nodes and showing the connections between them.

## Week 14 (Nov 2 - Nov 8): Diagram Finalization & Consolidation
- Finalized the Collaboration and Deployment Diagrams with Madhav Gupta and checked that they agreed with the sequence and class diagrams.
- Helped consolidate the complete set of design diagrams in `docs/diagrams` with clear file names, so they could be placed in the final report.

## Week 15 (Nov 9 - Nov 15): Documentation & Presentation Planning
- Reviewed the documentation structure in the repository, including the journals and the GitHub Pages site, to find gaps before final submission.
- Drafted the outline of the **final project presentation** in the required order: Introduction, Background, Problem Statement, Our Solution and Results.

## Week 16 (Nov 16 - Nov 22): Test Case Support & Presentation Drafting
- Supported Sourabh Chhabra's **test case** preparation by contributing location and distance scenarios: location allowed, location denied, sorting by distance, and results from verified pharmacies only.
- Drafted the presentation slides for the problem, background and solution sections, using the diagrams prepared earlier.

## Week 17 (Nov 23 - Nov 29): Final Review, Presentation, Demo & Submission
- Took part in the team review to **finalize all diagrams and test cases**, checking they were consistent with the implemented system.
- Prepared the **final project presentation** and the **live demonstration** flow: search, distance sorting and map, reservation, and the owner and admin screens.
- Contributed to the **final project report and documentation** with the full team and took part in the **final project submission** on Nov 29.

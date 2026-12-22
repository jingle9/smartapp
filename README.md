# My Allergy Passport

A patient-facing SMART on FHIR educational prototype built from the starter app. It reads the signed-in patient's identity and recorded allergies and intolerances, groups recorded allergens by their FHIR category and shows reaction history when available, and can generate a SMART Health Link for synthetic test data. It does not diagnose allergies or predict reaction severity.

## Launch

1. Open https://jingle9.github.io/smartapp/ and select **Sign in with a demo patient** (or open https://jingle9.github.io/smartapp/launch.html).
2. Choose Morgan Bennett (adult, seven allergies: two medication, two food, three environment) or Ethan Parker (child, four allergies: one medication, two food, one environment). Each fictional patient has a stable fixture identifier. Before SMART sign-in, the app checks the selected fixture's Patient and AllergyIntolerance identifiers, restores missing synthetic records automatically if needed, verifies completeness, then discovers the current sandbox patient ID. For the main demonstration, Morgan alone is sufficient. Ethan is an additional synthetic test case, not a caregiver proxy authorization scenario.
3. Review the allergy cards. Dates display only the recorded date portion, without modifying the original data.
4. Review the recorded allergens, status and available reactions, and select **Create health link** if you want to test sharing.
5. Sign out before changing patients. Use only synthetic data.

The sender and receiver share passport.css, passport-icon.svg and allergy-ui.js. GitHub Pages serves these root files directly, with no build step. Keep Pages configured for the main branch / (root). Health check: https://jingle9.github.io/smartapp/health.html.

## SMART configuration and data flow

- Patient standalone launch; R4 SMART Health IT sandbox, issuer constructed in launch.html.
- Public client ID: my_web_app; no client secret; redirect URI: index.html.
- Requested scope: `launch/patient openid fhirUser patient/Patient.read patient/AllergyIntolerance.read`.
- `FHIR.oauth2.authorize()` starts authorization, then `FHIR.oauth2.ready()` resolves to an authorized client. The patient context determines the patient ID.
- `client.patient.read()` obtains Patient. `client.request("AllergyIntolerance?patient=" + encodeURIComponent(id) + "&_count=100", {pageLimit:0, flat:true})` retrieves all allergy search pages as an array. No other clinical FHIR resource types are retrieved or written by the app. Before authorization, the sandbox-only fixture check requests only IDs, identifiers and patient references for the selected fictional demo patient; missing test resources are restored through a conditional-create transaction. All clinical display reads remain SMART-authorized.
- AllergyIntolerance.patient references Patient. The code, clinicalStatus, verificationStatus, criticality, recordedDate, and every reaction's manifestation, severity, onset and substance drive the cards. The app displays and filters the recorded FHIR category without inferring it from the allergen name; missing or unsupported categories are shown as Unclassified. All eleven custom demo allergy records have verified category values. Illustrative pictograms use the recorded substance name when recognized; unknown substances have a generic icon. The original resources are not changed.
- Missing clinical or confirmation status, criticality, record date, reaction severity and reaction date are labeled Not recorded. If no reaction details are present, a concise “No reaction details recorded” message is displayed instead of an empty reaction panel. Missing data does not mean no reaction occurred. An empty search is not a declaration of no allergies. Historical, negative, refuted and entered-in-error data are separated from active records; conflicting negative statements remain visible. Clinical status and criticality are reported, not calculated. Sandbox category values may be inaccurate.
- No caregiver proxy authorization is implemented; both fixtures use the same synthetic patient-context SMART launch.

## Synthetic test data and sandbox recovery

[synthetic-allergy-adult.json](synthetic-allergy-adult.json) is a FHIR transaction Bundle with one fictional Patient and seven AllergyIntolerance resources. It was successfully imported into the public R4 sandbox on 2026-12-22. The sandbox assigns resource IDs and resolves the patient references automatically. Morgan deliberately includes three missing-data examples: shrimp reaction severity is absent, house dust mite reaction date is absent, and tree pollen has no recorded reaction details. The amoxicillin record retains its complete documented reaction for demonstration.

[synthetic-allergy-child.json](synthetic-allergy-child.json) is a separate FHIR transaction Bundle with Ethan Parker and four AllergyIntolerance resources. It was imported and verified on 2026-12-22. Both files contain synthetic data only.

The sandbox can periodically reset. On each demo sign-in, `launch.html` loads the selected checked-in synthetic fixture and checks its stable identifiers on the public R4 sandbox. If the expected Patient and allergy records are already present, no write is made. If any are missing, it sends the fixture transaction Bundle via HTTP POST to `https://r4.smarthealthit.org/` with content type `application/fhir+json`. The bundle uses conditional-create requests (`ifNoneExist`) to preserve existing records and prevent duplicates. The app then verifies the expected identifiers before starting SMART authorization. If restoration fails or identifiers are ambiguous, sign-in stops with an error. No GitHub Actions schedule or manual setup is required under normal sandbox conditions. The write destination and two fixture paths are hard-coded; only tagged synthetic fixture resources are submitted. Never load real data. CORS preflight and conditional transaction submission for both existing fixtures were verified on 2026-12-22; simulated missing-data and failure cases were also tested.

## Sharing and privacy

The share button is restricted to the SMART Health IT test environment. It builds an allergy-only FHIR document Bundle, omitting entries marked entered-in-error, with Patient demographics, Composition and AllergyIntolerance entries. The original allergy category values are preserved in the shared document and may be inaccurate in the sandbox. It is not a complete International Patient Summary or a claim of validated IPS conformance. On an explicit share click, JOSE encrypts the document (JWE A256GCM), uploads encrypted data to the starter app's public demo API (api.vaxx.link), and creates a SMART Health Link whose QR code includes the decryption key. The QR opens our read-only shared.html viewer. The viewer decodes the SHL payload, requests its manifest, downloads the encrypted file and decrypts it locally with browser Web Crypto. It never sends the key to the host. It reuses the category cards and displays original recorded symptoms, reaction severity, dates, verification and criticality. The receiver supports this app's single-file, unflagged demo links only; it is not a general-purpose SHL viewer. Previously generated QR codes still point to the original external viewer; generate a new QR code to use the new page. Anyone who receives the link can access the shared data. Never use real patient data or put health links, access tokens, or passwords in this public repository. The only FHIR writes are the pre-launch conditional creates for missing synthetic fixture records. The authorized patient-facing clinical view remains read-only. Sign out clears the browser's local SMART session; it does not revoke an already issued health link.

## Contributions

Compared with the starter app: new allergy passport UI, category-grouped allergen cards, local pictograms, explicit status and reaction history, missing-data and error handling, patient-scoped paginated search, narrowed scope, automatic synthetic fixture restoration, and allergy-only sharing. The original standalone OAuth flow, static hosting, and SMART Health Link mechanism are retained.

References: [FHIR R4 AllergyIntolerance](https://hl7.org/fhir/R4/allergyintolerance.html), [SMART App Launch](https://hl7.org/fhir/smart-app-launch/), [SMART Health Links](https://hl7.org/fhir/uv/smart-health-cards-and-links/links-specification.html).

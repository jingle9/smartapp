# My Allergy Passport

An adult-first patient-facing SMART on FHIR educational prototype built from the starter app. It reads the signed-in patient's identity and recorded allergies and intolerances, displays all recorded allergens without category filters and shows reaction history when available, and can generate a SMART Health Link for synthetic test data. It does not diagnose allergies or predict reaction severity.

## Launch

1. Open https://jingle9.github.io/smartapp/ and select **Sign in with a demo patient** (or open https://jingle9.github.io/smartapp/launch.html).
2. The login picker is limited to two synthetic patients with 10 allergy records each: Reyna Ziemann (adult) and Versie Botsford (child). The records were verified in the public R4 sandbox on 2026-12-22. Sandbox contents can change. The child demonstrates patient-context sign-in, not caregiver proxy access.
3. Review the allergy cards. Dates display only the recorded date portion, without modifying the original data.
4. Review the recorded allergens, status and available reactions, and select **Create health link** if you want to test sharing.
5. Sign out before changing patients. Use only synthetic data.

GitHub Pages serves these root files directly, with no build step. Keep Pages configured for the main branch / (root). Health check: https://jingle9.github.io/smartapp/health.html.

## SMART configuration and data flow

- Patient standalone launch; R4 SMART Health IT sandbox, issuer constructed in launch.html.
- Public client ID: my_web_app; no client secret; redirect URI: index.html.
- Requested scope: `launch/patient openid fhirUser patient/Patient.read patient/AllergyIntolerance.read`.
- `FHIR.oauth2.authorize()` starts authorization, then `FHIR.oauth2.ready()` resolves to an authorized client. The patient context determines the patient ID.
- `client.patient.read()` obtains Patient. `client.request("AllergyIntolerance?patient=" + encodeURIComponent(id) + "&_count=100", {pageLimit:0, flat:true})` retrieves all allergy search pages as an array. No other FHIR resources are retrieved or written.
- AllergyIntolerance.patient references Patient. The code, clinicalStatus, verificationStatus, criticality, recordedDate, and every reaction's manifestation, severity, onset and substance drive the cards. Since the sandbox has inconsistent category values, the app does not display or infer allergen categories. Illustrative pictograms use the recorded substance name when recognized; unknown substances have a generic icon. The original resources are not changed.
- Missing clinical or confirmation status is labeled Not recorded; date, criticality and reaction detail fields are shown only when available. An empty search is not a declaration of no allergies. Historical, negative, refuted and entered-in-error data are separated from active records; conflicting negative statements remain visible. Clinical status and criticality are reported, not calculated. Sandbox category values may be inaccurate.
- There is no caregiver proxy authorization; the child example is a synthetic patient-context demonstration only.

## Sharing and privacy

The share button is restricted to the SMART Health IT test environment. It builds an allergy-only FHIR document Bundle, omitting entries marked entered-in-error, with Patient demographics, Composition and AllergyIntolerance entries. The original allergy category values are preserved in the shared document and may be inaccurate in the sandbox. It is not a complete International Patient Summary or a claim of validated IPS conformance. On an explicit share click, JOSE encrypts the document (JWE A256GCM), uploads encrypted data to the starter app's public demo API (api.vaxx.link), and creates a SMART Health Link whose QR code includes the decryption key. Anyone who receives the link can access the shared data. Never use real patient data or put health links, access tokens, or passwords in this public repository. No FHIR resources are created/updated on the sandbox. Sign out clears the browser's local SMART session; it does not revoke an already issued health link.

## Contributions

Compared with the starter app: new adult allergy passport UI, unclassified allergen cards, local pictograms, explicit status and reaction history, missing-data and error handling, patient-scoped paginated search, narrowed scope, and allergy-only sharing. The original standalone OAuth flow, static hosting, and SMART Health Link mechanism are retained.

References: [FHIR R4 AllergyIntolerance](https://hl7.org/fhir/R4/allergyintolerance.html), [SMART App Launch](https://hl7.org/fhir/smart-app-launch/), [SMART Health Links](https://hl7.org/fhir/uv/smart-health-cards-and-links/links-specification.html).

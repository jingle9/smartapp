# My Allergy Passport

**A patient-facing SMART on FHIR app for viewing and sharing recorded allergy information.**

- **Live app:** <https://jingle9.github.io/smartapp/>
- **Source repository:** <https://github.com/jingle9/smartapp>
- **Patient sign-in:** <https://jingle9.github.io/smartapp/launch.html>
- **Health check:** <https://jingle9.github.io/smartapp/health.html>

> Educational prototype using synthetic SMART Health IT sandbox data only.

![My Allergy Passport welcome page](docs/screenshots/homepage.webp)

## 1. Launch instructions

1. Open the live app and click **Sign in**. The app checks and, if necessary, restores the two synthetic demo patients before starting SMART sign-in.
2. On the SMART Health IT R4 sandbox login page, choose **Morgan Bennett**, enter a demo password, click **Login**, then **Approve**.
3. Confirm that 7 allergy records appear. Select **Medication** to see 2 records, then **All records** to restore the full list.
4. Click **Create health link** and **Open shared passport**, or scan the QR code. The shared view includes all available valid allergy records, regardless of the selected filter.
5. Sign out before repeating with **Ethan Parker**, the child demo patient.

| Demo patient | Total | Medication | Food | Environment |
| --- | ---: | ---: | ---: | ---: |
| Morgan Bennett (adult) | 7 | 2 | 2 | 3 |
| Ethan Parker (child) | 4 | 1 | 2 | 1 |

No launcher setup is needed; settings are in `launch.html`. GitHub Pages serves the main branch from the repository root with no build step or separate application backend. The Health check page verifies static hosting.

## 2. Purpose and features

Patients often need to recall and communicate allergies and previous reactions. My Allergy Passport helps patients view their own authorized allergy records and share them with healthcare professionals. The adult and child demo accounts are independent. Unlike the starter app's general patient summary, this app focuses specifically on allergies and intolerances.

### Changes to the starter app

| Change | Why and effect |
| --- | --- |
| Allergy passport layout and icons | Makes recorded allergens easy to recognize and review |
| Patient-scoped AllergyIntolerance search and category filters | Retrieves relevant allergy records rather than unrelated clinical data |
| Reaction and status cards | Helps patients recall and communicate prior reactions, not simply the allergen name |
| Explicit missing-data handling | Avoids misleading inference when a field is absent |
| Two synthetic fixtures and restoration | Makes the demo reproducible after sandbox data resets |
| Allergy-only encrypted QR sharing and custom viewer | Allows a recipient to review the complete recorded allergy details, including criticality |

The starter app's static GitHub Pages architecture, SMART authorization flow and encrypted SMART Health Link mechanism are retained and adapted.

## 3. FHIR resources and requests

The app reads **FHIR R4** Patient and AllergyIntolerance resources using the authorized patient context.

| Resource | Example GET request | Used for |
| --- | --- | --- |
| Patient | `Patient/{id}` | Name, age, birth date and gender |
| AllergyIntolerance | `AllergyIntolerance?patient={id}&_count=100` | Allergen, category, status, recorded dates and previous reactions |

```mermaid
flowchart LR
    P["Patient<br/>id, name, birthDate, gender"]
    A["AllergyIntolerance<br/>code, category, status, criticality"]
    R["reaction[]<br/>manifestation, severity, onset, description"]
    A -->|"patient.reference → Patient/id"| P
    A -->|"contains zero or more"| R
```

A reaction is an element of AllergyIntolerance, not a separate resource. Multiple allergy records may refer to the same Patient.

In `index.html`, `loadRecord()` calls `client.patient.read()` and `loadAllergies()`. The latter uses:

```javascript
var result = await client.request(
  "AllergyIntolerance?patient=" + encodeURIComponent(id) + "&_count=100",
  {pageLimit: 0, flat: true}
);
```

The server returns a search Bundle; the library follows subsequent pages and returns a flat array. The app also checks each allergy's patient reference. `allergy-ui.js` renders and filters the recorded categories and reaction fields. Missing or unsupported categories appear as Unclassified rather than being inferred from substance names.

| FHIR field | Use in the app |
| --- | --- |
| Patient.name, birthDate, gender | Patient heading, age and demographics |
| AllergyIntolerance.patient | Associates each record with the authorized patient |
| code.text / code.coding | Recorded allergen name |
| category | Group and filter by the recorded FHIR category |
| clinicalStatus | Active, inactive or resolved status |
| verificationStatus | Confirmation status, including unconfirmed |
| recordedDate | Date the allergy was recorded |
| reaction[].manifestation | Symptoms of a recorded reaction |
| reaction[].severity / onset | Severity and date of that specific reaction |
| reaction[].description / substance | Additional recorded details |
| criticality | Recorded potential risk; displayed in the shared viewer, not the patient cards |

**Criticality and reaction severity are not the same.** The former is the recorded assessment of potential harm from future exposure, and the latter describes a particular past reaction. The app reports both values as documented without calculating either.

## 4. SMART workflow and settings

| Setting | Value |
| --- | --- |
| Launch type | Patient standalone (`3` in the sandbox launch options) |
| Issuer (iss) | `https://launch.smarthealthit.org/v/r4/sim/{encoded launchOptions}/fhir`; contains the two current synthetic patient IDs |
| Client ID | `my_web_app` — public application identifier, not a client secret or access token |
| Scopes | `launch/patient openid fhirUser patient/Patient.read patient/AllergyIntolerance.read` |
| Redirect URI | `https://jingle9.github.io/smartapp/index.html` (configured as `index.html`); must match the registered URI in a registered environment |

`launch/patient` requests the patient context; `openid` and `fhirUser` request identity information. The final two scopes request read access to Patient and AllergyIntolerance, subject to the permissions granted.

The SMART JavaScript client library discovers the authorization and token endpoints from `{iss}/.well-known/smart-configuration`. In `launch.html`, `FHIR.oauth2.authorize()` initiates sign-in; in `index.html`, `FHIR.oauth2.ready()` processes the callback, exchanges the code for an access token using PKCE (S256), and returns an authorized FHIR client. The library sends the token as an Authorization Bearer header on FHIR requests.

```mermaid
sequenceDiagram
    actor P as Patient
    participant L as launch.html
    participant S as SMART authorization server
    participant I as index.html
    participant F as Authorized FHIR API
    P->>L: Sign in
    L->>L: Prepare both synthetic demo fixtures
    L->>S: FHIR.oauth2.authorize(settings)
    S->>P: Patient Login and permission screen
    P->>S: Select patient, Login, Approve
    S-->>I: Redirect with authorization code and state
    I->>S: ready() exchanges code and PKCE verifier for token
    S-->>I: Access token and authorized patient context
    I->>I: FHIR client library returns authorized client
    I->>F: client.patient.read()
    F-->>I: Patient JSON
    I->>F: client.request(AllergyIntolerance?patient=id)
    F-->>I: Search Bundle pages
    I->>I: Filter patient references and render cards
    I-->>P: Allergy passport
```

## 5. Accurate information and responsible development

- **Missing information:** missing severity and dates show **Not recorded**. A missing reaction shows **No reaction details recorded.** A successful empty search says **No allergy records are available. This does not mean there are no allergies.** A failed request instead shows an error and does not enable sharing of unavailable records.
- **Clinical accuracy:** the app preserves recorded categories and statuses, separates historical, negative and invalid records, and does not infer diagnoses, treatment recommendations or reaction severity.
- **Synthetic data:** only fictional test records are used. The authorized clinical view is read-only; the sandbox-specific fixture restoration is explained separately below.
- **Secret protection:** passwords are handled by the sandbox authorization server. The app is a public client without a client secret. Access tokens are stored in the browser session by the client library, not hard-coded. SHL management tokens and encryption keys are generated or obtained at runtime. Do not commit credentials, tokens, keys or generated health links. The recording must not expose access or management tokens; demonstrate QR sharing using fictional records only. Sign out clears the local SMART session.
- **Limitations:** the app displays the allergy records returned by the sandbox, not a complete health record. Caregiver proxy access is not implemented due to limitations of the SMART Health IT sandbox used for this demonstration. Parents can use the child's demo account but cannot access the child's record from their own account. Production EHR deployment and clinical decision support are outside scope.

![Missing allergy information examples](docs/screenshots/missing-information.webp)

*Examples from Morgan's synthetic record: missing shrimp severity, house dust mite reaction date, and tree pollen reaction details.*

## 6. Synthetic test data and automatic restoration

The checked-in FHIR transaction Bundles are [synthetic-allergy-adult.json](synthetic-allergy-adult.json) (one Patient, seven allergies) and [synthetic-allergy-child.json](synthetic-allergy-child.json) (one Patient, four allergies). All records are fictional, tagged as synthetic, and have stable fixture identifiers. They were imported and verified in the R4 public test sandbox on December 22, 2026.

The sandbox may periodically reset. On each sign-in, launch.html checks the two fixtures' stable identifiers, not hard-coded server-assigned IDs. If a fixture is incomplete, it submits its original transaction Bundle to the public R4 sandbox using conditional-create requests (ifNoneExist). Existing matching resources are preserved; the app checks the expected identifiers again before continuing. If the data remain incomplete or ambiguous, sign-in stops and displays an error with a retry option.

```mermaid
sequenceDiagram
    participant L as launch.html
    participant B as Bundled synthetic JSON
    participant F as Public R4 sandbox
    loop Each of two demo patients
        L->>B: loadFixture()
        B-->>L: Validate tagged transaction Bundle
        L->>F: inspectFixture() — search stable identifiers
        F-->>L: Existing identifiers and references
        alt Data missing
            L->>F: POST transaction with ifNoneExist
            F-->>L: Transaction response
            L->>F: Verify expected identifiers again
            F-->>L: Completeness and current patient ID
        else All data present
            L->>L: Reuse current patient ID; no write
        end
    end
    L->>L: Verify two distinct IDs
    L->>L: Start SMART authorize() with both IDs
```

This mechanism is sandbox-specific and does not require a scheduled job or manual setup under normal conditions. Before authorization, only the fixed synthetic fixtures and their identifiers/references are checked; if needed, the validated bundles are written to https://r4.smarthealthit.org/ using HTTP POST with application/fhir+json. The authorized patient-record view remains read-only. Never apply this recovery procedure to real clinical records.

## 7. SMART Health Link and Kill the Clipboard

Patients can share their allergy records with healthcare professionals instead of repeatedly entering them on intake forms. Parents can also share a child's allergy information with a school, daycare center or after-school program using the child's demo account.

In `index.html`, `allergyBundle()` builds a FHIR document Bundle with Composition, Patient and AllergyIntolerance entries, excluding entered-in-error records. `createHealthLink()` generates a random 32-byte key, encrypts the document locally with JOSE (JWE A256GCM), uploads the encrypted file to the public demo SHL service and creates a SMART Health Link. `drawQr()` displays a QR code containing the URL of our custom `shared.html` viewer.

```mermaid
sequenceDiagram
    actor P as Patient
    participant I as index.html
    participant H as api.vaxx.link
    participant V as shared.html / shared.js
    actor R as Recipient
    P->>I: Create health link
    I->>I: allergyBundle() — build FHIR document
    I->>I: Generate random 32-byte key; JOSE encrypts locally
    I->>H: POST /api/shl
    H-->>I: Link ID and management token
    I->>H: POST encrypted JWE file with management token
    H-->>I: Upload accepted
    I->>I: Build SHL payload with URL, key and label
    I-->>P: QR code containing viewer URL
    R->>V: Open link / scan QR
    V->>H: Request manifest and encrypted file
    H-->>V: Encrypted document
    V->>V: Decrypt locally with browser Web Crypto
    V-->>R: Read-only allergy passport, including criticality
```

The public demo server receives the encrypted file, not the plaintext or key. The decryption key is in the viewer URL fragment; anyone holding the full link or QR code can read the snapshot. Signing out does not revoke previously generated links. The snapshot is not automatically updated. A production deployment would need a private hosting and access-control arrangement. This is an allergy-only FHIR document, not a complete or validated IPS; the viewer supports this app's single-file demo links only.

## 8. Source files and dependencies

| File | Purpose |
| --- | --- |
| [launch.html](launch.html) | Fixture restoration and SMART authorization |
| [index.html](index.html) | Authorized retrieval, document creation and QR sharing |
| [allergy-ui.js](allergy-ui.js) | Rendering, filtering and missing-data handling |
| [shared.html](shared.html), [shared.js](shared.js) | Recipient viewer and local decryption |
| [passport.css](passport.css), [passport-icon.svg](passport-icon.svg) | Visual design |
| [health.html](health.html) | Static hosting check |
| `.nojekyll` | Serve files unchanged on GitHub Pages |

### Dependencies

- FHIR Client Library (fhirclient 3.0.1) — SMART authorization and FHIR API requests.
- QRCode.js (qrcodejs 1.0.0) — QR code generation.
- JOSE (4.15.5) — FHIR document encryption for sharing.

Library versions are independent of the FHIR R4 standard version.

## 9. Final acceptance testing

Live GitHub Pages / SMART Sandbox tests performed on December 22, 2026, using the two synthetic patients. The rendered data were cross-checked against the committed synthetic fixtures.

| Test | Result and evidence |
| --- | --- |
| Homepage and static hosting | Pass — Sign in, QR sharing description and Health check displayed; health page returned OK |
| SMART patient list and authorization | Pass — both synthetic names and no unrelated patients appeared in the login list; both authorized successfully |
| Morgan | Pass — 7 entries (2 medication, 2 food, 3 environment); medication filter showed 2 |
| Ethan | Pass — 4 entries (1 medication, 2 food, 1 environment); food filter showed 2 |
| Reaction and status display | Pass — recorded symptoms, severity, dates and confirmation matched the fixtures |
| Missing data | Pass — Morgan's shrimp severity, house dust mite onset, tree pollen reaction details, and Ethan's grass pollen onset remained explicitly missing |
| Sign-out and different patient | Pass — returned to homepage, then successfully signed in as the other patient without showing the previous record |
| QR generation and recipient viewer | Pass — generated QR and opened its corresponding shared-passport link; decrypted all 7 Morgan entries even when sender filtered to medication |
| Criticality in receiver | Pass — receiver kept recorded criticality, including Unable to assess, independently of reaction severity |
| Automatic restoration logic | Pass (simulated) — complete fixture no write, missing patient and partial record restored, duplicate ID and failed write stopped authorization |
| Secret-handling review | Reviewed current main application source and synthetic fixtures for runtime-only credentials and test data; not a full repository-history or professional security audit |

The final live tests used existing sandbox fixtures; no public sandbox records were deliberately deleted. Conditional-create behavior had also been verified against the live sandbox on December 22. Physical phone-camera scanning, forced server reset, production deployment, and independent security conformance have not been tested in this acceptance run. The QR was generated and its corresponding viewer link tested end-to-end.

## References

[FHIR R4](https://hl7.org/fhir/R4/) · [AllergyIntolerance](https://hl7.org/fhir/R4/allergyintolerance.html) · [SMART App Launch](https://hl7.org/fhir/smart-app-launch/) · [SMART Health Links](https://hl7.org/fhir/uv/smart-health-cards-and-links/links-specification.html)

## HL7 Break the Code Credential Mapping

| Requirement | README sections |
| --- | --- |
| 1. Working app and clear purpose | [Launch instructions](#1-launch-instructions), [Purpose and features](#2-purpose-and-features) |
| 2. FHIR data retrieval and use | [FHIR resources and requests](#3-fhir-resources-and-requests) |
| 3. SMART workflow and settings | [SMART workflow and settings](#4-smart-workflow-and-settings) |
| 4. Accurate and understandable information | [Accurate information and responsible development](#5-accurate-information-and-responsible-development) |
| 5. Responsible development | [Accurate information and responsible development](#5-accurate-information-and-responsible-development), [Synthetic test data and automatic restoration](#6-synthetic-test-data-and-automatic-restoration) |
| 6. Patient-facing Kill the Clipboard feature (Optional) | [SMART Health Link and Kill the Clipboard](#7-smart-health-link-and-kill-the-clipboard) |

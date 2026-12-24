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

Patients often need to recall and communicate allergies and previous reactions. Unlike the starter app's general patient summary, My Allergy Passport focuses on allergy information and offers:

- Category-grouped allergy cards, illustrative icons and filters.
- Clinical and verification status, record dates, symptoms, reaction severity and dates, when recorded.
- Clear missing-data messages instead of assumptions.
- An allergy-only SMART Health Link and QR code with a custom read-only recipient view.
- Two synthetic test fixtures with automatic restoration after sandbox resets.

The app is intended for patients viewing their own authorized record. The adult and child demo accounts are independent.

## 3. FHIR resources and requests

The app reads **FHIR R4** Patient and AllergyIntolerance resources using the authorized patient context.

| Resource | Example GET request | Used for |
| --- | --- | --- |
| Patient | `Patient/{id}` | Name, age, birth date and gender |
| AllergyIntolerance | `AllergyIntolerance?patient={id}&_count=100` | Allergen, category, status, recorded dates and previous reactions |

```mermaid
flowchart LR
    A[AllergyIntolerance] -->|"patient.reference"| P[Patient]
    A -->|"contains zero or more"| R["reaction: manifestation, severity, onset, description"]
```

A reaction is an element of AllergyIntolerance, not a separate resource. Multiple allergy records may refer to the same Patient.

In `index.html`, `loadRecord()` calls `client.patient.read()` and `loadAllergies()`. The latter uses:

```javascript
var result = await client.request(
  "AllergyIntolerance?patient=" + encodeURIComponent(id) + "&_count=100",
  {pageLimit: 0, flat: true}
);
```

The server returns a search Bundle; the library follows subsequent pages and returns a flat array. The app also checks each allergy's patient reference. `allergy-ui.js` renders and filters the recorded categories and reaction fields. Criticality (potential risk of future exposure) is shown in the shared view and is distinct from the severity of a particular previous reaction.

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
    actor U as Patient
    participant L as launch.html
    participant A as SMART authorization server
    participant I as index.html
    participant F as FHIR API
    U->>L: Sign in
    L->>A: authorize(settings)
    A-->>U: Login and approval
    U->>A: Approve
    A-->>I: Redirect with authorization code and state
    I->>A: ready(): exchange code and PKCE verifier
    A-->>I: Access token and patient context
    I->>I: Library returns authorized client
    I->>F: Read Patient and search AllergyIntolerance
    F-->>I: FHIR data
    I-->>U: Display allergy records
```

## 5. Accurate information and responsible development

- **Missing information:** missing severity and dates show **Not recorded**. A missing reaction shows **No reaction details recorded.** A successful empty search says **No allergy records are available. This does not mean there are no allergies.** A failed request instead shows an error and does not enable sharing of unavailable records.
- **Clinical accuracy:** the app preserves recorded categories and statuses, separates historical, negative and invalid records, and does not infer diagnoses, treatment recommendations or reaction severity.
- **Synthetic data:** the adult and child fixtures are [synthetic-allergy-adult.json](synthetic-allergy-adult.json) and [synthetic-allergy-child.json](synthetic-allergy-child.json). The app checks their stable identifiers and conditionally creates missing synthetic resources in the public R4 sandbox before authorization. The authorized clinical view is read-only.
- **Secret protection:** passwords are handled by the sandbox authorization server. The app is a public client without a client secret. Access tokens are stored in the browser session by the client library, not hard-coded. SHL management tokens and encryption keys are generated or obtained at runtime. Do not commit credentials, tokens, keys or generated health links. The recording must not expose access or management tokens; demonstrate QR sharing using fictional records only. Sign out clears the local SMART session.
- **Limitations:** the app displays the allergy records returned by the sandbox, not a complete health record. Caregiver proxy access is not implemented due to limitations of the SMART Health IT sandbox used for this demonstration. Parents can use the child's demo account but cannot access the child's record from their own account. Production EHR deployment and clinical decision support are outside scope.

![Missing allergy information examples](docs/screenshots/missing-information.webp)

*Examples from Morgan's synthetic record: missing shrimp severity, house dust mite reaction date, and tree pollen reaction details.*

### Synthetic fixture restoration

```mermaid
flowchart TD
    A[Start sign-in] --> B[Check both fixtures by stable identifiers]
    B --> C{Records complete?}
    C -->|Yes| F[Use current patient IDs]
    C -->|No| D[POST conditional-create transaction]
    D --> E[Verify expected records]
    E -->|Complete| F
    E -->|Incomplete or ambiguous| X[Stop sign-in and show retry]
    F --> G[Start SMART authorization]
```

Only the fixed synthetic fixtures are restored. Existing matching resources are preserved; this mechanism is sandbox-specific and must not be used for real medical records.

## 6. SMART Health Link and Kill the Clipboard

Patients can share their allergy records with healthcare professionals instead of repeatedly entering them on intake forms. Parents can also share a child's allergy information with a school, daycare center or after-school program using the child's demo account.

In `index.html`, `allergyBundle()` builds a FHIR document Bundle with Composition, Patient and AllergyIntolerance entries, excluding entered-in-error records. `createHealthLink()` generates a random 32-byte key, encrypts the document locally with JOSE (JWE A256GCM), uploads the encrypted file to the public demo SHL service and creates a SMART Health Link. `drawQr()` displays a QR code containing the URL of our custom `shared.html` viewer.

```mermaid
sequenceDiagram
    actor U as Patient
    participant I as index.html
    participant H as api.vaxx.link
    participant V as shared.html
    actor R as Recipient
    U->>I: Create health link
    I->>I: Build Bundle and encrypt locally
    I->>H: POST /api/shl
    H-->>I: Link ID and management token
    I->>H: Upload encrypted file
    I->>I: Build SHL payload (URL, key, label)
    I-->>U: Viewer URL and QR code
    R->>V: Open link or scan QR
    V->>H: Request manifest and encrypted document
    H-->>V: Encrypted document
    V->>V: Decrypt locally with Web Crypto
    V-->>R: Read-only allergy snapshot
```

The public demo server receives the encrypted file, not the plaintext or key. The decryption key is in the viewer URL fragment; anyone holding the full link or QR code can read the snapshot. Signing out does not revoke previously generated links. The snapshot is not automatically updated. A production deployment would need a private hosting and access-control arrangement. This is an allergy-only FHIR document, not a complete or validated IPS; the viewer supports this app's single-file demo links only.

## 7. Source files, dependencies and testing

| File | Purpose |
| --- | --- |
| [launch.html](launch.html) | Fixture restoration and SMART authorization |
| [index.html](index.html) | Authorized retrieval, document creation and QR sharing |
| [allergy-ui.js](allergy-ui.js) | Rendering, filtering and missing-data handling |
| [shared.html](shared.html), [shared.js](shared.js) | Recipient viewer and local decryption |
| [passport.css](passport.css), [passport-icon.svg](passport-icon.svg) | Visual design |
| [health.html](health.html) | Static hosting check |
| `.nojekyll` | Serve files unchanged on GitHub Pages |

**Dependencies:** FHIR Client Library (fhirclient 3.0.1), QRCode.js (1.0.0), and JOSE (4.15.5). Library versions are independent of the FHIR R4 standard version.

**Verification (December 22, 2026):** both demo accounts authorized successfully; the 7 and 4 recorded entries, categories, filters, missing values and statuses matched the synthetic fixtures. Sign-out and patient switching worked. QR generation and opening the shared viewer were tested end-to-end, including recorded criticality and sharing all records despite a display filter. Fixture restoration was tested with simulated missing records; conditional create was verified on the live sandbox. Physical phone-camera scanning, a forced sandbox reset and production deployment were not tested.

## References

[FHIR R4](https://hl7.org/fhir/R4/) · [AllergyIntolerance](https://hl7.org/fhir/R4/allergyintolerance.html) · [SMART App Launch](https://hl7.org/fhir/smart-app-launch/) · [SMART Health Links](https://hl7.org/fhir/uv/smart-health-cards-and-links/links-specification.html)

## HL7 Break the Code Credential Mapping

| Requirement | README sections |
| --- | --- |
| 1. Working app and clear purpose | [Launch instructions](#1-launch-instructions), [Purpose and features](#2-purpose-and-features) |
| 2. FHIR data retrieval and use | [FHIR resources and requests](#3-fhir-resources-and-requests) |
| 3. SMART workflow and settings | [SMART workflow and settings](#4-smart-workflow-and-settings) |
| 4. Accurate and understandable information | [Accurate information and responsible development](#5-accurate-information-and-responsible-development) |
| 5. Responsible development | [Accurate information and responsible development](#5-accurate-information-and-responsible-development) |
| 6. Patient-facing Kill the Clipboard feature (Optional) | [SMART Health Link and Kill the Clipboard](#6-smart-health-link-and-kill-the-clipboard) |

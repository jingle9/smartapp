# My Allergy Passport

**A patient-facing SMART on FHIR application for viewing and sharing recorded allergy information.**

- **Live app:** <https://jingle9.github.io/smartapp/>
- **Source repository:** <https://github.com/jingle9/smartapp>
- **Patient sign-in:** <https://jingle9.github.io/smartapp/launch.html>
- **Health check:** <https://jingle9.github.io/smartapp/health.html>

> Educational prototype using synthetic SMART Health IT sandbox data only.

### Application preview

![My Allergy Passport welcome page, including Sign in and Health check](docs/screenshots/homepage.webp)

*Welcome page of the live educational app.*

## Quick start

Open the [live app](https://jingle9.github.io/smartapp/) and try the following with the SMART Health IT R4 sandbox:

1. Click **Sign in** and wait for the demo records to be verified.
2. Select **Morgan Bennett**, enter a demo password, click **Login**, then **Approve**.
3. Confirm that **7 recorded entries** appear. Select **Medication** to see 2 entries, or **All records** to return to the full list.
4. Click **Create health link**, then **Open shared passport**. The receiver view should display all 7 records, even if a category filter was selected before sharing.

For the child demo, sign out and repeat with **Ethan Parker** (4 recorded entries). See the detailed launch instructions below for more information.

## 1. Purpose and intended users

Patients may need to recall the name of a medication or food that caused a reaction, describe their previous symptoms, and share that information with healthcare professionals. My Allergy Passport brings recorded allergies and intolerances into one readable view and provides a QR code for sharing an encrypted allergy-only record.

The intended user is a patient viewing their own authorized record. The two fictional patients demonstrate adult and pediatric records independently; caregiver proxy access is not implemented due to limitations of the SMART Health IT sandbox used for this demonstration.

### Main features

- Category-grouped allergy cards with illustrative icons and filters for recorded categories.
- Clinical and confirmation status, record date, previous reaction symptoms, reaction severity and reaction date when available.
- Explicit handling of missing information, without assuming that missing records mean no allergies.
- SMART Health Link (SHL) QR code and a read-only receiver view that additionally shows recorded criticality.
- Automatic restoration of the two synthetic test fixtures when the public sandbox has missing records.

## 2. Reproducible launch instructions

1. Open [My Allergy Passport](https://jingle9.github.io/smartapp/) in a modern browser and click **Sign in**.
2. Wait while the app verifies both demo fixtures and restores any missing synthetic resources automatically.
3. On the SMART Sandbox **Patient Login** page, select one of the two fictional patients. Enter any demo password (the sandbox uses a simulated login, not real credentials). Click **Login**, then **Approve** on the authorization screen.
4. Review the patient's allergy cards. Select **All records**, **Medication**, **Food**, or **Environment** to filter the results.
5. Click **Create health link**. Use **Open shared passport** or scan the generated QR code to view the read-only shared information. A link contains the decryption key; share only with the intended recipient and only for this synthetic demo.
6. Click **Sign out** before choosing a different patient.

| Test patient | Expected entries | Medication | Food | Environment |
| --- | ---: | ---: | ---: | ---: |
| Morgan Bennett (adult) | 7 | 2 | 2 | 3 |
| Ethan Parker (child) | 4 | 1 | 2 | 1 |

Morgan is sufficient for the main demonstration. Ethan is an additional independent test case.

### Deployment

The app is hosted on GitHub Pages from the main branch, repository root. No build step or separate application backend is required. The **Health check** page verifies static hosting.

### Dependencies

- FHIR Client Library (fhirclient 3.0.1) — SMART authorization and FHIR API requests.
- QRCode.js (qrcodejs 1.0.0) — QR code generation.
- JOSE (4.15.5) — FHIR document encryption for sharing.

The app connects to a FHIR R4 sandbox; the library version numbers above are independent of the FHIR standard version.

## 3. FHIR resources and relationships

The authorized clinical view retrieves two FHIR R4 resource types. Patient contains demographics; AllergyIntolerance records a patient's allergy or intolerance, including its substance, category and reactions.

```mermaid
flowchart LR
    P["Patient<br/>id, name, birthDate, gender"]
    A["AllergyIntolerance<br/>code, category, status, criticality"]
    R["reaction[]<br/>manifestation, severity, onset, description"]
    A -->|"patient.reference → Patient/id"| P
    A -->|"contains zero or more"| R
```

A reaction is an element within AllergyIntolerance, not a separate FHIR resource. Multiple allergy records can refer to the same Patient. The app does not use Condition or Observation to infer symptoms or diagnoses.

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

## 4. SMART authorization and configuration

| Setting | Value and explanation |
| --- | --- |
| Launch type | Patient Standalone Launch. The app starts outside an EHR, and the SMART sandbox supplies the authorized patient context. |
| Issuer (iss) | `https://launch.smarthealthit.org/v/r4/sim/` + Base64URL-encoded launch options + `/fhir`. Constructed in `launch.html` with the two current synthetic patient IDs; the launcher-specific simulation segment identifies the test configuration. |
| clientId | my_web_app, a public application identifier; not a password, client secret or access token. |
| redirectUri | index.html (resolved to https://jingle9.github.io/smartapp/index.html). The authorization server returns the browser to this callback; in a registered environment it must match the configured redirect URI. |
| scope | `launch/patient openid fhirUser patient/Patient.read patient/AllergyIntolerance.read` |

`launch/patient` requests the patient context; `openid` and `fhirUser` request identity information; `patient/Patient.read` and `patient/AllergyIntolerance.read` request read access to the respective FHIR resources. Requested scopes are not a guarantee that all permissions will be granted; authorization and the actual FHIR responses determine what is accessible. Clinical data is read using the authorized client, not the public fixture-restoration endpoint.

### SMART authorization and FHIR retrieval sequence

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

The SMART JavaScript client library (fhirclient 3.0.1) handles SMART endpoint discovery and the OAuth authorization-code flow; the live authorization request uses PKCE (S256). `FHIR.oauth2.authorize()` in launch.html initiates the redirect. `FHIR.oauth2.ready()` in index.html completes the callback and resolves to a FHIR client. The access token enables authorized API requests in the selected patient context.

## 5. FHIR API requests and JSON responses

The relevant calls from index.html are:

```javascript
var patient = await client.patient.read();
var id = client.patient.id;
var result = await client.request(
  "AllergyIntolerance?patient=" + encodeURIComponent(id) + "&_count=100",
  {pageLimit: 0, flat: true}
);
```

The first call reads the Patient by the authorized ID. The second performs a patient-scoped search (GET AllergyIntolerance?patient=ID&_count=100). The server returns a searchset Bundle, whose matching resources appear under entry[].resource. The fhir-client library follows subsequent pages and returns a flat resource array; the app additionally checks each resource's patient reference.

The following abbreviated **synthetic** R4 AllergyIntolerance JSON illustrates Morgan's amoxicillin record. The patient reference is represented by a placeholder because sandbox IDs can change after a reset.

```json
{
  "resourceType": "AllergyIntolerance",
  "clinicalStatus": {
    "coding": [{"system": "http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", "code": "active"}]
  },
  "verificationStatus": {
    "coding": [{"system": "http://terminology.hl7.org/CodeSystem/allergyintolerance-verification", "code": "confirmed"}]
  },
  "code": {"text": "Amoxicillin"},
  "patient": {"reference": "Patient/<patient-id>"},
  "category": ["medication"],
  "criticality": "high",
  "recordedDate": "2018-04-13",
  "reaction": [{
    "manifestation": [
      {"text": "Anaphylaxis"},
      {"text": "Generalized hives"},
      {"text": "Lip swelling"},
      {"text": "Wheezing"}
    ],
    "severity": "severe",
    "onset": "2018-04-12"
  }]
}
```

The app reads the recorded category rather than trying to infer clinical classifications from names. Missing or unsupported categories are displayed as Unclassified, and multiple categories are grouped separately. Illustrative icons use recognized substance names; unfamiliar names receive a generic icon. No source clinical resource is changed by filtering or displaying it.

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

## 7. SMART Health Link and QR code sharing

The sharing feature supports the **Kill the Clipboard** initiative by allowing patients to share recorded allergies and reactions with healthcare professionals via a QR code instead of repeatedly typing the same information into intake forms. In the pediatric demo, a parent can sign in using the child's demo account and share the child's recorded allergies with a school, daycare center, or after-school program. Due to limitations of the SMART Health IT sandbox used for this demonstration, parents cannot access their children's records through their own accounts.

An explicit click on Create health link calls createHealthLink() in index.html. The app builds an allergy-only FHIR document Bundle containing Composition, Patient and AllergyIntolerance entries. Composition references the included Patient and allergy entries. The patient's allergy records are copied, references are updated for the document, and entries marked entered-in-error are excluded. The share includes all available records, regardless of the currently selected display filter.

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

JOSE encrypts the document using JWE (alg=dir, enc=A256GCM). The public demo host receives the encrypted file, not the plaintext document or decryption key. The key is included in the SHL payload within the viewer URL fragment. The viewer downloads and decrypts the record locally and displays symptoms, dates, severity, status, category and recorded criticality.

This is an allergy-only document, **not a complete International Patient Summary (IPS)** or a claim of validated IPS conformance. The receiver supports this app's single-file, unflagged demo links only. It is not a general-purpose SHL viewer.

## 8. Changes to the starter app

| Change | Why and effect |
| --- | --- |
| Allergy passport layout and icons | Makes recorded allergens easy to recognize and review |
| Patient-scoped AllergyIntolerance search and category filters | Retrieves relevant allergy records rather than unrelated clinical data |
| Reaction and status cards | Helps patients recall and communicate prior reactions, not simply the allergen name |
| Explicit missing-data handling | Avoids misleading inference when a field is absent |
| Two synthetic fixtures and restoration | Makes the demo reproducible after sandbox data resets |
| Allergy-only encrypted QR sharing and custom viewer | Allows a recipient to review the complete recorded allergy details, including criticality |

The starter app's static GitHub Pages architecture, SMART authorization flow and encrypted SMART Health Link mechanism are retained and adapted.

### Main source files

| File | Responsibility |
| --- | --- |
| [launch.html](launch.html) | Fixture validation, restoration, issuer creation and SMART authorization |
| [index.html](index.html) | Welcome page, authorized FHIR retrieval, document preparation and sharing |
| [allergy-ui.js](allergy-ui.js) | Shared rendering, category filters, status and missing-data formatting |
| [shared.html](shared.html), [shared.js](shared.js) | Receiver interface, manifest retrieval, local decryption and rendering |
| [passport.css](passport.css), [passport-icon.svg](passport-icon.svg) | Visual design |
| [health.html](health.html) | Static hosting health check |

## 9. Accurate and responsible data handling

- **Synthetic data:** Only fictional test patients are used. No real medical records should be uploaded or shared through this prototype.
- **Missing data:** Missing severity and dates are labeled **Not recorded**. If no reaction information exists, the page says **No reaction details recorded.**
  
  ![Synthetic allergy cards illustrating missing severity, reaction date, and reaction details](docs/screenshots/missing-information.webp)

  *Examples from Morgan Bennett's synthetic record: shrimp severity, house dust mite reaction date, and tree pollen reaction details are not recorded.*

- **Empty results vs. failed requests:** A successful search returning zero records displays **No allergy records are available. This does not mean there are no allergies.** If an allergy request fails, the app retains the patient's basic information and displays **We could not retrieve your allergy records. Please sign in again or try later.** It does not present a failed request as an empty allergy list or enable sharing of unavailable records.
- **Record coverage:** Only retrieved Patient and AllergyIntolerance data are displayed. Explicit negative statements, historical and invalid entries remain separate from current allergy records. The app does not infer that missing information establishes absence of an allergy.
- **Clinical accuracy:** Confirmed and unconfirmed records remain distinct. The source category is preserved even when a sandbox category may be inaccurate. The app provides no diagnosis, treatment recommendations or inferred reaction severity.
- **Secret protection:** The public client ID is not a secret. No client secret is needed in the browser application. The OAuth library obtains an access token at runtime for authorized FHIR requests. No real passwords, access tokens, management tokens or generated decryption keys are hard-coded into the reviewed application files. Do not commit credentials, tokens, generated keys, or live health links to the public repository. In submitted materials, never expose access tokens or management tokens; demonstrate QR sharing using fictional records only, not real patient links. The sandbox's simulated password is not a real patient credential.
- **Sharing and sign-out:** A recipient holding the link can decrypt the snapshot, so it must be treated as sensitive even though the demo uses fictional data. Sign out clears the local SMART session; it does not revoke already created links. The shared snapshot is not automatically updated when the source record changes.
- **Scope limits:** Proxy access, real EHR deployment, production security certification, complete IPS conformance and clinical decision support are outside this project's scope.

## 10. Final acceptance testing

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

- [FHIR R4 Patient](https://hl7.org/fhir/R4/patient.html)
- [FHIR R4 AllergyIntolerance](https://hl7.org/fhir/R4/allergyintolerance.html)
- [FHIR R4 HTTP and conditional create](https://hl7.org/fhir/R4/http.html)
- [SMART App Launch](https://hl7.org/fhir/smart-app-launch/)
- [SMART Health Links](https://hl7.org/fhir/uv/smart-health-cards-and-links/links-specification.html)

## HL7 Break the Code Credential Mapping

The following index maps the Fall 2026 credential requirements to the relevant sections of this technical documentation. For setup and verification, see [Reproducible launch instructions](#2-reproducible-launch-instructions) and [Final acceptance testing](#10-final-acceptance-testing).

| Credential requirement | README sections |
| --- | --- |
| Requirement 1: Working app and clear purpose | [Purpose and intended users](#1-purpose-and-intended-users); [Changes to the starter app](#8-changes-to-the-starter-app) |
| Requirement 2: FHIR data retrieval and use | [FHIR resources and relationships](#3-fhir-resources-and-relationships); [FHIR API requests and JSON responses](#5-fhir-api-requests-and-json-responses) |
| Requirement 3: SMART workflow and settings | [SMART authorization and configuration](#4-smart-authorization-and-configuration) |
| Requirement 4: Accurate and understandable information | [FHIR resources and relationships](#3-fhir-resources-and-relationships); [Accurate and responsible data handling](#9-accurate-and-responsible-data-handling) |
| Requirement 5: Responsible development | [Synthetic test data and automatic restoration](#6-synthetic-test-data-and-automatic-restoration); [Accurate and responsible data handling](#9-accurate-and-responsible-data-handling) |
| Requirement 6 (Optional): Patient-facing Kill the Clipboard feature | [SMART Health Link and QR code sharing](#7-smart-health-link-and-qr-code-sharing); [Accurate and responsible data handling](#9-accurate-and-responsible-data-handling) |

// Receive the app's own single-file, unflagged SMART Health Link.
var summary = null;
var selectedCategory = "all";
function decodeBase64url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid encoded value.");
  var normal = value.replace(/-/g,"+").replace(/_/g,"/");
  normal += "=".repeat((4-normal.length%4)%4);
  return Uint8Array.from(atob(normal),function (ch) { return ch.charCodeAt(0); });
}
// Only contact the public demo SHL host used by this app, not arbitrary URLs.
function checkedUrl(value) {
  var url = new URL(value);
  if (url.origin !== "https://api.vaxx.link" || url.username || url.password || url.hash) throw new Error("Unsupported link host.");
  return url.href;
}
async function decryptDocument(token,key) {
  var parts = token.trim().split(".");
  if (parts.length !== 5 || parts[1] !== "") throw new Error("Invalid encrypted file.");
  var header = JSON.parse(new TextDecoder().decode(decodeBase64url(parts[0])));
  if (header.alg !== "dir" || header.enc !== "A256GCM" || header.cty !== "application/fhir+json" || header.zip || header.crit) throw new Error("Unsupported encryption format.");
  var iv = decodeBase64url(parts[2]);
  var ciphertext = decodeBase64url(parts[3]);
  var tag = decodeBase64url(parts[4]);
  if (key.length !== 32 || iv.length !== 12 || tag.length !== 16) throw new Error("Invalid encrypted file.");
  var encrypted = new Uint8Array(ciphertext.length+tag.length);
  encrypted.set(ciphertext); encrypted.set(tag,ciphertext.length);
  var cryptoKey = await crypto.subtle.importKey("raw",key,{name:"AES-GCM"},false,["decrypt"]);
  var plaintext = await crypto.subtle.decrypt({name:"AES-GCM",iv:iv,additionalData:new TextEncoder().encode(parts[0]),tagLength:128},cryptoKey,encrypted);
  return JSON.parse(new TextDecoder().decode(plaintext));
}
// Read the document only; never send the decryption key or patient data to the host.
async function fetchSharedDocument(hash) {
  if (!hash.startsWith("#shlink:/")) throw new Error("Open the complete health link or scan a newly generated QR code.");
  var payload = JSON.parse(new TextDecoder().decode(decodeBase64url(hash.slice(9))));
  if (payload.flag || (payload.exp && payload.exp < Date.now()/1000)) throw new Error("Unsupported or expired health link.");
  var key = decodeBase64url(payload.key);
  if (key.length !== 32) throw new Error("Invalid link key.");
  var url = checkedUrl(payload.url);
  var manifestResponse = await fetch(url,{
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({recipient:"Allergy Passport demo viewer",embeddedLengthMax:0}),
    credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store"
  });
  if (!manifestResponse.ok) throw new Error("The shared record is unavailable or has expired.");
  var manifest = await manifestResponse.json();
  if (manifest.status === "no-longer-valid" || !Array.isArray(manifest.files) || manifest.files.length !== 1) throw new Error("Unsupported shared record.");
  var file = manifest.files[0];
  if (typeof file.contentType !== "string" || file.contentType.split(";")[0].trim() !== "application/fhir+json") throw new Error("Unsupported shared file.");
  var token = file.embedded;
  if (!token) {
    var response = await fetch(checkedUrl(file.location),{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store"});
    if (!response.ok) throw new Error("Could not download the encrypted record.");
    token = await response.text();
  }
  return decryptDocument(token,key);
}
function displayDocument(bundle) {
  if (bundle.resourceType !== "Bundle" || bundle.type !== "document" || !Array.isArray(bundle.entry)) throw new Error("Not an allergy passport document.");
  var patients = bundle.entry.filter(function(e){return e.resource && e.resource.resourceType==="Patient";});
  if (patients.length !== 1 || !patients[0].fullUrl) throw new Error("Patient information is missing or ambiguous.");
  var patientEntry = patients[0];
  var patient = patientEntry.resource;
  var allergies = bundle.entry.filter(function(e){return e.resource && e.resource.resourceType==="AllergyIntolerance";}).map(function(e){return e.resource;});
  if (allergies.some(function(r){return !r.patient || r.patient.reference!==patientEntry.fullUrl;})) throw new Error("This document contains unrelated allergy records.");
  summary = {patient:patient,allergies:allergies};
  selectedCategory = "all";
  byId("name").textContent = formatName(patient);
  byId("identity").textContent = "";
  ["Gender: "+words(patient.gender),"Birth date: "+(patient.birthDate||"Not recorded")].forEach(function(value){byId("identity").append(element("span",value));});
  var date = formatRecordDate(bundle.timestamp);
  byId("snapshot-date").textContent = date==="Not recorded" ? "" : "Snapshot created: "+date;
  if (allergies.some(negativeStatement) && allergies.some(currentRecord)) {
    byId("record-note").textContent="This record includes both active entries and a negative allergy statement. These recorded statements may need clarification.";
    byId("record-note").hidden=false;
  }
  renderRecords(true);
  byId("record").hidden=false;
}
async function openSharedPassport() {
  try { displayDocument(await fetchSharedDocument(location.hash)); }
  catch(error) { byId("error").textContent="Could not open this shared passport. The link may be incomplete, expired, or unavailable. Ask the sender to generate a new link.";byId("error").hidden=false; }
  finally { byId("loading").hidden=true; }
}
openSharedPassport();

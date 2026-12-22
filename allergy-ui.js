// Find a page element by its ID.
function byId(id) { return document.getElementById(id); }
// Read a human-readable name from a FHIR CodeableConcept.
function codeText(concept) {
  if (!concept) return "";
  if (concept.text) return concept.text;
  var coding = (concept.coding || []).find(function (c) { return c && c.display; });
  if (coding) return coding.display;
  coding = (concept.coding || []).find(function (c) { return c && c.code; });
  return coding ? coding.code : "";
}
// Read a status code from the appropriate HL7 coding system.
function statusCode(concept, system) {
  var coding = (concept && concept.coding || []).find(function (c) {
    return c && c.system === "http://terminology.hl7.org/CodeSystem/allergyintolerance-" + system;
  });
  return coding ? coding.code : "";
}
// Read the substance name; use a recorded reaction substance when the main code is missing.
function allergenName(item) {
  var reaction = (item.reaction || []).find(function (r) { return codeText(r.substance); });
  return codeText(item.code) || (reaction && codeText(reaction.substance)) || "Substance not recorded";
}
// Identify explicit negative statements, not positive allergy records.
function negativeStatement(item) {
  var codes = (item.code && item.code.coding || []).filter(function(c){return c.system==="http://snomed.info/sct";}).map(function (c) { return c.code; });
  return /^no known\b|^no allergies\b|^no allergy\b/i.test(codeText(item.code))
    || codes.some(function (c) { return ["716186003","409137002"].includes(c); });
}
// Group active positive records separately from historical, negative or invalid records.
function currentRecord(item) {
  return statusCode(item.clinicalStatus,"clinical") === "active"
    && !["refuted","entered-in-error"].includes(statusCode(item.verificationStatus,"verification"))
    && !negativeStatement(item);
}
// Format a code for the patient; do not default missing values to a clinical status.
function words(value) {
  if (!value) return "Not recorded";
  return value.charAt(0).toUpperCase() + value.slice(1).replace(/-/g," ");
}
// Choose an illustrative icon from the recorded substance name, not its category.
function pictureFor(item) {
  if (negativeStatement(item)) return "📋";
  var name = allergenName(item).toLowerCase();
  var pictures = [
    [/peanut/,"🥜"], [/\b(?:nut|nuts|cashew|walnut|almond|hazelnut|pecan|pistachio)\b/,"🌰"],
    [/\beggs?\b/,"🥚"], [/milk|dairy/,"🥛"], [/shrimp|shellfish|crab|lobster/,"🦐"],
    [/\bfish\b/,"🐟"], [/wheat|gluten/,"🌾"], [/soy/,"🫘"], [/sesame/,"🌱"],
    [/bee venom/,"🐝"], [/latex/,"🧤"], [/dust mite/,"🔬"], [/mould|mold/,"🧫"],
    [/tree pollen/,"🌳"], [/grass pollen/,"🌿"], [/pollen/,"🌼"], [/cat dander/,"🐈"], [/dog dander/,"🐕"], [/animal|dander/,"🐾"],
    [/penicillin|amoxicillin|nafcillin|dicloxacillin|piperacillin|sulfamethoxazole|trimethoprim|bactrim|sulfonamide|etanercept/,"💊"]
  ];
  var match = pictures.find(function (p) { return p[0].test(name); });
  return match ? match[1] : "📋";
}
// Make a page element with plain text, never render untrusted FHIR text as HTML.
function element(tag, text, className) {
  var node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
    function formatName(patient) {
      var names = Array.isArray(patient.name) ? patient.name : [];
      var name = names.filter(function (item) { return item.use === "official"; })[0] || names[0];
      if (!name) return "Name not recorded";
      if (name.text) return name.text;
      var given = Array.isArray(name.given) ? name.given.join(" ") : "";
      return (given + " " + (name.family || "")).trim() || "Name not recorded";
    }


// Calculate age only with a complete valid birth date.
function formatAge(birthDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate || "")) return "Age not recorded";
  var parts = birthDate.split("-").map(Number);
  var date = new Date(birthDate + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== birthDate) return "Age not recorded";
  var today = new Date();
  var age = today.getFullYear() - parts[0];
  if (today.getMonth()+1 < parts[1] || (today.getMonth()+1 === parts[1] && today.getDate() < parts[2])) age--;
  return age >= 0 ? age + " years" : "Age not recorded";
}
// Show the date portion of a FHIR date or dateTime; keep the original value for sharing.
function formatRecordDate(value) {
  if (typeof value !== "string") return "Not recorded";
  var date = value.match(/^\d{4}(?:-\d{2}(?:-\d{2})?)?(?=T|$)/);
  return date ? date[0] : "Not recorded";
}
// Display the allergy status and every reaction with its own severity and date.
function renderCard(item, showCriticality) {
  var card = element("article",null,"allergy");
  var head = element("div",null,"card-head");
  var icon = element("span",pictureFor(item),"picture");
  icon.setAttribute("aria-hidden","true");
  var title = element("div");
  title.append(element("h3",allergenName(item)));
  head.append(icon,title);card.append(head);
  var category = categories.find(function (c) { return c.key === categoryKey(item); });
  // The category heading already labels active cards. Keep category context in mixed groups and shared records.
  if (category && (showCriticality || !currentRecord(item) || category.key === "multiple")) title.append(element("p",category.key === "multiple" ? (item.category||[]).map(words).join(", ") : category.label,"small"));
  var clinical = statusCode(item.clinicalStatus,"clinical");
  var verification = statusCode(item.verificationStatus,"verification");
  var pills = element("div",null,"pills");
  pills.append(element("span",(showCriticality || !clinical ? "Clinical: " : "")+words(clinical),"pill"),
    element("span",(showCriticality || !verification ? "Confirmation: " : "")+words(verification),"pill "+(verification==="confirmed"?"confirmed":verification==="unconfirmed"||verification==="presumed"?"caution":"")));
  if (negativeStatement(item)) pills.append(element("span","Negative statement","pill caution"));
  if (verification==="entered-in-error") pills.append(element("span","Invalid record","pill caution"));
  // Allergy is implicit in this view; distinguish intolerance when explicitly recorded.
  if (item.type && item.type !== "allergy") pills.append(element("span",words(item.type),"pill"));
  card.append(pills);
  var details = element("dl",null,"details");
  // The shared health-link view retains risk information; the patient view is simpler.
  if (showCriticality) details.append(element("dt","Recorded criticality"),element("dd",item.criticality ? words(item.criticality) : "Not recorded"));
  details.append(element("dt","Record date"),element("dd",formatRecordDate(item.recordedDate)));
  if (details.childElementCount) card.append(details);
  var section = element("div",null,"reaction");
  section.append(element("h4","Previous reactions"));
  var reactions = Array.isArray(item.reaction) ? item.reaction : [];
  // Show a brief missing-data message rather than an empty reaction section.
  reactions = reactions.filter(function(r) {
    return r && ((r.manifestation || []).some(function(m){return !!codeText(m);}) || r.severity || r.onset || r.description || codeText(r.substance));
  });
  reactions.forEach(function (r) {
    var event = element("div",null,"event");
    var row = element("div",null,"event-top");
    var manifestations = (r.manifestation || []).map(codeText).filter(Boolean);
    if (manifestations.length) row.append(element("strong","Recorded symptoms"));
    row.append(element("span","Severity: "+(r.severity ? words(r.severity) : "Not recorded"),"pill "+(["severe","moderate"].includes(r.severity)?r.severity:"")));
    if (row.childElementCount) event.append(row);
    if (manifestations.length) {
      var symptoms = element("ul",null,"manifestations");
      manifestations.forEach(function (m) { symptoms.append(element("li",m)); });
      event.append(symptoms);
    }
    event.append(element("p","Reaction date: "+formatRecordDate(r.onset),"small"));
    if (r.substance) event.append(element("p","Reaction substance: "+(codeText(r.substance)||"Not recorded"),"small"));
    if (r.description) event.append(element("p",r.description,"event-description"));
    section.append(event);
  });
  if (reactions.length) card.append(section);
  else card.append(element("p","No reaction details recorded.","small"));
  return card;
}
// Use FHIR's recorded category; never guess clinical categories from names.
var categories = [
  {key:"medication",label:"Medication",icon:"💊"},
  {key:"food",label:"Food",icon:"🍎"},
  {key:"environment",label:"Environment",icon:"🌿"},
  {key:"biologic",label:"Biologic products",icon:"🧬"},
  {key:"multiple",label:"Multiple categories",icon:"📋"},
  {key:"unclassified",label:"Unclassified",icon:"📋"}
];
function categoryKey(item) {
  var recorded = Array.isArray(item.category) ? Array.from(new Set(item.category)) : [];
  var valid = recorded.filter(function (key) {
    return ["medication","food","environment","biologic"].includes(key);
  });
  if (recorded.length !== valid.length || !valid.length) return "unclassified";
  return valid.length === 1 ? valid[0] : "multiple";
}
// Group active records by category, keeping historical or invalid records separate.
function renderRecords(showCriticality) {
  var list = summary.allergies;
  var holder = byId("cards");
  var bar = byId("category-bar");
  holder.textContent = "";
  bar.textContent = "";
  byId("result-count").hidden = false;
  if (!list.length) {
    bar.hidden = true;
    byId("result-count").textContent = "0 recorded entries";
    holder.append(element("p","No allergy records are available. This does not mean there are no allergies.","notice"));
    return;
  }
  var options = [{key:"all",label:"All records"}].concat(categories);
  options.forEach(function (category) {
    var count = category.key === "all" ? list.length : list.filter(function (item) {
      return categoryKey(item) === category.key;
    }).length;
    if (!count && category.key !== "all") return;
    var button = element("button",category.label+" ("+count+")");
    button.type = "button";
    button.setAttribute("aria-pressed",String(selectedCategory === category.key));
    button.addEventListener("click",function () {
      selectedCategory = category.key;
      renderRecords(showCriticality);
      Array.from(bar.children).find(function (b) {
        return b.getAttribute("aria-pressed") === "true";
      }).focus();
    });
    bar.append(button);
  });
  bar.hidden = false;
  var visible = list.filter(function (item) {
    return selectedCategory === "all" || categoryKey(item) === selectedCategory;
  });
  byId("result-count").textContent = visible.length+" of "+list.length+" recorded entr"+(list.length===1?"y":"ies");
  categories.forEach(function (category) {
    var records = visible.filter(function (item) { return categoryKey(item) === category.key; });
    var active = records.filter(currentRecord);
    if (!active.length) return;
    var section = element("section",null,"group");
    var heading = element("h3",category.icon+" "+category.label,"category-heading");
    heading.append(element("span",String(active.length),"pill"));
    section.append(heading);
    var grid = element("div",null,"cards");
    active.sort(function(a,b){
      var weight = function(item) {
        return (item.reaction||[]).some(function(r){return r.severity==="severe";}) ? 0 : 1;
      };
      return weight(a)-weight(b) || allergenName(a).localeCompare(allergenName(b));
    });
    active.forEach(function (item) { grid.append(renderCard(item, showCriticality)); });
    section.append(grid);
    holder.append(section);
  });
  var other = visible.filter(function (item) { return !currentRecord(item); });
  if (other.length) {
    var section = element("section",null,"group");
    section.append(element("h3","Historical, negative or other records","category-heading"));
    var grid = element("div",null,"cards");
    other.forEach(function (item) { grid.append(renderCard(item, showCriticality)); });
    section.append(grid);
    holder.append(section);
  }
}

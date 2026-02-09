const fs = require("fs");

const REF_FILE = "reference.json";
const OUTPUT_FILE = "CoachPositions.generated.json";

const reference = JSON.parse(fs.readFileSync(REF_FILE, "utf8"));
const output = {};

// Coaches that MUST allow multiple
const MULTIPLE_PREFIXES = new Set([
  "BW","DC","ENG","EOG","FS","G","GEN","GRD","GS","GV","HCP","HP",
  "LD","LR","LRD","LDS","OCV","PART","PC","PWD","PWR","RA","RMS",
  "SLR","SLRD","SR","SRD","TS","VP","VPH","VPU",
  "PANTRY CAR","SPECIAL PARTY BOGIE"
]);

// Hindi builder
function buildHindi(prefixHi, num) {
  if (!prefixHi) return num ? String(num) : "";
  return num ? `${prefixHi}${num}` : prefixHi;
}

for (const r of reference) {

  // RANGE COACHES (A1-A20 etc) → NEVER AllowMultiple
  if (r.countStart !== undefined && r.count !== undefined) {
    for (let i = r.countStart; i <= r.count; i++) {
      const key = `${r.prefix}${i}`;

      output[key] = {
        Class: r.class || r.prefix,
        CodeHindi: buildHindi(r.prefix_hi, i)
      };
    }
  }

  // SINGLE PREFIX COACHES
  else {
    const allowMultiple = MULTIPLE_PREFIXES.has(r.prefix);

    output[r.prefix] = {
      Class: r.class || r.prefix,
      CodeHindi: r.prefix_hi || r.prefix,
      ...(allowMultiple ? { AllowMultiple: true } : {})
    };
  }
}

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2));

console.log("======================================");
console.log(" RAILWAY COACH JSON GENERATED ");
console.log(" File:", OUTPUT_FILE);
console.log(" Total Coaches:", Object.keys(output).length);
console.log("======================================");

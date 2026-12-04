import type { Challenge } from "@/types/game";

// ── Act IV · Chapter 11 — CONTACT RETRIEVAL ──
// JSON into typed data, an HTTP client, and validating what crossed a hostile
// network. Spec: spec/levels/chapter-11-contact-retrieval.md.
// Go: the playground has no sockets, so the harness swaps http.DefaultTransport
// for an in-memory relay (httptest.NewRecorder per request). Other languages import a shipped `relay` module serving the same
// three routes (see docs/act-4-plan.md).
// Spec deltas: the rejection lines print a fixed message (not a bool) so every
// language prints the same bytes; step 4 fetches the live, tampered manifest
// and validates each location.

export const MANIFEST_CLEAN =
  '{"contact":{"name":"FERRYMAN","locations":[{"type":"primary","address":"14 Kanal Street, Pier 9"},{"type":"backup","address":"Unit 6, Rell Foundry, District 7"}]},"verified":true}';

export const MANIFEST_TAMPERED =
  '{"contact":{"name":"FERRYMAN","locations":[{"type":"primary","address":"Warehouse 2, Corvin Yard, District 4"},{"type":"backup","address":"Unit 6, Rell Foundry, District 7"}]},"verified":true}';

export const CH11_LOCATION_OUTPUT = ["backup -> Unit 6, Rell Foundry, District 7", "corrupt frame rejected"].join("\n");

export const CH11_MANIFEST_OUTPUT = [
  "contact: FERRYMAN",
  "verified: true",
  "primary -> 14 Kanal Street, Pier 9",
  "backup -> Unit 6, Rell Foundry, District 7",
].join("\n");

export const CH11_FETCH_OUTPUT = ["contact: FERRYMAN", "locations: 2", "dead relay rejected"].join("\n");

export const CH11_VALIDATE_OUTPUT = [
  'primary REJECT: address "Warehouse 2, Corvin Yard, District 4" is outside safe districts - possible tamper',
  "backup CLEAR: Unit 6, Rell Foundry, District 7",
  "pier CLEAR: 14 Kanal Street, Pier 9",
].join("\n");

// The playground has no sockets, so the harness swaps http.DefaultTransport
// for an in-memory relay network: the player's http.Get is the real thing,
// only the wire is simulated. Hosts route to handlers; httptest records them.
const RELAY_NET = (manifest: string) => `type relayNet map[string]http.HandlerFunc

func (n relayNet) RoundTrip(r *http.Request) (*http.Response, error) {
\th, ok := n[r.URL.Host]
\tif !ok {
\t\treturn nil, fmt.Errorf("no route to %s", r.URL.Host)
\t}
\trec := httptest.NewRecorder()
\th(rec, r)
\treturn rec.Result(), nil
}

func main() {
\thttp.DefaultTransport = relayNet{
\t\t"relay.dead-drop": func(w http.ResponseWriter, r *http.Request) {
\t\t\tw.Header().Set("Content-Type", "application/json")
\t\t\tfmt.Fprint(w, \`${manifest}\`)
\t\t},
\t\t"relay.offline": func(w http.ResponseWriter, r *http.Request) {
\t\t\tw.WriteHeader(http.StatusServiceUnavailable)
\t\t},
\t}`;

export const chapter11: Challenge = {
  id: "chapter-11",
  act: 4,
  chapter: 19,
  title: "CONTACT RETRIEVAL",
  location: "EXIT CORRIDOR · UPLINK CLOSET 2",
  concepts: ["JSON", "Struct Tags", "HTTP Client", "Validation"],
  steps: [
    // ── Step 0: Scaffold ──
    {
      id: "chapter-11:scaffold",
      title: "SCAFFOLD",
      ask: "Print Hello World",
      stake: "Get onto the building's uplink so Maya can reach the safe house's dead drop.",
      brief: "the uplink terminal runs go. print `Hello World` to bring it up. (`encoding/json` joins the imports in step 1.)",
      starterCode: ``,
      expectedBehavior: "Hello World",
      expectedOutput: "Hello World",
      quickCheck: {
        prompt: "new terminal, same skeleton — tap whatever you need a refresher on.",
        items: [
          { question: "which line makes it runnable?", answer: "`package main` on the first line — that's what lets go run the file." },
          { question: "how do i pull in fmt?", answer: "`import \"fmt\"` right after the package line, quotes included." },
          { question: "where does the code that runs go?", answer: "inside `func main()` — that's the entry point go looks for." },
        ],
      },
      hints: [
        { level: 1, text: "same skeleton as always: package main, import \"fmt\", func main() { }.", energyCost: 5 },
        { level: 2, text: "inside main, `fmt.Println(\"Hello World\")`.", energyCost: 8 },
        { level: 3, text: 'package main, then import "fmt", then func main() { fmt.Println("Hello World") }', energyCost: 12 },
      ],
      rushMode: null,
      xp: { base: 40, firstTryBonus: 20, parTimeSeconds: 25 },
      events: [
        { triggerAtSeconds: 6, type: "story", message: "found the uplink closet. ferryman's manifest is on the relay. pulling it now." },
      ],
    },
    // ── Step 1: Decode a location ──
    {
      id: "chapter-11:location",
      title: "LOCATION",
      ask: "Turn one JSON location into a struct",
      stake: "The safe house sends its addresses as raw text — Maya needs each one as a real record she can check, and garbled frames thrown out.",
      brief:
        "define `type Location struct` with `Type` and `Address` string fields, tagged `json:\"type\"` and `json:\"address\"`. then write `func parseLocation(data []byte) (Location, error)` — `json.Unmarshal` into a Location, returning the error if the frame is corrupt.\n\nbackup -> Unit 6, Rell Foundry, District 7\ncorrupt frame rejected",
      starterCode: null,
      expectedBehavior: CH11_LOCATION_OUTPUT,
      testHarness: `func main() {
\traw := []byte(\`{"type":"backup","address":"Unit 6, Rell Foundry, District 7"}\`)
\tloc, err := parseLocation(raw)
\tif err != nil {
\t\tfmt.Println("parse error:", err)
\t\treturn
\t}
\tfmt.Println(loc.Type, "->", loc.Address)
\tif _, err := parseLocation([]byte(\`{"type":\`)); err != nil {
\t\tfmt.Println("corrupt frame rejected")
\t}
}`,
      expectedOutput: CH11_LOCATION_OUTPUT,
      requiredCode: ["json.Unmarshal(", "json:\"address\""],
      quickCheck: {
        prompt: "stuck on the decode? tap the question that's in your head.",
        items: [
          { question: "what's the `json:\"type\"` bit?", answer: "a struct tag. it tells encoding/json which json key fills this field. the key is lowercase `type`, the field is `Type` — the tag joins them." },
          { question: "why `&loc` and not `loc`?", answer: "Unmarshal fills the struct in place, so it needs to know where it lives. pass a copy and it fills the copy." },
          { question: "what happens with a broken frame?", answer: "Unmarshal returns an error. pass it back: `return Location{}, err`." },
          { question: "why are the fields capitalised?", answer: "encoding/json can only fill exported fields — ones that start with a capital letter." },
        ],
      },
      hints: [
        { level: 1, text: "struct tags: ``Type string `json:\"type\"` `` — the tag names the json key. import `\"encoding/json\"`.", energyCost: 5 },
        { level: 2, text: "`json.Unmarshal(data, &loc)` — pass a pointer or nothing gets filled.", energyCost: 8 },
        { level: 3, text: "`var loc Location; if err := json.Unmarshal(data, &loc); err != nil { return Location{}, err }; return loc, nil`", energyCost: 12 },
      ],
      rushMode: null,
      xp: { base: 90, firstTryBonus: 45, parTimeSeconds: 60 },
      events: [
        { triggerAtSeconds: 15, type: "story", speaker: "REEVES", message: "The manifest is nested — contact, locations, a verification flag. Model it exactly, Maya." },
      ],
    },
    // ── Step 2: Decode the nested manifest ──
    {
      id: "chapter-11:manifest",
      title: "MANIFEST",
      ask: "Decode the whole nested manifest",
      stake: "FERRYMAN's manifest holds a contact and every place to meet — Maya needs all of it in one read.",
      brief:
        "define `Contact` (`Name` tagged `name`, `Locations []Location` tagged `locations`) and `Manifest` (`Contact Contact` tagged `contact`, `Verified bool` tagged `verified`). write `func parseManifest(data []byte) (Manifest, error)` — one Unmarshal fills the whole tree.\n\ncontact: FERRYMAN\nverified: true\nprimary -> 14 Kanal Street, Pier 9\nbackup -> Unit 6, Rell Foundry, District 7",
      starterCode: null,
      expectedBehavior: CH11_MANIFEST_OUTPUT,
      testHarness: `func main() {
\traw := []byte(\`{
\t\t"contact": {
\t\t\t"name": "FERRYMAN",
\t\t\t"locations": [
\t\t\t\t{"type": "primary", "address": "14 Kanal Street, Pier 9"},
\t\t\t\t{"type": "backup", "address": "Unit 6, Rell Foundry, District 7"}
\t\t\t]
\t\t},
\t\t"verified": true
\t}\`)
\tm, err := parseManifest(raw)
\tif err != nil {
\t\tfmt.Println("parse error:", err)
\t\treturn
\t}
\tfmt.Println("contact:", m.Contact.Name)
\tfmt.Println("verified:", m.Verified)
\tfor _, loc := range m.Contact.Locations {
\t\tfmt.Println(loc.Type, "->", loc.Address)
\t}
}`,
      expectedOutput: CH11_MANIFEST_OUTPUT,
      requiredCode: ["[]Location", "json:\"locations\"", "json.Unmarshal("],
      quickCheck: {
        prompt: "stuck on the nesting? tap the question that's in your head.",
        items: [
          { question: "how do i model json inside json?", answer: "a struct inside a struct. Manifest has a Contact field, Contact has a Locations field — the same shape as the json." },
          { question: "how does a json list become go?", answer: "a slice: `Locations []Location`. Unmarshal makes one Location per object in the array." },
          { question: "do i need a loop to fill the locations?", answer: "no. one `json.Unmarshal(data, &m)` fills the whole tree, lists and all." },
        ],
      },
      hints: [
        { level: 1, text: "nest the structs the way the json nests: Manifest holds Contact holds []Location.", energyCost: 5 },
        { level: 2, text: "a json array of objects decodes straight into a slice of structs: ``Locations []Location `json:\"locations\"` ``.", energyCost: 8 },
        { level: 3, text: "same shape as step 1: `var m Manifest; if err := json.Unmarshal(data, &m); err != nil { return Manifest{}, err }; return m, nil`.", energyCost: 12 },
      ],
      rushMode: null,
      xp: { base: 100, firstTryBonus: 50, parTimeSeconds: 60 },
      events: [
        { triggerAtSeconds: 20, type: "system", message: "NETWORK AUDIT SWEEP — SECTOR 4 OF 9" },
        { triggerAtSeconds: 40, type: "story", speaker: "KIRA", branch: "a", message: "I signed the relay traffic for you. Nobody reads it in flight without my key. Probably." },
        { triggerAtSeconds: 40, type: "story", branch: "b", message: "no inside help this time. if the audit reaches sector two, the closet lights up." },
      ],
    },
    // ── Step 3: Fetch from the relay ──
    {
      id: "chapter-11:fetch",
      title: "FETCH",
      ask: "Download the manifest from the relay",
      stake: "The manifest sits on a dead-drop relay across the network — Maya has to pull it down, and know a dead relay when she hits one.",
      brief:
        "write `func fetchManifest(url string) (Manifest, error)`: `http.Get` the url, `defer resp.Body.Close()`, return an error unless the status is `http.StatusOK`, read the body with `io.ReadAll`, and hand it to `parseManifest`. the harness wires a stand-in relay network with `net/http/httptest` — import that too.\n\ncontact: FERRYMAN\nlocations: 2\ndead relay rejected",
      starterCode: null,
      expectedBehavior: CH11_FETCH_OUTPUT,
      testHarness: `${RELAY_NET(MANIFEST_CLEAN)}

\tm, err := fetchManifest("http://relay.dead-drop/ferryman")
\tif err != nil {
\t\tfmt.Println("fetch error:", err)
\t\treturn
\t}
\tfmt.Println("contact:", m.Contact.Name)
\tfmt.Println("locations:", len(m.Contact.Locations))
\tif _, err := fetchManifest("http://relay.offline/ferryman"); err != nil {
\t\tfmt.Println("dead relay rejected")
\t}
}`,
      expectedOutput: CH11_FETCH_OUTPUT,
      requiredCode: ["http.Get(", "resp.Body.Close()", "io.ReadAll(", "StatusCode"],
      quickCheck: {
        prompt: "stuck on the fetch? tap the question that's in your head.",
        items: [
          { question: "a 503 came back with no error?", answer: "right — http.Get only errors when it can't talk to the server at all. a server that answers 503 answered. check `resp.StatusCode` yourself." },
          { question: "why `defer resp.Body.Close()`?", answer: "the body holds the connection open until you close it. defer it straight after the error check so every return path closes it." },
          { question: "how do i get the bytes out?", answer: "`body, err := io.ReadAll(resp.Body)` — then it's step 2's job: `parseManifest(body)`." },
          { question: "httptest is imported and not used?", answer: "the harness uses it, so your file needs the import even though your functions don't." },
        ],
      },
      hints: [
        { level: 1, text: "`resp, err := http.Get(url)` returns a response and an error. a 503 is NOT an error — check `resp.StatusCode` yourself.", energyCost: 8 },
        { level: 2, text: "`defer resp.Body.Close()` right after the err check. then `if resp.StatusCode != http.StatusOK { return Manifest{}, fmt.Errorf(\"relay returned %d\", resp.StatusCode) }`.", energyCost: 12 },
        { level: 3, text: "`body, err := io.ReadAll(resp.Body)`, check err, `return parseManifest(body)`. imports: encoding/json, fmt, io, net/http, net/http/httptest.", energyCost: 20 },
      ],
      rushMode: {
        label: "AUDIT SWEEP APPROACHING",
        durationSeconds: 60,
        onExpiry: "power_reduced",
        bonusTimeSeconds: 30,
      },
      xp: { base: 120, firstTryBonus: 60, parTimeSeconds: 80 },
      events: [
        { triggerAtSeconds: 10, type: "story", speaker: "GHOST", message: "OUTBOUND REQUEST LOGGED. SOURCE: UPLINK CLOSET 2." },
        { triggerAtSeconds: 20, type: "rush", message: "AUDIT SWEEP APPROACHING" },
      ],
    },
    // ── Step 4: Validate against tampering ──
    {
      id: "chapter-11:validate",
      title: "VALIDATE",
      ask: "Reject any address outside the safe districts",
      stake: "Vasik owns this network — before Maya walks anywhere, every address has to be checked against the districts she knows are safe.",
      brief:
        "write `func validateLocation(loc Location, safeDistricts []string) error`: return `nil` if the address contains any safe district (`strings.Contains`), otherwise `fmt.Errorf(\"address %q is outside safe districts - possible tamper\", loc.Address)`.\n\nthe harness fetches the live manifest and checks every location:\n\nprimary REJECT: address \"Warehouse 2, Corvin Yard, District 4\" is outside safe districts - possible tamper\nbackup CLEAR: Unit 6, Rell Foundry, District 7\npier CLEAR: 14 Kanal Street, Pier 9",
      starterCode: null,
      expectedBehavior: CH11_VALIDATE_OUTPUT,
      testHarness: `${RELAY_NET(MANIFEST_TAMPERED)}

\tm, err := fetchManifest("http://relay.dead-drop/ferryman")
\tif err != nil {
\t\tfmt.Println("fetch error:", err)
\t\treturn
\t}
\tsafe := []string{"District 7", "Pier 9"}
\tfor _, loc := range m.Contact.Locations {
\t\tif err := validateLocation(loc, safe); err != nil {
\t\t\tfmt.Println(loc.Type, "REJECT:", err)
\t\t} else {
\t\t\tfmt.Println(loc.Type, "CLEAR:", loc.Address)
\t\t}
\t}
\tpier := Location{Type: "pier", Address: "14 Kanal Street, Pier 9"}
\tif err := validateLocation(pier, safe); err == nil {
\t\tfmt.Println(pier.Type, "CLEAR:", pier.Address)
\t}
}`,
      expectedOutput: CH11_VALIDATE_OUTPUT,
      requiredCode: ["strings.Contains(", "fmt.Errorf("],
      quickCheck: {
        prompt: "stuck on the check? tap the question that's in your head.",
        items: [
          { question: "how do i check one address against a list?", answer: "loop the list: `for _, d := range safeDistricts { if strings.Contains(loc.Address, d) { return nil } }`." },
          { question: "what goes after the loop?", answer: "if the loop finished, nothing matched — that's the tamper. return the error there." },
          { question: "what does %q do?", answer: "prints the value in double quotes — `\"Warehouse 2, ...\"` — so the log shows exactly what came over the wire." },
          { question: "why return an error instead of printing?", answer: "the caller decides what to do with it. your function just says clean (nil) or not, and why." },
        ],
      },
      hints: [
        { level: 1, text: "loop the safe list, `strings.Contains(loc.Address, d)` — first match returns nil. import `\"strings\"`.", energyCost: 8 },
        { level: 2, text: "no match after the loop = tampered. build the error with `fmt.Errorf`.", energyCost: 12 },
        { level: 3, text: "`return fmt.Errorf(\"address %q is outside safe districts - possible tamper\", loc.Address)` after the loop.", energyCost: 20 },
      ],
      rushMode: {
        label: "VERIFY BEFORE HE REWRITES IT",
        durationSeconds: 50,
        onExpiry: "energy_drain",
        bonusTimeSeconds: 30,
      },
      xp: { base: 90, firstTryBonus: 45, parTimeSeconds: 70 },
      events: [
        { triggerAtSeconds: 10, type: "story", speaker: "VASIK", message: "Fetching directions, Ms. Chen? Do double-check the address." },
        { triggerAtSeconds: 20, type: "rush", message: "VERIFY BEFORE HE REWRITES IT" },
      ],
    },
  ],
  events: [],
  timer: { timeLimitSeconds: 470, gameOverOnExpiry: true },
  isBoss: false,
  parTimeSeconds: 210,
  branches: {
    a: { timeLimitSeconds: 490, rushDeltaSeconds: 15 },
    b: { timeLimitSeconds: 450, rushDeltaSeconds: -10 },
  },
};

export const chapter11Twist = {
  headline: "THE ADDRESS WAS REWRITTEN",
  lines: [
    "> manifest fetched. verification flag: TRUE",
    "> validating primary address...",
    '> REJECT: "Warehouse 2, Corvin Yard, District 4" - outside safe districts',
    "> ferryman's primary was PIER 9. someone rewrote it in flight.",
    "> vasik: You'd have liked District 4. Very quiet. Very few exits.",
    "> maya: we use the backup. rell foundry. tell no one on this channel.",
    "> reeves: Then we stop trusting this network. Completely.",
  ],
};

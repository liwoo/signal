// Go reference solutions for Act IV — what a player plausibly types, with
// their own func main left in (the harness replaces it). Run against the real
// Go toolchain (and `go vet`, which the Playground runs too) by act4-go.test.ts
// when `go` is installed.

const HELLO = `package main

import "fmt"

func main() {
	fmt.Println("Hello World")
}`;

// ── Chapter 10 — SENSOR SWEEP ──

const CH10_LOG = `type SensorLog struct {
	mu      sync.Mutex
	entries []string
}

func (s *SensorLog) Record(entry string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.entries = append(s.entries, entry)
}

func (s *SensorLog) Count() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.entries)
}`;

const CH10_SWEEP = `func sweep(log *SensorLog, sensors int) {
	var wg sync.WaitGroup
	for i := 1; i <= sensors; i++ {
		wg.Add(1)
		go func(id int) {
			defer wg.Done()
			log.Record(fmt.Sprintf("sensor %02d: clear", id))
		}(i)
	}
	wg.Wait()
}`;

const CH10_SNAPSHOT = `func (s *SensorLog) Snapshot() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]string, len(s.entries))
	copy(out, s.entries)
	sort.Strings(out)
	return out
}`;

const CH10_PULSE = `func pulse(total *int64, sensors, readings int) {
	var wg sync.WaitGroup
	for i := 0; i < sensors; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for r := 0; r < readings; r++ {
				atomic.AddInt64(total, 1)
			}
		}()
	}
	wg.Wait()
}`;

// ── Chapter 10.2 — COUNTDOWN CLOCK ──

const CH10_2_PARSE = `const ghostLayout = "2006-01-02 15:04:05"

func parseGhostTime(s string) (time.Time, error) {
	t, err := time.Parse(ghostLayout, s)
	if err != nil {
		return time.Time{}, err
	}
	return t, nil
}`;

const CH10_2_DEADLINE = `func deadline(breach time.Time, hours int) time.Time {
	return breach.Add(time.Duration(hours) * time.Hour)
}

func timeRemaining(now, dead time.Time) string {
	remaining := dead.Sub(now)
	if remaining <= 0 {
		return "EXPIRED"
	}
	h := int(remaining.Hours())
	m := int(remaining.Minutes()) % 60
	return fmt.Sprintf("%dh%02dm remaining", h, m)
}`;

const CH10_2_LOG = `func formatLog(events []string, times []string) string {
	if len(events) == 0 {
		return ""
	}
	first, _ := parseGhostTime(times[0])
	result := ""
	for i, event := range events {
		t, _ := parseGhostTime(times[i])
		diff := int(t.Sub(first).Minutes())
		result += fmt.Sprintf("[+%dm] %s\\n", diff, event)
	}
	return result
}`;

// ── Chapter 11 — CONTACT RETRIEVAL ──

const CH11_LOCATION = `type Location struct {
	Type    string \`json:"type"\`
	Address string \`json:"address"\`
}

func parseLocation(data []byte) (Location, error) {
	var loc Location
	if err := json.Unmarshal(data, &loc); err != nil {
		return Location{}, err
	}
	return loc, nil
}`;

const CH11_MANIFEST = `type Contact struct {
	Name      string     \`json:"name"\`
	Locations []Location \`json:"locations"\`
}

type Manifest struct {
	Contact  Contact \`json:"contact"\`
	Verified bool    \`json:"verified"\`
}

func parseManifest(data []byte) (Manifest, error) {
	var m Manifest
	if err := json.Unmarshal(data, &m); err != nil {
		return Manifest{}, err
	}
	return m, nil
}`;

const CH11_FETCH = `func fetchManifest(url string) (Manifest, error) {
	resp, err := http.Get(url)
	if err != nil {
		return Manifest{}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return Manifest{}, fmt.Errorf("relay returned %d", resp.StatusCode)
	}
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return Manifest{}, err
	}
	return parseManifest(body)
}`;

const CH11_VALIDATE = `func validateLocation(loc Location, safeDistricts []string) error {
	for _, d := range safeDistricts {
		if strings.Contains(loc.Address, d) {
			return nil
		}
	}
	return fmt.Errorf("address %q is outside safe districts - possible tamper", loc.Address)
}`;

const CH11_FETCH_IMPORTS = `import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
)`;

export const GO_ACT4_SOLUTIONS: Record<string, string> = {
  "chapter-10:scaffold": HELLO,
  "chapter-10:lock": `package main

import (
	"fmt"
	"sync"
)

${CH10_LOG}

func main() {
	log := &SensorLog{}
	log.Record("sensor 01: clear")
	fmt.Println("entries:", log.Count())
}`,
  "chapter-10:sweep": `package main

import (
	"fmt"
	"sync"
)

${CH10_LOG}

${CH10_SWEEP}

func main() {
	log := &SensorLog{}
	sweep(log, 3)
	fmt.Println("entries:", log.Count())
}`,
  "chapter-10:snapshot": `package main

import (
	"fmt"
	"sort"
	"sync"
)

${CH10_LOG}

${CH10_SWEEP}

${CH10_SNAPSHOT}

func main() {
	log := &SensorLog{}
	sweep(log, 3)
	fmt.Println(log.Snapshot())
}`,
  "chapter-10:pulse": `package main

import (
	"fmt"
	"sort"
	"sync"
	"sync/atomic"
)

${CH10_LOG}

${CH10_SWEEP}

${CH10_SNAPSHOT}

${CH10_PULSE}

func main() {
	var total int64
	pulse(&total, 2, 10)
	fmt.Println("readings:", atomic.LoadInt64(&total))
}`,

  "chapter-10.2:scaffold": HELLO,
  "chapter-10.2:parse": `package main

import (
	"fmt"
	"time"
)

${CH10_2_PARSE}

func main() {
	t, err := parseGhostTime("2024-03-15 02:30:00")
	fmt.Println(t, err)
}`,
  "chapter-10.2:deadline": `package main

import (
	"fmt"
	"time"
)

${CH10_2_PARSE}

${CH10_2_DEADLINE}

func main() {
	breach, _ := parseGhostTime("2024-03-15 02:30:00")
	fmt.Println(timeRemaining(breach, deadline(breach, 12)))
}`,
  "chapter-10.2:log": `package main

import (
	"fmt"
	"time"
)

${CH10_2_PARSE}

${CH10_2_DEADLINE}

${CH10_2_LOG}

func main() {
	fmt.Print(formatLog([]string{"cell breach"}, []string{"2024-03-15 02:30:00"}))
}`,

  "chapter-11:scaffold": HELLO,
  "chapter-11:location": `package main

import (
	"encoding/json"
	"fmt"
)

${CH11_LOCATION}

func main() {
	loc, err := parseLocation([]byte(\`{"type":"backup","address":"Unit 6"}\`))
	fmt.Println(loc.Type, loc.Address, err)
}`,
  "chapter-11:manifest": `package main

import (
	"encoding/json"
	"fmt"
)

${CH11_LOCATION}

${CH11_MANIFEST}

func main() {
	m, err := parseManifest([]byte(\`{"contact":{"name":"FERRYMAN"},"verified":true}\`))
	fmt.Println(m.Contact.Name, m.Verified, err)
}`,
  "chapter-11:fetch": `package main

${CH11_FETCH_IMPORTS}

${CH11_LOCATION}

${CH11_MANIFEST}

${CH11_FETCH}

func main() {
	_ = httptest.NewRecorder()
	m, err := fetchManifest("http://relay.dead-drop/ferryman")
	fmt.Println(m.Contact.Name, err)
}`,
  "chapter-11:validate": `package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
)

${CH11_LOCATION}

${CH11_MANIFEST}

${CH11_FETCH}

${CH11_VALIDATE}

func main() {
	_ = httptest.NewRecorder()
	fmt.Println(validateLocation(Location{Type: "pier", Address: "14 Kanal Street, Pier 9"}, []string{"Pier 9"}))
}`,
};

/**
 * The shortcut each Go step exists to catch — every one fails deterministically.
 * A step with more than one gets `<step id>#<tag>` keys.
 */
export const GO_ACT4_WRONG: Record<string, string> = {
  // Value receivers: Record appends to a copy of the log (and copies the lock).
  "chapter-10:lock": GO_ACT4_SOLUTIONS["chapter-10:lock"]
    .replace("func (s *SensorLog) Record", "func (s SensorLog) Record")
    .replace("func (s *SensorLog) Count", "func (s SensorLog) Count"),
  // One sensor after another — right output, but nothing runs at once.
  "chapter-10:sweep": GO_ACT4_SOLUTIONS["chapter-10:sweep"].replace(
    CH10_SWEEP,
    `func sweep(log *SensorLog, sensors int) {
	for i := 1; i <= sensors; i++ {
		log.Record(fmt.Sprintf("sensor %02d: clear", i))
	}
}`,
  ),
  // Sorting the live log and handing it out: the caller's write lands in the log.
  "chapter-10:snapshot": GO_ACT4_SOLUTIONS["chapter-10:snapshot"].replace(
    CH10_SNAPSHOT,
    `func (s *SensorLog) Snapshot() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	sort.Strings(s.entries)
	return s.entries
}`,
  ),
  // A plain increment: three steps, interleaved — and no atomic in sight.
  "chapter-10:pulse": GO_ACT4_SOLUTIONS["chapter-10:pulse"]
    .replace("atomic.AddInt64(total, 1)", "*total++"),
  // strftime layout: go reads it literally, every stamp fails to parse.
  "chapter-10.2:parse": GO_ACT4_SOLUTIONS["chapter-10.2:parse"].replace(
    `const ghostLayout = "2006-01-02 15:04:05"`,
    `const ghostLayout = "%Y-%m-%d %H:%M:%S"`,
  ),
  // Total minutes instead of the minutes left over: `5h330m remaining`.
  "chapter-10.2:deadline": GO_ACT4_SOLUTIONS["chapter-10.2:deadline"].replace(
    "m := int(remaining.Minutes()) % 60",
    "m := int(remaining.Minutes())",
  ),
  // Minutes since the previous event, not since the breach.
  "chapter-10.2:log": GO_ACT4_SOLUTIONS["chapter-10.2:log"].replace(
    `		diff := int(t.Sub(first).Minutes())
		result += fmt.Sprintf("[+%dm] %s\\n", diff, event)`,
    `		diff := int(t.Sub(first).Minutes())
		first = t
		result += fmt.Sprintf("[+%dm] %s\\n", diff, event)`,
  ),
  // Printing inside formatLog instead of returning the text: the harness
  // builds every log before printing any, so the lines come out of order.
  "chapter-10.2:log#prints": GO_ACT4_SOLUTIONS["chapter-10.2:log"]
    .replace('result += fmt.Sprintf("[+%dm] %s\\n", diff, event)', 'fmt.Printf("[+%dm] %s\\n", diff, event)'),
  // Unmarshal into a copy: no pointer, nothing filled (vet flags it too).
  "chapter-11:location": GO_ACT4_SOLUTIONS["chapter-11:location"].replace("json.Unmarshal(data, &loc)", "json.Unmarshal(data, loc)"),
  // A tag that doesn't match the key: the field silently stays false.
  "chapter-11:manifest": GO_ACT4_SOLUTIONS["chapter-11:manifest"].replace(
    "Verified bool    `json:\"verified\"`",
    "Verified bool    `json:\"verify\"`",
  ),
  // No status check — a 503 only fails by accident (empty body), not on purpose.
  "chapter-11:fetch": GO_ACT4_SOLUTIONS["chapter-11:fetch"].replace(
    `	if resp.StatusCode != http.StatusOK {
		return Manifest{}, fmt.Errorf("relay returned %d", resp.StatusCode)
	}
`,
    "",
  ),
  // %s instead of %q: the log loses the exact bytes that came over the wire.
  "chapter-11:validate": GO_ACT4_SOLUTIONS["chapter-11:validate"].replace(
    `"address %q is outside safe districts - possible tamper"`,
    `"address %s is outside safe districts - possible tamper"`,
  ),
  // Deciding on the first district alone: Pier 9 is rejected because it isn't District 7.
  "chapter-11:validate#first-only": GO_ACT4_SOLUTIONS["chapter-11:validate"].replace(
    CH11_VALIDATE,
    `func validateLocation(loc Location, safeDistricts []string) error {
	for _, d := range safeDistricts {
		if strings.Contains(loc.Address, d) {
			return nil
		}
		return fmt.Errorf("address %q is outside safe districts - possible tamper", loc.Address)
	}
	return nil
}`,
  ),
};

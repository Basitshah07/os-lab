# OS Lab — Operating System Simulator

An interactive simulator for the four core topics of an Operating Systems
course. Change the inputs, run an algorithm, and watch exactly how the OS
makes its decisions — then compare every algorithm side by side on the
same input.

I studied Operating Systems in my 5th semester but never built a project
for it, because none was assigned. This is that project, built later to
turn the theory into something that actually runs.

## Modules

### 1. CPU Scheduling
FCFS, SJF, SRTF (preemptive), Round Robin and Priority scheduling.
Editable process table (arrival, burst, priority), an animated Gantt
chart, and per-process completion, turnaround, waiting and response
times — plus a one-click comparison of all five algorithms.

### 2. Page Replacement
FIFO, LRU, Optimal and LFU. Step-by-step frame table showing every
hit and page fault, fault rate, and a comparison of all four algorithms
on the same reference string.

### 3. Disk Scheduling
FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK. Head-movement chart,
total and average seek distance, direction control, and comparison.

### 4. Deadlock Avoidance — Banker's Algorithm
Enter Allocation, Maximum claim and Available resources. OS Lab computes
the Need matrix, runs the safety algorithm step by step, and reports the
safe sequence — or exactly which processes are stuck in an unsafe state.
It also answers the second half of the Banker's algorithm: should a new
resource request be granted right now, or must the process wait?

## Run it

No build step, no backend, no dependencies. Either open `index.html`
in a browser, or serve the folder:

```bash
python -m http.server 8000
# then open http://localhost:8000
```

## Tests

The algorithm core (`js/algorithms.js`) is pure JavaScript with no DOM
access, so it is unit-tested in Node against textbook examples
(Silberschatz): FCFS/SJF/Round Robin waiting times, FIFO = 15 / LRU = 12 /
Optimal = 9 page faults, disk seek totals, and the classic Banker's
safe-state example.

```bash
node tests/algorithms.test.js
# All 19 tests passed.
```

## Project structure

```
os-lab/
├── index.html          # page structure
├── css/styles.css      # styling
├── js/algorithms.js    # pure algorithm core (testable)
├── js/app.js           # UI wiring and rendering
└── tests/
    └── algorithms.test.js
```

## Tech

HTML, CSS and vanilla JavaScript. Keeping the algorithms in a separate
pure module means the exact code that powers the UI is the code the
tests verify.

## Author

**Basit Shah** — CS student, Islamabad.
[GitHub](https://github.com/Basitshah07)

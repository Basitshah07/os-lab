/* Run with: node tests/algorithms.test.js */
const assert = require("assert");
const {
  scheduleCPU,
  pageReplacement,
  diskScheduling,
  bankersAlgorithm,
  bankersRequest,
} = require("../js/algorithms.js");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

/* CPU: classic Silberschatz example P1=24, P2=3, P3=3 (all arrive at 0) */
const classic = [
  { id: "P1", arrival: 0, burst: 24 },
  { id: "P2", arrival: 0, burst: 3 },
  { id: "P3", arrival: 0, burst: 3 },
];

check("FCFS avg waiting = 17", () => {
  const r = scheduleCPU(classic, "FCFS");
  assert.strictEqual(r.avgWaiting, 17);
  assert.deepStrictEqual(r.segments.map((s) => s.pid), ["P1", "P2", "P3"]);
});

check("SJF avg waiting = 3", () => {
  const r = scheduleCPU(classic, "SJF");
  assert.strictEqual(r.avgWaiting, 3);
});

check("Round Robin q=4 avg waiting = 17/3", () => {
  const r = scheduleCPU(classic, "Round Robin", 4);
  assert.ok(Math.abs(r.avgWaiting - 17 / 3) < 1e-9);
});

/* CPU with arrival times: P1(0,8) P2(1,4) P3(2,9) P4(3,5) -> SRTF avg waiting 6.5 */
check("SRTF avg waiting = 6.5", () => {
  const r = scheduleCPU(
    [
      { id: "P1", arrival: 0, burst: 8 },
      { id: "P2", arrival: 1, burst: 4 },
      { id: "P3", arrival: 2, burst: 9 },
      { id: "P4", arrival: 3, burst: 5 },
    ],
    "SRTF"
  );
  assert.strictEqual(r.avgWaiting, 6.5);
});

check("Priority runs lowest number first", () => {
  const r = scheduleCPU(
    [
      { id: "P1", arrival: 0, burst: 10, priority: 3 },
      { id: "P2", arrival: 0, burst: 1, priority: 1 },
      { id: "P3", arrival: 0, burst: 2, priority: 4 },
      { id: "P4", arrival: 0, burst: 1, priority: 5 },
      { id: "P5", arrival: 0, burst: 5, priority: 2 },
    ],
    "Priority"
  );
  assert.deepStrictEqual(r.segments.map((s) => s.pid), ["P2", "P5", "P1", "P3", "P4"]);
  assert.strictEqual(r.avgWaiting, 8.2);
});

check("CPU idle gap is shown when nothing has arrived", () => {
  const r = scheduleCPU([{ id: "P1", arrival: 5, burst: 2 }], "FCFS");
  assert.deepStrictEqual(r.segments[0], { pid: "IDLE", start: 0, end: 5 });
  assert.strictEqual(r.rows[0].waiting, 0);
});

/* Page replacement: 7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1, 3 frames
   FIFO = 15 faults, LRU = 12, Optimal = 9 (Silberschatz) */
const refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
check("FIFO page faults = 15", () =>
  assert.strictEqual(pageReplacement(refs, 3, "FIFO").faults, 15));
check("LRU page faults = 12", () =>
  assert.strictEqual(pageReplacement(refs, 3, "LRU").faults, 12));
check("Optimal page faults = 9", () =>
  assert.strictEqual(pageReplacement(refs, 3, "Optimal").faults, 9));
check("LFU runs and faults are sane", () => {
  const r = pageReplacement(refs, 3, "LFU");
  assert.ok(r.faults >= 9 && r.faults <= 20);
  assert.strictEqual(r.faults + r.hits, refs.length);
});

/* Disk: queue 98 183 37 122 14 124 65 67, head 53, 200 tracks
   FCFS = 640, SSTF = 236, SCAN (toward 0) = 236, C-SCAN (toward 199) = 382 */
const queue = [98, 183, 37, 122, 14, 124, 65, 67];
check("Disk FCFS total seek = 640", () =>
  assert.strictEqual(diskScheduling(queue, 53, 200, "FCFS").totalSeek, 640));
check("Disk SSTF total seek = 236", () =>
  assert.strictEqual(diskScheduling(queue, 53, 200, "SSTF").totalSeek, 236));
check("Disk SCAN toward 0 total seek = 236", () =>
  assert.strictEqual(diskScheduling(queue, 53, 200, "SCAN", "left").totalSeek, 236));
check("Disk C-SCAN toward end total seek = 382", () =>
  assert.strictEqual(diskScheduling(queue, 53, 200, "C-SCAN", "right").totalSeek, 382));
check("Disk LOOK/C-LOOK visit every request", () => {
  for (const algo of ["LOOK", "C-LOOK"]) {
    const r = diskScheduling(queue, 53, 200, algo, "right");
    assert.strictEqual(r.sequence.length, queue.length + 1);
  }
});

/* Banker's: Silberschatz safe-state example */
const alloc = [
  [0, 1, 0],
  [2, 0, 0],
  [3, 0, 2],
  [2, 1, 1],
  [0, 0, 2],
];
const max = [
  [7, 5, 3],
  [3, 2, 2],
  [9, 0, 2],
  [2, 2, 2],
  [4, 3, 3],
];
check("Banker's finds a safe sequence", () => {
  const r = bankersAlgorithm(alloc, max, [3, 3, 2]);
  assert.strictEqual(r.safe, true);
  assert.strictEqual(r.sequence.length, 5);
  assert.deepStrictEqual(r.need[0], [7, 4, 3]);
});
check("Banker's detects unsafe state", () => {
  const r = bankersAlgorithm(alloc, max, [0, 0, 0]);
  assert.strictEqual(r.safe, false);
  assert.ok(r.stuck.length > 0);
});
check("Banker's grants P1 request (1,0,2)", () => {
  const r = bankersRequest(alloc, max, [3, 3, 2], 1, [1, 0, 2]);
  assert.strictEqual(r.granted, true);
});
check("Banker's refuses request beyond need", () => {
  const r = bankersRequest(alloc, max, [3, 3, 2], 1, [2, 0, 0]);
  assert.strictEqual(r.granted, false);
});

console.log("\nAll " + passed + " tests passed.");

/*
 * OS Lab - core algorithms
 * Pure functions with no DOM access, so the same code that powers the
 * web UI can be unit-tested in Node (see tests/algorithms.test.js).
 */
(function (global) {
  "use strict";

  /* ---------------- CPU Scheduling ---------------- */

  function cloneProcesses(processes) {
    return processes.map(function (p, i) {
      return {
        id: p.id || "P" + (i + 1),
        arrival: Number(p.arrival) || 0,
        burst: Number(p.burst) || 0,
        priority: p.priority === undefined ? 0 : Number(p.priority),
        remaining: Number(p.burst) || 0,
        firstStart: null,
        completion: null,
      };
    });
  }

  function mergeSegments(raw) {
    var merged = [];
    raw.forEach(function (seg) {
      var last = merged[merged.length - 1];
      if (last && last.pid === seg.pid && last.end === seg.start) {
        last.end = seg.end;
      } else {
        merged.push({ pid: seg.pid, start: seg.start, end: seg.end });
      }
    });
    return merged;
  }

  function cpuResult(procs, rawSegments) {
    var rows = procs.map(function (p) {
      var turnaround = p.completion - p.arrival;
      return {
        id: p.id,
        arrival: p.arrival,
        burst: p.burst,
        priority: p.priority,
        completion: p.completion,
        turnaround: turnaround,
        waiting: turnaround - p.burst,
        response: p.firstStart - p.arrival,
      };
    });
    function avg(key) {
      return rows.reduce(function (s, r) { return s + r[key]; }, 0) / rows.length;
    }
    return {
      segments: mergeSegments(rawSegments),
      rows: rows,
      avgWaiting: avg("waiting"),
      avgTurnaround: avg("turnaround"),
      avgResponse: avg("response"),
    };
  }

  // Non-preemptive: FCFS, SJF, Priority (lower number = higher priority)
  function scheduleNonPreemptive(procs, pick) {
    var time = 0, done = 0, segments = [];
    while (done < procs.length) {
      var ready = procs.filter(function (p) {
        return p.completion === null && p.arrival <= time;
      });
      if (ready.length === 0) {
        var nextArrival = Math.min.apply(null, procs
          .filter(function (p) { return p.completion === null; })
          .map(function (p) { return p.arrival; }));
        segments.push({ pid: "IDLE", start: time, end: nextArrival });
        time = nextArrival;
        continue;
      }
      ready.sort(pick);
      var p = ready[0];
      p.firstStart = time;
      segments.push({ pid: p.id, start: time, end: time + p.burst });
      time += p.burst;
      p.remaining = 0;
      p.completion = time;
      done++;
    }
    return cpuResult(procs, segments);
  }

  // Preemptive shortest-remaining-time-first, simulated tick by tick.
  function scheduleSRTF(procs) {
    var time = 0, done = 0, segments = [];
    while (done < procs.length) {
      var ready = procs.filter(function (p) {
        return p.remaining > 0 && p.arrival <= time;
      });
      if (ready.length === 0) {
        var nextArrival = Math.min.apply(null, procs
          .filter(function (p) { return p.remaining > 0; })
          .map(function (p) { return p.arrival; }));
        segments.push({ pid: "IDLE", start: time, end: nextArrival });
        time = nextArrival;
        continue;
      }
      ready.sort(function (a, b) {
        return a.remaining - b.remaining || a.arrival - b.arrival;
      });
      var p = ready[0];
      if (p.firstStart === null) p.firstStart = time;
      segments.push({ pid: p.id, start: time, end: time + 1 });
      p.remaining--;
      time++;
      if (p.remaining === 0) { p.completion = time; done++; }
    }
    return cpuResult(procs, segments);
  }

  function scheduleRoundRobin(procs, quantum) {
    var time = 0, done = 0, segments = [];
    var queue = [];
    var byArrival = procs.slice().sort(function (a, b) { return a.arrival - b.arrival; });
    var idx = 0;
    function enqueueArrivals() {
      while (idx < byArrival.length && byArrival[idx].arrival <= time) {
        queue.push(byArrival[idx]);
        idx++;
      }
    }
    enqueueArrivals();
    while (done < procs.length) {
      if (queue.length === 0) {
        var nextArrival = byArrival[idx].arrival;
        segments.push({ pid: "IDLE", start: time, end: nextArrival });
        time = nextArrival;
        enqueueArrivals();
        continue;
      }
      var p = queue.shift();
      if (p.firstStart === null) p.firstStart = time;
      var run = Math.min(quantum, p.remaining);
      segments.push({ pid: p.id, start: time, end: time + run });
      time += run;
      p.remaining -= run;
      // Processes that arrived during this quantum join before the
      // preempted process goes back to the end of the queue.
      enqueueArrivals();
      if (p.remaining > 0) {
        queue.push(p);
      } else {
        p.completion = time;
        done++;
      }
    }
    return cpuResult(procs, segments);
  }

  var CPU_ALGORITHMS = ["FCFS", "SJF", "SRTF", "Round Robin", "Priority"];

  function scheduleCPU(processes, algorithm, quantum) {
    var procs = cloneProcesses(processes);
    if (procs.length === 0) throw new Error("Add at least one process.");
    procs.forEach(function (p) {
      if (p.burst <= 0) throw new Error(p.id + ": burst time must be greater than 0.");
      if (p.arrival < 0) throw new Error(p.id + ": arrival time cannot be negative.");
    });
    switch (algorithm) {
      case "FCFS":
        return scheduleNonPreemptive(procs, function (a, b) {
          return a.arrival - b.arrival;
        });
      case "SJF":
        return scheduleNonPreemptive(procs, function (a, b) {
          return a.burst - b.burst || a.arrival - b.arrival;
        });
      case "Priority":
        return scheduleNonPreemptive(procs, function (a, b) {
          return a.priority - b.priority || a.arrival - b.arrival;
        });
      case "SRTF":
        return scheduleSRTF(procs);
      case "Round Robin":
        if (!quantum || quantum <= 0) throw new Error("Time quantum must be greater than 0.");
        return scheduleRoundRobin(procs, quantum);
      default:
        throw new Error("Unknown CPU algorithm: " + algorithm);
    }
  }

  /* ---------------- Page Replacement ---------------- */

  var PAGE_ALGORITHMS = ["FIFO", "LRU", "Optimal", "LFU"];

  function pageReplacement(refs, frameCount, algorithm) {
    if (!refs.length) throw new Error("Enter at least one page reference.");
    if (frameCount <= 0) throw new Error("Number of frames must be greater than 0.");
    var frames = [];           // current pages in memory, in slot order
    var loadOrder = [];        // FIFO queue of pages by load time
    var lastUsed = {};         // LRU timestamps
    var frequency = {};        // LFU counters
    var steps = [], faults = 0;

    refs.forEach(function (page, i) {
      frequency[page] = (frequency[page] || 0) + 1;
      var hit = frames.indexOf(page) !== -1;
      var replaced = null;
      if (!hit) {
        faults++;
        if (frames.length < frameCount) {
          frames.push(page);
          loadOrder.push(page);
        } else {
          var victim;
          if (algorithm === "FIFO") {
            victim = loadOrder.shift();
          } else if (algorithm === "LRU") {
            victim = frames.slice().sort(function (a, b) {
              return lastUsed[a] - lastUsed[b];
            })[0];
          } else if (algorithm === "Optimal") {
            victim = frames.slice().sort(function (a, b) {
              var na = refs.indexOf(a, i + 1); if (na === -1) na = Infinity;
              var nb = refs.indexOf(b, i + 1); if (nb === -1) nb = Infinity;
              return nb - na;
            })[0];
          } else if (algorithm === "LFU") {
            victim = frames.slice().sort(function (a, b) {
              return (frequency[a] - frequency[b]) || (lastUsed[a] - lastUsed[b]);
            })[0];
          } else {
            throw new Error("Unknown page algorithm: " + algorithm);
          }
          replaced = victim;
          frames[frames.indexOf(victim)] = page;
          var loadIdx = loadOrder.indexOf(victim);
          if (loadIdx !== -1) loadOrder.splice(loadIdx, 1);
          loadOrder.push(page);
        }
      }
      lastUsed[page] = i;
      steps.push({
        page: page,
        frames: frames.slice(),
        fault: !hit,
        replaced: replaced,
      });
    });

    return {
      steps: steps,
      faults: faults,
      hits: refs.length - faults,
      faultRate: faults / refs.length,
    };
  }

  /* ---------------- Disk Scheduling ---------------- */

  var DISK_ALGORITHMS = ["FCFS", "SSTF", "SCAN", "C-SCAN", "LOOK", "C-LOOK"];

  function diskScheduling(requests, head, diskSize, algorithm, direction) {
    if (!requests.length) throw new Error("Enter at least one disk request.");
    if (diskSize <= 1) throw new Error("Disk size must be greater than 1.");
    var maxTrack = diskSize - 1;
    requests.forEach(function (r) {
      if (r < 0 || r > maxTrack) {
        throw new Error("Request " + r + " is outside the disk range 0-" + maxTrack + ".");
      }
    });
    if (head < 0 || head > maxTrack) throw new Error("Head position is outside the disk range.");
    direction = direction || "right";

    var sorted = requests.slice().sort(function (a, b) { return a - b; });
    var left = sorted.filter(function (r) { return r < head; });   // ascending
    var right = sorted.filter(function (r) { return r >= head; }); // ascending
    var order;

    switch (algorithm) {
      case "FCFS":
        order = requests.slice();
        break;
      case "SSTF": {
        order = [];
        var pending = requests.slice(), pos = head;
        while (pending.length) {
          pending.sort(function (a, b) { return Math.abs(a - pos) - Math.abs(b - pos); });
          pos = pending.shift();
          order.push(pos);
        }
        break;
      }
      case "SCAN":
        order = direction === "right"
          ? right.concat([maxTrack], left.slice().reverse())
          : left.slice().reverse().concat([0], right);
        break;
      case "C-SCAN":
        order = direction === "right"
          ? right.concat([maxTrack, 0], left)
          : left.slice().reverse().concat([0, maxTrack], right.slice().reverse());
        break;
      case "LOOK":
        order = direction === "right"
          ? right.concat(left.slice().reverse())
          : left.slice().reverse().concat(right);
        break;
      case "C-LOOK":
        order = direction === "right"
          ? right.concat(left)
          : left.slice().reverse().concat(right.slice().reverse());
        break;
      default:
        throw new Error("Unknown disk algorithm: " + algorithm);
    }

    var sequence = [head].concat(order);
    var totalSeek = 0;
    for (var i = 1; i < sequence.length; i++) {
      totalSeek += Math.abs(sequence[i] - sequence[i - 1]);
    }
    return {
      sequence: sequence,
      totalSeek: totalSeek,
      avgSeek: totalSeek / requests.length,
    };
  }

  /* ---------------- Deadlock: Banker's Algorithm ---------------- */

  function bankersAlgorithm(allocation, max, available) {
    var n = allocation.length;
    var m = available.length;
    if (n === 0) throw new Error("Add at least one process.");
    if (max.length !== n) throw new Error("Allocation and Max must have the same number of processes.");

    var need = allocation.map(function (row, i) {
      if (row.length !== m || max[i].length !== m) {
        throw new Error("Every row must have " + m + " resource values.");
      }
      return row.map(function (alloc, j) {
        if (alloc > max[i][j]) {
          throw new Error("P" + i + " is allocated more than its maximum claim.");
        }
        return max[i][j] - alloc;
      });
    });

    var work = available.slice();
    var finished = new Array(n).fill(false);
    var sequence = [];
    var steps = [];
    var progress = true;

    while (sequence.length < n && progress) {
      progress = false;
      for (var i = 0; i < n; i++) {
        if (finished[i]) continue;
        var canRun = need[i].every(function (needVal, j) { return needVal <= work[j]; });
        if (canRun) {
          var before = work.slice();
          for (var j = 0; j < m; j++) work[j] += allocation[i][j];
          finished[i] = true;
          sequence.push("P" + i);
          steps.push({ process: "P" + i, workBefore: before, workAfter: work.slice() });
          progress = true;
        }
      }
    }

    return {
      need: need,
      safe: sequence.length === n,
      sequence: sequence,
      steps: steps,
      stuck: finished
        .map(function (f, i) { return f ? null : "P" + i; })
        .filter(Boolean),
    };
  }

  // Can `request` from process `pid` be granted right now while keeping
  // the system in a safe state? (The second half of the Banker's algorithm.)
  function bankersRequest(allocation, max, available, pid, request) {
    var m = available.length;
    if (pid < 0 || pid >= allocation.length) {
      throw new Error("Process must be between 0 and " + (allocation.length - 1) + ".");
    }
    if (request.length !== m) {
      throw new Error("Request must have " + m + " resource values.");
    }
    var needRow = max[pid].map(function (mx, j) { return mx - allocation[pid][j]; });
    for (var j = 0; j < m; j++) {
      if (request[j] > needRow[j]) {
        return { granted: false, reason: "Request exceeds P" + pid + "'s remaining need (" + needRow.join(", ") + ")." };
      }
      if (request[j] > available[j]) {
        return { granted: false, reason: "Not enough free resources. P" + pid + " must wait." };
      }
    }
    var alloc2 = allocation.map(function (row) { return row.slice(); });
    var avail2 = available.slice();
    for (var k = 0; k < m; k++) {
      alloc2[pid][k] += request[k];
      avail2[k] -= request[k];
    }
    var result = bankersAlgorithm(alloc2, max, avail2);
    return result.safe
      ? { granted: true, reason: "Safe to grant. New safe sequence: " + result.sequence.join(" → ") + ".", sequence: result.sequence }
      : { granted: false, reason: "Granting it would leave the system in an unsafe state, so P" + pid + " must wait." };
  }

  var api = {
    CPU_ALGORITHMS: CPU_ALGORITHMS,
    PAGE_ALGORITHMS: PAGE_ALGORITHMS,
    DISK_ALGORITHMS: DISK_ALGORITHMS,
    scheduleCPU: scheduleCPU,
    pageReplacement: pageReplacement,
    diskScheduling: diskScheduling,
    bankersAlgorithm: bankersAlgorithm,
    bankersRequest: bankersRequest,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.OSLab = api;
  }
})(typeof window !== "undefined" ? window : this);

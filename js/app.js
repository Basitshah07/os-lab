/* OS Lab - UI wiring. All computation lives in js/algorithms.js. */
(function () {
  "use strict";
  var OS = window.OSLab;
  var COLORS = ["#0f766e", "#4338ca", "#b45309", "#be185d", "#0369a1", "#65a30d", "#7c3aed", "#c2410c"];

  function $(id) { return document.getElementById(id); }
  function fmt(n) { return Math.round(n * 100) / 100; }
  function showError(el, err) {
    el.innerHTML = '<div class="error">' + err.message + "</div>";
  }
  function fillSelect(el, options) {
    el.innerHTML = options.map(function (o) {
      return '<option value="' + o + '">' + o + "</option>";
    }).join("");
  }
  function parseNumbers(text) {
    var nums = text.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (nums.some(function (n) { return Number.isNaN(n); })) {
      throw new Error("Please enter numbers only, separated by spaces.");
    }
    return nums;
  }
  function parseMatrix(text) {
    return text.trim().split(/\n+/).filter(function (l) { return l.trim(); })
      .map(parseNumbers);
  }

  /* ================= CPU ================= */
  var cpuDefaults = [
    { arrival: 0, burst: 8, priority: 3 },
    { arrival: 1, burst: 4, priority: 1 },
    { arrival: 2, burst: 9, priority: 4 },
    { arrival: 3, burst: 5, priority: 2 },
  ];

  function cpuRow(p) {
    var tr = document.createElement("tr");
    tr.innerHTML =
      '<td class="pid"></td>' +
      '<td><input type="number" class="arrival" min="0" value="' + p.arrival + '"></td>' +
      '<td><input type="number" class="burst" min="1" value="' + p.burst + '"></td>' +
      '<td><input type="number" class="priority" min="0" value="' + p.priority + '"></td>' +
      '<td><button type="button" class="row-remove" title="Remove process">&times;</button></td>';
    tr.querySelector(".row-remove").addEventListener("click", function () {
      tr.remove();
      renumberCpu();
    });
    return tr;
  }
  function renumberCpu() {
    document.querySelectorAll("#cpuTable tbody .pid").forEach(function (td, i) {
      td.textContent = "P" + (i + 1);
    });
  }
  function readCpu() {
    var rows = document.querySelectorAll("#cpuTable tbody tr");
    return Array.prototype.map.call(rows, function (tr, i) {
      return {
        id: "P" + (i + 1),
        arrival: Number(tr.querySelector(".arrival").value),
        burst: Number(tr.querySelector(".burst").value),
        priority: Number(tr.querySelector(".priority").value),
      };
    });
  }

  function renderCpu(result, algorithm) {
    var total = result.segments[result.segments.length - 1].end;
    var colorOf = {};
    result.rows.forEach(function (r, i) { colorOf[r.id] = COLORS[i % COLORS.length]; });

    var gantt = result.segments.map(function (s, i) {
      var width = ((s.end - s.start) / total) * 100;
      var style = "flex:0 0 " + width + "%;animation-delay:" + i * 0.12 + "s;";
      if (s.pid !== "IDLE") style += "background:" + colorOf[s.pid] + ";";
      return '<div class="gantt-seg' + (s.pid === "IDLE" ? " idle" : "") +
        '" style="' + style + '">' + s.pid + "</div>";
    }).join("");

    var times = result.segments.map(function (s) {
      var width = ((s.end - s.start) / total) * 100;
      return '<span style="flex:0 0 ' + width + '%">' + s.start + "</span>";
    }).join("") + "<span>" + total + "</span>";

    var rows = result.rows.map(function (r) {
      return "<tr><td>" + r.id + "</td><td>" + r.arrival + "</td><td>" + r.burst +
        "</td><td>" + r.completion + "</td><td>" + r.turnaround + "</td><td>" +
        r.waiting + "</td><td>" + r.response + "</td></tr>";
    }).join("");

    $("cpuOutput").innerHTML =
      "<h3>" + algorithm + " — Gantt chart</h3>" +
      '<div class="gantt">' + gantt + '</div><div class="gantt-times">' + times + "</div>" +
      '<div class="summary">' +
      "<div><strong>" + fmt(result.avgWaiting) + "</strong><span>Avg waiting</span></div>" +
      "<div><strong>" + fmt(result.avgTurnaround) + "</strong><span>Avg turnaround</span></div>" +
      "<div><strong>" + fmt(result.avgResponse) + "</strong><span>Avg response</span></div>" +
      "</div>" +
      '<div class="table-scroll"><table><thead><tr><th>Process</th><th>Arrival</th><th>Burst</th>' +
      "<th>Completion</th><th>Turnaround</th><th>Waiting</th><th>Response</th></tr></thead>" +
      "<tbody>" + rows + "</tbody></table></div>";
  }

  function runCpu() {
    try {
      var algo = $("cpuAlgo").value;
      var result = OS.scheduleCPU(readCpu(), algo, Number($("cpuQuantum").value));
      renderCpu(result, algo);
    } catch (e) { showError($("cpuOutput"), e); }
  }

  function compareCpu() {
    try {
      var procs = readCpu();
      var quantum = Number($("cpuQuantum").value) || 2;
      var results = OS.CPU_ALGORITHMS.map(function (algo) {
        return { algo: algo, r: OS.scheduleCPU(procs, algo, quantum) };
      });
      var best = Math.min.apply(null, results.map(function (x) { return x.r.avgWaiting; }));
      var rows = results.map(function (x) {
        return '<tr' + (x.r.avgWaiting === best ? ' class="best"' : "") + "><td>" + x.algo +
          "</td><td>" + fmt(x.r.avgWaiting) + "</td><td>" + fmt(x.r.avgTurnaround) +
          "</td><td>" + fmt(x.r.avgResponse) + "</td></tr>";
      }).join("");
      $("cpuOutput").innerHTML =
        "<h3>All algorithms, same processes</h3>" +
        '<div class="table-scroll"><table><thead><tr><th>Algorithm</th><th>Avg waiting</th>' +
        "<th>Avg turnaround</th><th>Avg response</th></tr></thead><tbody>" + rows +
        "</tbody></table></div>" +
        '<p class="hint">Highlighted row = lowest average waiting time. Round Robin uses quantum = ' + quantum + ".</p>";
    } catch (e) { showError($("cpuOutput"), e); }
  }

  /* ================= Page replacement ================= */
  function runPage() {
    try {
      var refs = parseNumbers($("pageRefs").value);
      var frames = Number($("pageFrames").value);
      var algo = $("pageAlgo").value;
      var r = OS.pageReplacement(refs, frames, algo);

      var head = "<tr><th>Reference</th>" + r.steps.map(function (s) {
        return '<td class="ref">' + s.page + "</td>";
      }).join("") + "</tr>";

      var frameRows = "";
      for (var f = 0; f < frames; f++) {
        frameRows += "<tr><th>Frame " + (f + 1) + "</th>" + r.steps.map(function (s) {
          var v = s.frames[f] === undefined ? "–" : s.frames[f];
          return '<td class="' + (s.fault ? "fault" : "hit") + '">' + v + "</td>";
        }).join("") + "</tr>";
      }

      var marks = "<tr><th>Result</th>" + r.steps.map(function (s) {
        return s.fault
          ? '<td class="mark f">FAULT</td>'
          : '<td class="mark h">HIT</td>';
      }).join("") + "</tr>";

      $("pageOutput").innerHTML =
        "<h3>" + algo + " with " + frames + " frames</h3>" +
        '<div class="summary">' +
        "<div><strong>" + r.faults + "</strong><span>Page faults</span></div>" +
        "<div><strong>" + r.hits + "</strong><span>Hits</span></div>" +
        "<div><strong>" + fmt(r.faultRate * 100) + "%</strong><span>Fault rate</span></div>" +
        "</div>" +
        '<div class="table-scroll"><table class="page-grid"><tbody>' +
        head + frameRows + marks + "</tbody></table></div>";
    } catch (e) { showError($("pageOutput"), e); }
  }

  function comparePage() {
    try {
      var refs = parseNumbers($("pageRefs").value);
      var frames = Number($("pageFrames").value);
      var results = OS.PAGE_ALGORITHMS.map(function (algo) {
        return { algo: algo, r: OS.pageReplacement(refs, frames, algo) };
      });
      var best = Math.min.apply(null, results.map(function (x) { return x.r.faults; }));
      var rows = results.map(function (x) {
        return '<tr' + (x.r.faults === best ? ' class="best"' : "") + "><td>" + x.algo +
          "</td><td>" + x.r.faults + "</td><td>" + x.r.hits + "</td><td>" +
          fmt(x.r.faultRate * 100) + "%</td></tr>";
      }).join("");
      $("pageOutput").innerHTML =
        "<h3>All algorithms, same reference string (" + frames + " frames)</h3>" +
        '<div class="table-scroll"><table><thead><tr><th>Algorithm</th><th>Faults</th>' +
        "<th>Hits</th><th>Fault rate</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
        '<p class="hint">Optimal is the theoretical best — it peeks into the future, so no real OS can use it. It exists as a benchmark.</p>';
    } catch (e) { showError($("pageOutput"), e); }
  }

  /* ================= Disk ================= */
  function diskChart(sequence, diskSize) {
    var w = 940, h = 300, pad = 44;
    var x = function (track) { return pad + (track / (diskSize - 1)) * (w - pad * 2); };
    var y = function (i) { return 34 + (i / Math.max(1, sequence.length - 1)) * (h - 68); };
    var points = sequence.map(function (t, i) { return x(t) + "," + y(i); }).join(" ");
    var dots = sequence.map(function (t, i) {
      return '<circle cx="' + x(t) + '" cy="' + y(i) + '" r="5" fill="' +
        (i === 0 ? "#b91c1c" : "#0f766e") + '"/>' +
        '<text x="' + x(t) + '" y="' + (y(i) - 10) + '" text-anchor="middle" font-size="13" font-weight="600" fill="#17202a">' + t + "</text>";
    }).join("");
    var axis = [0, Math.floor((diskSize - 1) / 2), diskSize - 1].map(function (t) {
      return '<line x1="' + x(t) + '" y1="20" x2="' + x(t) + '" y2="' + (h - 24) + '" stroke="#e2e8f0"/>' +
        '<text x="' + x(t) + '" y="' + (h - 6) + '" text-anchor="middle" font-size="12" fill="#5b6b7a">track ' + t + "</text>";
    }).join("");
    return '<svg class="disk-chart" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Disk head movement chart">' +
      axis +
      '<polyline points="' + points + '" fill="none" stroke="#0f766e" stroke-width="2.5"/>' +
      dots + "</svg>";
  }

  function readDisk() {
    return {
      queue: parseNumbers($("diskQueue").value),
      head: Number($("diskHead").value),
      size: Number($("diskSize").value),
      dir: $("diskDir").value,
    };
  }

  function runDisk() {
    try {
      var d = readDisk();
      var algo = $("diskAlgo").value;
      var r = OS.diskScheduling(d.queue, d.head, d.size, algo, d.dir);
      $("diskOutput").innerHTML =
        "<h3>" + algo + " — head movement</h3>" +
        '<p class="sequence">' + r.sequence.join(" → ") + "</p>" +
        diskChart(r.sequence, d.size) +
        '<div class="summary">' +
        "<div><strong>" + r.totalSeek + "</strong><span>Total seek (tracks)</span></div>" +
        "<div><strong>" + fmt(r.avgSeek) + "</strong><span>Avg seek / request</span></div>" +
        "</div>";
    } catch (e) { showError($("diskOutput"), e); }
  }

  function compareDisk() {
    try {
      var d = readDisk();
      var results = OS.DISK_ALGORITHMS.map(function (algo) {
        return { algo: algo, r: OS.diskScheduling(d.queue, d.head, d.size, algo, d.dir) };
      });
      var best = Math.min.apply(null, results.map(function (x) { return x.r.totalSeek; }));
      var rows = results.map(function (x) {
        return '<tr' + (x.r.totalSeek === best ? ' class="best"' : "") + "><td>" + x.algo +
          "</td><td>" + x.r.totalSeek + "</td><td>" + fmt(x.r.avgSeek) + "</td><td class=\"sequence\">" +
          x.r.sequence.join(" → ") + "</td></tr>";
      }).join("");
      $("diskOutput").innerHTML =
        "<h3>All algorithms, same request queue</h3>" +
        '<div class="table-scroll"><table><thead><tr><th>Algorithm</th><th>Total seek</th>' +
        "<th>Avg seek</th><th>Head path</th></tr></thead><tbody>" + rows + "</tbody></table></div>";
    } catch (e) { showError($("diskOutput"), e); }
  }

  /* ================= Banker's ================= */
  var SAFE = {
    alloc: "0 1 0\n2 0 0\n3 0 2\n2 1 1\n0 0 2",
    max: "7 5 3\n3 2 2\n9 0 2\n2 2 2\n4 3 3",
    avail: "3 3 2",
  };
  var UNSAFE = {
    alloc: "0 1 0\n2 0 0\n3 0 2\n2 1 1\n0 0 2",
    max: "7 5 3\n3 2 2\n9 0 2\n2 2 2\n4 3 3",
    avail: "0 1 0",
  };

  function loadBank(preset) {
    $("bankAlloc").value = preset.alloc;
    $("bankMax").value = preset.max;
    $("bankAvail").value = preset.avail;
  }
  function readBank() {
    return {
      alloc: parseMatrix($("bankAlloc").value),
      max: parseMatrix($("bankMax").value),
      avail: parseNumbers($("bankAvail").value),
    };
  }

  function runBank() {
    try {
      var b = readBank();
      var r = OS.bankersAlgorithm(b.alloc, b.max, b.avail);

      var needRows = r.need.map(function (row, i) {
        return "<tr><td>P" + i + "</td><td>" + b.alloc[i].join(" ") + "</td><td>" +
          b.max[i].join(" ") + "</td><td><strong>" + row.join(" ") + "</strong></td></tr>";
      }).join("");

      var stepRows = r.steps.map(function (s, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + s.process + "</td><td>" +
          s.workBefore.join(" ") + "</td><td>" + s.workAfter.join(" ") + "</td></tr>";
      }).join("");

      var banner = r.safe
        ? '<div class="banner safe">Safe state — safe sequence: ' + r.sequence.join(" → ") + "</div>"
        : '<div class="banner unsafe">Unsafe state — ' + r.stuck.join(", ") +
          " can never finish with the available resources. Deadlock is possible.</div>";

      $("bankOutput").innerHTML = banner +
        '<div class="table-scroll"><table><thead><tr><th>Process</th><th>Allocation</th>' +
        "<th>Maximum</th><th>Need = Max − Allocation</th></tr></thead><tbody>" + needRows +
        "</tbody></table></div>" +
        (r.steps.length
          ? '<h3>Safety check, step by step</h3><div class="table-scroll"><table><thead><tr>' +
            "<th>Step</th><th>Runs</th><th>Work before</th><th>Work after releasing</th></tr></thead>" +
            "<tbody>" + stepRows + "</tbody></table></div>"
          : "");
    } catch (e) { showError($("bankOutput"), e); }
  }

  function runRequest() {
    try {
      var b = readBank();
      var pid = Number($("reqPid").value);
      var req = parseNumbers($("reqVec").value);
      var r = OS.bankersRequest(b.alloc, b.max, b.avail, pid, req);
      $("reqOutput").innerHTML =
        '<div class="banner ' + (r.granted ? "safe" : "unsafe") + '">' +
        (r.granted ? "Request granted. " : "Request denied. ") + r.reason + "</div>";
    } catch (e) { showError($("reqOutput"), e); }
  }

  /* ================= init ================= */
  fillSelect($("cpuAlgo"), OS.CPU_ALGORITHMS);
  fillSelect($("pageAlgo"), OS.PAGE_ALGORITHMS);
  fillSelect($("diskAlgo"), OS.DISK_ALGORITHMS);
  $("cpuAlgo").value = "SRTF";
  $("pageAlgo").value = "LRU";
  $("diskAlgo").value = "SSTF";

  var tbody = document.querySelector("#cpuTable tbody");
  cpuDefaults.forEach(function (p) { tbody.appendChild(cpuRow(p)); });
  renumberCpu();

  $("cpuAdd").addEventListener("click", function () {
    tbody.appendChild(cpuRow({ arrival: 0, burst: 5, priority: 1 }));
    renumberCpu();
  });
  $("cpuAlgo").addEventListener("change", function () {
    $("quantumWrap").hidden = $("cpuAlgo").value !== "Round Robin";
  });
  $("cpuRun").addEventListener("click", runCpu);
  $("cpuCompare").addEventListener("click", compareCpu);
  $("pageRun").addEventListener("click", runPage);
  $("pageCompare").addEventListener("click", comparePage);
  $("diskRun").addEventListener("click", runDisk);
  $("diskCompare").addEventListener("click", compareDisk);
  $("bankRun").addEventListener("click", runBank);
  $("reqRun").addEventListener("click", runRequest);
  $("bankSafePreset").addEventListener("click", function () { loadBank(SAFE); runBank(); });
  $("bankUnsafePreset").addEventListener("click", function () { loadBank(UNSAFE); runBank(); });

  loadBank(SAFE);
  // Run everything once so the page opens with real results, not empty boxes.
  runCpu();
  runPage();
  runDisk();
  runBank();
})();

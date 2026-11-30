/* SP Seat Planner — all data stays in this browser (localStorage). */
(function () {
  "use strict";
  var LS_KEY = "spSeatPlannerV1";
  var $ = function (id) { return document.getElementById(id); };
  var uid = function () { return "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  var state = { rooms: [], activeId: null };
  var selectedStudentId = null;   // student "in hand" (from list or picked up from a desk)
  var sourceDeskId = null;        // desk the in-hand student came from, if any

  /* ---------- sample data ---------- */
  function sampleRoom() {
    var names = ["Rahim Uddin", "Nusrat Jahan", "Tanvir Hasan", "Farhana Akter", "Arif Hossain", "Mim Akter", "Sakib Rahman", "Lamia Sultana", "Hasan Ali", "Priya Das", "Imran Khan", "Nadia Rahman"];
    var students = names.map(function (n) { return { id: uid(), name: n }; });
    var room = { id: uid(), name: "Class 6 — Section A", rows: 5, cols: 6, layout: "rows", desks: [], students: students, together: [], apart: [] };
    room.desks = buildDesks(room, []);
    // Pre-seat the first 8 sample students so the board is not empty; the rest stay unassigned.
    for (var i = 0; i < 8; i++) { room.desks[i].studentId = students[i].id; }
    return room;
  }

  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.rooms) && parsed.rooms.length) {
          state = parsed;
          if (!state.rooms.some(function (r) { return r.id === state.activeId; })) state.activeId = state.rooms[0].id;
          return;
        }
      }
    } catch (e) { /* corrupted storage: start fresh */ }
    var room = sampleRoom();
    state = { rooms: [room], activeId: room.id };
    save();
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked */ }
  }
  function activeRoom() {
    return state.rooms.find(function (r) { return r.id === state.activeId; }) || state.rooms[0];
  }

  /* ---------- desk layouts ---------- */
  // A desk is {id, r, c, studentId}. r/c are grid coordinates; CSS grid places them.
  function buildDesks(room, keepFrom) {
    var total, desks = [], i;
    if (room.layout === "u-shape") {
      var pos = [];
      for (var r = 0; r < room.rows; r++) pos.push([r, 0]);
      for (var c = 1; c < room.cols; c++) pos.push([0, c]);
      for (var r2 = 1; r2 < room.rows; r2++) pos.push([r2, room.cols - 1]);
      total = pos.length;
      for (i = 0; i < total; i++) desks.push({ id: "d" + i, r: pos[i][0], c: pos[i][1], studentId: null });
    } else {
      total = room.rows * room.cols;
      for (i = 0; i < total; i++) desks.push({ id: "d" + i, r: Math.floor(i / room.cols), c: i % room.cols, studentId: null });
    }
    // Preserve assignments by desk order where a new desk exists.
    if (keepFrom) {
      for (i = 0; i < desks.length && i < keepFrom.length; i++) desks[i].studentId = keepFrom[i].studentId || null;
    }
    return desks;
  }
  function deskClass(room, desk, index) {
    var cls = "";
    if (room.layout === "pairs") cls = (Math.floor(desk.c / 2) % 2 === 0) ? " pair-a" : " pair-b";
    if (room.layout === "groups") {
      var g = (Math.floor(desk.r / 2) * Math.ceil(room.cols / 2) + Math.floor(desk.c / 2)) % 4;
      cls = " group-" + ["a", "b", "c", "d"][g];
    }
    if (room.layout === "u-shape") cls = " u-shape";
    return cls;
  }
  function neighbours(room, a, b) {
    var da = room.desks.find(function (d) { return d.id === a; });
    var db = room.desks.find(function (d) { return d.id === b; });
    if (!da || !db) return false;
    return Math.abs(da.r - db.r) + Math.abs(da.c - db.c) === 1;
  }

  /* ---------- notices ---------- */
  function notice(msg, kind) {
    var el = $("notice"); if (!el) return;
    el.textContent = msg; el.className = "notice" + (kind ? " " + kind : "");
    if (msg) window.setTimeout(function () { if (el.textContent === msg) { el.textContent = ""; el.className = "notice"; } }, 6000);
  }

  /* ---------- rendering ---------- */
  function render() {
    var room = activeRoom(); if (!room) return;
    renderRoomSelect(room);
    $("roomName").value = room.name;
    $("rowsInput").value = room.rows;
    $("colsInput").value = room.cols;
    document.querySelectorAll(".preset").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.layout === room.layout)); });
    $("boardTitle").textContent = room.name;
    $("printTitle").textContent = "Seating Plan — " + room.name;
    renderStudents(room);
    renderBoard(room);
    renderPairs(room);
    updateCounts(room);
  }

  function renderRoomSelect(room) {
    var sel = $("roomSelect");
    sel.innerHTML = "";
    state.rooms.forEach(function (r) {
      var o = document.createElement("option");
      o.value = r.id; o.textContent = r.name; if (r.id === room.id) o.selected = true;
      sel.appendChild(o);
    });
  }

  function studentById(room, id) { return room.students.find(function (s) { return s.id === id; }); }
  function assignedIds(room) {
    var set = {};
    room.desks.forEach(function (d) { if (d.studentId) set[d.studentId] = true; });
    return set;
  }
  function updateCounts(room) {
    var a = assignedIds(room);
    var assigned = room.students.filter(function (s) { return a[s.id]; }).length;
    $("countDesks").textContent = room.desks.length;
    $("countAssigned").textContent = assigned;
    $("countUnassigned").textContent = room.students.length - assigned;
  }

  function renderStudents(room) {
    var list = $("studentList");
    var a = assignedIds(room);
    var unassigned = room.students.filter(function (s) { return !a[s.id]; });
    $("studentEmpty").style.display = room.students.length ? "none" : "block";
    $("unassignedEmpty").style.display = (room.students.length && !unassigned.length) ? "block" : "none";
    list.innerHTML = "";
    unassigned.forEach(function (s) {
      var li = document.createElement("li");
      li.className = "student-item" + (selectedStudentId === s.id ? " selected" : "");
      li.draggable = true;
      li.dataset.studentId = s.id;
      li.tabIndex = 0;
      li.setAttribute("role", "button");
      li.setAttribute("aria-label", "Select " + s.name + " to place on a desk");
      li.innerHTML = '<span class="avatar" aria-hidden="true">' + esc(s.name.trim().charAt(0).toUpperCase()) + '</span>' +
        '<span class="nm">' + esc(s.name) + '</span>' +
        '<button class="icon-btn" type="button" data-edit="' + s.id + '" aria-label="Rename ' + esc(s.name) + '" title="Rename"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>' +
        '<button class="icon-btn" type="button" data-del="' + s.id + '" aria-label="Remove ' + esc(s.name) + '" title="Remove"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button>';
      li.addEventListener("click", function (ev) {
        if (ev.target.closest("[data-edit]") || ev.target.closest("[data-del]")) return;
        selectStudent(room, s.id, null);
      });
      li.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); selectStudent(room, s.id, null); }
      });
      li.addEventListener("dragstart", function (ev) { ev.dataTransfer.setData("text/plain", "student:" + s.id); ev.dataTransfer.effectAllowed = "move"; });
      list.appendChild(li);
    });
    list.querySelectorAll("[data-edit]").forEach(function (b) {
      b.addEventListener("click", function () { renameStudent(room, b.dataset.edit); });
    });
    list.querySelectorAll("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () { removeStudent(room, b.dataset.del); });
    });
  }

  function renderBoard(room) {
    var board = $("roomBoard");
    board.className = "room" + (room.layout === "u-shape" ? " u-shape" : "");
    board.style.gridTemplateColumns = "repeat(" + room.cols + ", auto)";
    board.innerHTML = "";
    room.desks.forEach(function (desk, index) {
      var s = desk.studentId ? studentById(room, desk.studentId) : null;
      var el = document.createElement("div");
      el.className = "desk" + (s ? "" : " empty-desk") + deskClass(room, desk, index) + (selectedStudentId && sourceDeskId === desk.id ? " selected-desk" : "");
      el.style.gridRow = (desk.r + 1); el.style.gridColumn = (desk.c + 1);
      el.dataset.deskId = desk.id;
      el.tabIndex = 0;
      el.setAttribute("role", "button");
      el.setAttribute("aria-label", s ? ("Seat " + (index + 1) + ", " + s.name) : ("Seat " + (index + 1) + ", empty"));
      el.innerHTML = '<span class="seat-no">Seat ' + (index + 1) + '</span>' +
        '<span class="seat-name">' + (s ? esc(s.name) : "Empty") + '</span>' +
        (s ? '<button class="unassign" type="button" aria-label="Unassign ' + esc(s.name) + '" title="Unassign">×</button>' : "");
      el.draggable = !!s;
      el.addEventListener("click", function (ev) {
        if (ev.target.closest(".unassign")) return;
        onDeskClick(room, desk.id);
      });
      el.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onDeskClick(room, desk.id); }
      });
      el.addEventListener("dragover", function (ev) { ev.preventDefault(); el.classList.add("drop-ok"); });
      el.addEventListener("dragleave", function () { el.classList.remove("drop-ok"); });
      el.addEventListener("drop", function (ev) {
        ev.preventDefault(); el.classList.remove("drop-ok");
        var data = ev.dataTransfer.getData("text/plain");
        if (data.indexOf("student:") === 0) placeStudent(room, data.slice(8), desk.id);
        else if (data.indexOf("desk:") === 0) moveDeskToDesk(room, data.slice(5), desk.id);
      });
      el.addEventListener("dragstart", function (ev) {
        if (!s) return;
        ev.dataTransfer.setData("text/plain", "desk:" + desk.id);
        ev.dataTransfer.effectAllowed = "move";
      });
      var un = el.querySelector(".unassign");
      if (un) un.addEventListener("click", function () { unassignStudent(room, desk.id); });
      board.appendChild(el);
    });
  }

  function renderPairs(room) {
    [["together", "togetherList", "togetherEmpty"], ["apart", "apartList", "apartEmpty"]].forEach(function (cfg) {
      var key = cfg[0], listEl = $(cfg[1]), emptyEl = $(cfg[2]);
      var pairs = room[key];
      emptyEl.style.display = pairs.length ? "none" : "block";
      listEl.innerHTML = "";
      pairs.forEach(function (p, i) {
        var a = studentById(room, p[0]), b = studentById(room, p[1]);
        var li = document.createElement("li");
        li.innerHTML = "<span>" + esc(a ? a.name : "?") + " — " + esc(b ? b.name : "?") + "</span>";
        var btn = document.createElement("button");
        btn.className = "icon-btn"; btn.type = "button"; btn.setAttribute("aria-label", "Remove this pair");
        btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>';
        btn.addEventListener("click", function () { room[key].splice(i, 1); save(); render(); notice("Pair removed."); });
        li.appendChild(btn);
        listEl.appendChild(li);
      });
      var selA = $(key === "together" ? "togetherA" : "apartA");
      var selB = $(key === "together" ? "togetherB" : "apartB");
      [selA, selB].forEach(function (sel) {
        sel.innerHTML = "";
        room.students.forEach(function (s) {
          var o = document.createElement("option"); o.value = s.id; o.textContent = s.name; sel.appendChild(o);
        });
      });
    });
  }

  /* ---------- placing / moving ---------- */
  function selectStudent(room, studentId, fromDeskId) {
    if (selectedStudentId === studentId) { selectedStudentId = null; sourceDeskId = null; }
    else { selectedStudentId = studentId; sourceDeskId = fromDeskId; }
    render();
    var s = studentById(room, studentId);
    if (selectedStudentId && s) notice("Picked up " + s.name + ". Click a desk to place them, or click the student again to cancel.");
  }
  function placeStudent(room, studentId, deskId) {
    var desk = room.desks.find(function (d) { return d.id === deskId; });
    var s = studentById(room, studentId);
    if (!desk || !s) return;
    // If the student came from another desk, clear that desk first.
    room.desks.forEach(function (d) { if (d.studentId === studentId) d.studentId = null; });
    var displaced = desk.studentId ? studentById(room, desk.studentId) : null;
    desk.studentId = studentId;
    selectedStudentId = null; sourceDeskId = null;
    save(); render();
    notice(displaced ? (s.name + " placed on this seat; " + displaced.name + " is now unassigned.") : (s.name + " placed on this seat."));
  }
  function onDeskClick(room, deskId) {
    var desk = room.desks.find(function (d) { return d.id === deskId; });
    if (!desk) return;
    if (selectedStudentId) {
      if (sourceDeskId === deskId) { selectedStudentId = null; sourceDeskId = null; render(); return; }
      placeStudent(room, selectedStudentId, deskId);
      return;
    }
    if (desk.studentId) selectStudent(room, desk.studentId, deskId);
  }
  function moveDeskToDesk(room, fromId, toId) {
    if (fromId === toId) return;
    var from = room.desks.find(function (d) { return d.id === fromId; });
    var to = room.desks.find(function (d) { return d.id === toId; });
    if (!from || !to || !from.studentId) return;
    var tmp = to.studentId; to.studentId = from.studentId; from.studentId = tmp;
    save(); render();
    notice(tmp ? "Two students swapped seats." : "Student moved to the new seat.");
  }
  function unassignStudent(room, deskId) {
    var desk = room.desks.find(function (d) { return d.id === deskId; });
    if (!desk || !desk.studentId) return;
    var s = studentById(room, desk.studentId);
    desk.studentId = null;
    save(); render();
    if (s) notice(s.name + " is now unassigned.");
  }

  /* ---------- students ---------- */
  function addStudent(room) {
    var input = $("newStudent");
    var name = input.value.trim();
    if (!name) { notice("Type a student name first.", "err"); input.focus(); return; }
    if (name.length > 40) { notice("Names are limited to 40 characters.", "err"); return; }
    if (room.students.some(function (s) { return s.name.toLowerCase() === name.toLowerCase(); })) {
      notice("A student called " + name + " is already in this class.", "warn"); return;
    }
    room.students.push({ id: uid(), name: name });
    input.value = "";
    save(); render();
    notice(name + " added to the class.");
  }
  function renameStudent(room, id) {
    var s = studentById(room, id); if (!s) return;
    var name = window.prompt("Rename student:", s.name);
    if (name === null) return;
    name = name.trim();
    if (!name) { notice("The name cannot be empty.", "err"); return; }
    s.name = name.slice(0, 40);
    save(); render();
  }
  function removeStudent(room, id) {
    var s = studentById(room, id); if (!s) return;
    if (!window.confirm("Remove " + s.name + " from this class?")) return;
    room.desks.forEach(function (d) { if (d.studentId === id) d.studentId = null; });
    room.together = room.together.filter(function (p) { return p[0] !== id && p[1] !== id; });
    room.apart = room.apart.filter(function (p) { return p[0] !== id && p[1] !== id; });
    room.students = room.students.filter(function (x) { return x.id !== id; });
    if (selectedStudentId === id) { selectedStudentId = null; sourceDeskId = null; }
    save(); render();
    notice(s.name + " removed from the class.");
  }

  /* ---------- random seating ---------- */
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  function scoreArrangement(room, assignment) {
    // assignment: map studentId -> deskId
    var deskOf = {};
    Object.keys(assignment).forEach(function (sid) { deskOf[sid] = assignment[sid]; });
    var score = 0, togetherOk = 0, apartOk = 0;
    room.together.forEach(function (p) {
      if (deskOf[p[0]] && deskOf[p[1]] && neighbours(room, deskOf[p[0]], deskOf[p[1]])) { score += 2; togetherOk++; }
    });
    room.apart.forEach(function (p) {
      if (!deskOf[p[0]] || !deskOf[p[1]]) { apartOk++; return; }
      if (neighbours(room, deskOf[p[0]], deskOf[p[1]])) score -= 3; else apartOk++;
    });
    return { score: score, togetherOk: togetherOk, apartOk: apartOk };
  }
  function randomise(room) {
    var mode = document.querySelector('input[name="shuffleMode"]:checked').value;
    var studentIds = room.students.map(function (s) { return s.id; });
    if (!studentIds.length) { notice("Add students before randomising seats.", "err"); return; }
    if (studentIds.length > room.desks.length) {
      notice("There are more students (" + studentIds.length + ") than desks (" + room.desks.length + "). Add desks or remove students first.", "err");
      return;
    }
    var desks = room.desks;
    var base = {};
    if (mode === "fill") {
      desks.forEach(function (d) { if (d.studentId) base[d.studentId] = d.id; });
      var freeDesks = desks.filter(function (d) { return !d.studentId; }).map(function (d) { return d.id; });
      var freeStudents = shuffle(studentIds.filter(function (id) { return !base[id]; }));
      if (freeStudents.length > freeDesks.length) { notice("Not enough empty desks for the unassigned students.", "err"); return; }
      var best = null;
      for (var t = 0; t < 400; t++) {
        var trial = Object.assign({}, base);
        var shuffled = shuffle(freeStudents.slice());
        shuffled.forEach(function (sid, i) { trial[sid] = freeDesks[i]; });
        var sc = scoreArrangement(room, trial);
        if (!best || sc.score > best.sc.score) best = { trial: trial, sc: sc };
      }
      applyAssignment(room, best.trial);
      notice("Random seating done (empty desks filled). " + constraintReport(room, best.sc));
      return;
    }
    var bestAll = null;
    for (var k = 0; k < 400; k++) {
      var order = shuffle(studentIds.slice());
      var trialAll = {};
      order.forEach(function (sid, i) { trialAll[sid] = desks[i].id; });
      var scAll = scoreArrangement(room, trialAll);
      if (!bestAll || scAll.score > bestAll.sc.score) bestAll = { trial: trialAll, sc: scAll };
    }
    applyAssignment(room, bestAll.trial);
    notice("Random seating done. " + constraintReport(room, bestAll.sc));
  }
  function constraintReport(room, sc) {
    var parts = [];
    if (room.together.length) parts.push(sc.togetherOk + " of " + room.together.length + " keep-together pair(s) sit next to each other");
    if (room.apart.length) parts.push(sc.apartOk + " of " + room.apart.length + " keep-apart pair(s) are separated");
    if (!parts.length) return "Every student was shuffled to a new seat.";
    return parts.join("; ") + ". The shuffler tries 400 arrangements and keeps the best one — when a layout makes a rule impossible, it says so here instead of pretending it worked.";
  }
  function applyAssignment(room, assignment) {
    room.desks.forEach(function (d) { d.studentId = null; });
    Object.keys(assignment).forEach(function (sid) {
      var desk = room.desks.find(function (d) { return d.id === assignment[sid]; });
      if (desk) desk.studentId = sid;
    });
    selectedStudentId = null; sourceDeskId = null;
    save(); render();
  }

  /* ---------- rooms ---------- */
  function newRoom() {
    var name = window.prompt("Name for the new class or room:", "Class " + (state.rooms.length + 1));
    if (name === null) return;
    name = name.trim() || ("Class " + (state.rooms.length + 1));
    var room = { id: uid(), name: name.slice(0, 40), rows: 5, cols: 6, layout: "rows", desks: [], students: [], together: [], apart: [] };
    room.desks = buildDesks(room, []);
    state.rooms.push(room);
    state.activeId = room.id;
    save(); render();
    notice("New room created: " + room.name + ". Add students to get started.");
  }
  function renameRoom(room) {
    var name = window.prompt("Rename this class or room:", room.name);
    if (name === null) return;
    name = name.trim();
    if (!name) { notice("The name cannot be empty.", "err"); return; }
    room.name = name.slice(0, 40);
    save(); render();
  }
  function deleteRoom(room) {
    if (state.rooms.length === 1) { notice("You need at least one room. Create another room before deleting this one.", "warn"); return; }
    if (!window.confirm("Delete the room \"" + room.name + "\" and all its students and seating?")) return;
    state.rooms = state.rooms.filter(function (r) { return r.id !== room.id; });
    state.activeId = state.rooms[0].id;
    save(); render();
    notice("Room deleted.");
  }

  /* ---------- export / import ---------- */
  function exportRoom(room) {
    var data = { app: "SP Seat Planner", version: 1, room: room };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = room.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-seating.json";
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    notice("Exported " + room.name + " as a JSON file.");
  }
  function importRoom(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var r = data.room || data;
        if (!r || typeof r.name !== "string" || !Array.isArray(r.students) || !Array.isArray(r.desks)) throw new Error("bad file");
        if (!r.students.every(function (s) { return s && typeof s.name === "string" && typeof s.id === "string"; })) throw new Error("bad students");
        r.id = uid();
        r.rows = Math.min(10, Math.max(1, Number(r.rows) || 5));
        r.cols = Math.min(10, Math.max(1, Number(r.cols) || 6));
        if (["rows", "pairs", "groups", "u-shape"].indexOf(r.layout) === -1) r.layout = "rows";
        r.together = Array.isArray(r.together) ? r.together : [];
        r.apart = Array.isArray(r.apart) ? r.apart : [];
        // Drop seat assignments that point at unknown students.
        var ids = {}; r.students.forEach(function (s) { ids[s.id] = true; });
        r.desks.forEach(function (d) { if (d.studentId && !ids[d.studentId]) d.studentId = null; });
        state.rooms.push(r);
        state.activeId = r.id;
        save(); render();
        notice("Imported room: " + r.name + ".");
      } catch (e) {
        notice("That file is not a valid SP Seat Planner export.", "err");
      }
    };
    reader.readAsText(file);
  }

  /* ---------- wiring ---------- */
  function init() {
    load();
    var room = activeRoom();
    $("roomSelect").addEventListener("change", function () { state.activeId = this.value; selectedStudentId = null; sourceDeskId = null; save(); render(); });
    $("newRoomBtn").addEventListener("click", newRoom);
    $("renameRoomBtn").addEventListener("click", function () { renameRoom(activeRoom()); });
    $("deleteRoomBtn").addEventListener("click", function () { deleteRoom(activeRoom()); });
    $("roomName").addEventListener("change", function () {
      var r = activeRoom(); var v = this.value.trim();
      if (v) { r.name = v.slice(0, 40); save(); render(); }
    });
    document.querySelectorAll(".preset").forEach(function (b) {
      b.addEventListener("click", function () {
        var r = activeRoom();
        r.layout = b.dataset.layout;
        r.desks = buildDesks(r, r.desks);
        save(); render();
        notice("Layout changed to " + b.textContent.trim().split("\n")[0] + ". Existing seat assignments were kept where the new layout has the same seats.");
      });
    });
    $("applySizeBtn").addEventListener("click", function () {
      var r = activeRoom();
      var rows = Math.min(10, Math.max(1, parseInt($("rowsInput").value, 10) || 5));
      var cols = Math.min(10, Math.max(1, parseInt($("colsInput").value, 10) || 6));
      if (r.layout === "u-shape" && (rows < 2 || cols < 2)) { notice("A U-shape needs at least 2 rows and 2 columns.", "err"); return; }
      r.rows = rows; r.cols = cols;
      r.desks = buildDesks(r, r.desks);
      save(); render();
      notice("Room size updated: " + rows + " rows × " + cols + " columns (" + r.desks.length + " desks).");
    });
    $("addStudentBtn").addEventListener("click", function () { addStudent(activeRoom()); });
    $("newStudent").addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); addStudent(activeRoom()); } });
    $("clearStudentsBtn").addEventListener("click", function () {
      var r = activeRoom();
      if (!r.students.length) return;
      if (!window.confirm("Remove all students from " + r.name + "?")) return;
      r.students = []; r.together = []; r.apart = [];
      r.desks.forEach(function (d) { d.studentId = null; });
      selectedStudentId = null; sourceDeskId = null;
      save(); render();
      notice("All students removed. Use the form above to add new ones.");
    });
    $("randomBtn").addEventListener("click", function () { randomise(activeRoom()); });
    $("addTogetherBtn").addEventListener("click", function () { addPair(activeRoom(), "together"); });
    $("addApartBtn").addEventListener("click", function () { addPair(activeRoom(), "apart"); });
    $("printBtn").addEventListener("click", function () { window.print(); });
    $("exportBtn").addEventListener("click", function () { exportRoom(activeRoom()); });
    $("importInput").addEventListener("change", function () {
      if (this.files && this.files[0]) importRoom(this.files[0]);
      this.value = "";
    });
    $("clearAllBtn").addEventListener("click", function () {
      if (!window.confirm("Clear every seat in this room? Students stay in the class list.")) return;
      var r = activeRoom();
      r.desks.forEach(function (d) { d.studentId = null; });
      save(); render();
      notice("All seats cleared.");
    });
    render();
  }
  function addPair(room, key) {
    var a = $(key === "together" ? "togetherA" : "apartA").value;
    var b = $(key === "together" ? "togetherB" : "apartB").value;
    if (!a || !b || a === b) { notice("Pick two different students for a pair.", "err"); return; }
    if (room[key].some(function (p) { return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); })) {
      notice("That pair is already on the list.", "warn"); return;
    }
    room[key].push([a, b]);
    save(); render();
    notice("Pair added. The randomiser will try to respect it — see the note under the random seating panel.");
  }

  document.addEventListener("DOMContentLoaded", init);
})();

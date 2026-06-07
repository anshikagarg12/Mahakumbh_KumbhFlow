/**
 * server.js
 * ---------
 * Real-time festival routing backend for Ujjain Simhastha Mahakumbh 2028.
 * Exposes two endpoints:
 * POST /update-density  – ingest live congestion scores from the vision pipeline
 * GET  /route           – return the safest/shortest path between two nodes
 *
 * Run:
 * npm install express
 * node server.js
 */

"use strict";

const express = require("express");
const app = express();
app.use(express.static(__dirname));
app.use(express.json());

// ── 1. Festival graph definition ─────────────────────────────────────────────
//
// Adjacency list format:
//   GRAPH[nodeA][nodeB] = distance   (undirected; each edge stored in both dirs)
//
// Nodes: Ujjain_Junction, Mangalnath_Zone, Dutt_Akhada, Ram_Ghat, Mahakal_Temple
//
//   Ujjain_Junction ──200── Mangalnath_Zone
//   Ujjain_Junction ──350── Dutt_Akhada
//   Mangalnath_Zone ──150── Dutt_Akhada
//   Mangalnath_Zone ──400── Ram_Ghat
//   Dutt_Akhada     ──300── Ram_Ghat
//   Ram_Ghat        ──250── Mahakal_Temple
//   Dutt_Akhada     ──500── Mahakal_Temple

const GRAPH = {
  Ujjain_Junction: { Mangalnath_Zone: 200, Dutt_Akhada: 350 },
  Mangalnath_Zone: { Ujjain_Junction: 200, Dutt_Akhada: 150, Ram_Ghat: 400 },
  Dutt_Akhada:     { Ujjain_Junction: 350, Mangalnath_Zone: 150, Ram_Ghat: 300, Mahakal_Temple: 500 },
  Ram_Ghat:        { Mangalnath_Zone: 400, Dutt_Akhada: 300, Mahakal_Temple: 250 },
  Mahakal_Temple:  { Ram_Ghat: 250, Dutt_Akhada: 500 },
};

// ── 2. In-memory congestion state ─────────────────────────────────────────────
//
// Keyed by zone_id (must match a node name in GRAPH).
// Initialised to 0 (clear) for every known node.

const densityState = Object.fromEntries(
  Object.keys(GRAPH).map((node) => [node, 0])
);

// ── 3. Congestion multiplier ──────────────────────────────────────────────────
//
//   score <  40  →  1.0x  (clear – normal traversal cost)
//   score 40-75  →  3.0x  (moderate – avoid if possible)
//   score >  75  →  10.0x (congested – strong penalty)

function getCongestionMultiplier(score) {
  if (score < 40)  return 1.0;
  if (score <= 75) return 3.0;
  return 10.0;
}

// ── 4. Dynamic Dijkstra's algorithm ──────────────────────────────────────────
//
// Edge weight = static_distance × multiplier(destination_node_score)
// Penalising the *destination* node reflects the cost of entering a crowded zone.
//
// Returns: { path: string[], cost: number } or null if no path exists.

function dijkstra(graph, start, end) {
  // Guard: both nodes must exist in the graph
  if (!graph[start] || !graph[end]) return null;

  // dist[node] = best known weighted cost from start → node
  const dist = {};
  // prev[node] = preceding node on the best path
  const prev = {};
  // visited set
  const visited = new Set();

  // Initialise all distances to Infinity
  for (const node of Object.keys(graph)) {
    dist[node] = Infinity;
    prev[node] = null;
  }
  dist[start] = 0;

  // Simple O(V²) priority selection – sufficient for a small festival graph.
  // Swap in a binary heap (e.g. `tinyqueue`) for larger graphs.
  while (true) {
    // Pick the unvisited node with the smallest tentative distance
    let u = null;
    for (const node of Object.keys(graph)) {
      if (!visited.has(node) && (u === null || dist[node] < dist[u])) {
        u = node;
      }
    }

    // All reachable nodes processed, or destination reached
    if (u === null || dist[u] === Infinity) break;
    if (u === end) break;

    visited.add(u);

    // Relax each neighbour of u
    for (const [neighbour, staticDistance] of Object.entries(graph[u])) {
      if (visited.has(neighbour)) continue;

      // Dynamic weight: penalise entering a congested neighbour zone
      const score      = densityState[neighbour] ?? 0;
      const multiplier = getCongestionMultiplier(score);
      const edgeWeight = staticDistance * multiplier;

      const newDist = dist[u] + edgeWeight;
      if (newDist < dist[neighbour]) {
        dist[neighbour] = newDist;
        prev[neighbour] = u;
      }
    }
  }

  // Destination is unreachable
  if (dist[end] === Infinity) return null;

  // Reconstruct path by walking prev[] backwards from end → start
  const path = [];
  let current = end;
  while (current !== null) {
    path.unshift(current);
    current = prev[current];
  }

  return {
    path,
    cost: Math.round(dist[end] * 100) / 100, // round to 2 dp
  };
}

// ── 5. POST /update-density ───────────────────────────────────────────────────
//
// Body: { "zone_id": "<node_name>", "congestion_score": <0-100> }
// Stores the score in densityState so the next /route call picks it up.
//
// Example:
//   curl -X POST http://localhost:3000/update-density \
//        -H "Content-Type: application/json" \
//        -d '{"zone_id":"Ram_Ghat","congestion_score":82}'

app.post("/update-density", (req, res) => {
  const { zone_id, congestion_score } = req.body;

  // Validate presence
  if (zone_id === undefined || congestion_score === undefined) {
    return res.status(400).json({
      error: "Request body must contain 'zone_id' and 'congestion_score'.",
    });
  }

  // Validate zone exists in graph
  if (!(zone_id in GRAPH)) {
    return res.status(404).json({
      error: `Unknown zone_id '${zone_id}'. Valid zones: ${Object.keys(GRAPH).join(", ")}.`,
    });
  }

  // Validate score range
  const score = Number(congestion_score);
  if (isNaN(score) || score < 0 || score > 100) {
    return res.status(400).json({
      error: "'congestion_score' must be a number between 0 and 100.",
    });
  }

  // Persist to in-memory state
  densityState[zone_id] = score;

  return res.status(200).json({
    message:          "Density updated successfully.",
    zone_id,
    congestion_score: score,
    multiplier:       getCongestionMultiplier(score),
    current_state:    densityState,
  });
});

// ── 6. GET /route ─────────────────────────────────────────────────────────────
//
// Query params: ?start=<node>&end=<node>
// Returns the shortest (congestion-weighted) path and its total cost.
//
// Example:
//   curl "http://localhost:3000/route?start=Ujjain_Junction&end=Mahakal_Temple"

app.get("/route", (req, res) => {
  const { start, end } = req.query;

  // Validate query params
  if (!start || !end) {
    return res.status(400).json({
      error: "Query parameters 'start' and 'end' are required.",
    });
  }

  if (!(start in GRAPH)) {
    return res.status(404).json({
      error: `Unknown start node '${start}'. Valid nodes: ${Object.keys(GRAPH).join(", ")}.`,
    });
  }

  if (!(end in GRAPH)) {
    return res.status(404).json({
      error: `Unknown end node '${end}'. Valid nodes: ${Object.keys(GRAPH).join(", ")}.`,
    });
  }

  // Handle trivial same-node case
  if (start === end) {
    return res.status(200).json({ path: [start], total_cost: 0 });
  }

  // Run Dijkstra with live density data
  const result = dijkstra(GRAPH, start, end);

  if (!result) {
    return res.status(404).json({
      error: `No path found between '${start}' and '${end}'.`,
    });
  }

  return res.status(200).json({
    path:       result.path,
    total_cost: result.cost,
  });
});

// ── 7. Start server ───────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`[server] Ujjain routing backend listening on port ${PORT}`);
  console.log(`[server] Nodes: ${Object.keys(GRAPH).join(", ")}`);
  console.log(`[server] POST /update-density  –  inject congestion scores`);
  console.log(`[server] GET  /route?start=X&end=Y  –  find safest path`);
});
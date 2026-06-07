# 🌊 KumbhFlow: Real-Time Crowd Flow & Dynamic Routing Engine

![System Status: Online](https://img.shields.io/badge/System_Status-Online-19d4c8?style=for-the-badge)
![AI Workflow: Claude & Cursor](https://img.shields.io/badge/AI_Workflow-Claude_%7C_Cursor-6b7394?style=for-the-badge)
![Tech Stack](https://img.shields.io/badge/Stack-YOLOv8_%7C_Node.js_%7C_Vanilla_JS-f5a623?style=for-the-badge)

## 📌 The Problem: Why Legacy Mapping Fails at High-Density Events
During the upcoming **Ujjain Simhastha Mahakumbh 2028**, millions of pilgrims will gather along the Kshipra River. Standard navigation apps (like Google Maps) are fundamentally flawed for this environment:
1. **Lagging Data:** They rely on delayed cellular GPS aggregation. In a massive crowd, a fatal bottleneck can form in 3–5 minutes—long before legacy maps register the danger.
2. **Speed Over Safety:** Standard algorithms blindly route thousands of people into the shortest physical path, actively worsening gridlock at critical choke points like **Ram Ghat**.

## 🚀 The Solution: KumbhFlow
KumbhFlow is a real-time, predictive congestion routing system. Rather than providing the *fastest* path, it mathematically guarantees the **safest** path. 

By analyzing live CCTV feeds through a YOLOv8 Vision Engine, KumbhFlow translates crowd density into a dynamic graph penalty. It instantly detects surges and reroutes pilgrims onto wider, alternative bypasses *before* they arrive at a dangerous bottleneck.

---

## 🧠 System Architecture

KumbhFlow achieves sub-second routing updates through three fully integrated microservices:

### 1. The Vision Engine (YOLOv8 / Python / Colab)
Processes camera feeds to detect human bounding boxes. It calculates a normalized congestion score (0-100) and instantly pushes the live state via an HTTP tunnel (ngrok) to the backend.

### 2. The Routing Gateway (Node.js / Express API)
A lightweight, high-performance backend maintaining a live, in-memory adjacency list of the Ujjain festival layout. 
**The Core Logic:** We implemented a custom Dijkstra’s algorithm that abandons static geographic distances. Edge weights are dynamically recalculated per request:
`Base Distance × Live Congestion Multiplier`
* **Score < 40:** `1.0x` Multiplier
* **Score 40-75:** `3.0x` Multiplier 
* **Score > 75:** `10.0x` Multiplier (Critical Danger)

### 3. The Pilgrim Dashboard (HTML / Vanilla JS / CSS)
A production-ready, dark-mode tracker that consumes the routing API. It dynamically visualizes the safest calculated path and alerts command centers using a live 3-tier threshold system:
* 🟢 **Clear Route** (Cost ≤ 200)
* 🟡 **Moderate Traffic** (Cost 201 - 500)
* 🔴 **High Cost Detour** (Cost > 500)

---

## 🤖 AI-Assisted Development Workflow
*Engineered for the Round 2 AI-Assisted Product Challenge.*

To execute an end-to-end MVP spanning Computer Vision, a network tunnel, a backend routing graph, and a polished UI within a compressed timeframe, AI developer tools were heavily leveraged:
* **Algorithmic Prompt Engineering:** Instead of manually hardcoding graph-traversal logic, AI was constrained with strict token-optimized prompts to generate a custom Dijkstra's algorithm capable of applying dynamic edge-weight scalars via live `POST` requests.
* **Zero-Shot Pipeline Scaffolding:** Used highly constrained JSON-output prompts to instantly scaffold the YOLOv8 environment and the Node.js API, preventing data-type mismatch across the network tunnel.
* **Rapid UI Prototyping:** Generated a responsive, dark-mode dashboard with custom 3-tier CSS logic entirely through zero-shot prompting, keeping the project lightweight without relying on bulky frameworks.

---

## 📡 API Reference

### `POST /update-density`
Injects live crowd metrics from the vision pipeline into the graph state.
* **Body:** `{"zone_id": "Ram_Ghat", "congestion_score": 85}`
* **Response:** `200 OK` (Updates internal multiplier to 10.0x)

### `GET /route`
Calculates the safest path based on live graph weights.
* **Query Params:** `?start=Ujjain_Junction&end=Mahakal_Temple`
* **Response:** ```json
  {
    "path": ["Ujjain_Junction", "Dutt_Akhada", "Mahakal_Temple"],
    "total_cost": 850.50
  }


  ## 🛠️ Quick Start & Demo

### 1. Launch the Backend & UI
```bash
# Clone the repository
git clone [https://github.com/yourusername/KumbhFlow.git](https://github.com/yourusername/KumbhFlow.git)
cd KumbhFlow

# Install required dependencies
npm install express cors

# Start the routing gateway
node server.js
```
*Navigate to `http://localhost:3000` to view the KumbhFlow Live Tracker dashboard.*

### 2. Inject Live AI Data
1. Open `cv-engine.ipynb` in Google Colab.
2. Establish a secure tunnel (ngrok) to expose local port 3000.
3. Run the YOLOv8 cell to process a crowd image. The engine will instantly transmit the localized density score to the backend, live-updating the routing graph.
4. Refresh the frontend dashboard to watch the algorithm automatically detour traffic away from the congested zone.

---

## 👨‍💻 Developed By
**Anshika Garg** 

# 🤖 RoboNav AI — Intelligent Path Planning Simulator

An interactive robot path planning simulator featuring real-time visualization, multiple pathfinding algorithms, traffic signal management, and **realistic cross-traffic simulation** at intersections.

![RoboNav AI](https://img.shields.io/badge/RoboNav-AI-6366f1?style=for-the-badge&logo=robot&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-f7df1e?style=for-the-badge&logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-Canvas-e34f26?style=for-the-badge&logo=html5&logoColor=white)

---

## ✨ Features

### 🧠 Multiple Pathfinding Algorithms
- **Dijkstra's Algorithm** — Guaranteed shortest path
- **A\* (A-Star)** — Heuristic-based optimal pathfinding
- **BFS (Breadth-First Search)** — Fewest hops
- **DFS (Depth-First Search)** — Depth-first exploration

### 🗺️ Indian City Map Presets
| Preset | Description | Cities |
|--------|-------------|--------|
| 🇮🇳 South India | Karnataka, Tamil Nadu, Andhra, Kerala | 15 cities |
| 🗺️ Pan India | Major metros across India | 15 cities |
| 🛣️ NH Corridor | National Highway network | 15 cities |

### 🚦 Realistic Traffic Signal System
- Traffic signals at major city junctions with red/green cycling
- **Cross-Traffic Simulation** — When the main robot encounters a red signal, a cross-traffic vehicle (🚗) visually crosses the intersection on a perpendicular road
- The main robot waits until cross-traffic clears, then proceeds on green
- Real-time signal status bar with countdown timers
- Toggle signals on/off at any city using the Add Signal tool

### 🤖 Live Robot Simulation
- Smooth, animated robot movement along the computed path
- Robot trail visualization with fade effect
- Adjustable simulation speed (Very Slow → Turbo ⚡)
- Pause / Resume / Reset controls
- Detailed simulation log with color-coded events

### 🎨 Premium UI Design
- Dark mode with glassmorphism effects
- Canvas-based rendering with zoom & pan
- Responsive layout with interactive controls
- Animated path highlighting with glow effects
- Multi-path overlay visualization

---

## 🚀 Getting Started

### Quick Start
Simply open `index.html` in any modern web browser:
```bash
# Clone the repository
git clone https://github.com/YashuGowda08/RoboNav-AI.git

# Open in browser
cd RoboNav-AI
start index.html       # Windows
open index.html        # macOS
xdg-open index.html   # Linux
```

> **No build tools or dependencies required!** Pure HTML + CSS + JavaScript.

### Using a Local Server (Optional)
```bash
# Python
python -m http.server 8000

# Node.js
npx serve .

# VS Code
# Use the "Live Server" extension
```

---

## 🎮 How to Use

1. **Select a Map Preset** — Choose South India, Pan India, or NH Corridor
2. **Set Route** — Click two cities on the map (Start → Destination) or use the dropdowns
3. **Choose Algorithm** — Pick from Dijkstra, A*, BFS, or DFS
4. **Find Paths** — Click "Find All Paths" to discover all possible routes
5. **Simulate** — Press ▶ Simulate to watch the robot navigate!

### 🚦 Cross-Traffic Feature
When the robot reaches a city with a **red traffic signal**:
- A **cross-traffic car** (🚗) appears on a perpendicular road
- It crosses through the intersection while the main robot waits
- Once the car clears, the signal turns **green** and the robot proceeds
- This simulates real-world traffic behavior at intersections

### 🔧 Tools
- **↖ Select** — Click cities to set start/destination
- **🚦 Add Signal** — Click any city to toggle its traffic signal

---

## 📁 Project Structure

```
RoboNav-AI/
├── index.html        # Main HTML page
├── style.css         # Premium dark-mode stylesheet
├── graph.js          # City graph data structure & map presets
├── algorithms.js     # Pathfinding algorithms (Dijkstra, A*, BFS, DFS)
├── renderer.js       # Canvas drawing engine (nodes, edges, robot, cross-traffic)
├── simulation.js     # Robot simulation with cross-traffic animation
├── ui.js             # UI helpers (notifications, signal bar, path list)
├── main.js           # App controller & initialization
└── README.md         # This file
```

---

## 🏗️ Architecture

```
┌─────────────┐    ┌──────────────┐    ┌─────────────┐
│  CityGraph  │───→│  PathFinder  │───→│  Renderer   │
│  (graph.js) │    │(algorithms.js│    │(renderer.js)│
└─────────────┘    └──────────────┘    └─────────────┘
       │                                      │
       ▼                                      ▼
┌──────────────┐                     ┌──────────────┐
│RobotSimulator│────────────────────→│   Canvas     │
│(simulation.js│                     │  (HTML5)     │
└──────────────┘                     └──────────────┘
       │
       ▼
┌──────────────┐
│  UI Controls │
│   (ui.js)    │
└──────────────┘
```

---

## 🛠️ Technologies

- **HTML5 Canvas** — Real-time 2D rendering
- **Vanilla JavaScript (ES6+)** — No frameworks or dependencies
- **CSS3** — Custom properties, gradients, glassmorphism
- **Google Fonts** — Inter & JetBrains Mono

---

## 📜 License

This project is open source and available under the [MIT License](LICENSE).

---

## 👤 Author

**Yashwanth M Gowda**

- GitHub: [@YashuGowda08](https://github.com/YashuGowda08)

---

<div align="center">
  <sub>Built with ❤️ using pure HTML, CSS & JavaScript</sub>
</div>

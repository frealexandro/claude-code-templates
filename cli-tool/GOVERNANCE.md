# Claude Command Center - Multi-Agent Governance

## Overview

The **Claude Command Center** is a unified governance dashboard that provides centralized monitoring and orchestration of multiple Claude Code agents working across different projects.

## Features

### 🎮 Unified Dashboard
- **Single Port Access** - All services accessible from one central location (port 3000)
- **Service Hub** - Quick access to Analytics, Mobile Chats, Plugins, and Governance
- **Real-time Statistics** - Live monitoring of orchestrations, tasks, and active agents

### 📊 Multi-Project Orchestration
- **Orchestration Detection** - Automatically scans `task-orchestration/` directories
- **Project Management** - View and manage multiple projects simultaneously
- **Task Tracking** - Monitor task status across all orchestrations

### ⚡ Active Agent Monitoring
- **Real-time Agent Status** - See which agents are working on which tasks
- **Agent Assignment** - Assign specific agents to tasks via UI
- **Work Distribution** - Track agent workload and task allocation

### 📋 Interactive Task Board (Kanban)
- **Drag & Drop** - Move tasks between statuses (todos → in_progress → qa → completed)
- **Visual Workflow** - Clear visualization of task pipeline
- **Quick Actions** - Assign agents, view task details, update status
- **Multi-Status Support** - todos, in_progress, on_hold, qa, completed

### 🔄 File-Based Synchronization
- **Automatic Watching** - Monitors orchestration directories for changes
- **Live Updates** - UI refreshes when task files are modified
- **YAML Tracker Integration** - Reads and updates TASK-STATUS-TRACKER.yaml

## Architecture

```
┌─────────────────────────────────────────────┐
│       CLAUDE COMMAND CENTER (Port 3000)     │
├─────────────────────────────────────────────┤
│                                             │
│  ┌──────────────────────────────────────┐  │
│  │  Governance Dashboard                │  │
│  │  - Orchestration Monitor             │  │
│  │  - Active Agents View                │  │
│  │  - Task Board (Kanban)               │  │
│  │  - Task Management API               │  │
│  └──────────────────────────────────────┘  │
│                                             │
│  ┌──────────────────────────────────────┐  │
│  │  Service Integration                 │  │
│  │  - Analytics (port 3333)             │  │
│  │  - Mobile Chats (port 9876)          │  │
│  │  - Plugin Dashboard (port 3336)      │  │
│  └──────────────────────────────────────┘  │
│                                             │
└─────────────────────────────────────────────┘
```

### Core Components

#### 1. **GovernanceDashboard** (`src/governance-dashboard.js`)
Main entry point that:
- Serves the unified web interface
- Integrates all sub-services
- Provides routing between different dashboards
- Handles graceful startup/shutdown

#### 2. **OrchestrationMonitor** (`src/orchestration/OrchestrationMonitor.js`)
Backend engine that:
- Scans `task-orchestration/` directories
- Parses TASK-STATUS-TRACKER.yaml files
- Reads task markdown files
- Provides REST API for task operations
- Watches for file system changes

#### 3. **Frontend UI** (`src/governance-web/`)
Web interface with:
- Main dashboard (index.html)
- Governance view (governance.html)
- Responsive CSS (styles.css, governance.css)
- Interactive JavaScript (main.js, governance.js)

## Usage

### Starting the Command Center

```bash
# 🌟 RECOMMENDED: Start ALL services at once

# For local development (after npm link):
cct --all
# OR
claude-code-templates --all

# For published version from npm:
npx claude-code-templates@latest --all-services
# OR (after v1.22.1+ is published)
npx claude-code-templates@latest --all

# This launches:
# - Command Center (port 3000) - Main hub
# - Analytics Dashboard (port 3333)
# - Mobile Chats (port 9876)
# - Plugin Dashboard (port 3336)

# OR start individual services:

# Interactive mode (local)
cct
# OR (published)
npx claude-code-templates@latest
# Select: 🎮 Command Center

# Command Center only
cct --governance
# OR
npx claude-code-templates@latest --governance

# With custom port
cct --governance --port 3001

# Verbose mode (for debugging)
cct --all --verbose
```

### Local Development Setup

If you're contributing or testing local changes:

```bash
# 1. Clone the repository
git clone https://github.com/davila7/claude-code-templates.git
cd claude-code-templates/cli-tool

# 2. Install dependencies
npm install

# 3. Link the package globally for local testing
npm link

# 4. Now you can use any of these commands:
cct --all                    # Start all services
claude-code-templates --all  # Alternative command
cct --governance            # Start governance only
cct --analytics             # Start analytics only
cct --chats                 # Start mobile chats only
cct --plugins               # Start plugins dashboard only

# 5. To unlink when done testing
npm unlink -g claude-code-templates
```

### Workflow

1. **Launch Command Center**
   ```bash
   cct --governance
   ```

2. **Access Dashboard**
   - Opens automatically at `http://localhost:3000`
   - Main page shows system overview
   - Navigate to "Governance" for task management

3. **View Orchestrations**
   - All active orchestrations displayed as cards
   - Shows task counts and status distribution
   - Displays active agents per orchestration

4. **Manage Tasks**
   - Drag tasks between Kanban columns to update status
   - Click tasks to view details
   - Assign agents to tasks
   - Filter by project

5. **Monitor Agents**
   - See real-time list of active agents
   - View which task each agent is working on
   - Track agent distribution across projects

## API Endpoints

### Orchestrations

- `GET /governance/api/orchestrations`
  - Returns all orchestrations with summary data

- `GET /governance/api/orchestrations/summary`
  - Returns aggregate statistics

### Tasks

- `GET /governance/api/tasks/:status`
  - Get tasks by status (todos, in_progress, on_hold, qa, completed)

- `GET /governance/api/task/:taskId`
  - Get specific task details

- `POST /governance/api/task/:taskId/move`
  - Move task to new status
  - Body: `{ "newStatus": "in_progress" }`

- `POST /governance/api/task/:taskId/assign`
  - Assign task to agent
  - Body: `{ "agent": "frontend-developer" }`

### Agents

- `GET /governance/api/agents/active`
  - Get all currently active agents

## Task Orchestration Structure

The Command Center expects orchestrations in this format:

```
task-orchestration/
└── MM_DD_YYYY/
    └── project_name/
        ├── MASTER-COORDINATION.md
        ├── TASK-STATUS-TRACKER.yaml
        ├── EXECUTION-TRACKER.md
        └── tasks/
            ├── todos/
            │   ├── TASK-001-implement-auth.md
            │   └── TASK-002-create-api.md
            ├── in_progress/
            │   └── TASK-003-build-ui.md
            ├── on_hold/
            ├── qa/
            └── completed/
                └── TASK-004-setup-db.md
```

### Task File Format

Each task file should follow this format:

```markdown
# TASK-001: Implement JWT Authentication

Implement secure JWT-based authentication for the API.

**Agent:** backend-developer
**Priority:** high
**Type:** feature
**Estimated:** 4 hours
**Dependencies:** None

## Description

Build a JWT authentication system with:
- Token generation
- Token validation
- Refresh token mechanism
- Role-based access control

## Acceptance Criteria

- [ ] JWT tokens generated on login
- [ ] Tokens validated on protected routes
- [ ] Refresh mechanism working
- [ ] Tests passing
```

### TASK-STATUS-TRACKER.yaml Format

```yaml
project_name: authentication_system
created_at: 2025-10-20T10:00:00Z
last_updated: 2025-10-20T14:30:00Z

tasks:
  - id: TASK-001
    title: Implement JWT Authentication
    status: in_progress
    assigned_agent: backend-developer
    started_at: 2025-10-20T14:00:00Z

  - id: TASK-002
    title: Create User API
    status: todos
    assigned_agent: null
```

## Integration with Orchestration Commands

The Command Center integrates seamlessly with the orchestration commands:

### Using `/orchestrate` Command

```bash
# In your Claude Code session
/orchestrate

# Provide task list
1. Implement authentication
2. Build user dashboard
3. Add payment processing
```

This creates the `task-orchestration/` structure that the Command Center monitors.

### Using `/task-status` Command

```bash
/task-status --today
```

View task status from command line, which mirrors what's in the UI.

### Moving Tasks

**Via Command:**
```bash
/task-move TASK-001 in_progress
```

**Via UI:**
- Drag the TASK-001 card from "To Do" to "In Progress" column

Both methods update the same underlying files.

## Multi-Project Support

The Command Center can monitor multiple project roots:

```javascript
// Custom configuration (advanced)
const dashboard = new GovernanceDashboard({
  projectRoots: [
    '/path/to/project1',
    '/path/to/project2',
    '/path/to/project3'
  ]
});
```

It will scan all specified directories for `task-orchestration/` folders.

## Real-time Updates

- **File Watching**: Uses `chokidar` to watch orchestration directories
- **Auto-refresh**: UI polls API every 30 seconds
- **Immediate Updates**: File changes trigger re-scan and UI update

## Example Use Cases

### 1. Managing Multiple Microservices

```
project-roots/
├── frontend-app/
│   └── task-orchestration/
│       └── 10_20_2025/
│           └── ui_redesign/
├── backend-api/
│   └── task-orchestration/
│       └── 10_20_2025/
│           └── api_v2/
└── mobile-app/
    └── task-orchestration/
        └── 10_20_2025/
            └── native_features/
```

View all three projects in one dashboard, see which agents are working where.

### 2. Team Coordination

- **Product Manager**: Creates orchestration with `/orchestrate`
- **Developers**: Pick up tasks from Command Center
- **QA**: Monitors tasks in QA column
- **Everyone**: Real-time visibility into progress

### 3. Parallel Development

- Agent A: Working on `frontend-developer` tasks in Project 1
- Agent B: Working on `backend-developer` tasks in Project 2
- Agent C: Working on `security-auditor` tasks in Project 3

All visible and manageable from one interface.

## Troubleshooting

### Port Already in Use

```bash
# Use custom port
cct --governance --port 3001
```

### No Orchestrations Found

- Ensure you have `task-orchestration/` directory
- Create orchestration with `/orchestrate` command in Claude Code
- Check that TASK-STATUS-TRACKER.yaml exists

### Tasks Not Updating

- Check file permissions
- Verify YAML format is valid
- Look for errors in verbose mode: `cct --governance --verbose`

### Browser Doesn't Open

```bash
# Manual access
open http://localhost:3000

# Or disable auto-open
cct --governance --no-browser
```

## Future Enhancements

Planned features:

- [ ] WebSocket for real-time push updates
- [ ] Agent performance metrics
- [ ] Task time tracking
- [ ] Gantt chart view
- [ ] Export reports (PDF, CSV)
- [ ] Multi-user access control
- [ ] Integration with Linear, Jira, etc.
- [ ] Agent chat/communication
- [ ] Task templates
- [ ] Automated task assignment based on agent expertise

## Contributing

To extend the Command Center:

1. **Add New API Endpoints**:
   - Edit `src/orchestration/OrchestrationMonitor.js`
   - Add routes in `setupRoutes()`

2. **Enhance UI**:
   - Modify HTML in `src/governance-web/`
   - Update styles in CSS files
   - Add functionality in JavaScript

3. **Integrate New Services**:
   - Import service in `src/governance-dashboard.js`
   - Add routes and navigation

## License

MIT License - Part of claude-code-templates

## Support

- 📖 Documentation: https://docs.aitmpl.com
- 🌐 Website: https://aitmpl.com
- 🐛 Issues: https://github.com/anthropics/claude-code-templates/issues

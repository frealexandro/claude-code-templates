// Governance Dashboard Script

let orchestrations = [];
let allTasks = [];
let currentFilter = 'all';
let draggedTask = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  console.log('Governance Dashboard initialized');
  loadGovernanceData();
  setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
  // Refresh button
  const refreshBtn = document.querySelector('button[onclick="refreshData()"]');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', refreshData);
  }
}

// Load all governance data
async function loadGovernanceData() {
  try {
    await Promise.all([
      loadOrchestrations(),
      loadActiveAgents(),
      loadTasks()
    ]);

    updateLastUpdated();
  } catch (error) {
    console.error('Error loading governance data:', error);
    showError('Failed to load governance data');
  }
}

// Load orchestrations
async function loadOrchestrations() {
  try {
    const response = await fetch('/governance/api/orchestrations');
    orchestrations = await response.json();

    renderOrchestrations(orchestrations);
    updateProjectFilter(orchestrations);
  } catch (error) {
    console.error('Error loading orchestrations:', error);
    throw error;
  }
}

// Load active agents
async function loadActiveAgents() {
  try {
    const response = await fetch('/governance/api/agents/active');
    const agents = await response.json();

    renderActiveAgents(agents);
    document.getElementById('active-agent-count').textContent = agents.length;
  } catch (error) {
    console.error('Error loading active agents:', error);
    throw error;
  }
}

// Load all tasks
async function loadTasks() {
  try {
    const statuses = ['todos', 'in_progress', 'on_hold', 'qa', 'completed'];
    const tasksByStatus = {};

    await Promise.all(statuses.map(async (status) => {
      const response = await fetch(`/governance/api/tasks/${status}`);
      tasksByStatus[status] = await response.json();
    }));

    allTasks = Object.values(tasksByStatus).flat();
    renderTaskBoard(tasksByStatus);
  } catch (error) {
    console.error('Error loading tasks:', error);
    throw error;
  }
}

// Render orchestrations
function renderOrchestrations(orchs) {
  const grid = document.getElementById('orchestrations-grid');

  if (!orchs || orchs.length === 0) {
    grid.innerHTML = '<p class="empty-state">No active orchestrations found</p>';
    return;
  }

  grid.innerHTML = orchs.map(orch => `
    <div class="orchestration-card">
      <div class="orchestration-header">
        <div>
          <h3 class="orchestration-title">${orch.projectName}</h3>
          <p class="orchestration-date">${orch.date}</p>
        </div>
        <span class="badge badge-info">${orch.taskCount} tasks</span>
      </div>

      <div class="orchestration-stats">
        <div class="orchestration-stat">
          <div class="number">${orch.statusDistribution?.todos || 0}</div>
          <div class="label">To Do</div>
        </div>
        <div class="orchestration-stat">
          <div class="number">${orch.statusDistribution?.in_progress || 0}</div>
          <div class="label">In Progress</div>
        </div>
        <div class="orchestration-stat">
          <div class="number">${orch.statusDistribution?.completed || 0}</div>
          <div class="label">Completed</div>
        </div>
        <div class="orchestration-stat">
          <div class="number">${orch.statusDistribution?.qa || 0}</div>
          <div class="label">QA</div>
        </div>
      </div>

      ${orch.activeAgents && orch.activeAgents.length > 0 ? `
        <div class="orchestration-agents">
          <div class="orchestration-agents-title">Active Agents:</div>
          ${orch.activeAgents.map(agent => `
            <span class="agent-tag">${agent.agent}</span>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `).join('');
}

// Render active agents
function renderActiveAgents(agents) {
  const agentsList = document.getElementById('active-agents-list');

  if (!agents || agents.length === 0) {
    agentsList.innerHTML = '<p class="empty-state">No active agents</p>';
    return;
  }

  agentsList.innerHTML = agents.map(agent => `
    <div class="agent-item">
      <div class="agent-info">
        <div class="agent-icon">🤖</div>
        <div class="agent-details">
          <h4>${agent.agent}</h4>
          <p>${agent.orchestrationId}</p>
          <div class="agent-task">
            <strong>${agent.taskId}:</strong> ${agent.taskTitle}
          </div>
        </div>
      </div>
      <div class="agent-status">
        <span class="dot online"></span>
        Active
      </div>
    </div>
  `).join('');
}

// Render task board
function renderTaskBoard(tasksByStatus) {
  const statuses = ['todos', 'in_progress', 'on_hold', 'qa', 'completed'];

  statuses.forEach(status => {
    const tasks = tasksByStatus[status] || [];
    const container = document.getElementById(`tasks-${status}`);
    const countEl = document.getElementById(`count-${status}`);

    // Update count
    if (countEl) {
      countEl.textContent = tasks.length;
    }

    // Render tasks
    if (tasks.length === 0) {
      container.innerHTML = '<p class="empty-state">No tasks</p>';
      return;
    }

    container.innerHTML = tasks.map(task => createTaskCard(task)).join('');
  });
}

// Create task card HTML
function createTaskCard(task) {
  return `
    <div class="task-card"
         draggable="true"
         data-task-id="${task.id}"
         ondragstart="handleDragStart(event)"
         ondragend="handleDragEnd(event)"
         onclick="showTaskDetails('${task.id}')">
      <div class="task-header">
        <span class="task-id">${task.id}</span>
        <span class="task-priority ${task.priority}">${task.priority}</span>
      </div>
      <div class="task-title">${task.title}</div>
      ${task.description ? `<div class="task-description">${task.description}</div>` : ''}
      <div class="task-meta">
        ${task.assignedAgent ? `
          <span class="task-agent">
            <span>🤖</span>
            <span>${task.assignedAgent}</span>
          </span>
        ` : ''}
        <span class="task-project">${task.projectName}</span>
      </div>
    </div>
  `;
}

// Drag and drop handlers
function handleDragStart(event) {
  draggedTask = event.target.dataset.taskId;
  event.target.classList.add('dragging');
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/html', event.target.innerHTML);
}

function handleDragEnd(event) {
  event.target.classList.remove('dragging');
  draggedTask = null;
}

function handleDragOver(event) {
  if (event.preventDefault) {
    event.preventDefault();
  }
  event.dataTransfer.dropEffect = 'move';
  event.currentTarget.classList.add('drag-over');
  return false;
}

async function handleDrop(event) {
  if (event.stopPropagation) {
    event.stopPropagation();
  }
  event.preventDefault();

  const column = event.currentTarget.closest('.taskboard-column');
  const newStatus = column.dataset.status;

  event.currentTarget.classList.remove('drag-over');

  if (draggedTask && newStatus) {
    await moveTaskToStatus(draggedTask, newStatus);
  }

  return false;
}

// Remove drag-over class when leaving
document.addEventListener('dragleave', (event) => {
  if (event.target.classList.contains('column-content')) {
    event.target.classList.remove('drag-over');
  }
});

// Move task to new status
async function moveTaskToStatus(taskId, newStatus) {
  try {
    const response = await fetch(`/governance/api/task/${taskId}/move`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ newStatus })
    });

    const result = await response.json();

    if (result.success) {
      console.log(`Task ${taskId} moved to ${newStatus}`);
      // Reload tasks
      await loadTasks();
    } else {
      showError('Failed to move task');
    }
  } catch (error) {
    console.error('Error moving task:', error);
    showError('Error moving task');
  }
}

// Show task details in modal
async function showTaskDetails(taskId) {
  try {
    const response = await fetch(`/governance/api/task/${taskId}`);
    const task = await response.json();

    const modal = document.getElementById('task-modal');
    const modalTitle = document.getElementById('modal-task-title');
    const modalBody = document.getElementById('modal-task-body');

    modalTitle.textContent = `${task.id}: ${task.title}`;

    modalBody.innerHTML = `
      <div style="margin-bottom: 1rem;">
        <strong>Status:</strong>
        <span class="badge badge-info">${task.status}</span>
      </div>

      <div style="margin-bottom: 1rem;">
        <strong>Priority:</strong>
        <span class="task-priority ${task.priority}">${task.priority}</span>
      </div>

      ${task.assignedAgent ? `
        <div style="margin-bottom: 1rem;">
          <strong>Assigned Agent:</strong> ${task.assignedAgent}
        </div>
      ` : ''}

      ${task.description ? `
        <div style="margin-bottom: 1rem;">
          <strong>Description:</strong>
          <p style="color: var(--text-secondary); margin-top: 0.5rem;">${task.description}</p>
        </div>
      ` : ''}

      ${task.dependencies && task.dependencies.length > 0 ? `
        <div style="margin-bottom: 1rem;">
          <strong>Dependencies:</strong>
          <p style="color: var(--text-secondary); margin-top: 0.5rem;">${task.dependencies.join(', ')}</p>
        </div>
      ` : ''}

      <div style="margin-bottom: 1rem;">
        <strong>Project:</strong> ${task.projectName}
      </div>

      <div style="margin-bottom: 1rem;">
        <strong>Orchestration:</strong> ${task.orchestrationId}
      </div>

      <div style="margin-top: 2rem; padding-top: 1rem; border-top: 1px solid var(--border-color);">
        <strong>Actions:</strong>
        <div style="margin-top: 1rem; display: flex; gap: 0.5rem; flex-wrap: wrap;">
          <button class="btn btn-secondary" onclick="assignTaskPrompt('${task.id}')">
            Assign Agent
          </button>
          <button class="btn btn-outline" onclick="viewTaskFile('${task.id}')">
            View File
          </button>
        </div>
      </div>
    `;

    modal.classList.add('show');
  } catch (error) {
    console.error('Error loading task details:', error);
    showError('Failed to load task details');
  }
}

// Close task modal
function closeTaskModal() {
  const modal = document.getElementById('task-modal');
  modal.classList.remove('show');
}

// Assign task prompt
function assignTaskPrompt(taskId) {
  const agent = prompt('Enter agent name:');
  if (agent) {
    assignTask(taskId, agent);
  }
}

// Assign task
async function assignTask(taskId, agent) {
  try {
    const response = await fetch(`/governance/api/task/${taskId}/assign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ agent })
    });

    const result = await response.json();

    if (result.success) {
      alert(`Task ${taskId} assigned to ${agent}`);
      closeTaskModal();
      await loadGovernanceData();
    } else {
      showError('Failed to assign task');
    }
  } catch (error) {
    console.error('Error assigning task:', error);
    showError('Error assigning task');
  }
}

// View task file
function viewTaskFile(taskId) {
  alert('Opening file viewer not yet implemented.\nTask ID: ' + taskId);
}

// Update project filter
function updateProjectFilter(orchs) {
  const filterSelect = document.getElementById('filter-project');
  if (!filterSelect) return;

  const projects = [...new Set(orchs.map(o => o.projectName))];

  filterSelect.innerHTML = `
    <option value="all">All Projects</option>
    ${projects.map(project => `
      <option value="${project}">${project}</option>
    `).join('')}
  `;
}

// Filter orchestrations
function filterOrchestrations() {
  const filterSelect = document.getElementById('filter-project');
  currentFilter = filterSelect.value;

  if (currentFilter === 'all') {
    renderOrchestrations(orchestrations);
  } else {
    const filtered = orchestrations.filter(o => o.projectName === currentFilter);
    renderOrchestrations(filtered);
  }
}

// Refresh all data
async function refreshData() {
  console.log('Refreshing governance data...');
  await loadGovernanceData();
}

// Update last updated timestamp
function updateLastUpdated() {
  const lastUpdatedEl = document.getElementById('last-updated');
  if (lastUpdatedEl) {
    const now = new Date();
    lastUpdatedEl.textContent = now.toLocaleTimeString();
  }
}

// Show error
function showError(message) {
  console.error(message);
  alert(message);
}

// Close modal when clicking outside
window.addEventListener('click', (event) => {
  const modal = document.getElementById('task-modal');
  if (event.target === modal) {
    closeTaskModal();
  }
});

// Auto-refresh every 30 seconds
setInterval(() => {
  loadGovernanceData();
}, 30000);

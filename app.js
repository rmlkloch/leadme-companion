const PRODUCTION_API_URL = "https://leadme-backend.onrender.com/api/v1"; // Replace with your live Render FastAPI URL
const LOCAL_API_URL = "http://localhost:8000/api/v1";

const API_BASE_URL = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" 
  ? LOCAL_API_URL 
  : PRODUCTION_API_URL;

console.log("Connecting to API endpoint:", API_BASE_URL);

// DOM Elements
let ticketList;
let emptyState;
let resolveModal;
let answerInput;
let sendBtn;
let cancelBtn;
let refreshBtn;
let modalSubtitle;
let toastEl;

// State
let currentTicketId = null;

document.addEventListener('DOMContentLoaded', () => {
  console.log("LeadMe Companion App Initialized - Ready for dynamic data.");

  // Initialize DOM elements
  ticketList = document.getElementById('ticket-list');
  emptyState = document.getElementById('empty-state');
  resolveModal = document.getElementById('resolve-modal');
  answerInput = document.getElementById('resolve-answer');
  sendBtn = document.getElementById('send-answer');
  cancelBtn = document.getElementById('cancel-resolve');
  refreshBtn = document.querySelector('.icon-button');
  modalSubtitle = document.querySelector('.modal-subtitle');
  toastEl = document.getElementById('toast');

  // Event Listeners
  refreshBtn.addEventListener('click', fetchOpenTickets);
  
  cancelBtn.addEventListener('click', () => {
    closeModal();
  });
  
  sendBtn.addEventListener('click', resolveTicket);

  // Initial fetch on load
  fetchOpenTickets();
});

// Helper: Format ISO date string into readable time (e.g. 10:42 AM)
function formatTime(dateString) {
  if (!dateString) return 'Just now';
  const date = new Date(dateString);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Fetch open tickets from backend
async function fetchOpenTickets() {
  try {
    // Provide visual feedback during load
    refreshBtn.style.opacity = '0.5';
    refreshBtn.style.pointerEvents = 'none';

    const response = await fetch(`${API_BASE_URL}/tickets/open`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const rawData = await response.json();
    console.log("Raw API Response:", rawData);

    let ticketsArray = [];
    if (Array.isArray(rawData)) {
        ticketsArray = rawData;
    } else if (rawData && Array.isArray(rawData.tickets)) {
        ticketsArray = rawData.tickets;
    } else if (rawData && Array.isArray(rawData.data)) {
        ticketsArray = rawData.data;
    } else {
        console.error("Unexpected API format:", rawData);
    }

    renderTickets(ticketsArray);

  } catch (error) {
    console.error("Failed to fetch open tickets:", error);
    // Simple fallback if backend is down or unreachable
    alert("Could not connect to the server to fetch tickets. Please ensure the backend is running.");
    
    // As a fallback, ensure UI doesn't hang in a weird state
    renderTickets([]);
  } finally {
    // Restore refresh button
    refreshBtn.style.opacity = '1';
    refreshBtn.style.pointerEvents = 'auto';
  }
}

// Render tickets into the DOM
function renderTickets(tickets) {
  // Clear out any existing tickets
  ticketList.innerHTML = '';

  // Handle empty state
  if (!tickets || tickets.length === 0) {
    emptyState.style.display = 'block';
    ticketList.style.display = 'none';
    return;
  }

  // Show ticket list
  emptyState.style.display = 'none';
  ticketList.style.display = 'flex';

  // Build ticket cards dynamically
  tickets.forEach(ticket => {
    const card = document.createElement('div');
    card.className = 'ticket-card';
    
    // Safely extract data, providing fallbacks just in case the backend schema differs
    const id = ticket.id || ticket.ticket_id || 'Unknown ID';
    const email = ticket.email || ticket.customer_email || 'Unknown Customer';
    const question = ticket.question || ticket.unresolved_question || 'No question provided.';
    const time = ticket.created_at || new Date().toISOString();

    card.innerHTML = `
      <div class="ticket-header">
        <span class="ticket-id">${id}</span>
        <span class="ticket-time">${formatTime(time)}</span>
      </div>
      <div class="ticket-body">
        <p class="ticket-email">${email}</p>
        <p class="ticket-question">${question}</p>
      </div>
      <div class="ticket-actions">
        <button class="primary-button resolve-btn" data-id="${id}" data-email="${email}">Resolve</button>
      </div>
    `;

    ticketList.appendChild(card);
  });

  // Attach event listeners to all newly generated Resolve buttons
  const resolveButtons = document.querySelectorAll('.resolve-btn');
  resolveButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = e.target.getAttribute('data-id');
      const email = e.target.getAttribute('data-email');
      openModal(id, email);
    });
  });
}

// Open the resolve modal and track which ticket is being addressed
function openModal(ticketId, email) {
  currentTicketId = ticketId;
  if (modalSubtitle) {
    modalSubtitle.textContent = `Responding to ${email}`;
  }
  resolveModal.showModal();
}

// Close the resolve modal and reset state
function closeModal() {
  resolveModal.close();
  answerInput.value = '';
  currentTicketId = null;
}

// Show a temporary toast notification
function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  
  // Slight delay allows the browser to render the removal of 'hidden' before applying 'show'
  setTimeout(() => {
    toastEl.classList.add('show');
  }, 10);

  // Hide after 3 seconds
  setTimeout(() => {
    toastEl.classList.remove('show');
    // Wait for the slide-down transition to complete before setting display:none
    setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 300);
  }, 3000);
}

// Submit resolution answer via API
async function resolveTicket() {
  const answer = answerInput.value.trim();
  
  if (!answer) {
    alert("Please provide an answer before sending.");
    return;
  }

  if (!currentTicketId) {
    console.error("No ticket ID is currently set for resolution.");
    return;
  }

  try {
    // Show sending state
    sendBtn.disabled = true;
    sendBtn.textContent = 'Sending...';

    const response = await fetch(`${API_BASE_URL}/tickets/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ticket_id: currentTicketId,
        answer: answer
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // Success: cleanup and refresh list
    closeModal();
    showToast("Ticket resolved successfully!");
    fetchOpenTickets();

  } catch (error) {
    console.error("Failed to resolve ticket:", error);
    alert("Failed to send the answer. Please check your connection and try again.");
  } finally {
    // Restore button state
    sendBtn.disabled = false;
    sendBtn.textContent = 'Send Answer';
  }
}

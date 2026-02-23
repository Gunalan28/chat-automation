const socket = io();

const chatWindow = document.getElementById('chat-window');
const messagesContainer = document.getElementById('messages');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const statusText = document.getElementById('status-text');
const inputContainer = document.querySelector('.input-container');
const typingIndicator = document.getElementById('typing-indicator');

let isProcessing = false;

function setProcessing(processing) {
    isProcessing = processing;
    userInput.disabled = processing;
    sendBtn.disabled = processing;

    if (processing) {
        inputContainer.style.background = '#e5e7eb';
        typingIndicator.classList.remove('hidden');
        statusText.textContent = 'Generating...';
        chatWindow.scrollTop = chatWindow.scrollHeight;
    } else {
        inputContainer.style.background = '#f3f4f6';
        typingIndicator.classList.add('hidden');
        statusText.textContent = 'Online';
        userInput.focus();
    }
}

function addMessage(role, content) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', role);
    msgDiv.textContent = content;
    messagesContainer.appendChild(msgDiv);
    chatWindow.scrollTop = chatWindow.scrollHeight;
}

function sendMessage() {
    if (isProcessing) return;

    const text = userInput.value.trim();
    if (text) {
        // Clear welcome message on first interaction
        const welcome = document.querySelector('.welcome-message');
        if (welcome) welcome.style.display = 'none';

        addMessage('user', text);
        socket.emit('chat-message', text);
        userInput.value = '';
        setProcessing(true);
    }
}

sendBtn.addEventListener('click', sendMessage);
userInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

// Handle suggested commands from the welcome screen
document.querySelectorAll('.welcome-message li').forEach(li => {
    li.addEventListener('click', () => {
        if (isProcessing) return;
        userInput.value = li.textContent.replace(/"/g, '');
        sendMessage();
    });
});

socket.on('chat-response', (data) => {
    setProcessing(false);
    addMessage(data.role, data.content);
});

socket.on('browser-update', (update) => {
    // We intentionally ignore technical updates here to keep the UI clean
    // Only "Generating..." status is managed by setProcessing()
    if (update.message === 'Generating...') {
        statusText.textContent = 'Generating...';
    }
});

socket.on('connect', () => {
    statusText.textContent = 'Online';
});

socket.on('disconnect', () => {
    statusText.textContent = 'Offline';
    setProcessing(false);
});

import { showAvatarCustomization, hideAvatarCustomization } from './avatar.js';
import { subscribeToChatMessages, sendChatMessage, getConnectedPlayers } from './multiplayer.js';
import { createObject, getSelectedObject, updateSelectedObjectProperties } from './world.js';

// UI state
let activePanels = {
    inventory: false,
    build: false,
    economy: false,
    users: false
};

let activeTab = 'shop';

// Initialize the UI
export function initializeUI() {
    // Set up panel toggles
    setupPanelToggles();
    
    // Set up build panel
    setupBuildPanel();
    
    // Set up chat
    setupChat();
    
    // Set up users panel
    setupUsersPanel();
    
    // Listen for object selection
    document.addEventListener('objectSelected', onObjectSelected);
    document.addEventListener('objectDeselected', onObjectDeselected);
    
    // Listen for teleport events
    document.addEventListener('teleportPlayer', onTeleportPlayer);
    
    // Listen for place object events
    document.addEventListener('placeObject', onPlaceObject);
    
    // Listen for avatar item application
    document.addEventListener('applyAvatarItem', onApplyAvatarItem);
    
    // Hide loading screen and show app
    setTimeout(() => {
        document.getElementById('loading-screen').style.display = 'none';
        document.getElementById('app').style.display = 'block';
    }, 2000);
}

// Set up panel toggle buttons
function setupPanelToggles() {
    // Inventory panel
    document.getElementById('inventory-button').addEventListener('click', () => {
        togglePanel('inventory');
    });
    
    // Build panel
    document.getElementById('build-mode-button').addEventListener('click', () => {
        togglePanel('build');
    });
    
    // Economy panel
    document.getElementById('economy-button').addEventListener('click', () => {
        togglePanel('economy');
    });
    
    // Users panel
    document.getElementById('users-button').addEventListener('click', () => {
        togglePanel('users');
    });
    
    // Close buttons for all panels
    document.querySelectorAll('.close-panel').forEach(button => {
        button.addEventListener('click', () => {
            const panel = button.closest('.panel');
            if (panel) {
                panel.style.display = 'none';
                
                // Update active panel state
                for (const key in activePanels) {
                    if (panel.id === `${key}-panel`) {
                        activePanels[key] = false;
                    }
                }
            }
        });
    });
}

// Toggle panel visibility
function togglePanel(panelName) {
    // Toggle the target panel
    activePanels[panelName] = !activePanels[panelName];
    
    // Close other panels
    for (const key in activePanels) {
        if (key !== panelName) {
            activePanels[key] = false;
        }
    }
    
    // Update UI to match state
    for (const key in activePanels) {
        const panel = document.getElementById(`${key}-panel`);
        if (panel) {
            panel.style.display = activePanels[key] ? 'flex' : 'none';
        }
    }
}

// Set up build panel functionality
function setupBuildPanel() {
    // Handle build tool buttons
    document.querySelectorAll('.build-tool').forEach(button => {
        button.addEventListener('click', () => {
            // Remove active class from all tools
            document.querySelectorAll('.build-tool').forEach(b => {
                b.classList.remove('active');
            });
            
            // Add active class to clicked tool
            button.classList.add('active');
            
            // Create object based on tool type
            const objectType = button.id.replace('create-', '');
            createObject(objectType, { x: 0, y: 1, z: -5 }); // Create in front of player
        });
    });
    
    // Handle object property changes
    document.getElementById('object-color').addEventListener('input', function() {
        updateSelectedObjectProperties({ color: this.value });
    });
    
    document.getElementById('object-scale').addEventListener('input', function() {
        updateSelectedObjectProperties({ scale: parseFloat(this.value) });
    });
}

// Set up chat functionality
function setupChat() {
    const chatMessages = document.getElementById('chat-messages');
    const chatInput = document.getElementById('chat-input');
    const chatSendButton = document.getElementById('chat-send');
    
    // Subscribe to chat messages
    subscribeToChatMessages(messages => {
        // Clear existing messages
        chatMessages.innerHTML = '';
        
        // Add messages (limited to the last CONFIG.UI.CHAT_MESSAGE_LIMIT)
        const recentMessages = messages.slice(-CONFIG.UI.CHAT_MESSAGE_LIMIT);
        
        recentMessages.forEach(message => {
            const messageElement = document.createElement('div');
            messageElement.className = 'chat-message';
            messageElement.innerHTML = `<span class="chat-username">${message.username}:</span> ${message.text}`;
            chatMessages.appendChild(messageElement);
        });
        
        // Scroll to bottom
        chatMessages.scrollTop = chatMessages.scrollHeight;
    });
    
    // Send button click handler
    chatSendButton.addEventListener('click', () => {
        const message = chatInput.value.trim();
        if (message) {
            sendChatMessage(message);
            chatInput.value = ''; // Clear input
        }
    });
    
    // Enter key handler
    chatInput.addEventListener('keypress', event => {
        if (event.key === 'Enter') {
            const message = chatInput.value.trim();
            if (message) {
                sendChatMessage(message);
                chatInput.value = ''; // Clear input
            }
        }
    });
}

// Update online users display
function updateOnlineUsers() {
    const players = getConnectedPlayers();
    const usersContainer = document.getElementById('online-users');
    
    // Clear existing content
    usersContainer.innerHTML = '';
    
    // Display each connected player
    for (const clientId in players) {
        const player = players[clientId];
        
        const userElement = document.createElement('div');
        userElement.className = 'user-item';
        
        // Create avatar display (first letter of username)
        const firstLetter = player.username.charAt(0).toUpperCase();
        
        userElement.innerHTML = `
            <div class="user-avatar">${firstLetter}</div>
            <div class="user-details">
                <div class="user-name">${player.username}</div>
                <div class="user-status">Online</div>
            </div>
        `;
        
        usersContainer.appendChild(userElement);
    }
}

// Set up users panel functionality
function setupUsersPanel() {
    // Update users when the panel is opened
    document.getElementById('users-button').addEventListener('click', updateOnlineUsers);
    
    // Also update when there are changes to connected players
    document.addEventListener('playersUpdated', () => {
        if (activePanels.users) {
            updateOnlineUsers();
        }
    });
}

// Handle object selection
function onObjectSelected(event) {
    const { objectId } = event.detail;
    
    // Show object properties in the build panel
    document.getElementById('object-properties').style.display = 'block';
    
    // Update properties to match the selected object
    const selectedObject = getSelectedObject();
    if (selectedObject && selectedObject.mesh) {
        // Update color input to match object color
        if (selectedObject.mesh.material && selectedObject.mesh.material.color) {
            const color = '#' + selectedObject.mesh.material.color.getHexString();
            document.getElementById('object-color').value = color;
        }
        
        // Update scale input to match object scale
        if (selectedObject.mesh.scale) {
            // Assuming uniform scale
            document.getElementById('object-scale').value = selectedObject.mesh.scale.x;
        }
    }
}

// Handle object deselection
function onObjectDeselected() {
    // Hide object properties
    document.getElementById('object-properties').style.display = 'none';
}

// Handle teleport player event
function onTeleportPlayer(event) {
    const { position } = event.detail;
    
    // Dispatch to multiplayer module to update player position
    document.dispatchEvent(new CustomEvent('playerTeleport', { 
        detail: { position } 
    }));
}

// Handle place object event
function onPlaceObject(event) {
    const { objectData } = event.detail;
    
    // Create object in the world
    createObject(objectData.type, { x: 0, y: 1, z: -5 }); // Create in front of player
}

// Handle applying avatar item
function onApplyAvatarItem(event) {
    const { avatarData } = event.detail;
    
    // Show avatar customization panel
    showAvatarCustomization();
    
    // Apply avatar customization data
    if (avatarData.shape) {
        document.getElementById('avatar-shape').value = avatarData.shape;
    }
    
    if (avatarData.color) {
        document.getElementById('avatar-color').value = avatarData.color;
    }
}


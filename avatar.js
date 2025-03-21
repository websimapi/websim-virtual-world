import { updatePlayerPresenceProperty, loadAvatarCustomization, saveAvatarCustomization } from './multiplayer.js';

// Initialize avatar customization
export async function initializeAvatar() {
    // Load the user's saved avatar if available
    const savedAvatar = await loadAvatarCustomization();
    
    if (savedAvatar) {
        // Apply saved avatar settings
        updateAvatarAppearance(savedAvatar.shape, savedAvatar.color);
        
        // Update UI to reflect current settings
        document.getElementById('avatar-shape').value = savedAvatar.shape;
        document.getElementById('avatar-color').value = savedAvatar.color;
    } else {
        // Use default avatar settings
        updateAvatarAppearance(CONFIG.AVATAR.DEFAULT_SHAPE, CONFIG.AVATAR.DEFAULT_COLOR);
    }
    
    // Set up event listeners for the customization UI
    setupAvatarCustomizationListeners();
}

// Update avatar appearance
export function updateAvatarAppearance(shape, color) {
    updatePlayerPresenceProperty('avatarShape', shape);
    updatePlayerPresenceProperty('avatarColor', color);
}

// Save current avatar customization
export async function saveCurrentAvatarCustomization() {
    const shape = document.getElementById('avatar-shape').value;
    const color = document.getElementById('avatar-color').value;
    
    // Update the avatar appearance
    updateAvatarAppearance(shape, color);
    
    // Save to persistent storage
    await saveAvatarCustomization({
        shape: shape,
        color: color
    });
}

// Set up event listeners for avatar customization
function setupAvatarCustomizationListeners() {
    // Avatar shape selection
    document.getElementById('avatar-shape').addEventListener('change', function() {
        updateAvatarAppearance(this.value, document.getElementById('avatar-color').value);
    });
    
    // Avatar color selection
    document.getElementById('avatar-color').addEventListener('input', function() {
        updateAvatarAppearance(document.getElementById('avatar-shape').value, this.value);
    });
    
    // Save button
    document.getElementById('save-avatar').addEventListener('click', function() {
        saveCurrentAvatarCustomization();
    });
}

// Export functions to show/hide the avatar customization panel
export function showAvatarCustomization() {
    document.getElementById('avatar-customization').style.display = 'flex';
}

export function hideAvatarCustomization() {
    document.getElementById('avatar-customization').style.display = 'none';
}


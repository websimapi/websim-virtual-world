import { initWorld } from './world.js';
import { initializeUI } from './ui.js';
import { initializeMultiplayer } from './multiplayer.js';
import { initializeAvatar } from './avatar.js';
import { initializeEconomy } from './economy.js';

// Start the application
async function initializeApp() {
    try {
        console.log("Initializing Virtual World...");
        
        // Connect to multiplayer server
        console.log("Connecting to multiplayer server...");
        const connected = await initializeMultiplayer();
        
        if (!connected) {
            throw new Error("Failed to connect to multiplayer server");
        }
        
        console.log("Multiplayer connection established");
        
        // Initialize the 3D world
        console.log("Initializing 3D world...");
        const worldEnvironment = initWorld();
        
        // Initialize the UI
        console.log("Setting up user interface...");
        initializeUI();
        
        // Initialize avatar customization
        console.log("Setting up avatar customization...");
        await initializeAvatar();
        
        // Initialize economy system
        console.log("Setting up economy system...");
        await initializeEconomy();
        
        console.log("Virtual World initialized successfully!");
        
        return {
            world: worldEnvironment
        };
    } catch (error) {
        console.error("Failed to initialize Virtual World:", error);
        
        // Show error to user
        const loadingScreen = document.getElementById('loading-screen');
        if (loadingScreen) {
            const loadingContent = loadingScreen.querySelector('.loading-content');
            loadingContent.innerHTML = `
                <h1>Error</h1>
                <p>Failed to initialize Virtual World:</p>
                <p>${error.message}</p>
                <button onclick="location.reload()">Retry</button>
            `;
        }
        
        return null;
    }
}

// Start the application when the page loads
window.addEventListener('load', initializeApp);


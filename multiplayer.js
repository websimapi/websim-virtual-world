import { updateAvatarAppearance } from './avatar.js';

// Initialize multiplayer connection
let room;
let initialized = false;

// Initialize connection and set up event handlers
export async function initializeMultiplayer() {
    try {
        room = new WebsimSocket();
        await room.initialize();
        
        console.log("Connected to multiplayer server with client ID:", room.clientId);
        initialized = true;
        
        // Initialize presence with default values
        updatePlayerPresence({
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            velocity: { x: 0, y: 0, z: 0 },
            avatarShape: CONFIG.AVATAR.DEFAULT_SHAPE,
            avatarColor: CONFIG.AVATAR.DEFAULT_COLOR,
            flying: false,
            online: true
        });
        
        // Subscribe to presence updates (other players' movements and actions)
        subscribeToPresenceUpdates();
        
        // Subscribe to room state updates (world objects, environment)
        subscribeToRoomStateUpdates();
        
        // Subscribe to presence update requests
        subscribeToPresenceUpdateRequests();
        
        // Initialize the world state if this is the first player
        initializeWorldState();
        
        return true;
    } catch (error) {
        console.error("Failed to connect to multiplayer server:", error);
        return false;
    }
}

// Update the player's presence information (avatar position, appearance, etc.)
export function updatePlayerPresence(presenceData) {
    if (!initialized) return;
    
    room.updatePresence(presenceData);
}

// Update a specific property of player's presence
export function updatePlayerPresenceProperty(property, value) {
    if (!initialized) return;
    
    const currentPresence = room.presence[room.clientId] || {};
    currentPresence[property] = value;
    
    room.updatePresence({ [property]: value });
}

// Get all connected players
export function getConnectedPlayers() {
    if (!initialized) return {};
    
    return room.peers;
}

// Get a specific player's presence data
export function getPlayerPresence(clientId) {
    if (!initialized) return null;
    
    return room.presence[clientId];
}

// Get current player's ID
export function getCurrentPlayerId() {
    if (!initialized) return null;
    
    return room.clientId;
}

// Get current player's username
export function getCurrentPlayerUsername() {
    if (!initialized) return "Guest";
    
    return room.peers[room.clientId]?.username || "Guest";
}

// Update the shared world state (objects, items, etc.)
export function updateWorldState(stateData) {
    if (!initialized) return;
    
    room.updateRoomState(stateData);
}

// Get the current world state
export function getWorldState() {
    if (!initialized) return {};
    
    return room.roomState;
}

// Send a chat message
export function sendChatMessage(message) {
    if (!initialized || !message.trim()) return;
    
    const chatMessage = {
        text: message.trim(),
        timestamp: Date.now()
    };
    
    // Add message to the persisted chat collection
    room.collection('chatMessage').create(chatMessage)
        .catch(error => console.error("Failed to send chat message:", error));
}

// Subscribe to chat messages
export function subscribeToChatMessages(callback) {
    if (!initialized) return () => {};
    
    return room.collection('chatMessage').subscribe(messages => {
        // Sort messages by timestamp
        const sortedMessages = [...messages].sort((a, b) => a.created_at.localeCompare(b.created_at));
        callback(sortedMessages);
    });
}

// Subscribe to presence updates
function subscribeToPresenceUpdates() {
    room.subscribePresence(presence => {
        // This will be called whenever any player's presence changes
        // The presence object contains all connected players' presence data
        
        // Notify the rest of the application about player updates
        document.dispatchEvent(new CustomEvent('playersUpdated', { 
            detail: { presence, peers: room.peers } 
        }));
    });
}

// Subscribe to room state updates
function subscribeToRoomStateUpdates() {
    room.subscribeRoomState(roomState => {
        // This will be called whenever the room state changes
        
        // Notify the rest of the application about world state updates
        document.dispatchEvent(new CustomEvent('worldStateUpdated', { 
            detail: { roomState } 
        }));
    });
}

// Subscribe to presence update requests
function subscribeToPresenceUpdateRequests() {
    room.subscribePresenceUpdateRequests((updateRequest, fromClientId) => {
        // Handle requests from other clients to update this player's presence
        
        // Currently no handling needed, but could be used for game interactions
        console.log("Presence update request from", fromClientId, updateRequest);
    });
}

// Initialize the world state if it doesn't exist
function initializeWorldState() {
    if (!initialized) return;
    
    // Only initialize if the world state is empty
    if (!room.roomState || Object.keys(room.roomState).length === 0) {
        console.log("Initializing world state...");
        
        // Set up the initial world with default objects
        const initialState = {
            worldObjects: {
                // Example default world objects
                "welcome-sign": {
                    type: "cube",
                    position: { x: 0, y: 5, z: -20 },
                    rotation: { x: 0, y: 0, z: 0 },
                    scale: { x: 10, y: 2, z: 1 },
                    color: "#9370DB"
                },
                "ground-plane": {
                    type: "plane",
                    position: { x: 0, y: 0, z: 0 },
                    rotation: { x: -Math.PI/2, y: 0, z: 0 },
                    scale: { x: 100, y: 100, z: 1 },
                    color: CONFIG.WORLD.GROUND_COLOR
                }
            },
            marketplaceItems: {
                // Example marketplace items
                "basic-cube": {
                    name: "Basic Cube",
                    description: "A simple cube to start building with",
                    price: 10,
                    type: "object",
                    objectData: {
                        type: "cube",
                        color: "#3498db"
                    },
                    seller: "System"
                },
                "sphere-item": {
                    name: "Decorative Sphere",
                    description: "A shiny sphere for decoration",
                    price: 15,
                    type: "object",
                    objectData: {
                        type: "sphere",
                        color: "#e74c3c"
                    },
                    seller: "System"
                }
            },
            landParcels: {
                // Example land parcels
                "parcel-1": {
                    name: "Central Plaza",
                    position: { x: 50, y: 0, z: 50 },
                    size: { x: 20, y: 20 },
                    price: 200,
                    owner: null
                },
                "parcel-2": {
                    name: "Riverside",
                    position: { x: -50, y: 0, z: 50 },
                    size: { x: 20, y: 20 },
                    price: 180,
                    owner: null
                }
            }
        };
        
        room.updateRoomState(initialState);
    }
}

// Create a new object in the world
export function createWorldObject(objectId, objectData) {
    if (!initialized) return;
    
    // Update the world state with the new object
    const worldObjects = { ...room.roomState.worldObjects } || {};
    worldObjects[objectId] = objectData;
    
    room.updateRoomState({
        worldObjects: worldObjects
    });
}

// Update an existing object in the world
export function updateWorldObject(objectId, properties) {
    if (!initialized) return;
    
    const worldObjects = { ...room.roomState.worldObjects } || {};
    
    if (worldObjects[objectId]) {
        // Update only the specified properties
        worldObjects[objectId] = {
            ...worldObjects[objectId],
            ...properties
        };
        
        room.updateRoomState({
            worldObjects: worldObjects
        });
    }
}

// Remove an object from the world
export function removeWorldObject(objectId) {
    if (!initialized) return;
    
    const worldObjects = { ...room.roomState.worldObjects } || {};
    
    if (worldObjects[objectId]) {
        // Set the object to null to remove it
        worldObjects[objectId] = null;
        
        room.updateRoomState({
            worldObjects: worldObjects
        });
    }
}

// Create a new marketplace item
export function createMarketplaceItem(itemId, itemData) {
    if (!initialized) return;
    
    // Add the seller information
    const item = {
        ...itemData,
        seller: getCurrentPlayerUsername()
    };
    
    // Update the marketplace items
    const marketplaceItems = { ...room.roomState.marketplaceItems } || {};
    marketplaceItems[itemId] = item;
    
    room.updateRoomState({
        marketplaceItems: marketplaceItems
    });
}

// Remove a marketplace item
export function removeMarketplaceItem(itemId) {
    if (!initialized) return;
    
    const marketplaceItems = { ...room.roomState.marketplaceItems } || {};
    
    if (marketplaceItems[itemId]) {
        marketplaceItems[itemId] = null;
        
        room.updateRoomState({
            marketplaceItems: marketplaceItems
        });
    }
}

// User inventory management with persistent storage
export async function getUserInventory(userId = null) {
    if (!initialized) return [];
    
    const targetUserId = userId || room.clientId;
    
    // Get inventory items for the specified user
    const inventory = await room.collection('inventoryItem')
        .filter({ userId: targetUserId })
        .getList();
    
    return inventory;
}

// Add an item to user's inventory
export async function addToUserInventory(itemData) {
    if (!initialized) return null;
    
    // Create an inventory record
    const inventoryItem = {
        userId: room.clientId,
        itemData: itemData,
        acquired: Date.now()
    };
    
    try {
        const result = await room.collection('inventoryItem').create(inventoryItem);
        return result;
    } catch (error) {
        console.error("Failed to add item to inventory:", error);
        return null;
    }
}

// Remove an item from user's inventory
export async function removeFromUserInventory(inventoryItemId) {
    if (!initialized) return false;
    
    try {
        await room.collection('inventoryItem').delete(inventoryItemId);
        return true;
    } catch (error) {
        console.error("Failed to remove item from inventory:", error);
        return false;
    }
}

// Save user's avatar customization
export async function saveAvatarCustomization(avatarData) {
    if (!initialized) return false;
    
    try {
        // Update presence with avatar data
        updatePlayerPresence({
            avatarShape: avatarData.shape,
            avatarColor: avatarData.color
        });
        
        // Store in persistent storage
        const existingAvatars = await room.collection('avatarCustomization')
            .filter({ userId: room.clientId })
            .getList();
        
        if (existingAvatars.length > 0) {
            // Update existing avatar
            await room.collection('avatarCustomization').update(existingAvatars[0].id, {
                avatarData: avatarData
            });
        } else {
            // Create new avatar record
            await room.collection('avatarCustomization').create({
                userId: room.clientId,
                avatarData: avatarData
            });
        }
        
        return true;
    } catch (error) {
        console.error("Failed to save avatar customization:", error);
        return false;
    }
}

// Load user's avatar customization
export async function loadAvatarCustomization(userId = null) {
    if (!initialized) return null;
    
    const targetUserId = userId || room.clientId;
    
    try {
        const avatars = await room.collection('avatarCustomization')
            .filter({ userId: targetUserId })
            .getList();
        
        if (avatars.length > 0) {
            return avatars[0].avatarData;
        }
        
        return null;
    } catch (error) {
        console.error("Failed to load avatar customization:", error);
        return null;
    }
}

// Handle land transactions
export async function purchaseLand(parcelId) {
    if (!initialized) return false;
    
    const landParcels = { ...room.roomState.landParcels } || {};
    
    if (landParcels[parcelId] && !landParcels[parcelId].owner) {
        // Mark the land as owned by this player
        landParcels[parcelId] = {
            ...landParcels[parcelId],
            owner: room.clientId,
            ownerName: getCurrentPlayerUsername()
        };
        
        room.updateRoomState({
            landParcels: landParcels
        });
        
        // Create a record of the purchase
        try {
            await room.collection('landTransaction').create({
                parcelId: parcelId,
                buyerId: room.clientId,
                price: landParcels[parcelId].price,
                transactionType: 'purchase'
            });
            
            return true;
        } catch (error) {
            console.error("Failed to record land transaction:", error);
            return false;
        }
    }
    
    return false;
}

// Export the room instance for direct access if needed
export function getRoom() {
    return room;
}
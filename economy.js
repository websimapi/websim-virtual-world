import { getWorldState, updateWorldState, getConnectedPlayers, getCurrentPlayerId, getCurrentPlayerUsername, addToUserInventory, getUserInventory, removeFromUserInventory, purchaseLand } from './multiplayer.js';

// Player economy data
let playerBalance = CONFIG.ECONOMY.STARTING_BALANCE;

// Initialize the economy system
export async function initializeEconomy() {
    // Load the user's inventory
    await refreshInventory();
    
    // Set up event listeners for UI
    setupEconomyEventListeners();
    
    // Set up the marketplace UI
    updateMarketplaceUI();
    
    // Set up the land marketplace UI
    updateLandMarketplaceUI();
    
    return {
        playerBalance,
        refreshInventory,
        updateMarketplaceUI,
        updateLandMarketplaceUI
    };
}

// Set up economy event listeners
function setupEconomyEventListeners() {
    // Economy tab buttons
    const tabs = document.querySelectorAll('.economy-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            // Remove active class from all tabs
            tabs.forEach(t => t.classList.remove('active'));
            
            // Add active class to clicked tab
            this.classList.add('active');
            
            // Hide all tab content
            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.remove('active');
            });
            
            // Show selected tab content
            const tabId = this.getAttribute('data-tab');
            document.getElementById(`${tabId}-tab`).classList.add('active');
        });
    });
    
    // List item for sale button
    document.getElementById('list-item-button').addEventListener('click', listItemForSale);
}

// Refresh player inventory display
export async function refreshInventory() {
    const inventoryItems = await getUserInventory();
    const inventoryContainer = document.getElementById('inventory-items');
    const sellItemSelect = document.getElementById('item-to-sell');
    
    // Clear existing content
    inventoryContainer.innerHTML = '';
    
    // Clear and repopulate the sell item dropdown (keeping the first option)
    const firstOption = sellItemSelect.options[0];
    sellItemSelect.innerHTML = '';
    sellItemSelect.appendChild(firstOption);
    
    if (inventoryItems.length === 0) {
        inventoryContainer.innerHTML = '<p>Your inventory is empty.</p>';
    } else {
        // Display each inventory item
        inventoryItems.forEach(item => {
            const itemData = item.itemData;
            
            // Create inventory item element
            const itemElement = document.createElement('div');
            itemElement.className = 'inventory-item';
            
            // Create item content
            itemElement.innerHTML = `
                <div class="item-details">
                    <div class="item-name">${itemData.name}</div>
                    <div class="item-description">${itemData.description || ''}</div>
                </div>
                <button class="item-use-button">Use</button>
            `;
            
            // Add event listener for using the item
            const useButton = itemElement.querySelector('.item-use-button');
            useButton.addEventListener('click', () => useInventoryItem(item.id, itemData));
            
            inventoryContainer.appendChild(itemElement);
            
            // Add to the sell item dropdown
            const option = document.createElement('option');
            option.value = item.id;
            option.textContent = itemData.name;
            sellItemSelect.appendChild(option);
        });
    }
}

// Use an inventory item
function useInventoryItem(itemId, itemData) {
    console.log('Using item:', itemData);
    
    // Handle different types of items
    switch (itemData.type) {
        case 'object':
            // Place the object in the world
            // This would typically call a function from world.js to create an object
            document.dispatchEvent(new CustomEvent('placeObject', { 
                detail: { objectData: itemData.objectData } 
            }));
            
            // Remove from inventory after use
            removeFromUserInventory(itemId)
                .then(() => refreshInventory())
                .catch(error => console.error('Failed to remove item from inventory:', error));
            break;
            
        case 'avatar':
            // Apply avatar customization
            document.dispatchEvent(new CustomEvent('applyAvatarItem', { 
                detail: { avatarData: itemData.avatarData } 
            }));
            break;
            
        default:
            console.warn('Unknown item type:', itemData.type);
    }
}

// Update the marketplace UI
export function updateMarketplaceUI() {
    const worldState = getWorldState();
    const marketplaceItems = worldState.marketplaceItems || {};
    const marketplaceContainer = document.getElementById('marketplace-items');
    
    // Clear existing content
    marketplaceContainer.innerHTML = '';
    
    if (Object.keys(marketplaceItems).length === 0) {
        marketplaceContainer.innerHTML = '<p>No items available in the marketplace.</p>';
    } else {
        // Display each marketplace item
        for (const [itemId, itemData] of Object.entries(marketplaceItems)) {
            if (!itemData) continue; // Skip null items (deleted)
            
            // Create marketplace item element
            const itemElement = document.createElement('div');
            itemElement.className = 'marketplace-item';
            
            // Create item content
            itemElement.innerHTML = `
                <div class="item-details">
                    <div class="item-name">${itemData.name}</div>
                    <div class="item-description">${itemData.description || ''}</div>
                    <div class="item-price">${itemData.price} ${CONFIG.ECONOMY.CURRENCY_NAME}</div>
                    <div class="item-seller">Seller: ${itemData.seller}</div>
                </div>
                <button class="item-buy-button">Buy</button>
            `;
            
            // Add event listener for buying the item
            const buyButton = itemElement.querySelector('.item-buy-button');
            buyButton.addEventListener('click', () => purchaseItem(itemId, itemData));
            
            marketplaceContainer.appendChild(itemElement);
        }
    }
}

// Purchase an item from the marketplace
async function purchaseItem(itemId, itemData) {
    // Check if player has enough balance
    if (playerBalance < itemData.price) {
        alert(`Not enough ${CONFIG.ECONOMY.CURRENCY_NAME} to purchase this item.`);
        return;
    }
    
    // Deduct from player balance
    playerBalance -= itemData.price;
    
    // Add item to player's inventory
    await addToUserInventory(itemData);
    
    // Remove item from marketplace
    const worldState = getWorldState();
    const marketplaceItems = { ...worldState.marketplaceItems } || {};
    marketplaceItems[itemId] = null; // Mark as deleted
    
    updateWorldState({ marketplaceItems });
    
    // Refresh UI
    refreshInventory();
    updateMarketplaceUI();
    
    alert(`You purchased ${itemData.name} for ${itemData.price} ${CONFIG.ECONOMY.CURRENCY_NAME}.`);
}

// List an item for sale in the marketplace
async function listItemForSale() {
    const inventoryItemId = document.getElementById('item-to-sell').value;
    const price = parseInt(document.getElementById('item-price').value, 10);
    
    if (!inventoryItemId) {
        alert('Please select an item to sell.');
        return;
    }
    
    if (isNaN(price) || price <= 0) {
        alert('Please enter a valid price.');
        return;
    }
    
    // Get the inventory item
    const inventory = await getUserInventory();
    const item = inventory.find(item => item.id === inventoryItemId);
    
    if (!item) {
        alert('Item not found in your inventory.');
        return;
    }
    
    // Create marketplace listing
    const itemId = `market-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const itemData = {
        ...item.itemData,
        price: price,
        seller: getCurrentPlayerUsername()
    };
    
    // Add to marketplace
    const worldState = getWorldState();
    const marketplaceItems = { ...worldState.marketplaceItems } || {};
    marketplaceItems[itemId] = itemData;
    
    updateWorldState({ marketplaceItems });
    
    // Remove from inventory
    await removeFromUserInventory(inventoryItemId);
    
    // Refresh UI
    refreshInventory();
    updateMarketplaceUI();
    
    alert(`Your item is now listed for sale for ${price} ${CONFIG.ECONOMY.CURRENCY_NAME}.`);
}

// Update the land marketplace UI
export function updateLandMarketplaceUI() {
    const worldState = getWorldState();
    const landParcels = worldState.landParcels || {};
    const landContainer = document.getElementById('land-parcels');
    
    // Clear existing content
    landContainer.innerHTML = '';
    
    if (Object.keys(landParcels).length === 0) {
        landContainer.innerHTML = '<p>No land parcels available.</p>';
    } else {
        // Display each land parcel
        for (const [parcelId, parcelData] of Object.entries(landParcels)) {
            if (!parcelData) continue; // Skip null parcels (deleted)
            
            // Create land parcel element
            const parcelElement = document.createElement('div');
            parcelElement.className = 'land-parcel';
            
            // Determine if this parcel is owned and by whom
            const currentUserId = getCurrentPlayerId();
            const isOwned = parcelData.owner !== null;
            const isOwnedByCurrentUser = isOwned && parcelData.owner === currentUserId;
            
            // Create parcel content
            parcelElement.innerHTML = `
                <div class="parcel-details">
                    <div class="parcel-name">${parcelData.name}</div>
                    <div class="parcel-location">Location: (${parcelData.position.x}, ${parcelData.position.z})</div>
                    <div class="parcel-size">Size: ${parcelData.size.x}x${parcelData.size.y}</div>
                    <div class="parcel-price">${parcelData.price} ${CONFIG.ECONOMY.CURRENCY_NAME}</div>
                    <div class="parcel-status">
                        ${isOwned 
                            ? `Owned by: ${isOwnedByCurrentUser ? 'You' : (parcelData.ownerName || 'Another user')}` 
                            : 'Available for purchase'}
                    </div>
                </div>
                ${!isOwned ? `<button class="parcel-buy-button">Buy Land</button>` : ''}
                ${isOwnedByCurrentUser ? `<button class="parcel-visit-button">Visit Land</button>` : ''}
            `;
            
            // Add event listener for buying land
            if (!isOwned) {
                const buyButton = parcelElement.querySelector('.parcel-buy-button');
                buyButton.addEventListener('click', () => purchaseLandParcel(parcelId, parcelData));
            }
            
            // Add event listener for visiting owned land
            if (isOwnedByCurrentUser) {
                const visitButton = parcelElement.querySelector('.parcel-visit-button');
                visitButton.addEventListener('click', () => visitLandParcel(parcelId, parcelData));
            }
            
            landContainer.appendChild(parcelElement);
        }
    }
}

// Purchase a land parcel
async function purchaseLandParcel(parcelId, parcelData) {
    // Check if player has enough balance
    if (playerBalance < parcelData.price) {
        alert(`Not enough ${CONFIG.ECONOMY.CURRENCY_NAME} to purchase this land.`);
        return;
    }
    
    // Deduct from player balance
    playerBalance -= parcelData.price;
    
    // Purchase the land
    const success = await purchaseLand(parcelId);
    
    if (success) {
        // Refresh UI
        updateLandMarketplaceUI();
        
        alert(`You purchased ${parcelData.name} for ${parcelData.price} ${CONFIG.ECONOMY.CURRENCY_NAME}.`);
    } else {
        // Refund on failure
        playerBalance += parcelData.price;
        
        alert('Failed to purchase land. Please try again.');
    }
}

// Visit a land parcel owned by the player
function visitLandParcel(parcelId, parcelData) {
    // Teleport player to the land parcel
    document.dispatchEvent(new CustomEvent('teleportPlayer', { 
        detail: { 
            position: {
                x: parcelData.position.x,
                y: 1, // Slightly above ground
                z: parcelData.position.z
            }
        } 
    }));
}

// Get player balance
export function getPlayerBalance() {
    return playerBalance;
}


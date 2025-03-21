import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorldObject, updateWorldObject, updatePlayerPresence, getConnectedPlayers, getPlayerPresence, getCurrentPlayerId, getWorldState } from './multiplayer.js';
import { createObjectMesh, updateObjectMesh, createObject as createWorldObjectHelper } from './worldObjects.js';
import { createAvatarMesh, updateAvatarMesh, updateAvatars } from './avatarSystem.js';

// Three.js global variables
let scene, camera, renderer, controls;
let avatars = {}; // Store avatar mesh objects by client ID
let worldObjects = {}; // Store world object mesh objects by object ID
let flyMode = false; // Track if player is flying
let selectedObject = null; // Currently selected object for editing
let isMoving = { forward: false, backward: false, left: false, right: false, up: false, down: false };
let clock = new THREE.Clock();
let lastPlayerUpdateTime = 0;

// Initialize the 3D world
export function initWorld() {
    // Create scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(CONFIG.WORLD.SKY_COLOR);
    
    // Create camera
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, CONFIG.WORLD.DRAW_DISTANCE);
    camera.position.set(0, 5, 10);
    
    // Create renderer
    renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('world-canvas'), antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    
    // Add ambient light
    const ambientLight = new THREE.AmbientLight(0xffffff, CONFIG.WORLD.AMBIENT_LIGHT_INTENSITY);
    scene.add(ambientLight);
    
    // Add directional light (sun)
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(100, 100, 50);
    directionalLight.castShadow = true;
    scene.add(directionalLight);
    
    // Set up shadow properties
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 500;
    
    // Set up controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    
    // Add ground grid for reference
    const gridHelper = new THREE.GridHelper(200, 20, 0x555555, 0x333333);
    scene.add(gridHelper);
    
    // Set up event listeners
    window.addEventListener('resize', onWindowResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    
    // Add click handler for object selection
    renderer.domElement.addEventListener('click', onMouseClick);
    
    // Listen for world state updates
    document.addEventListener('worldStateUpdated', onWorldStateUpdated);
    
    // Listen for player updates
    document.addEventListener('playersUpdated', onPlayersUpdated);
    
    // Start animation loop
    animate();
    
    return {
        scene,
        camera,
        renderer
    };
}

// Handle window resize
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// Key press handler
function onKeyDown(event) {
    switch (event.code) {
        case 'KeyW':
            isMoving.forward = true;
            break;
        case 'KeyS':
            isMoving.backward = true;
            break;
        case 'KeyA':
            isMoving.left = true;
            break;
        case 'KeyD':
            isMoving.right = true;
            break;
        case 'Space':
            if (flyMode) {
                isMoving.up = true;
            } else {
                // Add jump capability when not in fly mode
                jump();
            }
            break;
        case 'ShiftLeft':
            if (flyMode) {
                isMoving.down = true;
            }
            break;
        case 'KeyF':
            // Toggle fly mode
            flyMode = !flyMode;
            updatePlayerPresence({ flying: flyMode });
            break;
    }
}

// Key release handler
function onKeyUp(event) {
    switch (event.code) {
        case 'KeyW':
            isMoving.forward = false;
            break;
        case 'KeyS':
            isMoving.backward = false;
            break;
        case 'KeyA':
            isMoving.left = false;
            break;
        case 'KeyD':
            isMoving.right = false;
            break;
        case 'Space':
            isMoving.up = false;
            break;
        case 'ShiftLeft':
            isMoving.down = false;
            break;
    }
}

// Mouse click handler for object selection
function onMouseClick(event) {
    // Calculate mouse position in normalized device coordinates
    const mouse = new THREE.Vector2();
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    
    // Raycasting to find intersected objects
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);
    
    // Get all objects in the scene that can be selected
    const selectableObjects = Object.values(worldObjects);
    const intersects = raycaster.intersectObjects(selectableObjects, true);
    
    if (intersects.length > 0) {
        // Find the actual parent object that is in our worldObjects map
        let selectedMesh = intersects[0].object;
        
        // Go up the parent hierarchy until we find an object that is in worldObjects
        while (selectedMesh.parent && !Object.values(worldObjects).includes(selectedMesh)) {
            selectedMesh = selectedMesh.parent;
        }
        
        // Find the object ID based on the mesh
        for (const [objectId, object] of Object.entries(worldObjects)) {
            if (object === selectedMesh) {
                selectObject(objectId);
                break;
            }
        }
    } else {
        // Deselect if clicking on empty space
        deselectObject();
    }
}

// Select an object for editing
function selectObject(objectId) {
    // Deselect previous object
    deselectObject();
    
    // Get the mesh for the selected object
    selectedObject = {
        id: objectId,
        mesh: worldObjects[objectId]
    };
    
    // Highlight the selected object
    if (selectedObject.mesh) {
        // Add a bounding box helper to highlight the selection
        const box = new THREE.BoxHelper(selectedObject.mesh, 0xffff00);
        box.name = "selectionBox";
        scene.add(box);
        
        // Dispatch event to notify the UI of object selection
        document.dispatchEvent(new CustomEvent('objectSelected', { 
            detail: { objectId: objectId } 
        }));
    }
}

// Deselect the currently selected object
function deselectObject() {
    if (selectedObject) {
        // Remove the selection box if it exists
        const selectionBox = scene.getObjectByName("selectionBox");
        if (selectionBox) {
            scene.remove(selectionBox);
        }
        
        selectedObject = null;
        
        // Dispatch event to notify the UI
        document.dispatchEvent(new CustomEvent('objectDeselected'));
    }
}

// Handle updates to the world state from multiplayer
function onWorldStateUpdated(event) {
    const { roomState } = event.detail;
    
    // Update world objects based on new state
    if (roomState.worldObjects) {
        updateWorldObjects(roomState.worldObjects);
    }
}

// Update world objects based on the room state
function updateWorldObjects(stateObjects) {
    // Add new objects and update existing ones
    for (const [objectId, objectData] of Object.entries(stateObjects)) {
        if (objectData === null) {
            // Remove deleted objects
            if (worldObjects[objectId]) {
                scene.remove(worldObjects[objectId]);
                delete worldObjects[objectId];
            }
        } else if (!worldObjects[objectId]) {
            // Create new objects
            const mesh = createObjectMesh(objectData);
            if (mesh) {
                mesh.userData.objectId = objectId;
                worldObjects[objectId] = mesh;
                scene.add(mesh);
            }
        } else {
            // Update existing objects
            updateObjectMesh(worldObjects[objectId], objectData);
        }
    }
}

// Handle updates to player presence
function onPlayersUpdated(event) {
    const { presence, peers } = event.detail;
    
    // Update or create avatars for all connected players
    for (const clientId in presence) {
        const playerPresence = presence[clientId];
        const playerInfo = peers[clientId];
        
        if (playerPresence && playerInfo) {
            if (!avatars[clientId]) {
                // Create a new avatar for this player
                avatars[clientId] = createAvatarMesh(playerPresence, playerInfo);
                scene.add(avatars[clientId]);
            } else {
                // Update existing avatar
                const { shapeChanged, colorChanged, flyingChanged } = updateAvatarMesh(avatars[clientId], playerPresence, playerInfo);
                
                if (shapeChanged || colorChanged || flyingChanged) {
                    // If significant changes, recreate the avatar
                    scene.remove(avatars[clientId]);
                    
                    const newAvatarMesh = createAvatarMesh(playerPresence, playerInfo);
                    avatars[clientId] = newAvatarMesh;
                    scene.add(avatars[clientId]);
                    
                    // Store avatar data to detect changes
                    avatars[clientId].userData.lastShape = playerPresence.avatarShape;
                    avatars[clientId].userData.lastColor = playerPresence.avatarColor;
                    avatars[clientId].userData.flying = playerPresence.flying;
                }
            }
        }
    }
    
    // Remove avatars of disconnected players
    for (const clientId in avatars) {
        if (!presence[clientId]) {
            scene.remove(avatars[clientId]);
            delete avatars[clientId];
        }
    }
}

// Create a new object in the world
export function createObject(objectType, position) {
    return createWorldObjectHelper(objectType, position, createWorldObject);
}

// Add jump function
function jump() {
    const currentId = getCurrentPlayerId();
    if (!currentId) return;
    
    const currentPlayer = getPlayerPresence(currentId);
    if (!currentPlayer || !currentPlayer.position) return;
    
    // Only jump if on the ground
    if (Math.abs(currentPlayer.position.y) < 0.1) {
        updatePlayerPresence({
            velocity: { x: 0, y: CONFIG.AVATAR.JUMP_FORCE, z: 0 }
        });
    }
}

// Update player movement based on input
function updatePlayerMovement(delta) {
    const currentId = getCurrentPlayerId();
    if (!currentId || !avatars[currentId]) return;
    
    const moveSpeed = flyMode ? CONFIG.AVATAR.FLY_SPEED * 2.5 : CONFIG.AVATAR.MOVE_SPEED * 2.5;
    let moveVector = new THREE.Vector3(0, 0, 0);
    
    // Calculate the movement vector based on camera direction
    const cameraDirection = new THREE.Vector3();
    camera.getWorldDirection(cameraDirection);
    cameraDirection.y = 0; // Keep movement on the xz plane when not flying
    cameraDirection.normalize();
    
    // Calculate the right vector relative to camera direction
    const right = new THREE.Vector3();
    right.crossVectors(cameraDirection, new THREE.Vector3(0, 1, 0)).normalize();
    
    // Apply movement based on keys pressed
    if (isMoving.forward) moveVector.add(cameraDirection);
    if (isMoving.backward) moveVector.sub(cameraDirection);
    if (isMoving.right) moveVector.add(right);
    if (isMoving.left) moveVector.sub(right);
    
    // Apply vertical movement if in fly mode
    if (flyMode) {
        if (isMoving.up) moveVector.y += 1;
        if (isMoving.down) moveVector.y -= 1;
    }
    
    // Normalize the movement vector to ensure consistent speed in all directions
    if (moveVector.length() > 0) {
        moveVector.normalize();
        
        // Get current player position and update it
        const currentPlayer = getPlayerPresence(currentId);
        if (!currentPlayer || !currentPlayer.position) return;

        // Get or initialize velocity
        const velocity = currentPlayer.velocity || { x: 0, y: 0, z: 0 };
        
        // Apply faster acceleration for more responsive movement
        const acceleration = 20.0;
        
        // Apply acceleration rather than direct position change for smoother movement
        const targetVelocity = {
            x: moveVector.x * moveSpeed,
            y: flyMode ? moveVector.y * moveSpeed : velocity.y,
            z: moveVector.z * moveSpeed
        };
        
        // Smoothly interpolate current velocity toward target velocity
        velocity.x += (targetVelocity.x - velocity.x) * acceleration * delta;
        velocity.z += (targetVelocity.z - velocity.z) * acceleration * delta;
        
        if (flyMode) {
            velocity.y += (targetVelocity.y - velocity.y) * acceleration * delta;
        } else {
            // Apply gravity if not in fly mode
            velocity.y -= CONFIG.WORLD.GRAVITY;
            
            // Limit falling speed
            if (velocity.y < -10) velocity.y = -10;
        }
        
        // Calculate new position based on velocity
        const newPosition = {
            x: currentPlayer.position.x + velocity.x * delta,
            y: currentPlayer.position.y + velocity.y * delta,
            z: currentPlayer.position.z + velocity.z * delta
        };
        
        // Ground collision
        if (!flyMode && newPosition.y < 0) {
            newPosition.y = 0;
            velocity.y = 0;
        }
        
        // Calculate rotation based on movement direction
        const newRotation = { ...currentPlayer.rotation };
        if (moveVector.x !== 0 || moveVector.z !== 0) {
            newRotation.y = Math.atan2(moveVector.x, moveVector.z);
        }
        
        // Update camera position to follow the player
        camera.position.set(
            newPosition.x + Math.sin(camera.rotation.y + Math.PI) * 5,
            newPosition.y + 3,
            newPosition.z + Math.cos(camera.rotation.y + Math.PI) * 5
        );
        
        // Look at the player
        controls.target.set(newPosition.x, newPosition.y + 1, newPosition.z);
        
        // Only send updates periodically to avoid flooding the network
        const now = performance.now();
        if (now - lastPlayerUpdateTime > 50) { // 20 updates per second max
            updatePlayerPresence({
                position: newPosition,
                rotation: newRotation,
                velocity: velocity
            });
            lastPlayerUpdateTime = now;
        }
    } else {
        // Apply friction when not actively moving
        const currentPlayer = getPlayerPresence(currentId);
        if (currentPlayer && currentPlayer.velocity) {
            const velocity = currentPlayer.velocity;
            const friction = 0.8;
            
            velocity.x *= friction;
            velocity.z *= friction;
            
            if (Math.abs(velocity.x) < 0.01) velocity.x = 0;
            if (Math.abs(velocity.z) < 0.01) velocity.z = 0;
            
            // Still apply gravity when not moving
            if (!flyMode) {
                velocity.y -= CONFIG.WORLD.GRAVITY;
                if (velocity.y < -10) velocity.y = -10;
            }
            
            // Update position based on velocity
            if (velocity.x !== 0 || velocity.y !== 0 || velocity.z !== 0) {
                const newPosition = {
                    x: currentPlayer.position.x + velocity.x * delta,
                    y: currentPlayer.position.y + velocity.y * delta,
                    z: currentPlayer.position.z + velocity.z * delta
                };
                
                // Ground collision
                if (!flyMode && newPosition.y < 0) {
                    newPosition.y = 0;
                    velocity.y = 0;
                }
                
                // Update presence
                const now = performance.now();
                if (now - lastPlayerUpdateTime > 50) {
                    updatePlayerPresence({
                        position: newPosition,
                        velocity: velocity
                    });
                    lastPlayerUpdateTime = now;
                }
            }
        }
    }
}

// Animation loop
function animate() {
    requestAnimationFrame(animate);
    
    const delta = clock.getDelta();
    
    // Update player movement
    updatePlayerMovement(delta);
    
    // Update avatar animations
    updateAvatars(delta);
    
    // Update controls
    controls.update();
    
    // Render scene
    renderer.render(scene, camera);
}

// Export functions for external use
export function getScene() {
    return scene;
}

export function getCamera() {
    return camera;
}

export function getSelectedObject() {
    return selectedObject;
}

// Update object properties based on UI inputs
export function updateSelectedObjectProperties(properties) {
    if (!selectedObject) return;
    
    const worldState = getWorldState();
    if (!worldState.worldObjects || !worldState.worldObjects[selectedObject.id]) return;
    
    // Get current object data
    const objectData = worldState.worldObjects[selectedObject.id];
    
    // Apply updates
    if (properties.color) {
        objectData.color = properties.color;
    }
    
    if (properties.scale) {
        objectData.scale = {
            x: properties.scale,
            y: properties.scale,
            z: properties.scale
        };
    }
    
    // Update in world state
    updateWorldObject(selectedObject.id, objectData);
}
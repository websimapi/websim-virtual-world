import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorldObject, updatePlayerPresence, getConnectedPlayers, getPlayerPresence, getCurrentPlayerId, getWorldState } from './multiplayer.js';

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

// Create a mesh based on object data
function createObjectMesh(objectData) {
    let geometry, material, mesh;
    
    // Create geometry based on object type
    switch (objectData.type) {
        case 'cube':
            geometry = new THREE.BoxGeometry(1, 1, 1);
            break;
        case 'sphere':
            geometry = new THREE.SphereGeometry(0.5, 32, 16);
            break;
        case 'cylinder':
            geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
            break;
        case 'plane':
            geometry = new THREE.PlaneGeometry(1, 1);
            break;
        default:
            console.warn(`Unknown object type: ${objectData.type}`);
            return null;
    }
    
    // Create material
    material = new THREE.MeshStandardMaterial({
        color: objectData.color || 0xffffff,
        roughness: 0.7,
        metalness: 0.2
    });
    
    // Create mesh
    mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    // Set position, rotation, and scale
    if (objectData.position) {
        mesh.position.set(
            objectData.position.x || 0,
            objectData.position.y || 0,
            objectData.position.z || 0
        );
    }
    
    if (objectData.rotation) {
        mesh.rotation.set(
            objectData.rotation.x || 0,
            objectData.rotation.y || 0,
            objectData.rotation.z || 0
        );
    }
    
    if (objectData.scale) {
        mesh.scale.set(
            objectData.scale.x || 1,
            objectData.scale.y || 1,
            objectData.scale.z || 1
        );
    }
    
    return mesh;
}

// Update an existing mesh based on new object data
function updateObjectMesh(mesh, objectData) {
    // Update position if provided
    if (objectData.position) {
        mesh.position.set(
            objectData.position.x || mesh.position.x,
            objectData.position.y || mesh.position.y,
            objectData.position.z || mesh.position.z
        );
    }
    
    // Update rotation if provided
    if (objectData.rotation) {
        mesh.rotation.set(
            objectData.rotation.x || mesh.rotation.x,
            objectData.rotation.y || mesh.rotation.y,
            objectData.rotation.z || mesh.rotation.z
        );
    }
    
    // Update scale if provided
    if (objectData.scale) {
        mesh.scale.set(
            objectData.scale.x || mesh.scale.x,
            objectData.scale.y || mesh.scale.y,
            objectData.scale.z || mesh.scale.z
        );
    }
    
    // Update color if provided
    if (objectData.color && mesh.material) {
        mesh.material.color.set(objectData.color);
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
                updateAvatarMesh(avatars[clientId], playerPresence, playerInfo);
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

// Create an avatar mesh based on player data
function createAvatarMesh(playerData, playerInfo) {
    // Group to hold all avatar components
    const avatarGroup = new THREE.Group();
    
    // Basic shape based on avatar shape
    let geometry;
    
    switch (playerData.avatarShape || CONFIG.AVATAR.DEFAULT_SHAPE) {
        case 'human':
            // Create a simple humanoid shape
            const bodyGeom = new THREE.CapsuleGeometry(0.5, 1, 4, 8);
            const body = new THREE.Mesh(
                bodyGeom,
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            body.position.y = 0.5;
            avatarGroup.add(body);
            
            // Add a head
            const headGeom = new THREE.SphereGeometry(0.3, 16, 16);
            const head = new THREE.Mesh(
                headGeom,
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            head.position.y = 1.3;
            avatarGroup.add(head);
            break;
            
        case 'robot':
            // Create a robot shape
            const robotBody = new THREE.Mesh(
                new THREE.BoxGeometry(0.8, 1, 0.5),
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            robotBody.position.y = 0.5;
            avatarGroup.add(robotBody);
            
            const robotHead = new THREE.Mesh(
                new THREE.BoxGeometry(0.5, 0.5, 0.5),
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            robotHead.position.y = 1.25;
            avatarGroup.add(robotHead);
            
            // Add glowing eyes
            const eyeGeom = new THREE.SphereGeometry(0.08, 8, 8);
            const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0x00ffff });
            
            const leftEye = new THREE.Mesh(eyeGeom, eyeMaterial);
            leftEye.position.set(-0.15, 1.25, 0.26);
            avatarGroup.add(leftEye);
            
            const rightEye = new THREE.Mesh(eyeGeom, eyeMaterial);
            rightEye.position.set(0.15, 1.25, 0.26);
            avatarGroup.add(rightEye);
            break;
            
        case 'fantasy':
            // Create a fantasy creature
            const baseGeom = new THREE.ConeGeometry(0.5, 1.5, 5);
            const base = new THREE.Mesh(
                baseGeom,
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            base.position.y = 0.75;
            avatarGroup.add(base);
            
            // Add floating orb above
            const orbGeom = new THREE.SphereGeometry(0.3, 16, 16);
            const orb = new THREE.Mesh(
                orbGeom,
                new THREE.MeshBasicMaterial({ 
                    color: 0xffffff,
                    emissive: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR,
                    emissiveIntensity: 0.5
                })
            );
            orb.position.y = 1.8;
            avatarGroup.add(orb);
            break;
            
        case 'animal':
            // Create a simple animal avatar
            const animalBody = new THREE.Mesh(
                new THREE.SphereGeometry(0.5, 16, 16),
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            animalBody.position.y = 0.5;
            animalBody.scale.set(1.2, 0.8, 1);
            avatarGroup.add(animalBody);
            
            // Add head
            const animalHead = new THREE.Mesh(
                new THREE.SphereGeometry(0.35, 16, 16),
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            animalHead.position.set(0, 0.7, 0.4);
            avatarGroup.add(animalHead);
            
            // Add ears
            const earGeom = new THREE.ConeGeometry(0.15, 0.3, 8);
            const leftEar = new THREE.Mesh(
                earGeom,
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            leftEar.position.set(-0.2, 1, 0.3);
            leftEar.rotation.x = -Math.PI/4;
            avatarGroup.add(leftEar);
            
            const rightEar = new THREE.Mesh(
                earGeom,
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            rightEar.position.set(0.2, 1, 0.3);
            rightEar.rotation.x = -Math.PI/4;
            avatarGroup.add(rightEar);
            break;
            
        default:
            // Default simple avatar
            geometry = new THREE.BoxGeometry(0.8, 1.8, 0.5);
            const defaultMesh = new THREE.Mesh(
                geometry,
                new THREE.MeshStandardMaterial({ color: playerData.avatarColor || CONFIG.AVATAR.DEFAULT_COLOR })
            );
            defaultMesh.position.y = 0.9;
            avatarGroup.add(defaultMesh);
    }
    
    // Add username label
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.width = 256;
    canvas.height = 64;
    
    context.fillStyle = '#ffffff';
    context.font = '24px Arial';
    context.textAlign = 'center';
    context.fillText(playerInfo.username, 128, 32);
    
    const texture = new THREE.CanvasTexture(canvas);
    const labelMaterial = new THREE.SpriteMaterial({
        map: texture,
        transparent: true
    });
    
    const label = new THREE.Sprite(labelMaterial);
    label.position.y = 2.2;
    label.scale.set(2, 0.5, 1);
    avatarGroup.add(label);
    
    // Set position and rotation
    if (playerData.position) {
        avatarGroup.position.set(
            playerData.position.x || 0,
            playerData.position.y || 0,
            playerData.position.z || 0
        );
    }
    
    if (playerData.rotation) {
        avatarGroup.rotation.set(
            playerData.rotation.x || 0,
            playerData.rotation.y || 0,
            playerData.rotation.z || 0
        );
    }
    
    // Add a small indicator for flying mode
    if (playerData.flying) {
        const flyIndicator = new THREE.Mesh(
            new THREE.TorusGeometry(0.3, 0.03, 16, 32),
            new THREE.MeshBasicMaterial({ color: 0x00ffff })
        );
        flyIndicator.rotation.x = Math.PI/2;
        flyIndicator.position.y = 0.1;
        avatarGroup.add(flyIndicator);
    }
    
    return avatarGroup;
}

// Update an existing avatar mesh based on new player data
function updateAvatarMesh(avatarMesh, playerData, playerInfo) {
    // Update position and rotation
    if (playerData.position) {
        avatarMesh.position.set(
            playerData.position.x || avatarMesh.position.x,
            playerData.position.y || avatarMesh.position.y,
            playerData.position.z || avatarMesh.position.z
        );
    }
    
    if (playerData.rotation) {
        avatarMesh.rotation.set(
            playerData.rotation.x || avatarMesh.rotation.x,
            playerData.rotation.y || avatarMesh.rotation.y,
            playerData.rotation.z || avatarMesh.rotation.z
        );
    }
    
    // Check if avatar shape or color has changed
    const shapeChanged = playerData.avatarShape !== avatarMesh.userData.lastShape;
    const colorChanged = playerData.avatarColor !== avatarMesh.userData.lastColor;
    const flyingChanged = playerData.flying !== avatarMesh.userData.flying;
    
    if (shapeChanged || colorChanged || flyingChanged) {
        // If significant changes, recreate the avatar
        scene.remove(avatarMesh);
        
        const newAvatarMesh = createAvatarMesh(playerData, playerInfo);
        avatarMesh = newAvatarMesh;
        scene.add(avatarMesh);
        
        // Store avatar data to detect changes
        avatarMesh.userData.lastShape = playerData.avatarShape;
        avatarMesh.userData.lastColor = playerData.avatarColor;
        avatarMesh.userData.flying = playerData.flying;
        
        // Update the reference in the avatars object
        avatars[playerInfo.id] = avatarMesh;
    }
}

// Create a new object in the world
export function createObject(objectType, position) {
    // Generate a unique ID for the object
    const objectId = `object-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    
    // Create object data
    const objectData = {
        type: objectType,
        position: position || { x: 0, y: 1, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        color: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0') // Random color
    };
    
    // Send object to multiplayer
    createWorldObject(objectId, objectData);
    
    return objectId;
}

// Update player movement based on input
function updatePlayerMovement(delta) {
    const currentId = getCurrentPlayerId();
    if (!currentId || !avatars[currentId]) return;
    
    const moveSpeed = flyMode ? CONFIG.AVATAR.FLY_SPEED : CONFIG.AVATAR.MOVE_SPEED;
    let moveVector = new THREE.Vector3(0, 0, 0);
    
    // Calculate the movement vector based on camera direction
    const cameraDirection = new THREE.Vector3();
    camera.getWorldDirection(cameraDirection);
    cameraDirection.y = 0; // Keep movement on the xz plane when not flying
    cameraDirection.normalize();
    
    // Calculate the right vector relative to camera direction
    const right = new THREE.Vector3();
    right.crossVectors(camera.up, cameraDirection).normalize();
    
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
        
        const newPosition = {
            x: currentPlayer.position.x + moveVector.x * moveSpeed * delta,
            y: flyMode ? currentPlayer.position.y + moveVector.y * moveSpeed * delta : currentPlayer.position.y,
            z: currentPlayer.position.z + moveVector.z * moveSpeed * delta
        };
        
        // Calculate rotation based on movement direction
        const newRotation = { ...currentPlayer.rotation };
        if (moveVector.x !== 0 || moveVector.z !== 0) {
            newRotation.y = Math.atan2(moveVector.x, moveVector.z);
        }
        
        // Apply gravity if not in fly mode
        if (!flyMode) {
            // TODO: Implement proper collision detection with the ground
            if (newPosition.y > 0) {
                newPosition.y -= CONFIG.WORLD.GRAVITY;
            } else {
                newPosition.y = 0;
            }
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
                rotation: newRotation
            });
            lastPlayerUpdateTime = now;
        }
    }
}

// Animation loop
function animate() {
    requestAnimationFrame(animate);
    
    const delta = clock.getDelta();
    
    // Update player movement
    updatePlayerMovement(delta);
    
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


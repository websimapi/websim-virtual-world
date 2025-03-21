import * as THREE from 'three';

// Functions related to object creation and management
export function createObjectMesh(objectData) {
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
export function updateObjectMesh(mesh, objectData) {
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

// Create a new object in the world
export function createObject(objectType, position, createWorldObject) {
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
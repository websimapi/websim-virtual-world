import * as THREE from 'three';

// Create an avatar mesh based on player data
export function createAvatarMesh(playerData, playerInfo) {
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
export function updateAvatarMesh(avatarMesh, playerData, playerInfo) {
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
    
    return { shapeChanged, colorChanged, flyingChanged };
}
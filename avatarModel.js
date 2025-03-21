import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

// Cache for loaded models and animations
const modelCache = {};
const animationCache = {};
let mixers = {};

// Load a humanoid model and animations
export async function loadPlayerModel() {
    // Use a default humanoid model from a CDN
    const modelUrl = 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Models@master/2.0/RiggedFigure/glTF/RiggedFigure.gltf';
    
    // Load model if not already cached
    if (!modelCache[modelUrl]) {
        const loader = new GLTFLoader();
        
        try {
            modelCache[modelUrl] = await new Promise((resolve, reject) => {
                loader.load(modelUrl, resolve, undefined, reject);
            });
            
            console.log("Loaded humanoid model:", modelCache[modelUrl]);
        } catch (error) {
            console.error("Error loading humanoid model:", error);
            // Fallback to simple model if loading fails
            return createFallbackModel();
        }
    }
    
    // Clone the model to avoid sharing animations
    const model = THREE.SkeletonUtils.clone(modelCache[modelUrl].scene);
    model.scale.set(0.5, 0.5, 0.5);
    
    // Setup animations
    setupAnimations(model, modelCache[modelUrl].animations);
    
    return model;
}

// Create a simple fallback model if loading fails
function createFallbackModel() {
    const group = new THREE.Group();
    
    // Simple humanoid shape
    const bodyGeom = new THREE.CapsuleGeometry(0.5, 1, 4, 8);
    const body = new THREE.Mesh(
        bodyGeom,
        new THREE.MeshStandardMaterial({ color: 0x6495ED })
    );
    body.position.y = 0.5;
    group.add(body);
    
    // Add a head
    const headGeom = new THREE.SphereGeometry(0.3, 16, 16);
    const head = new THREE.Mesh(
        headGeom,
        new THREE.MeshStandardMaterial({ color: 0x6495ED })
    );
    head.position.y = 1.3;
    group.add(head);
    
    return group;
}

// Set up animation mixers and clips
function setupAnimations(model, animations) {
    const mixer = new THREE.AnimationMixer(model);
    const uuid = model.uuid;
    mixers[uuid] = mixer;
    
    // Load animations if needed
    if (!animationCache['walk']) {
        // We'll load an FBX animation as a fallback
        loadWalkingAnimation().then(walkClip => {
            if (walkClip) {
                animationCache['walk'] = walkClip;
                animationCache['walk'].mixer = mixer;
                animationCache['walk'].action = mixer.clipAction(walkClip);
            }
        });
    } else if (animationCache['walk']) {
        // If already cached, create a new action with this mixer
        animationCache['walk'].action = mixer.clipAction(animationCache['walk']);
    }
}

// Load walking animation
async function loadWalkingAnimation() {
    // Use a standard walking animation
    const animUrl = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/fbx/Samba%20Dancing.fbx';
    
    try {
        const loader = new FBXLoader();
        const fbx = await new Promise((resolve, reject) => {
            loader.load(animUrl, resolve, undefined, reject);
        });
        
        const animation = fbx.animations[0];
        animation.name = 'walk';
        return animation;
    } catch (error) {
        console.error("Error loading walking animation:", error);
        return null;
    }
}

// Play walking animation
export function playWalkAnimation(model, isWalking) {
    const uuid = model.uuid;
    const mixer = mixers[uuid];
    if (!mixer) return;
    
    if (isWalking && animationCache['walk'] && animationCache['walk'].action) {
        animationCache['walk'].action.reset();
        animationCache['walk'].action.play();
    } else if (animationCache['walk'] && animationCache['walk'].action) {
        animationCache['walk'].action.stop();
    }
}

// Update animation mixers
export function updateAnimations(delta) {
    Object.values(mixers).forEach(mixer => {
        mixer.update(delta);
    });
}
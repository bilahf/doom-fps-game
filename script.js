import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

/**
 * TACTICAL FPS - INDUSTRIAL TRAINING
 * Brighter industrial military style (Counter-Strike style)
 */

// --- Configuration & Constants ---
const PLAYER_SPEED = 0.18;
const PLAYER_HEALTH_MAX = 100;
const PLAYER_AMMO_MAX = 30;
const ENEMY_COUNT = 6;
const ENEMY_SPEED = 0.05;
const ENEMY_DAMAGE = 15; // Percent
const ENEMY_DETECTION_RANGE = 25;
const ENEMY_ATTACK_RANGE = 3;
const WALL_SIZE = 4;
const MAP_SIZE = 22;

// --- Game State ---
let gameState = 'START';
let playerHealth = PLAYER_HEALTH_MAX;
let playerAmmo = PLAYER_AMMO_MAX;
let enemies = [];
let walls = [];
let obstacles = []; // Crates, pillars, etc.
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let canShoot = true;

// --- Three.js Variables ---
let scene, camera, renderer, controls, raycaster;
const textureLoader = new THREE.TextureLoader();
let gunSprite;

// --- DOM Elements ---
const healthEl = document.getElementById('health');
const ammoEl = document.getElementById('ammo');
const enemiesCountEl = document.getElementById('enemies-count');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const victoryScreen = document.getElementById('victory-screen');
const playButton = document.getElementById('play-button');
const restartButtons = document.querySelectorAll('.restart-button');

// --- Initialization ---
function init() {
    // Scene setup - Brighter industrial feel
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd0d0d0); // Light gray sky/background
    scene.fog = new THREE.Fog(0xd0d0d0, 10, 60); // Neutral fog

    // Camera setup
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    
    // Renderer setup
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true; // Brighter shadows/contrast
    document.getElementById('game-container').appendChild(renderer.domElement);

    // Controls setup
    controls = new PointerLockControls(camera, document.body);
    
    // Raycaster
    raycaster = new THREE.Raycaster();

    // Lighting - Brighter and Neutral
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xffffff, 0.8);
    sunLight.position.set(10, 20, 10);
    sunLight.castShadow = true;
    scene.add(sunLight);

    // Subtle light around player for visibility in corners
    const playerLight = new THREE.PointLight(0xffffff, 10, 8);
    camera.add(playerLight);
    scene.add(camera);

    // Load Assets & Create World
    loadAssets();
    createWorld();
    setupEventListeners();

    // Start Loop
    animate();
}

function loadAssets() {
    // Load gun and enemy textures from existing assets
    const gunTex = textureLoader.load('assets/gun.png');
    const enemyTex = textureLoader.load('assets/enemy.png');

    // Create Gun Sprite
    const gunMat = new THREE.SpriteMaterial({ map: gunTex, transparent: true, depthTest: false });
    gunSprite = new THREE.Sprite(gunMat);
    gunSprite.position.set(0.4, -0.3, -0.6);
    gunSprite.scale.set(0.5, 0.5, 1);
    camera.add(gunSprite);
}

function createWorld() {
    // Floor - Concrete style
    const floorGeo = new THREE.PlaneGeometry(MAP_SIZE * WALL_SIZE, MAP_SIZE * WALL_SIZE);
    const floorMat = new THREE.MeshStandardMaterial({ 
        color: 0x888888, // Gray concrete
        roughness: 0.8,
        metalness: 0.1
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Ceiling - Metal plates
    const ceilingGeo = new THREE.PlaneGeometry(MAP_SIZE * WALL_SIZE, MAP_SIZE * WALL_SIZE);
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x666666 });
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.position.y = WALL_SIZE;
    ceiling.rotation.x = Math.PI / 2;
    scene.add(ceiling);

    // Maze Layout (0: empty, 1: wall, 2: crate, 3: pillar)
    const mapLayout = [
        [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
        [1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
        [1,0,3,0,1,0,1,0,1,1,1,0,1,1,1,1,0,1,1,1,0,1],
        [1,0,0,0,1,0,0,0,0,0,1,0,0,0,0,1,0,0,0,1,0,1],
        [1,1,1,0,1,1,1,1,1,0,1,1,1,1,0,1,1,1,0,1,0,1],
        [1,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,1,0,0,0,1],
        [1,0,1,1,1,1,1,0,1,1,1,1,0,1,1,1,0,1,1,1,0,1],
        [1,0,1,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,1,0,1],
        [1,0,1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,1,0,1],
        [1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1],
        [1,1,1,0,1,0,3,0,1,1,1,1,1,1,3,0,1,1,1,1,0,1],
        [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
        [1,0,1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1,1,0,1],
        [1,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1],
        [1,0,1,0,1,1,1,1,1,2,1,1,1,1,2,1,1,1,0,1,0,1],
        [1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1],
        [1,0,3,0,1,0,1,1,1,1,0,1,1,1,1,1,0,1,0,3,0,1],
        [1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1],
        [1,1,1,1,1,0,1,0,1,1,1,1,1,1,0,1,0,1,1,1,1,1],
        [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
        [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
        [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ];

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.7 }); // Light steel gray
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x665544 }); // Wooden/Industrial crate
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.5 }); // Steel pillar

    for (let z = 0; z < MAP_SIZE; z++) {
        for (let x = 0; x < MAP_SIZE; x++) {
            const type = mapLayout[z][x];
            const px = (x - MAP_SIZE / 2) * WALL_SIZE;
            const pz = (z - MAP_SIZE / 2) * WALL_SIZE;

            if (type === 1) { // Wall
                const wall = new THREE.Mesh(new THREE.BoxGeometry(WALL_SIZE, WALL_SIZE, WALL_SIZE), wallMat);
                wall.position.set(px, WALL_SIZE / 2, pz);
                wall.castShadow = true;
                wall.receiveShadow = true;
                scene.add(wall);
                walls.push(wall);
            } else if (type === 2) { // Crate
                const crate = new THREE.Mesh(new THREE.BoxGeometry(WALL_SIZE * 0.5, WALL_SIZE * 0.5, WALL_SIZE * 0.5), crateMat);
                crate.position.set(px, WALL_SIZE * 0.25, pz);
                crate.castShadow = true;
                crate.receiveShadow = true;
                scene.add(crate);
                walls.push(crate); // Collidable
            } else if (type === 3) { // Pillar
                const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, WALL_SIZE, 8), pillarMat);
                pillar.position.set(px, WALL_SIZE / 2, pz);
                pillar.castShadow = true;
                pillar.receiveShadow = true;
                scene.add(pillar);
                walls.push(pillar); // Collidable
            } else if (x === 1 && z === 1) {
                // Initial player position
                camera.position.set(px, 1.6, pz);
            }
        }
    }

    spawnEnemies(mapLayout);
}

function spawnEnemies(layout) {
    enemies.forEach(e => scene.remove(e));
    enemies = [];

    const enemyTex = textureLoader.load('assets/enemy.png');
    let spawned = 0;
    while (spawned < ENEMY_COUNT) {
        const x = Math.floor(Math.random() * MAP_SIZE);
        const z = Math.floor(Math.random() * MAP_SIZE);

        if (layout[z][x] === 0 && (x > 5 || z > 5)) {
            const mat = new THREE.SpriteMaterial({ map: enemyTex, transparent: true });
            const enemy = new THREE.Sprite(mat);
            enemy.position.set((x - MAP_SIZE / 2) * WALL_SIZE, 1.2, (z - MAP_SIZE / 2) * WALL_SIZE);
            enemy.scale.set(2, 2, 1);
            enemy.userData = { health: 2, lastAttack: 0, isEnemy: true };
            scene.add(enemy);
            enemies.push(enemy);
            spawned++;
        }
    }
    enemiesCountEl.innerText = enemies.length;
}

function updateEnemies() {
    const playerPos = camera.position;
    const now = Date.now();

    for (let i = enemies.length - 1; i >= 0; i--) {
        const enemy = enemies[i];
        const distance = enemy.position.distanceTo(playerPos);

        if (distance < ENEMY_DETECTION_RANGE) {
            const dir = new THREE.Vector3().subVectors(playerPos, enemy.position).normalize();
            dir.y = 0;

            const nextPos = enemy.position.clone().add(dir.multiplyScalar(ENEMY_SPEED));
            
            let canMove = true;
            for (const wall of walls) {
                if (nextPos.distanceTo(wall.position) < WALL_SIZE * 0.6) {
                    canMove = false;
                    break;
                }
            }

            if (canMove) {
                enemy.position.x = nextPos.x;
                enemy.position.z = nextPos.z;
            }

            if (distance < ENEMY_ATTACK_RANGE && now - enemy.userData.lastAttack > 1200) {
                damagePlayer(ENEMY_DAMAGE);
                enemy.userData.lastAttack = now;
            }
        }
    }
}

function damagePlayer(amount) {
    if (gameState !== 'PLAYING') return;
    playerHealth -= amount;
    healthEl.innerText = Math.max(0, Math.floor(playerHealth));
    
    // UI Flash
    renderer.domElement.style.filter = 'contrast(2) brightness(0.5) sepia(0.5)';
    setTimeout(() => renderer.domElement.style.filter = '', 100);

    if (playerHealth <= 0) endGame(false);
}

function shoot() {
    if (!canShoot || gameState !== 'PLAYING') return;
    if (playerAmmo <= 0) {
        // Simple click sound or no ammo effect could go here
        return;
    }

    playerAmmo--;
    ammoEl.innerText = playerAmmo;
    canShoot = false;
    setTimeout(() => canShoot = true, 150);

    // Muzzle Flash
    const flash = new THREE.PointLight(0xffffaa, 20, 5);
    flash.position.copy(camera.position);
    scene.add(flash);
    setTimeout(() => scene.remove(flash), 40);

    // Gun Recoil
    gunSprite.position.y += 0.03;
    gunSprite.position.z += 0.05;
    setTimeout(() => {
        gunSprite.position.y -= 0.03;
        gunSprite.position.z -= 0.05;
    }, 60);

    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const intersects = raycaster.intersectObjects(enemies);

    if (intersects.length > 0) {
        const hit = intersects[0].object;
        hit.userData.health -= 1;
        
        hit.material.color.set(0xff5555); // Hit flash
        setTimeout(() => hit.material.color.set(0xffffff), 80);

        if (hit.userData.health <= 0) {
            scene.remove(hit);
            enemies = enemies.filter(e => e !== hit);
            enemiesCountEl.innerText = enemies.length;
            if (enemies.length === 0) endGame(true);
        }
    }
}

function setupEventListeners() {
    playButton.addEventListener('click', () => controls.lock());
    restartButtons.forEach(btn => btn.addEventListener('click', () => location.reload()));

    controls.addEventListener('lock', () => {
        gameState = 'PLAYING';
        startScreen.classList.add('hidden');
        gameOverScreen.classList.add('hidden');
        victoryScreen.classList.add('hidden');
    });

    controls.addEventListener('unlock', () => {
        if (gameState === 'PLAYING') startScreen.classList.remove('hidden');
    });

    window.addEventListener('keydown', (e) => {
        switch (e.code) {
            case 'KeyW': moveForward = true; break;
            case 'KeyS': moveBackward = true; break;
            case 'KeyA': moveLeft = true; break;
            case 'KeyD': moveRight = true; break;
            case 'KeyR': // Manual reload for fun
                playerAmmo = PLAYER_AMMO_MAX;
                ammoEl.innerText = playerAmmo;
                break;
        }
    });

    window.addEventListener('keyup', (e) => {
        switch (e.code) {
            case 'KeyW': moveForward = false; break;
            case 'KeyS': moveBackward = false; break;
            case 'KeyA': moveLeft = false; break;
            case 'KeyD': moveRight = false; break;
        }
    });

    document.addEventListener('mousedown', (e) => {
        if (controls.isLocked && e.button === 0) shoot();
    });

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

function updateMovement() {
    if (!controls.isLocked) return;

    const mx = (Number(moveRight) - Number(moveLeft)) * PLAYER_SPEED;
    const mz = (Number(moveForward) - Number(moveBackward)) * PLAYER_SPEED;

    if (mx !== 0) {
        controls.moveRight(mx);
        if (checkWallCollision()) controls.moveRight(-mx);
    }
    if (mz !== 0) {
        controls.moveForward(mz);
        if (checkWallCollision()) controls.moveForward(-mz);
    }
}

function checkWallCollision() {
    for (const wall of walls) {
        const pXZ = new THREE.Vector2(camera.position.x, camera.position.z);
        const wXZ = new THREE.Vector2(wall.position.x, wall.position.z);
        
        // Dynamic collision radius based on object type if needed
        const threshold = wall.geometry.type === 'CylinderGeometry' ? 1.5 : WALL_SIZE * 0.72;
        
        if (pXZ.distanceTo(wXZ) < threshold) return true;
    }
    return false;
}

function endGame(victory) {
    gameState = victory ? 'VICTORY' : 'GAMEOVER';
    controls.unlock();
    if (victory) victoryScreen.classList.remove('hidden');
    else gameOverScreen.classList.remove('hidden');
}

function animate() {
    requestAnimationFrame(animate);
    if (gameState === 'PLAYING') {
        updateMovement();
        updateEnemies();
    }
    renderer.render(scene, camera);
}

init();

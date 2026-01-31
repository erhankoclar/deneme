const CONFIG = {
    SIZE: 3,
    EMPTY_INDEX: 8,
    SHUFFLE_MOVES: 100,
    IMAGE_URL: 'assets/images/puzzle-1.png'
};

let gameState = {
    tiles: [], // Array of indices [0, 1, 2, ..., 8]
    moveCount: 0,
    startTime: null,
    timerInterval: null,
    isGameActive: false
};

const UI = {
    board: document.getElementById('puzzle-board'),
    moveCountLabel: document.getElementById('move-count'),
    timerLabel: document.getElementById('timer'),
    shuffleBtn: document.getElementById('shuffle-btn'),
    imageSelect: document.getElementById('image-select'),
    winModal: document.getElementById('win-modal'),
    finalMoves: document.getElementById('final-moves'),
    finalTime: document.getElementById('final-time'),
    restartBtn: document.getElementById('restart-btn')
};

// Initialize Game
function init() {
    gameState.tiles = Array.from({ length: CONFIG.SIZE * CONFIG.SIZE }, (_, i) => i);
    renderBoard();
    
    UI.shuffleBtn.addEventListener('click', startNewGame);
    UI.restartBtn.addEventListener('click', () => {
        UI.winModal.classList.add('hidden');
        startNewGame();
    });
    
    UI.imageSelect.addEventListener('change', (e) => {
        CONFIG.IMAGE_URL = e.target.value;
        renderBoard();
    });
}

function startNewGame() {
    gameState.moveCount = 0;
    gameState.isGameActive = true;
    updateStats();
    shuffleTiles();
    startTimer();
}

// Rendering
function renderBoard() {
    UI.board.innerHTML = '';
    gameState.tiles.forEach((tileIndex, position) => {
        const tile = document.createElement('div');
        tile.className = 'tile';
        tile.dataset.index = position;
        
        if (tileIndex === CONFIG.EMPTY_INDEX) {
            tile.classList.add('empty');
        } else {
            const row = Math.floor(tileIndex / CONFIG.SIZE);
            const col = tileIndex % CONFIG.SIZE;
            
            tile.style.backgroundImage = `url(${CONFIG.IMAGE_URL})`;
            tile.style.backgroundPosition = `${(col * 100) / (CONFIG.SIZE - 1)}% ${(row * 100) / (CONFIG.SIZE - 1)}%`;
            
            // Interaction
            if (isNeighbor(position, gameState.tiles.indexOf(CONFIG.EMPTY_INDEX))) {
                tile.setAttribute('draggable', true);
                tile.classList.add('draggable');
                tile.addEventListener('dragstart', handleDragStart);
            }
        }
        
        tile.addEventListener('dragover', handleDragOver);
        tile.addEventListener('drop', handleDrop);
        tile.addEventListener('click', () => handleTileInteraction(position));
        
        UI.board.appendChild(tile);
    });
}

// Logic
function isNeighbor(idx1, idx2) {
    const r1 = Math.floor(idx1 / CONFIG.SIZE);
    const c1 = idx1 % CONFIG.SIZE;
    const r2 = Math.floor(idx2 / CONFIG.SIZE);
    const c2 = idx2 % CONFIG.SIZE;
    
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

function handleTileInteraction(position) {
    if (!gameState.isGameActive) return;
    
    const emptyPos = gameState.tiles.indexOf(CONFIG.EMPTY_INDEX);
    if (isNeighbor(position, emptyPos)) {
        swapTiles(position, emptyPos);
    }
}

function swapTiles(idx1, idx2) {
    [gameState.tiles[idx1], gameState.tiles[idx2]] = [gameState.tiles[idx2], gameState.tiles[idx1]];
    gameState.moveCount++;
    updateStats();
    renderBoard();
    checkWinCondition();
}

function shuffleTiles() {
    // Start from sorted state
    gameState.tiles = Array.from({ length: CONFIG.SIZE * CONFIG.SIZE }, (_, i) => i);
    
    let currentEmptyPos = CONFIG.EMPTY_INDEX;
    let lastPos = -1;
    
    for (let i = 0; i < CONFIG.SHUFFLE_MOVES; i++) {
        const neighbors = [];
        const r = Math.floor(currentEmptyPos / CONFIG.SIZE);
        const c = currentEmptyPos % CONFIG.SIZE;
        
        // Find valid neighbors
        if (r > 0) neighbors.push(currentEmptyPos - CONFIG.SIZE);
        if (r < CONFIG.SIZE - 1) neighbors.push(currentEmptyPos + CONFIG.SIZE);
        if (c > 0) neighbors.push(currentEmptyPos - 1);
        if (c < CONFIG.SIZE - 1) neighbors.push(currentEmptyPos + 1);
        
        // Pick random neighbor but avoid immediate reverse
        let validNeighbors = neighbors.filter(n => n !== lastPos);
        if (validNeighbors.length === 0) validNeighbors = neighbors; // Fallback
        
        const nextPos = validNeighbors[Math.floor(Math.random() * validNeighbors.length)];
        
        // Swap (logical only during shuffle)
        [gameState.tiles[currentEmptyPos], gameState.tiles[nextPos]] = [gameState.tiles[nextPos], gameState.tiles[currentEmptyPos]];
        lastPos = currentEmptyPos;
        currentEmptyPos = nextPos;
    }
    
    // Ensure it's not solved by accident
    if (isSolved()) {
        shuffleTiles(); // Try again
    }
    
    renderBoard();
}

function isSolved() {
    return gameState.tiles.every((tile, idx) => tile === idx);
}

function checkWinCondition() {
    if (gameState.isGameActive && isSolved()) {
        gameState.isGameActive = false;
        clearInterval(gameState.timerInterval);
        showWinModal();
    }
}

// Stats & UI Helpers
function updateStats() {
    UI.moveCountLabel.textContent = gameState.moveCount;
}

function startTimer() {
    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    gameState.startTime = Date.now();
    gameState.timerInterval = setInterval(() => {
        const diff = Date.now() - gameState.startTime;
        const minutes = Math.floor(diff / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        UI.timerLabel.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }, 1000);
}

function showWinModal() {
    UI.finalMoves.textContent = gameState.moveCount;
    UI.finalTime.textContent = UI.timerLabel.textContent;
    UI.winModal.classList.remove('hidden');
}

// Drag & Drop Handlers
function handleDragStart(e) {
    if (!gameState.isGameActive) {
        e.preventDefault();
        return;
    }
    e.dataTransfer.setData('text/plain', e.target.dataset.index);
}

function handleDragOver(e) {
    e.preventDefault();
}

function handleDrop(e) {
    e.preventDefault();
    if (!gameState.isGameActive) return;
    
    const fromPos = parseInt(e.dataTransfer.getData('text/plain'));
    const toPos = parseInt(e.currentTarget.dataset.index);
    const emptyPos = gameState.tiles.indexOf(CONFIG.EMPTY_INDEX);
    
    // Only drop on empty slot
    if (toPos === emptyPos && isNeighbor(fromPos, emptyPos)) {
        swapTiles(fromPos, emptyPos);
    }
}

// Run
init();

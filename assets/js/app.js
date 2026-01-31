const CONFIG = {
    SIZE: 3,
    EMPTY_INDEX: 8,
    SHUFFLE_MOVES: 100,
    IMAGE_URL: 'assets/images/puzzle-1.png'
};

let gameState = {
    tiles: [], // Index in this array is the board position (0-8), value is the tile index (0-8)
    moveCount: 0,
    startTime: null,
    timerInterval: null,
    isGameActive: false,
    isSolving: false,
    solvedByAI: false,
    timerStarted: false,
    elapsedAtPause: 0
};

const UI = {
    board: document.getElementById('puzzle-board'),
    moveCountLabel: document.getElementById('move-count'),
    timerLabel: document.getElementById('timer'),
    solveBtn: document.getElementById('solve-btn'),
    imageSelect: document.getElementById('image-select'),
    winModal: document.getElementById('win-modal'),
    finalMoves: document.getElementById('final-moves'),
    finalTime: document.getElementById('final-time'),
    restartBtn: document.getElementById('restart-btn'),
    // Reveal UI
    revealModal: document.getElementById('image-reveal'),
    revealImg: document.getElementById('reveal-img'),
    revealText: document.getElementById('reveal-overlay-text'),
    revealCloseBtn: document.getElementById('reveal-close-btn'),
    // Preview
    previewBox: document.getElementById('preview-box'),
    previewImg: document.getElementById('preview-img')
};

let tileElements = [];

// Initialize Game
function init() {
    createTileElements();
    
    // Set up initial state but don't start yet
    gameState.tiles = Array.from({ length: CONFIG.SIZE * CONFIG.SIZE }, (_, i) => i);
    shuffleTiles();
    updateStats();
    
    // Show full preview automatically
    UI.revealImg.src = CONFIG.IMAGE_URL;
    UI.revealText.textContent = "Hazırsan Başla!";
    UI.revealCloseBtn.textContent = "Oyuna Başla";
    UI.revealModal.classList.add('active', 'preview-active');
    
    UI.solveBtn.addEventListener('click', handleAutoSolve);
    UI.restartBtn.addEventListener('click', resetGame);
    UI.revealCloseBtn.addEventListener('click', closeRevealOrPreview);
    UI.previewBox.addEventListener('click', togglePreview);
    
    UI.imageSelect.addEventListener('change', (e) => {
        CONFIG.IMAGE_URL = e.target.value;
        updateTileImages();
        UI.revealImg.src = CONFIG.IMAGE_URL;
    });
}

function createTileElements() {
    UI.board.innerHTML = '';
    tileElements = [];
    for (let i = 0; i < CONFIG.SIZE * CONFIG.SIZE; i++) {
        const tile = document.createElement('div');
        tile.className = 'tile';
        tile.dataset.tileIndex = i; // This is the fixed content index
        
        if (i === CONFIG.EMPTY_INDEX) {
            tile.classList.add('empty');
        } else {
            const row = Math.floor(i / CONFIG.SIZE);
            const col = i % CONFIG.SIZE;
            tile.style.backgroundImage = `url(${CONFIG.IMAGE_URL})`;
            tile.style.backgroundPosition = `${(col * 100) / (CONFIG.SIZE - 1)}% ${(row * 100) / (CONFIG.SIZE - 1)}%`;
        }
        
        tile.addEventListener('dragover', handleDragOver);
        tile.addEventListener('drop', handleDrop);
        tile.addEventListener('click', () => handleTileClick(i));
        
        UI.board.appendChild(tile);
        tileElements.push(tile);
    }
}

function updateTileImages() {
    tileElements.forEach((tile, i) => {
        if (i !== CONFIG.EMPTY_INDEX) {
            tile.style.backgroundImage = `url(${CONFIG.IMAGE_URL})`;
        }
    });
}

function renderBoard() {
    const emptyPos = gameState.tiles.indexOf(CONFIG.EMPTY_INDEX);
    
    gameState.tiles.forEach((tileIndex, position) => {
        const tile = tileElements[tileIndex];
        const row = Math.floor(position / CONFIG.SIZE);
        const col = position % CONFIG.SIZE;
        
        // Use translate for smooth hardware-accelerated movement
        // Each tile is ~33.33% wide/high. Multiplier + gap adjustment
        const x = col * 100 + (col * 2.5); // Using % based translate
        const y = row * 100 + (row * 2.5);
        
        tile.style.transform = `translate(${x}%, ${y}%)`;
        
        // Update draggability
        tile.setAttribute('draggable', false);
        tile.classList.remove('draggable');
        
        if (!gameState.isSolving && gameState.isGameActive && tileIndex !== CONFIG.EMPTY_INDEX) {
            if (isNeighbor(position, emptyPos)) {
                tile.setAttribute('draggable', true);
                tile.classList.add('draggable');
                // Drag start needs to know which position is being dragged
                tile.ondragstart = (e) => {
                    if (!gameState.isGameActive || gameState.isSolving) {
                        e.preventDefault();
                        return;
                    }
                    e.dataTransfer.setData('text/plain', position);
                };
            }
        }
    });
}

function handleTileClick(tileIndex) {
    if (!gameState.isGameActive || gameState.isSolving) return;
    const position = gameState.tiles.indexOf(tileIndex);
    const emptyPos = gameState.tiles.indexOf(CONFIG.EMPTY_INDEX);
    
    if (isNeighbor(position, emptyPos)) {
        swapTiles(position, emptyPos);
    }
}

function startNewGame() {
    resetGameState();
    shuffleTiles();
    // startTimer() removed, now starts on first move
}

function closeRevealOrPreview() {
    if (UI.revealModal.classList.contains('preview-active')) {
        UI.revealModal.classList.remove('active', 'preview-active');
        
        // Start the game if it wasn't active (initial state)
        if (!gameState.isGameActive && !gameState.isSolving) {
            gameState.isGameActive = true;
            UI.solveBtn.disabled = false;
        }
        
        // Resume timer if it was already started
        if (gameState.timerStarted && gameState.isGameActive && !gameState.isSolving) {
            startTimer();
        }
    } else {
        resetGame();
    }
}

function togglePreview() {
    if (!gameState.isGameActive || gameState.isSolving) return;
    
    // Pause timer and store the elapsed time
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.elapsedAtPause += Date.now() - gameState.startTime;
    }
    
    UI.revealImg.src = CONFIG.IMAGE_URL;
    UI.revealText.textContent = "Tam Resim";
    UI.revealCloseBtn.textContent = "Kapat";
    UI.revealModal.classList.add('active', 'preview-active');
}

function resetGame() {
    UI.winModal.classList.add('hidden');
    UI.revealModal.classList.remove('active');
    UI.revealText.classList.remove('active');
    setTimeout(() => {
        resetGameState();
        gameState.tiles = Array.from({ length: 9 }, (_, i) => i);
        renderBoard();
    }, 800);
}

function resetGameState() {
    gameState.moveCount = 0;
    gameState.isGameActive = false; // Wait for "Oyuna Başla" click
    gameState.isSolving = false;
    gameState.solvedByAI = false;
    gameState.timerStarted = false;
    gameState.elapsedAtPause = 0;
    UI.solveBtn.disabled = true;
    UI.timerLabel.textContent = "00:00";
    updateStats();
}

function swapTiles(idx1, idx2) {
    if (!gameState.timerStarted) {
        startTimer();
        gameState.timerStarted = true;
    }
    [gameState.tiles[idx1], gameState.tiles[idx2]] = [gameState.tiles[idx2], gameState.tiles[idx1]];
    gameState.moveCount++;
    updateStats();
    renderBoard();
    checkWinCondition();
}

function isNeighbor(idx1, idx2) {
    const r1 = Math.floor(idx1 / CONFIG.SIZE);
    const c1 = idx1 % CONFIG.SIZE;
    const r2 = Math.floor(idx2 / CONFIG.SIZE);
    const c2 = idx2 % CONFIG.SIZE;
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

function shuffleTiles() {
    gameState.tiles = Array.from({ length: CONFIG.SIZE * CONFIG.SIZE }, (_, i) => i);
    let currentEmptyPos = CONFIG.EMPTY_INDEX;
    let lastPos = -1;
    
    for (let i = 0; i < CONFIG.SHUFFLE_MOVES; i++) {
        const neighbors = getValidNeighbors(currentEmptyPos);
        let validNeighbors = neighbors.filter(n => n !== lastPos);
        if (validNeighbors.length === 0) validNeighbors = neighbors;
        const nextPos = validNeighbors[Math.floor(Math.random() * validNeighbors.length)];
        [gameState.tiles[currentEmptyPos], gameState.tiles[nextPos]] = [gameState.tiles[nextPos], gameState.tiles[currentEmptyPos]];
        lastPos = currentEmptyPos;
        currentEmptyPos = nextPos;
    }
    
    if (isSolved()) shuffleTiles();
    renderBoard();
}

function getValidNeighbors(pos) {
    const neighbors = [];
    const r = Math.floor(pos / CONFIG.SIZE);
    const c = pos % CONFIG.SIZE;
    if (r > 0) neighbors.push(pos - CONFIG.SIZE);
    if (r < CONFIG.SIZE - 1) neighbors.push(pos + CONFIG.SIZE);
    if (c > 0) neighbors.push(pos - 1);
    if (c < CONFIG.SIZE - 1) neighbors.push(pos + 1);
    return neighbors;
}

function isSolved() {
    return gameState.tiles.every((tile, idx) => tile === idx);
}

function checkWinCondition() {
    if (gameState.isGameActive && isSolved()) {
        gameState.isGameActive = false;
        clearInterval(gameState.timerInterval);
        setTimeout(() => {
            if (gameState.solvedByAI) {
                showImageReveal(false);
            } else {
                showImageReveal(true);
            }
        }, 600);
    }
}

async function handleAutoSolve() {
    if (!gameState.isGameActive || gameState.isSolving) return;
    if (isSolved()) return;
    
    // Pause timer if it's running
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
    }

    gameState.isSolving = true;
    gameState.solvedByAI = true;
    UI.solveBtn.disabled = true;
    const originalBtnText = UI.solveBtn.textContent;
    UI.solveBtn.textContent = 'Çözülüyor...';
    renderBoard(); 

    await new Promise(r => setTimeout(r, 100));
    const solutionPath = findSolution(gameState.tiles);
    
    UI.solveBtn.textContent = originalBtnText;

    if (solutionPath && solutionPath.length > 0) {
        for (let nextState of solutionPath) {
            await new Promise(r => setTimeout(r, 450)); 
            gameState.tiles = nextState;
            // Removed moveCount increment for AI
            renderBoard();
        }
    }

    gameState.isSolving = false;
    checkWinCondition();
}

function findSolution(startTiles) {
    const goalStr = "0,1,2,3,4,5,6,7,8";
    const startStr = startTiles.join(',');
    if (startStr === goalStr) return [];

    let openList = [{ state: startTiles, path: [], g: 0, f: manhattan(startTiles) }];
    let closedList = new Set();
    closedList.add(startStr);

    let iterations = 0;
    while (openList.length > 0 && iterations < 8000) {
        iterations++;
        openList.sort((a, b) => a.f - b.f);
        let current = openList.shift();

        if (current.state.join(',') === goalStr) return current.path;

        const emptyPos = current.state.indexOf(CONFIG.EMPTY_INDEX);
        for (let nextPos of getValidNeighbors(emptyPos)) {
            let nextState = [...current.state];
            [nextState[emptyPos], nextState[nextPos]] = [nextState[nextPos], nextState[emptyPos]];
            const nextStr = nextState.join(',');
            if (!closedList.has(nextStr)) {
                closedList.add(nextStr);
                openList.push({
                    state: nextState,
                    path: [...current.path, nextState],
                    g: current.g + 1,
                    f: current.g + 1 + manhattan(nextState)
                });
            }
        }
    }
    return null;
}

function manhattan(tiles) {
    let dist = 0;
    for (let i = 0; i < tiles.length; i++) {
        const val = tiles[i];
        if (val !== CONFIG.EMPTY_INDEX) {
            const currentR = Math.floor(i / 3), currentC = i % 3;
            const targetR = Math.floor(val / 3), targetC = val % 3;
            dist += Math.abs(currentR - targetR) + Math.abs(currentC - targetC);
        }
    }
    return dist;
}

function updateStats() {
    UI.moveCountLabel.textContent = gameState.moveCount;
}

function startTimer() {
    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    gameState.startTime = Date.now();
    gameState.timerInterval = setInterval(() => {
        const diff = (Date.now() - gameState.startTime) + gameState.elapsedAtPause;
        const minutes = Math.floor(diff / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        UI.timerLabel.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }, 1000);
}

function showImageReveal(isManualWin) {
    UI.revealImg.src = CONFIG.IMAGE_URL;
    UI.revealModal.classList.remove('preview-active');
    UI.revealModal.classList.add('active');
    UI.revealCloseBtn.textContent = "Başa Dön";
    if (isManualWin) {
        UI.revealText.textContent = "Tebrikler, harika iş çıkardın!";
        setTimeout(() => showWinModal(), 2000);
    } else {
        UI.revealText.textContent = "Algoritma çözümü tamamladı.";
    }
}

function showWinModal() {
    UI.finalMoves.textContent = gameState.moveCount;
    UI.finalTime.textContent = UI.timerLabel.textContent;
    UI.winModal.classList.remove('hidden');
}

function handleDragOver(e) { e.preventDefault(); }

function handleDrop(e) {
    e.preventDefault();
    if (!gameState.isGameActive || gameState.isSolving) return;
    const fromPos = parseInt(e.dataTransfer.getData('text/plain'));
    const targetTileIndex = parseInt(e.currentTarget.dataset.tileIndex);
    const toPos = gameState.tiles.indexOf(targetTileIndex);
    const emptyPos = gameState.tiles.indexOf(CONFIG.EMPTY_INDEX);
    if (toPos === emptyPos && isNeighbor(fromPos, emptyPos)) {
        swapTiles(fromPos, emptyPos);
    }
}

init();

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
    isGameActive: false,
    isSolving: false,
    solvedByAI: false
};

const UI = {
    board: document.getElementById('puzzle-board'),
    moveCountLabel: document.getElementById('move-count'),
    timerLabel: document.getElementById('timer'),
    shuffleBtn: document.getElementById('shuffle-btn'),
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
    revealCloseBtn: document.getElementById('reveal-close-btn')
};

// Initialize Game
function init() {
    gameState.tiles = Array.from({ length: CONFIG.SIZE * CONFIG.SIZE }, (_, i) => i);
    renderBoard();
    
    UI.shuffleBtn.addEventListener('click', startNewGame);
    UI.solveBtn.addEventListener('click', handleAutoSolve);
    UI.restartBtn.addEventListener('click', resetGame);
    UI.revealCloseBtn.addEventListener('click', resetGame);
    
    UI.imageSelect.addEventListener('change', (e) => {
        CONFIG.IMAGE_URL = e.target.value;
        renderBoard();
    });
}

function startNewGame() {
    resetGameState();
    shuffleTiles();
    startTimer();
}

function resetGame() {
    UI.winModal.classList.add('hidden');
    UI.revealModal.classList.remove('active');
    UI.revealText.classList.remove('active');
    setTimeout(() => {
        resetGameState();
        renderBoard();
    }, 800);
}

function resetGameState() {
    gameState.moveCount = 0;
    gameState.isGameActive = true;
    gameState.isSolving = false;
    gameState.solvedByAI = false;
    UI.solveBtn.disabled = false;
    UI.shuffleBtn.disabled = false;
    updateStats();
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
            if (!gameState.isSolving && gameState.isGameActive && isNeighbor(position, gameState.tiles.indexOf(CONFIG.EMPTY_INDEX))) {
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
    if (!gameState.isGameActive || gameState.isSolving) return;
    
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
        
        // Add a slight delay so the user sees the final move before reveal
        setTimeout(() => {
            if (gameState.solvedByAI) {
                showImageReveal(false);
            } else {
                showImageReveal(true);
            }
        }, 600);
    }
}

// Auto-Solve Feature (A* Algorithm)
async function handleAutoSolve() {
    if (!gameState.isGameActive || gameState.isSolving) return;
    if (isSolved()) return;
    
    gameState.isSolving = true;
    gameState.solvedByAI = true;
    UI.solveBtn.disabled = true;
    UI.shuffleBtn.disabled = true;
    const originalBtnText = UI.solveBtn.textContent;
    UI.solveBtn.textContent = 'Çözülüyor...';
    renderBoard(); 

    await new Promise(r => setTimeout(r, 100));
    const solutionPath = findSolution(gameState.tiles);
    
    UI.solveBtn.textContent = originalBtnText;

    if (solutionPath && solutionPath.length > 0) {
        for (let nextState of solutionPath) {
            await new Promise(r => setTimeout(r, 200));
            gameState.tiles = nextState;
            gameState.moveCount++;
            updateStats();
            renderBoard();
        }
    }

    gameState.isSolving = false;
    checkWinCondition();
}

function findSolution(startTiles) {
    const goalStr = Array.from({ length: 9 }, (_, i) => i).join(',');
    const startStr = startTiles.join(',');
    
    if (startStr === goalStr) return [];

    let openList = [{ state: startTiles, path: [], g: 0, f: manhattan(startTiles) }];
    let closedList = new Set();
    closedList.add(startStr);

    let iterations = 0;
    while (openList.length > 0 && iterations < 10000) {
        iterations++;
        openList.sort((a, b) => a.f - b.f);
        let current = openList.shift();

        if (current.state.join(',') === goalStr) {
            return current.path;
        }

        const emptyPos = current.state.indexOf(CONFIG.EMPTY_INDEX);
        const neighbors = getValidNeighbors(emptyPos);

        for (let nextPos of neighbors) {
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

function showImageReveal(isManualWin) {
    UI.revealImg.src = CONFIG.IMAGE_URL;
    UI.revealModal.classList.add('active');
    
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

// Drag & Drop Handlers
function handleDragStart(e) {
    if (!gameState.isGameActive || gameState.isSolving) {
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
    if (!gameState.isGameActive || gameState.isSolving) return;
    
    const fromPos = parseInt(e.dataTransfer.getData('text/plain'));
    const toPos = parseInt(e.currentTarget.dataset.index);
    const emptyPos = gameState.tiles.indexOf(CONFIG.EMPTY_INDEX);
    
    if (toPos === emptyPos && isNeighbor(fromPos, emptyPos)) {
        swapTiles(fromPos, emptyPos);
    }
}

init();

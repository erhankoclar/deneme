const CONFIG = {
    EMPTY_INDEX: -1, // Will be set per level
    SHUFFLE_MOVES: 100,
};

const LEVELS = [
    { name: "1-1", size: 3, image: "assets/images/l1-1.png" },
    { name: "1-2", size: 3, image: "assets/images/l1-2.png" },
    { name: "2-1", size: 4, image: "assets/images/l2-1.png" },
    { name: "2-2", size: 4, image: "assets/images/l2-2.png" },
    { name: "3-1", size: 5, image: "assets/images/l3-1.png" },
    { name: "3-2", size: 5, image: "assets/images/l3-2.png" }
];

let gameState = {
    levelIndex: 0,
    tiles: [],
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
    levelLabel: document.getElementById('level-indicator'),
    solveBtn: document.getElementById('solve-btn'),
    winModal: document.getElementById('win-modal'),
    finalMoves: document.getElementById('final-moves'),
    finalTime: document.getElementById('final-time'),
    restartBtn: document.getElementById('restart-btn'),
    nextLevelBtns: document.querySelectorAll('.next-level-btn'),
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

function init() {
    loadLevel(0);
    
    UI.solveBtn.addEventListener('click', handleAutoSolve);
    UI.restartBtn.addEventListener('click', () => loadLevel(gameState.levelIndex));
    UI.nextLevelBtns.forEach(btn => btn.addEventListener('click', nextLevel));
    UI.revealCloseBtn.addEventListener('click', closeRevealOrPreview);
    UI.previewBox.addEventListener('click', togglePreview);
}

function loadLevel(index) {
    if (index >= LEVELS.length) {
        showFinalVictory();
        return;
    }
    
    gameState.levelIndex = index;
    const level = LEVELS[index];
    const size = level.size;
    
    // Set dynamic CSS variables
    const gap = 8;
    const tileSize = `calc(${100 / size}% - ${((size - 1) * gap) / size}px)`;
    UI.board.style.setProperty('--tile-size', tileSize);
    UI.board.style.setProperty('--bg-size', `${size * 100}% ${size * 100}%`);
    
    UI.levelLabel.textContent = `Seviye ${level.name}`;
    UI.previewImg.src = level.image;
    
    createTileElements(size, level.image);
    resetGameState(size);
    shuffleTiles(size);
    renderBoard(size);
    
    // Show start preview
    showInitialPreview(level.image);
}

function showInitialPreview(imageUrl) {
    UI.revealImg.src = imageUrl;
    UI.revealText.textContent = "Hazırsan Başla!";
    UI.revealCloseBtn.textContent = "Oyuna Başla";
    
    // Hide Next Level button during start preview
    UI.nextLevelBtns.forEach(btn => btn.style.display = 'none');
    
    UI.revealModal.classList.add('active', 'preview-active');
}

function nextLevel() {
    UI.winModal.classList.add('hidden');
    UI.revealModal.classList.remove('active', 'preview-active');
    
    // Clear any automatic timers
    if (gameState.nextLevelTimeout) clearTimeout(gameState.nextLevelTimeout);
    
    loadLevel(gameState.levelIndex + 1);
}

function createTileElements(size, imageUrl) {
    UI.board.innerHTML = '';
    tileElements = [];
    const total = size * size;
    const emptyIdx = total - 1;
    
    for (let i = 0; i < total; i++) {
        const tile = document.createElement('div');
        tile.className = 'tile';
        tile.dataset.tileIndex = i;
        
        if (i === emptyIdx) {
            tile.classList.add('empty');
        } else {
            const row = Math.floor(i / size);
            const col = i % size;
            tile.style.backgroundImage = `url(${imageUrl})`;
            tile.style.backgroundPosition = `${(col * 100) / (size - 1)}% ${(row * 100) / (size - 1)}%`;
        }
        
        tile.addEventListener('dragover', handleDragOver);
        tile.addEventListener('drop', (e) => handleDrop(e, size));
        tile.addEventListener('click', () => handleTileClick(i, size));
        
        UI.board.appendChild(tile);
        tileElements.push(tile);
    }
}

function renderBoard(size) {
    const emptyPos = gameState.tiles.indexOf(size * size - 1);
    const gap = 8;
    
    gameState.tiles.forEach((tileIndex, position) => {
        const tile = tileElements[tileIndex];
        const row = Math.floor(position / size);
        const col = position % size;
        
        // Precise positioning using calc: (percentage of parent) + (gap adjustments)
        const xPercent = (col * 100) / size;
        const yPercent = (row * 100) / size;
        
        // Offset for gaps: each column adds its share of gaps
        const xOffset = col * gap;
        const yOffset = row * gap;
        
        // We use left/top instead of translate for easier calc() or 
        // transform: translate(calc(...)) for hardware acceleration
        tile.style.transform = `translate(calc(${col * 100}% + ${col * gap}px), calc(${row * 100}% + ${row * gap}px))`;
        
        tile.setAttribute('draggable', false);
        tile.classList.remove('draggable');
        
        if (!gameState.isSolving && gameState.isGameActive && tileIndex !== (size * size - 1)) {
            if (isNeighbor(position, emptyPos, size)) {
                tile.setAttribute('draggable', true);
                tile.classList.add('draggable');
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

function handleTileClick(tileIndex, size) {
    if (!gameState.isGameActive || gameState.isSolving) return;
    const position = gameState.tiles.indexOf(tileIndex);
    const emptyPos = gameState.tiles.indexOf(size * size - 1);
    
    if (isNeighbor(position, emptyPos, size)) {
        swapTiles(position, emptyPos, size);
    }
}

function swapTiles(idx1, idx2, size) {
    if (!gameState.timerStarted) {
        startTimer();
        gameState.timerStarted = true;
    }
    [gameState.tiles[idx1], gameState.tiles[idx2]] = [gameState.tiles[idx2], gameState.tiles[idx1]];
    gameState.moveCount++;
    updateStats();
    renderBoard(size);
    checkWinCondition(size);
}

function isNeighbor(idx1, idx2, size) {
    const r1 = Math.floor(idx1 / size), c1 = idx1 % size;
    const r2 = Math.floor(idx2 / size), c2 = idx2 % size;
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

function shuffleTiles(size) {
    const total = size * size;
    gameState.tiles = Array.from({ length: total }, (_, i) => i);
    let currentEmptyPos = total - 1;
    let lastPos = -1;
    
    // Depth dependent shuffle to ensure solvability in web environment
    const depth = size === 3 ? 80 : size === 4 ? 50 : 40;
    
    for (let i = 0; i < depth; i++) {
        const neighbors = getValidNeighbors(currentEmptyPos, size);
        let validNeighbors = neighbors.filter(n => n !== lastPos);
        if (validNeighbors.length === 0) validNeighbors = neighbors;
        const nextPos = validNeighbors[Math.floor(Math.random() * validNeighbors.length)];
        [gameState.tiles[currentEmptyPos], gameState.tiles[nextPos]] = [gameState.tiles[nextPos], gameState.tiles[currentEmptyPos]];
        lastPos = currentEmptyPos;
        currentEmptyPos = nextPos;
    }
    
    if (isSolved()) shuffleTiles(size);
}

function getValidNeighbors(pos, size) {
    const neighbors = [];
    const r = Math.floor(pos / size), c = pos % size;
    if (r > 0) neighbors.push(pos - size);
    if (r < size - 1) neighbors.push(pos + size);
    if (c > 0) neighbors.push(pos - 1);
    if (c < size - 1) neighbors.push(pos + 1);
    return neighbors;
}

function isSolved() {
    return gameState.tiles.every((tile, idx) => tile === idx);
}

function checkWinCondition(size) {
    if (gameState.isGameActive && isSolved()) {
        gameState.isGameActive = false;
        clearInterval(gameState.timerInterval);
        setTimeout(() => {
            showImageReveal(size, !gameState.solvedByAI);
        }, 600);
    }
}

// Binary Heap for efficient A* priority queue
class MinHeap {
    constructor() {
        this.heap = [];
    }
    push(node) {
        this.heap.push(node);
        this.bubbleUp();
    }
    pop() {
        if (this.size() === 0) return null;
        if (this.size() === 1) return this.heap.pop();
        const top = this.heap[0];
        this.heap[0] = this.heap.pop();
        this.bubbleDown();
        return top;
    }
    size() { return this.heap.length; }
    bubbleUp() {
        let index = this.heap.length - 1;
        while (index > 0) {
            let parentIndex = (index - 1) >> 1;
            if (this.heap[index].f >= this.heap[parentIndex].f) break;
            [this.heap[index], this.heap[parentIndex]] = [this.heap[parentIndex], this.heap[index]];
            index = parentIndex;
        }
    }
    bubbleDown() {
        let index = 0;
        const length = this.heap.length;
        while (true) {
            let left = (index << 1) + 1;
            let right = (index << 1) + 2;
            let swap = null;
            if (left < length) {
                if (this.heap[left].f < this.heap[index].f) swap = left;
            }
            if (right < length) {
                if ((swap === null && this.heap[right].f < this.heap[index].f) ||
                    (swap !== null && this.heap[right].f < this.heap[left].f)) swap = right;
            }
            if (swap === null) break;
            [this.heap[index], this.heap[swap]] = [this.heap[swap], this.heap[index]];
            index = swap;
        }
    }
}

async function handleAutoSolve() {
    const level = LEVELS[gameState.levelIndex];
    const size = level.size;
    if (!gameState.isGameActive || gameState.isSolving || isSolved()) return;
    
    if (gameState.timerInterval) clearInterval(gameState.timerInterval);

    gameState.isSolving = true;
    gameState.solvedByAI = true;
    UI.solveBtn.disabled = true;
    const originalBtnText = UI.solveBtn.textContent;
    UI.solveBtn.textContent = 'Çözülüyor...';

    await new Promise(r => setTimeout(r, 100));
    const solutionPath = findSolution(gameState.tiles, size);
    UI.solveBtn.textContent = originalBtnText;

    if (solutionPath) {
        for (let nextState of solutionPath) {
            await new Promise(r => setTimeout(r, size > 3 ? 300 : 450));
            gameState.tiles = nextState;
            renderBoard(size);
        }
    }

    gameState.isSolving = false;
    checkWinCondition(size);
}

function findSolution(startTiles, size) {
    const goalStr = Array.from({ length: size * size }, (_, i) => i).join(',');
    const startStr = startTiles.join(',');
    if (startStr === goalStr) return [];

    const openList = new MinHeap();
    openList.push({ state: startTiles, path: [], g: 0, f: manhattan(startTiles, size) });
    const closedList = new Map();
    closedList.set(startStr, 0);

    let iterations = 0;
    const maxIterations = size === 3 ? 20000 : size === 4 ? 300000 : 400000;
    
    while (openList.size() > 0 && iterations < maxIterations) {
        iterations++;
        const current = openList.pop();
        const currentStr = current.state.join(',');

        if (currentStr === goalStr) return current.path;

        const emptyPos = current.state.indexOf(size * size - 1);
        for (let nextPos of getValidNeighbors(emptyPos, size)) {
            const nextState = [...current.state];
            [nextState[emptyPos], nextState[nextPos]] = [nextState[nextPos], nextState[emptyPos]];
            const nextStr = nextState.join(',');
            const g = current.g + 1;
            
            if (!closedList.has(nextStr) || g < closedList.get(nextStr)) {
                closedList.set(nextStr, g);
                const h = manhattan(nextState, size);
                openList.push({
                    state: nextState,
                    path: [...current.path, nextState],
                    g: g,
                    f: g + h
                });
            }
        }
    }
    return null;
}

function manhattan(tiles, size) {
    let dist = 0;
    const total = size * size;
    const emptyVal = total - 1;

    for (let i = 0; i < total; i++) {
        const val = tiles[i];
        if (val !== emptyVal) {
            const currentR = Math.floor(i / size), currentC = i % size;
            const targetR = Math.floor(val / size), targetC = val % size;
            dist += Math.abs(currentR - targetR) + Math.abs(currentC - targetC);
        }
    }

    // Linear Conflict (Rows)
    let conflicts = 0;
    for (let r = 0; r < size; r++) {
        for (let c1 = 0; c1 < size; c1++) {
            const i1 = r * size + c1;
            const v1 = tiles[i1];
            if (v1 === emptyVal || Math.floor(v1 / size) !== r) continue;
            
            for (let c2 = c1 + 1; c2 < size; c2++) {
                const i2 = r * size + c2;
                const v2 = tiles[i2];
                if (v2 === emptyVal || Math.floor(v2 / size) !== r) continue;
                
                if (v1 > v2) conflicts++;
            }
        }
    }

    // Linear Conflict (Columns)
    for (let c = 0; c < size; c++) {
        for (let r1 = 0; r1 < size; r1++) {
            const i1 = r1 * size + c;
            const v1 = tiles[i1];
            if (v1 === emptyVal || (v1 % size) !== c) continue;
            
            for (let r2 = r1 + 1; r2 < size; r2++) {
                const i2 = r2 * size + c;
                const v2 = tiles[i2];
                if (v2 === emptyVal || (v2 % size) !== c) continue;
                
                if (v1 > v2) conflicts++;
            }
        }
    }

    return dist + (2 * conflicts);
}

function closeRevealOrPreview() {
    if (UI.revealModal.classList.contains('preview-active')) {
        UI.revealModal.classList.remove('active', 'preview-active');
        if (!gameState.isGameActive && !gameState.isSolving) {
            gameState.isGameActive = true;
            UI.solveBtn.disabled = false;
        }
        if (gameState.timerStarted && gameState.isGameActive && !gameState.isSolving) startTimer();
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
    
    UI.revealImg.src = LEVELS[gameState.levelIndex].image;
    UI.revealText.textContent = "Tam Resim";
    UI.revealCloseBtn.textContent = "Kapat";
    
    // Hide Next Level button during preview
    UI.nextLevelBtns.forEach(btn => btn.style.display = 'none');
    
    UI.revealModal.classList.add('active', 'preview-active');
}

function resetGame() {
    UI.winModal.classList.add('hidden');
    UI.revealModal.classList.remove('active', 'preview-active');
    
    // Clear any automatic progression timer if user manually resets
    if (gameState.nextLevelTimeout) clearTimeout(gameState.nextLevelTimeout);
    
    loadLevel(gameState.levelIndex);
}

function resetGameState(size) {
    gameState.moveCount = 0;
    gameState.isGameActive = false;
    gameState.isSolving = false;
    gameState.solvedByAI = false;
    gameState.timerStarted = false;
    gameState.elapsedAtPause = 0;
    UI.solveBtn.disabled = true;
    UI.timerLabel.textContent = "00:00";
    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    updateStats();
}

function showFinalVictory() {
    UI.revealImg.src = LEVELS[LEVELS.length - 1].image;
    UI.revealText.textContent = "EFSANEVİ! TÜM BÖLÜMLERİ BİTİRDİN! 🎉";
    UI.revealCloseBtn.textContent = "En Baştan Başla";
    UI.nextLevelBtns.forEach(btn => btn.style.display = 'none');
    UI.revealModal.classList.add('active');
    
    // Set level index to 0 for next load
    gameState.levelIndex = 0; 
}

function updateStats() {
    UI.moveCountLabel.textContent = gameState.moveCount;
}

function startTimer() {
    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    gameState.startTime = Date.now();
    gameState.timerInterval = setInterval(() => {
        const diff = (Date.now() - gameState.startTime) + gameState.elapsedAtPause;
        const mins = Math.floor(diff / 60000);
        const secs = Math.floor((diff % 60000) / 1000);
        UI.timerLabel.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }, 1000);
}

function showImageReveal(size, isManualWin) {
    UI.revealImg.src = LEVELS[gameState.levelIndex].image;
    UI.revealModal.classList.remove('preview-active');
    UI.revealModal.classList.add('active');
    UI.revealCloseBtn.textContent = "Yeniden Dene";
    
    // Automatic progression - user doesn't decide
    const isLastLevel = (gameState.levelIndex === LEVELS.length - 1);
    
    if (!isLastLevel) {
        UI.revealText.textContent = isManualWin ? "Tebrikler! Sonraki bölüme geçiliyor..." : "Çözüm Tamam! Sonraki bölüme geçiliyor...";
        gameState.nextLevelTimeout = setTimeout(() => nextLevel(), 4000);
    } else {
        if (isManualWin) {
            UI.revealText.textContent = "Tebrikler, harika iş çıkardın!";
            setTimeout(() => showWinModal(), 2000);
        } else {
            UI.revealText.textContent = "Algoritma çözümü tamamladı.";
        }
    }
}

function showWinModal() {
    UI.finalMoves.textContent = gameState.moveCount;
    UI.finalTime.textContent = UI.timerLabel.textContent;
    
    // Hide Next Level button in stats modal if it's the last level
    const isLastLevel = (gameState.levelIndex === LEVELS.length - 1);
    UI.nextLevelBtns.forEach(btn => {
        btn.style.display = isLastLevel ? 'none' : 'block';
    });

    UI.winModal.classList.remove('hidden');
}

function handleDragOver(e) { e.preventDefault(); }

function handleDrop(e, size) {
    e.preventDefault();
    if (!gameState.isGameActive || gameState.isSolving) return;
    const fromPos = parseInt(e.dataTransfer.getData('text/plain'));
    const targetTileIndex = parseInt(e.currentTarget.dataset.tileIndex);
    const toPos = gameState.tiles.indexOf(targetTileIndex);
    const emptyPos = gameState.tiles.indexOf(size * size - 1);
    if (toPos === emptyPos && isNeighbor(fromPos, emptyPos, size)) {
        swapTiles(fromPos, emptyPos, size);
    }
}

init();

// Sistema de Reserva de Poltronas de Cinema - Múltiplas Salas com Seleção Múltipla
// Estado da aplicação
let currentUser = null;
let selectedSeats = [];
let currentRoom = null;

// Configuração das salas
const ROOMS = [
    {
        id: 1,
        name: 'Vingadores: Ultimato',
        type: 'IMAX 3D',
        rows: 8,
        cols: 12,
        time: '19:30',
        duration: '182 min',
        genre: 'Ação/Aventura',
        rating: '12 anos',
        price: 'R$ 45,00'
    },
    {
        id: 2,
        name: 'Avatar: O Caminho da Água',
        type: '4DX',
        rows: 10,
        cols: 10,
        time: '20:00',
        duration: '192 min',
        genre: 'Ficção Científica',
        rating: '12 anos',
        price: 'R$ 55,00'
    },
    {
        id: 3,
        name: 'John Wick 4: Baba Yaga',
        type: 'Standard',
        rows: 8,
        cols: 10,
        time: '18:00',
        duration: '169 min',
        genre: 'Ação',
        rating: '16 anos',
        price: 'R$ 35,00'
    },
    {
        id: 4,
        name: 'Oppenheimer',
        type: '70mm IMAX',
        rows: 10,
        cols: 12,
        time: '21:00',
        duration: '180 min',
        genre: 'Drama/História',
        rating: '14 anos',
        price: 'R$ 50,00'
    },
    {
        id: 5,
        name: 'Barbie',
        type: 'Standard',
        rows: 8,
        cols: 8,
        time: '15:30',
        duration: '114 min',
        genre: 'Comédia/Aventura',
        rating: 'Livre',
        price: 'R$ 30,00'
    },
    {
        id: 6,
        name: 'Duna: Parte Dois',
        type: 'IMAX',
        rows: 10,
        cols: 12,
        time: '22:00',
        duration: '166 min',
        genre: 'Ficção Científica',
        rating: '12 anos',
        price: 'R$ 48,00'
    }
];

// Estado do jogo da velha
let gameBoard = ['', '', '', '', '', '', '', '', ''];
let currentPlayer = 'X';
let gameActive = false;

// Inicialização
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    initializeAllRooms();
    setupEventListeners();
    checkAutoLogin();
}

// Inicializar todas as salas
function initializeAllRooms() {
    ROOMS.forEach(room => {
        const storageKey = `seats_room_${room.id}`;
        if (!localStorage.getItem(storageKey)) {
            initializeRoomSeats(room);
        }
    });
}

function initializeRoomSeats(room) {
    const seats = [];
    for (let row = 1; row <= room.rows; row++) {
        for (let col = 1; col <= room.cols; col++) {
            seats.push({
                id: `${String.fromCharCode(64 + row)}${col}`,
                row: row,
                col: col,
                status: 'available',
                user: null
            });
        }
    }
    localStorage.setItem(`seats_room_${room.id}`, JSON.stringify(seats));
}

// Configurar Event Listeners
function setupEventListeners() {
    // Login
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    // Logout
    const logoutBtn = document.getElementById('logout-btn');
    const logoutBtnRooms = document.getElementById('logout-btn-rooms');
    if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
    if (logoutBtnRooms) logoutBtnRooms.addEventListener('click', handleLogout);

    // Back button
    const backBtn = document.getElementById('back-to-rooms');
    if (backBtn) {
        backBtn.addEventListener('click', showRoomsScreen);
    }

    // Confirm selection
    const confirmSelectionBtn = document.getElementById('btn-confirm-selection');
    if (confirmSelectionBtn) {
        confirmSelectionBtn.addEventListener('click', openConfirmationModal);
    }

    // Modal
    const closeModal = document.getElementById('close-modal');
    const btnCancel = document.getElementById('btn-cancel');
    const btnBuy = document.getElementById('btn-buy');

    if (closeModal) closeModal.addEventListener('click', handleCancel);
    if (btnCancel) btnCancel.addEventListener('click', handleCancel);
    if (btnBuy) btnBuy.addEventListener('click', startGame);

    // Modal clicando fora
    const modal = document.getElementById('confirmation-modal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                handleCancel();
            }
        });
    }

    // Jogo da velha
    const resetGameBtn = document.getElementById('btn-reset-game');
    if (resetGameBtn) {
        resetGameBtn.addEventListener('click', resetGame);
    }

    // Link de registro
    const registerLink = document.getElementById('register-link');
    if (registerLink) {
        registerLink.addEventListener('click', function(e) {
            e.preventDefault();
            alert('Funcionalidade de cadastro será implementada em breve!');
        });
    }
}

function checkAutoLogin() {
    const savedUser = sessionStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = savedUser;
        showRoomsScreen();
    }
}

// Handle Login
function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    if (username && password) {
        currentUser = username;
        sessionStorage.setItem('currentUser', username);
        showRoomsScreen();
    } else {
        alert('Por favor, preencha todos os campos!');
    }
}

// Handle Logout
function handleLogout() {
    if (confirm('Deseja realmente sair?')) {
        currentUser = null;
        currentRoom = null;
        selectedSeats = [];
        sessionStorage.removeItem('currentUser');
        showLoginScreen();
    }
}

// Mostrar tela de login
function showLoginScreen() {
    document.getElementById('login-screen').classList.add('active');
    document.getElementById('rooms-screen').classList.remove('active');
    document.getElementById('cinema-screen').classList.remove('active');
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
}

// Mostrar tela de seleção de salas
function showRoomsScreen() {
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('rooms-screen').classList.add('active');
    document.getElementById('cinema-screen').classList.remove('active');
    
    document.getElementById('current-user-rooms').textContent = currentUser;
    renderRooms();
}

// Renderizar salas
function renderRooms() {
    const roomsGrid = document.getElementById('rooms-grid');
    roomsGrid.innerHTML = '';

    ROOMS.forEach(room => {
        const roomCard = document.createElement('div');
        roomCard.classList.add('room-card');
        roomCard.addEventListener('click', () => selectRoom(room.id));

        const seats = JSON.parse(localStorage.getItem(`seats_room_${room.id}`));
        const totalSeats = seats.length;
        const occupiedSeats = seats.filter(s => s.status === 'occupied').length;
        const availableSeats = totalSeats - occupiedSeats;
        const occupancyPercent = (occupiedSeats / totalSeats) * 100;

        roomCard.innerHTML = `
            <div class="room-card-header">
                <div class="room-number">Sala ${room.id}</div>
                <div class="room-type">${room.type}</div>
            </div>
            <div class="room-movie">${room.name}</div>
            <div class="room-details">
                <div class="room-detail-item">
                    <strong>🕐 Horário:</strong>
                    <span>${room.time}</span>
                </div>
                <div class="room-detail-item">
                    <strong>⏱️ Duração:</strong>
                    <span>${room.duration}</span>
                </div>
                <div class="room-detail-item">
                    <strong>🎭 Gênero:</strong>
                    <span>${room.genre}</span>
                </div>
                <div class="room-detail-item">
                    <strong>🔞 Classificação:</strong>
                    <span>${room.rating}</span>
                </div>
                <div class="room-detail-item">
                    <strong>💰 Preço:</strong>
                    <span>${room.price}</span>
                </div>
            </div>
            <div class="room-occupancy">
                <span class="occupancy-text">${availableSeats}/${totalSeats}</span>
                <div class="occupancy-bar">
                    <div class="occupancy-fill" style="width: ${occupancyPercent}%"></div>
                </div>
                <span class="occupancy-text">${occupancyPercent.toFixed(0)}%</span>
            </div>
        `;

        roomsGrid.appendChild(roomCard);
    });
}

// Selecionar sala
function selectRoom(roomId) {
    currentRoom = ROOMS.find(r => r.id === roomId);
    selectedSeats = [];
    if (currentRoom) {
        showCinemaScreen();
    }
}

// Mostrar tela de cinema
function showCinemaScreen() {
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('rooms-screen').classList.remove('active');
    document.getElementById('cinema-screen').classList.add('active');
    
    document.getElementById('current-user').textContent = currentUser;
    document.getElementById('room-title').textContent = `🎬 Sala ${currentRoom.id}`;
    
    renderRoomInfo();
    renderSeats();
    updateSelectionInfo();
}

// Renderizar informações da sala
function renderRoomInfo() {
    const infoCard = document.getElementById('room-info-card');
    
    const seats = JSON.parse(localStorage.getItem(`seats_room_${currentRoom.id}`));
    const totalSeats = seats.length;
    const occupiedSeats = seats.filter(s => s.status === 'occupied').length;
    const availableSeats = totalSeats - occupiedSeats;

    infoCard.innerHTML = `
        <div class="info-item">
            <div class="info-label">Filme</div>
            <div class="info-value">${currentRoom.name}</div>
        </div>
        <div class="info-item">
            <div class="info-label">Tipo</div>
            <div class="info-value">${currentRoom.type}</div>
        </div>
        <div class="info-item">
            <div class="info-label">Horário</div>
            <div class="info-value">${currentRoom.time}</div>
        </div>
        <div class="info-item">
            <div class="info-label">Duração</div>
            <div class="info-value">${currentRoom.duration}</div>
        </div>
        <div class="info-item">
            <div class="info-label">Gênero</div>
            <div class="info-value">${currentRoom.genre}</div>
        </div>
        <div class="info-item">
            <div class="info-label">Preço</div>
            <div class="info-value">${currentRoom.price}</div>
        </div>
        <div class="info-item">
            <div class="info-label">Disponíveis</div>
            <div class="info-value">${availableSeats}/${totalSeats}</div>
        </div>
    `;
}

// Renderizar poltronas
function renderSeats() {
    const seatsContainer = document.getElementById('seats-container');
    seatsContainer.innerHTML = '';

    seatsContainer.className = 'seats-container';
    seatsContainer.classList.add(`cols-${currentRoom.cols}`);

    const seats = JSON.parse(localStorage.getItem(`seats_room_${currentRoom.id}`));

    seats.forEach(seat => {
        const seatElement = document.createElement('div');
        seatElement.classList.add('seat');
        seatElement.dataset.seatId = seat.id;
        seatElement.dataset.row = seat.row;
        seatElement.dataset.col = seat.col;

        if (seat.status === 'occupied') {
            seatElement.classList.add('occupied');
        } else {
            seatElement.classList.add('available');
        }

        const label = document.createElement('div');
        label.classList.add('seat-label');
        label.textContent = seat.id;
        seatElement.appendChild(label);

        if (seat.status === 'available') {
            seatElement.addEventListener('click', () => toggleSeatSelection(seat));
        }

        seatsContainer.appendChild(seatElement);
    });
}

// Toggle seleção de poltrona
function toggleSeatSelection(seat) {
    const index = selectedSeats.findIndex(s => s.id === seat.id);
    
    if (index > -1) {
        // Remover da seleção
        selectedSeats.splice(index, 1);
        updateSeatVisual(seat.id, 'available');
    } else {
        // Adicionar à seleção
        selectedSeats.push(seat);
        updateSeatVisual(seat.id, 'selected');
    }
    
    updateSelectionInfo();
}

// Atualizar informações de seleção
function updateSelectionInfo() {
    const selectedCount = document.getElementById('selected-count');
    const confirmBtn = document.getElementById('btn-confirm-selection');
    
    selectedCount.textContent = selectedSeats.length;
    
    if (selectedSeats.length > 0) {
        confirmBtn.disabled = false;
    } else {
        confirmBtn.disabled = true;
    }
}

// Abrir modal de confirmação
function openConfirmationModal() {
    if (selectedSeats.length === 0) return;
    
    const modal = document.getElementById('confirmation-modal');
    const seatsList = document.getElementById('selected-seats-list');
    const totalSeatsSpan = document.getElementById('total-seats');
    
    seatsList.innerHTML = '';
    
    selectedSeats.forEach(seat => {
        const seatItem = document.createElement('div');
        seatItem.classList.add('selected-seat-item');
        seatItem.innerHTML = `
            <button class="remove-seat" data-seat-id="${seat.id}">×</button>
            <div class="seat-icon">🪑</div>
            <div class="seat-id">${seat.id}</div>
            <div class="seat-location">Fileira ${String.fromCharCode(64 + seat.row)} - Col ${seat.col}</div>
        `;
        
        const removeBtn = seatItem.querySelector('.remove-seat');
        removeBtn.addEventListener('click', () => {
            toggleSeatSelection(seat);
            if (selectedSeats.length === 0) {
                closeConfirmationModal();
            } else {
                openConfirmationModal();
            }
        });
        
        seatsList.appendChild(seatItem);
    });
    
    totalSeatsSpan.textContent = selectedSeats.length;
    modal.classList.add('active');
}

// Handle Cancel
function handleCancel() {
    closeConfirmationModal();
    showCancelEffect();
}

// Mostrar efeito de cancelamento
function showCancelEffect() {
    const overlay = document.getElementById('cancel-overlay');
    overlay.classList.add('active');

    setTimeout(() => {
        overlay.classList.remove('active');
    }, 2000);
}

// Fechar modal de confirmação
function closeConfirmationModal() {
    const modal = document.getElementById('confirmation-modal');
    modal.classList.remove('active');
}

// Atualizar visual da poltrona
function updateSeatVisual(seatId, status) {
    const seatElement = document.querySelector(`[data-seat-id="${seatId}"]`);
    if (seatElement) {
        seatElement.classList.remove('available', 'occupied', 'selected');
        seatElement.classList.add(status);
    }
}

// Iniciar jogo da velha
function startGame() {
    closeConfirmationModal();
    
    const gameModal = document.getElementById('game-modal');
    gameModal.classList.add('active');
    
    resetGame();
}

// Resetar jogo
function resetGame() {
    gameBoard = ['', '', '', '', '', '', '', '', ''];
    currentPlayer = 'X';
    gameActive = true;
    
    const cells = document.querySelectorAll('.game-cell');
    cells.forEach((cell, index) => {
        cell.textContent = '';
        cell.classList.remove('taken', 'x', 'o', 'winner');
        cell.onclick = () => handleCellClick(index);
    });
    
    document.getElementById('game-status').textContent = 'Sua vez! (X)';
}

// Handle clique na célula
function handleCellClick(index) {
    if (!gameActive || gameBoard[index] !== '') return;
    
    // Jogada do jogador
    gameBoard[index] = currentPlayer;
    const cell = document.querySelector(`.game-cell[data-index="${index}"]`);
    cell.textContent = currentPlayer;
    cell.classList.add('taken', currentPlayer.toLowerCase());
    
    if (checkWinner()) {
        gameActive = false;
        document.getElementById('game-status').textContent = 'Você venceu! 🎉';
        highlightWinner();
        
        setTimeout(() => {
            completeGameWin();
        }, 1500);
        return;
    }
    
    if (gameBoard.every(cell => cell !== '')) {
        gameActive = false;
        document.getElementById('game-status').textContent = 'Empate! Tente novamente.';
        return;
    }
    
    // Jogada do computador
    currentPlayer = 'O';
    document.getElementById('game-status').textContent = 'Vez do computador (O)...';
    
    setTimeout(() => {
        makeComputerMove();
    }, 500);
}

// Jogada do computador (aleatória simples)
function makeComputerMove() {
    if (!gameActive) return;
    
    const availableCells = gameBoard.map((val, idx) => val === '' ? idx : null).filter(val => val !== null);
    
    if (availableCells.length === 0) return;
    
    const randomIndex = availableCells[Math.floor(Math.random() * availableCells.length)];
    gameBoard[randomIndex] = 'O';
    
    const cell = document.querySelector(`.game-cell[data-index="${randomIndex}"]`);
    cell.textContent = 'O';
    cell.classList.add('taken', 'o');
    
    if (checkWinner()) {
        gameActive = false;
        document.getElementById('game-status').textContent = 'Computador venceu! Tente novamente.';
        highlightWinner();
        return;
    }
    
    if (gameBoard.every(cell => cell !== '')) {
        gameActive = false;
        document.getElementById('game-status').textContent = 'Empate! Tente novamente.';
        return;
    }
    
    currentPlayer = 'X';
    document.getElementById('game-status').textContent = 'Sua vez! (X)';
}

// Verificar vencedor
function checkWinner() {
    const winPatterns = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Linhas
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Colunas
        [0, 4, 8], [2, 4, 6] // Diagonais
    ];
    
    for (let pattern of winPatterns) {
        const [a, b, c] = pattern;
        if (gameBoard[a] && gameBoard[a] === gameBoard[b] && gameBoard[a] === gameBoard[c]) {
            window.winningPattern = pattern;
            return true;
        }
    }
    
    return false;
}

// Destacar células vencedoras
function highlightWinner() {
    if (window.winningPattern) {
        window.winningPattern.forEach(index => {
            const cell = document.querySelector(`.game-cell[data-index="${index}"]`);
            cell.classList.add('winner');
        });
    }
}

// Completar compra após vencer o jogo
function completeGameWin() {
    const gameModal = document.getElementById('game-modal');
    gameModal.classList.remove('active');
    
    // Mostrar mensagem de aprovação
    showApprovalMessage();
    
    // Após aprovação, processar compra
    setTimeout(() => {
        handlePurchase();
    }, 3000);
}

// Mostrar mensagem de aprovação
function showApprovalMessage() {
    const approvalOverlay = document.getElementById('approval-overlay');
    approvalOverlay.classList.add('active');
    
    setTimeout(() => {
        approvalOverlay.classList.remove('active');
    }, 3000);
}

// Handle Purchase
function handlePurchase() {
    if (selectedSeats.length === 0 || !currentRoom) return;

    const storageKey = `seats_room_${currentRoom.id}`;
    const seats = JSON.parse(localStorage.getItem(storageKey));
    
    selectedSeats.forEach(selectedSeat => {
        const seatIndex = seats.findIndex(s => s.id === selectedSeat.id);
        if (seatIndex !== -1) {
            seats[seatIndex].status = 'occupied';
            seats[seatIndex].user = currentUser;
        }
    });
    
    localStorage.setItem(storageKey, JSON.stringify(seats));

    // Iniciar celebração
    startCelebration();

    // Limpar seleção e atualizar após celebração
    setTimeout(() => {
        selectedSeats = [];
        renderRoomInfo();
        renderSeats();
        updateSelectionInfo();
    }, 3000);
}

// Iniciar celebração
function startCelebration() {
    document.body.classList.add('celebration');
    startConfetti();

    setTimeout(() => {
        document.body.classList.remove('celebration');
        stopConfetti();
    }, 3000);
}

// Sistema de Confetes
let confettiAnimationId = null;
let confettiParticles = [];

function startConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#ff0000', '#ff7f00', '#ffff00', '#00ff00', '#0000ff', '#4b0082', '#9400d3', '#ff1493', '#00ffff'];

    confettiParticles = [];
    for (let i = 0; i < 200; i++) {
        confettiParticles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height - canvas.height,
            size: Math.random() * 10 + 5,
            speedY: Math.random() * 3 + 2,
            speedX: Math.random() * 4 - 2,
            color: colors[Math.floor(Math.random() * colors.length)],
            rotation: Math.random() * 360,
            rotationSpeed: Math.random() * 10 - 5
        });
    }

    function animateConfetti() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        confettiParticles.forEach((particle) => {
            ctx.save();
            ctx.translate(particle.x, particle.y);
            ctx.rotate((particle.rotation * Math.PI) / 180);
            ctx.fillStyle = particle.color;
            ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
            ctx.restore();

            particle.y += particle.speedY;
            particle.x += particle.speedX;
            particle.rotation += particle.rotationSpeed;
            particle.speedY += 0.1;

            if (particle.y > canvas.height) {
                particle.y = -20;
                particle.x = Math.random() * canvas.width;
                particle.speedY = Math.random() * 3 + 2;
            }

            if (particle.x < 0) particle.x = canvas.width;
            if (particle.x > canvas.width) particle.x = 0;
        });

        confettiAnimationId = requestAnimationFrame(animateConfetti);
    }

    animateConfetti();
}

function stopConfetti() {
    if (confettiAnimationId) {
        cancelAnimationFrame(confettiAnimationId);
        confettiAnimationId = null;
    }

    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    confettiParticles = [];
}

window.addEventListener('resize', function() {
    const canvas = document.getElementById('confetti-canvas');
    if (canvas) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
});

// Funções de utilidade para testes
function resetRoom(roomId) {
    const room = ROOMS.find(r => r.id === roomId);
    if (room) {
        initializeRoomSeats(room);
        if (currentRoom && currentRoom.id === roomId) {
            renderRoomInfo();
            renderSeats();
        }
        console.log(`Sala ${roomId} resetada!`);
    }
}

function resetAllRooms() {
    ROOMS.forEach(room => {
        localStorage.removeItem(`seats_room_${room.id}`);
        initializeRoomSeats(room);
    });
    if (currentRoom) {
        renderRoomInfo();
        renderSeats();
    }
    console.log('Todas as salas foram resetadas!');
}

window.resetRoom = resetRoom;
window.resetAllRooms = resetAllRooms;

console.log('%c🎬 Sistema de Cinema com Múltiplas Salas e Seleção Múltipla!', 'color: #8e24aa; font-size: 16px; font-weight: bold;');
console.log('%cComandos disponíveis:', 'color: #ce93d8; font-size: 14px; font-weight: bold;');
console.log('%c- resetRoom(id): Reseta uma sala específica (ex: resetRoom(1))', 'color: #ab47bc; font-size: 12px;');
console.log('%c- resetAllRooms(): Reseta todas as salas', 'color: #ab47bc; font-size: 12px;');
console.log(`%c- Total de ${ROOMS.length} salas disponíveis`, 'color: #ab47bc; font-size: 12px;');
console.log('%c- Selecione múltiplas poltronas clicando nelas!', 'color: #ab47bc; font-size: 12px;');

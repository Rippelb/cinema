// Sistema de Reserva de Poltronas de Cinema
const TOTAL_SEATS = 32;
const ROWS = 4;
const COLS = 8;

// Estado da aplicação
let currentUser = null;
let selectedSeat = null;

// Inicialização
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    // Verificar se já existe dados de poltronas no localStorage
    if (!localStorage.getItem('seats')) {
        initializeSeats();
    }

    // Event Listeners
    setupEventListeners();

    // Verificar se usuário já está logado
    checkAutoLogin();
}

// Inicializar poltronas
function initializeSeats() {
    const seats = [];
    for (let row = 1; row <= ROWS; row++) {
        for (let col = 1; col <= COLS; col++) {
            seats.push({
                id: `${String.fromCharCode(64 + row)}${col}`,
                row: row,
                col: col,
                status: 'available', // available, occupied
                user: null
            });
        }
    }
    localStorage.setItem('seats', JSON.stringify(seats));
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
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    // Modal
    const closeModal = document.getElementById('close-modal');
    const btnCancel = document.getElementById('btn-cancel');
    const btnBuy = document.getElementById('btn-buy');

    if (closeModal) closeModal.addEventListener('click', closeConfirmationModal);
    if (btnCancel) btnCancel.addEventListener('click', closeConfirmationModal);
    if (btnBuy) btnBuy.addEventListener('click', handlePurchase);

    // Fechar modal clicando fora
    const modal = document.getElementById('confirmation-modal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                closeConfirmationModal();
            }
        });
    }

    // Link de registro (apenas demonstração)
    const registerLink = document.getElementById('register-link');
    if (registerLink) {
        registerLink.addEventListener('click', function(e) {
            e.preventDefault();
            alert('Funcionalidade de cadastro será implementada em breve!');
        });
    }
}

// Verificar auto-login
function checkAutoLogin() {
    const savedUser = sessionStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = savedUser;
        showCinemaScreen();
    }
}

// Handle Login
function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    // Validação simples (em produção, isso seria feito no backend)
    if (username && password) {
        currentUser = username;
        sessionStorage.setItem('currentUser', username);
        showCinemaScreen();
    } else {
        alert('Por favor, preencha todos os campos!');
    }
}

// Handle Logout
function handleLogout() {
    if (confirm('Deseja realmente sair?')) {
        currentUser = null;
        sessionStorage.removeItem('currentUser');
        showLoginScreen();
    }
}

// Mostrar tela de login
function showLoginScreen() {
    document.getElementById('login-screen').classList.add('active');
    document.getElementById('cinema-screen').classList.remove('active');
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
}

// Mostrar tela de cinema
function showCinemaScreen() {
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('cinema-screen').classList.add('active');
    
    // Atualizar nome do usuário
    document.getElementById('current-user').textContent = currentUser;
    
    // Renderizar poltronas
    renderSeats();
}

// Renderizar poltronas
function renderSeats() {
    const seatsContainer = document.getElementById('seats-container');
    seatsContainer.innerHTML = '';

    const seats = JSON.parse(localStorage.getItem('seats'));

    seats.forEach(seat => {
        const seatElement = document.createElement('div');
        seatElement.classList.add('seat');
        seatElement.dataset.seatId = seat.id;
        seatElement.dataset.row = seat.row;
        seatElement.dataset.col = seat.col;

        // Definir status da poltrona
        if (seat.status === 'occupied') {
            seatElement.classList.add('occupied');
        } else {
            seatElement.classList.add('available');
        }

        // Label da poltrona
        const label = document.createElement('div');
        label.classList.add('seat-label');
        label.textContent = seat.id;
        seatElement.appendChild(label);

        // Event listener para poltronas disponíveis
        if (seat.status === 'available') {
            seatElement.addEventListener('click', () => openConfirmationModal(seat));
        }

        seatsContainer.appendChild(seatElement);
    });
}

// Abrir modal de confirmação
function openConfirmationModal(seat) {
    selectedSeat = seat;
    
    const modal = document.getElementById('confirmation-modal');
    document.getElementById('modal-row').textContent = String.fromCharCode(64 + seat.row);
    document.getElementById('modal-col').textContent = seat.col;
    document.getElementById('modal-seat-id').textContent = seat.id;
    
    modal.classList.add('active');

    // Marcar poltrona como selecionada temporariamente
    updateSeatVisual(seat.id, 'selected');
}

// Fechar modal de confirmação
function closeConfirmationModal() {
    const modal = document.getElementById('confirmation-modal');
    modal.classList.remove('active');

    // Remover seleção temporária
    if (selectedSeat) {
        updateSeatVisual(selectedSeat.id, 'available');
        selectedSeat = null;
    }
}

// Atualizar visual da poltrona
function updateSeatVisual(seatId, status) {
    const seatElement = document.querySelector(`[data-seat-id="${seatId}"]`);
    if (seatElement) {
        seatElement.classList.remove('available', 'occupied', 'selected');
        seatElement.classList.add(status);
    }
}

// Handle Purchase
function handlePurchase() {
    if (!selectedSeat) return;

    // Atualizar status da poltrona no localStorage
    const seats = JSON.parse(localStorage.getItem('seats'));
    const seatIndex = seats.findIndex(s => s.id === selectedSeat.id);
    
    if (seatIndex !== -1) {
        seats[seatIndex].status = 'occupied';
        seats[seatIndex].user = currentUser;
        localStorage.setItem('seats', JSON.stringify(seats));
    }

    // Fechar modal
    closeConfirmationModal();

    // Iniciar celebração
    startCelebration();

    // Atualizar poltronas após a celebração
    setTimeout(() => {
        renderSeats();
    }, 3000);
}

// Iniciar celebração
function startCelebration() {
    // Adicionar classe de celebração ao body
    document.body.classList.add('celebration');

    // Iniciar confetes
    startConfetti();

    // Remover celebração após 3 segundos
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

    // Cores dos confetes
    const colors = ['#ff0000', '#ff7f00', '#ffff00', '#00ff00', '#0000ff', '#4b0082', '#9400d3', '#ff1493', '#00ffff'];

    // Criar partículas
    confettiParticles = [];
    for (let i = 0; i < 150; i++) {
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

        confettiParticles.forEach((particle, index) => {
            ctx.save();
            ctx.translate(particle.x, particle.y);
            ctx.rotate((particle.rotation * Math.PI) / 180);
            ctx.fillStyle = particle.color;
            ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
            ctx.restore();

            particle.y += particle.speedY;
            particle.x += particle.speedX;
            particle.rotation += particle.rotationSpeed;

            // Gravidade
            particle.speedY += 0.1;

            // Remover partículas que saíram da tela e adicionar novas no topo
            if (particle.y > canvas.height) {
                particle.y = -20;
                particle.x = Math.random() * canvas.width;
                particle.speedY = Math.random() * 3 + 2;
            }

            // Manter partículas dentro dos limites horizontais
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

// Redimensionar canvas quando a janela mudar de tamanho
window.addEventListener('resize', function() {
    const canvas = document.getElementById('confetti-canvas');
    if (canvas) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
});

// Função para resetar todas as poltronas (para testes)
function resetSeats() {
    localStorage.removeItem('seats');
    initializeSeats();
    renderSeats();
    console.log('Todas as poltronas foram resetadas!');
}

// Disponibilizar função de reset no console para testes
window.resetSeats = resetSeats;

console.log('%c🎬 Sistema de Cinema Iniciado!', 'color: #8e24aa; font-size: 16px; font-weight: bold;');
console.log('%cPara resetar todas as poltronas, digite: resetSeats()', 'color: #ce93d8; font-size: 12px;');

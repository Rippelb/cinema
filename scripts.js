// 🐱 Sistema de Gatinhos Dançando 💃

let catCount = 0;
let danceMoves = 0;
let partyModeActive = false;
let partyInterval = null;

const catEmojis = ['🐱', '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾', '🐈', '🐈‍⬛'];
const danceStyles = ['dancing', 'spin', 'bounce', 'shake', 'wave'];
const musicTracks = [
    'Cat Dance Mix 🎵',
    'Meow Symphony 🎶',
    'Purrfect Beats 🎸',
    'Feline Groove 🎹',
    'Kitty Party 🥁',
    'Whisker Rhythm 🎺',
    'Catnip Vibes 🎤'
];

let currentMusicIndex = 0;

// Inicialização
document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
    addInitialCats();
    startDanceMoveCounter();
});

function setupEventListeners() {
    document.getElementById('add-cat').addEventListener('click', addCat);
    document.getElementById('change-music').addEventListener('click', changeMusic);
    document.getElementById('party-mode').addEventListener('click', togglePartyMode);
    document.getElementById('remove-all').addEventListener('click', removeAllCats);
}

function addInitialCats() {
    // Adicionar 5 gatinhos iniciais
    for (let i = 0; i < 5; i++) {
        setTimeout(() => addCat(), i * 200);
    }
}

function addCat() {
    const stage = document.getElementById('cats-stage');
    const cat = document.createElement('div');
    
    // Emoji aleatório de gato
    const randomCatEmoji = catEmojis[Math.floor(Math.random() * catEmojis.length)];
    cat.textContent = randomCatEmoji;
    cat.classList.add('cat');
    
    // Estilo de dança aleatório
    const randomDance = danceStyles[Math.floor(Math.random() * danceStyles.length)];
    cat.classList.add(randomDance);
    
    // Evento de clique no gatinho
    cat.addEventListener('click', function() {
        changeCatDance(this);
        createEmojiRain();
        danceMoves++;
        updateStats();
    });
    
    stage.appendChild(cat);
    catCount++;
    updateStats();
    
    // Animação de entrada
    cat.style.opacity = '0';
    cat.style.transform = 'scale(0)';
    setTimeout(() => {
        cat.style.transition = 'all 0.5s ease';
        cat.style.opacity = '1';
        cat.style.transform = 'scale(1)';
    }, 10);
}

function changeCatDance(catElement) {
    // Remove estilo atual
    danceStyles.forEach(style => catElement.classList.remove(style));
    
    // Adiciona novo estilo aleatório
    const randomDance = danceStyles[Math.floor(Math.random() * danceStyles.length)];
    catElement.classList.add(randomDance);
    
    // Muda emoji
    const randomCatEmoji = catEmojis[Math.floor(Math.random() * catEmojis.length)];
    catElement.textContent = randomCatEmoji;
}

function changeMusic() {
    currentMusicIndex = (currentMusicIndex + 1) % musicTracks.length;
    const songNameElement = document.getElementById('song-name');
    
    // Animação de troca
    songNameElement.style.transform = 'scale(0)';
    songNameElement.style.opacity = '0';
    
    setTimeout(() => {
        songNameElement.textContent = musicTracks[currentMusicIndex];
        songNameElement.style.transition = 'all 0.3s ease';
        songNameElement.style.transform = 'scale(1)';
        songNameElement.style.opacity = '1';
    }, 300);
    
    // Fazer todos os gatos trocarem de dança
    const cats = document.querySelectorAll('.cat');
    cats.forEach((cat, index) => {
        setTimeout(() => changeCatDance(cat), index * 50);
    });
    
    createEmojiRain();
}

function togglePartyMode() {
    partyModeActive = !partyModeActive;
    const btn = document.getElementById('party-mode');
    const stage = document.getElementById('cats-stage');
    
    if (partyModeActive) {
        document.body.classList.add('party-mode');
        stage.classList.add('party-mode');
        btn.textContent = 'Parar Festa 🎊';
        
        // Mudar dança de todos os gatos rapidamente
        partyInterval = setInterval(() => {
            const cats = document.querySelectorAll('.cat');
            cats.forEach(cat => changeCatDance(cat));
            danceMoves += cats.length;
            updateStats();
        }, 500);
        
        // Chuva contínua de emojis
        const emojiRainInterval = setInterval(() => {
            if (!partyModeActive) {
                clearInterval(emojiRainInterval);
                return;
            }
            createEmojiRain();
        }, 300);
        
    } else {
        document.body.classList.remove('party-mode');
        stage.classList.remove('party-mode');
        btn.textContent = 'Modo Festa 🎉';
        
        if (partyInterval) {
            clearInterval(partyInterval);
            partyInterval = null;
        }
    }
}

function removeAllCats() {
    if (catCount === 0) return;
    
    if (confirm('Tem certeza que quer remover todos os gatinhos? 😿')) {
        const cats = document.querySelectorAll('.cat');
        
        cats.forEach((cat, index) => {
            setTimeout(() => {
                cat.style.transition = 'all 0.5s ease';
                cat.style.opacity = '0';
                cat.style.transform = 'scale(0) rotate(180deg)';
                
                setTimeout(() => cat.remove(), 500);
            }, index * 100);
        });
        
        setTimeout(() => {
            catCount = 0;
            updateStats();
        }, cats.length * 100 + 500);
    }
}

function createEmojiRain() {
    const emojiRainContainer = document.getElementById('emoji-rain');
    const emojis = ['💖', '⭐', '✨', '🌟', '💫', '🎵', '🎶', '🎉', '🎊', '🌈'];
    
    for (let i = 0; i < 15; i++) {
        setTimeout(() => {
            const emoji = document.createElement('div');
            emoji.classList.add('emoji-fall');
            emoji.textContent = emojis[Math.floor(Math.random() * emojis.length)];
            emoji.style.left = Math.random() * 100 + '%';
            emoji.style.animationDuration = (Math.random() * 2 + 2) + 's';
            
            emojiRainContainer.appendChild(emoji);
            
            setTimeout(() => emoji.remove(), 3000);
        }, i * 50);
    }
}

function updateStats() {
    document.getElementById('cat-count').textContent = catCount;
    document.getElementById('dance-moves').textContent = danceMoves;
    
    // Animação nos números
    const statNumbers = document.querySelectorAll('.stat-number');
    statNumbers.forEach(num => {
        num.style.transform = 'scale(1.2)';
        setTimeout(() => {
            num.style.transition = 'all 0.3s ease';
            num.style.transform = 'scale(1)';
        }, 100);
    });
}

function startDanceMoveCounter() {
    setInterval(() => {
        const cats = document.querySelectorAll('.cat');
        if (cats.length > 0 && !partyModeActive) {
            danceMoves += cats.length;
            updateStats();
        }
    }, 3000);
}

// Easter eggs
let clickCount = 0;
document.querySelector('.title').addEventListener('click', function() {
    clickCount++;
    
    if (clickCount === 5) {
        alert('🎉 Você descobriu um segredo! Todos os gatinhos vão dançar de forma especial! 🐱');
        const cats = document.querySelectorAll('.cat');
        cats.forEach(cat => {
            cat.style.fontSize = '120px';
            setTimeout(() => {
                cat.style.transition = 'all 0.5s ease';
                cat.style.fontSize = '80px';
            }, 1000);
        });
        clickCount = 0;
    }
});

console.log('%c🐱 Gatinhos Dançando Carregado! 💃', 'color: #ff69b4; font-size: 20px; font-weight: bold;');
console.log('%cClique nos gatinhos para eles mudarem de dança!', 'color: #ffd700; font-size: 14px;');
console.log('%cClique no título 5 vezes para um easter egg! 🎉', 'color: #00ffff; font-size: 12px;');

// Configuração do Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDZi5S8Y2QUDgchUq1uU1QJ-wmSLxlGBZs",
  authDomain: "lumixchat.firebaseapp.com",
  projectId: "lumixchat",
  storageBucket: "lumixchat.firebasestorage.app",
  messagingSenderId: "216198123212",
  appId: "1:216198123212:web:7e00a6f84873b29f3c7c69"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();

// Particles.js mais moderno
particlesJS('particles-js', {
    particles: {
        number: { value: 60, density: { enable: true, value_area: 800 } },
        color: { value: ["#ff6b35", "#ffffff"] },
        shape: { type: "circle" },
        opacity: { value: 0.3, random: true },
        size: { value: 2, random: true },
        line_linked: {
            enable: true,
            distance: 120,
            color: "#ff6b35",
            opacity: 0.1,
            width: 1
        },
        move: {
            enable: true,
            speed: 1,
            direction: "none",
            random: true,
            out_mode: "out"
        }
    },
    interactivity: {
        events: {
            onhover: { enable: true, mode: "repulse" },
            onclick: { enable: true, mode: "push" }
        }
    }
});

// Elementos DOM
const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');
const googleLoginBtn = document.getElementById('googleLogin');
const showSignupBtn = document.getElementById('showSignup');
const signupModal = document.getElementById('signupModal');
const closeModal = document.getElementById('closeModal');

// Modal functions
showSignupBtn.addEventListener('click', (e) => {
    e.preventDefault();
    signupModal.style.display = 'block';
    document.body.style.overflow = 'hidden';
});

closeModal.addEventListener('click', () => {
    signupModal.style.display = 'none';
    document.body.style.overflow = 'auto';
});

signupModal.addEventListener('click', (e) => {
    if (e.target === signupModal) {
        signupModal.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
});

// Login functions
const showLoading = (button) => {
    button.classList.add('loading');
    button.disabled = true;
};

const hideLoading = (button) => {
    button.classList.remove('loading');
    button.disabled = false;
};

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = loginForm.querySelector('button');
    showLoading(button);
    
    try {
        const userCredential = await auth.signInWithEmailAndPassword(
            document.getElementById('email').value,
            document.getElementById('password').value
        );
        redirectToChat();
    } catch (error) {
        alert(getErrorMessage(error.code));
    } finally {
        hideLoading(button);
    }
});

signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = signupForm.querySelector('button');
    showLoading(button);
    
    try {
        const userCredential = await auth.createUserWithEmailAndPassword(
            document.getElementById('signupEmail').value,
            document.getElementById('signupPassword').value
        );
        
        await userCredential.user.updateProfile({
            displayName: document.getElementById('signupName').value
        });
        
        signupModal.style.display = 'none';
        document.body.style.overflow = 'auto';
        redirectToChat();
    } catch (error) {
        alert(getErrorMessage(error.code));
    } finally {
        hideLoading(button);
    }
});

googleLoginBtn.addEventListener('click', async () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    showLoading(googleLoginBtn);
    
    try {
        await auth.signInWithPopup(provider);
        redirectToChat();
    } catch (error) {
        alert(getErrorMessage(error.code));
    } finally {
        hideLoading(googleLoginBtn);
    }
});

function redirectToChat() {
    window.location.href = 'chat.html';
}

function getErrorMessage(errorCode) {
    const messages = {
        'auth/invalid-email': 'E-mail inválido.',
        'auth/user-disabled': 'Conta desativada.',
        'auth/user-not-found': 'Usuário não encontrado.',
        'auth/wrong-password': 'Senha incorreta.',
        'auth/email-already-in-use': 'E-mail já cadastrado.',
        'auth/weak-password': 'Senha muito fraca.',
        'auth/network-request-failed': 'Erro de conexão.',
        'auth/too-many-requests': 'Muitas tentativas. Tente mais tarde.',
    };
    return messages[errorCode] || 'Erro desconhecido.';
}

// Efeitos visuais
document.addEventListener('DOMContentLoaded', () => {
    // Animações de entrada
    const card = document.querySelector('.glass-card');
    card.style.opacity = '0';
    card.style.transform = 'translateY(30px) scale(0.95)';
    
    setTimeout(() => {
        card.style.transition = 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)';
        card.style.opacity = '1';
        card.style.transform = 'translateY(0) scale(1)';
    }, 100);
});
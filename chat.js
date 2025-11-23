// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyDZi5S8Y2QUDgchUq1uU1QJ-wmSLxlGBZs",
  authDomain: "lumixchat.firebaseapp.com",
  projectId: "lumixchat",
  storageBucket: "lumixchat.firebasestorage.app",
  messagingSenderId: "216198123212",
  appId: "1:216198123212:web:7e00a6f84873b29f3c7c69"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

// Global Variables
let currentUser = null;
let currentChat = null;
let contacts = [];
let typingTimeout = null;
let emojiPickerVisible = false;
let selectedMessage = null;
let messageListeners = {};
let unreadMessages = {};

// Emoji Data
const emojis = {
    smileys: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳'],
    people: ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '👊', '✊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏'],
    nature: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🙈', '🙉', '🙊', '🐒', '🐔', '🐧', '🐦', '🐤', '🐣', '🐥', '🦆', '🦅', '🦉', '🦇'],
    food: ['🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️', '🫑', '🌽', '🥕'],
    objects: ['💡', '🔦', '🕯️', '🪔', '📱', '💻', '⌚', '📷', '📹', '🎥', '📺', '📻', '🎙️', '📞', '📠', '⏰', '⏲️', '⏱️', '🧭', '🎮', '🎲', '🧩', '🎯', '🎨', '🎭', '🎪', '🎤', '🎧', '🎼', '🎹'],
    symbols: ['❤️', '🧡', '💛', '💚', '💙', '🖤', '🤍', '🤎', '💔', '❤️‍🔥', '❤️‍🩹', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️', '✡️', '🔯', '🕎']
};

// Initialize App
document.addEventListener('DOMContentLoaded', function() {
    initApp();
    setupEventListeners();
    loadEmojiPicker();
});

// Initialize Firebase Auth
function initApp() {
    auth.onAuthStateChanged(async (user) => {
        if (user) {
            currentUser = user;
            await setupUserProfile(user);
            await loadContacts();
            setupRealtimeListeners();
            
            // Set user online
            await db.collection('users').doc(user.uid).update({
                isOnline: true,
                lastSeen: firebase.firestore.FieldValue.serverTimestamp()
            });
        } else {
            window.location.href = 'login.html';
        }
    });
}

// Setup User Profile
async function setupUserProfile(user) {
    const userDoc = await db.collection('users').doc(user.uid).get();
    
    if (userDoc.exists) {
        const userData = userDoc.data();
        updateUserUI(userData);
    } else {
        // Create user document
        const userData = {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || user.email.split('@')[0],
            photoURL: user.photoURL || 'default-avatar.png',
            status: 'Online',
            isOnline: true,
            lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        await db.collection('users').doc(user.uid).set(userData);
        updateUserUI(userData);
    }
}

// Update User UI
function updateUserUI(userData) {
    document.getElementById('currentUserName').textContent = userData.displayName;
    document.getElementById('currentUserStatusText').textContent = userData.status || 'Online';
    document.getElementById('currentUserAvatar').src = userData.photoURL;
    document.getElementById('currentUserStatus').classList.add('online');
}

// Load Contacts
async function loadContacts() {
    try {
        const usersSnapshot = await db.collection('users')
            .where('uid', '!=', currentUser.uid)
            .get();
            
        contacts = usersSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        displayContacts(contacts);
        setupChatsListener();
    } catch (error) {
        console.error('Error loading contacts:', error);
    }
}

// Display Contacts
function displayContacts(contacts) {
    const contactsList = document.getElementById('contactsList');
    contactsList.innerHTML = '';
    
    // Mostrar TODOS os contatos, mesmo offline
    contacts.forEach(contact => {
        const unreadCount = unreadMessages[contact.id] || 0;
        const contactElement = document.createElement('div');
        contactElement.className = 'contact-item';
        contactElement.dataset.userId = contact.id;
        contactElement.innerHTML = `
            <div class="avatar-container">
                <img src="${contact.photoURL || 'default-avatar.png'}" alt="${contact.displayName}" class="avatar">
                <div class="online-status ${contact.isOnline ? 'online' : ''}"></div>
            </div>
            <div class="contact-info">
                <div class="contact-name">
                    <span>${contact.displayName}</span>
                    ${unreadCount > 0 ? `<span class="unread-badge">${unreadCount}</span>` : ''}
                </div>
                <div class="contact-last-message">
                    ${contact.status || 'Disponível'}
                </div>
            </div>
            <div class="contact-time">${formatLastSeen(contact.lastSeen)}</div>
        `;
        
        contactElement.addEventListener('click', () => selectChat(contact));
        contactsList.appendChild(contactElement);
    });
}

// Setup Chats Listener for Unread Messages
function setupChatsListener() {
    // Listen for all chats where user is participant
    db.collection('chats')
        .where('participants', 'array-contains', currentUser.uid)
        .onSnapshot(snapshot => {
            snapshot.docChanges().forEach(change => {
                if (change.type === 'modified' || change.type === 'added') {
                    const chatData = change.doc.data();
                    const otherUserId = chatData.participants.find(id => id !== currentUser.uid);
                    
                    // Check for unread messages
                    if (otherUserId && chatData.lastMessage) {
                        updateUnreadCount(otherUserId);
                    }
                }
            });
        });
}

// Update Unread Count for a User
async function updateUnreadCount(contactId) {
    if (currentChat && currentChat.id === contactId) return;
    
    const chatId = [currentUser.uid, contactId].sort().join('_');
    
    try {
        const unreadSnapshot = await db.collection('chats')
            .doc(chatId)
            .collection('messages')
            .where('receiverId', '==', currentUser.uid)
            .where('read', '==', false)
            .get();
            
        const count = unreadSnapshot.size;
        unreadMessages[contactId] = count;
        
        // Update UI
        const contactElement = document.querySelector(`.contact-item[data-user-id="${contactId}"]`);
        if (contactElement) {
            let unreadBadge = contactElement.querySelector('.unread-badge');
            if (count > 0) {
                if (!unreadBadge) {
                    unreadBadge = document.createElement('span');
                    unreadBadge.className = 'unread-badge';
                    contactElement.querySelector('.contact-name').appendChild(unreadBadge);
                }
                unreadBadge.textContent = count;
            } else if (unreadBadge) {
                unreadBadge.remove();
            }
        }
        
        updateSidebarNotificationBadge();
        
    } catch (error) {
        console.error('Error updating unread count:', error);
    }
}

// Update Sidebar Notification Badge
function updateSidebarNotificationBadge() {
    const totalUnread = Object.values(unreadMessages).reduce((sum, count) => sum + count, 0);
    const badge = document.getElementById('sidebarNotificationBadge');
    
    if (totalUnread > 0) {
        badge.textContent = totalUnread > 99 ? '99+' : totalUnread;
        badge.style.display = 'flex';
    } else {
        badge.style.display = 'none';
    }
}

// Select Chat
async function selectChat(contact) {
    // Remove previous message listener
    if (currentChat && messageListeners[currentChat.id]) {
        messageListeners[currentChat.id]();
    }
    
    currentChat = contact;
    
    // Update UI
    document.getElementById('noChatSelected').style.display = 'none';
    document.getElementById('chatActive').style.display = 'flex';
    
    // Update chat header
    document.getElementById('chatUserName').textContent = contact.displayName;
    document.getElementById('chatUserAvatar').src = contact.photoURL || 'default-avatar.png';
    document.getElementById('chatUserStatus').className = `online-status ${contact.isOnline ? 'online' : ''}`;
    document.getElementById('chatUserLastSeen').textContent = contact.isOnline ? 'Online' : formatLastSeen(contact.lastSeen);
    
    // Load messages
    await loadMessages(contact.id);
    
    // Mark messages as read
    await markMessagesAsRead(contact.id);
    
    // Update unread count
    unreadMessages[contact.id] = 0;
    updateUnreadCount(contact.id);
    
    // Close sidebar on mobile
    if (window.innerWidth <= 768) {
        closeSidebar();
    }
}

// Load Messages
async function loadMessages(contactId) {
    const chatId = [currentUser.uid, contactId].sort().join('_');
    const messagesContainer = document.getElementById('messagesContainer');
    messagesContainer.innerHTML = '';
    
    try {
        const messagesSnapshot = await db.collection('chats')
            .doc(chatId)
            .collection('messages')
            .orderBy('timestamp', 'asc')
            .get();
            
        messagesSnapshot.forEach(doc => {
            if (!doc.data().deleted) {
                displayMessage(doc.data(), doc.id);
            }
        });
        
        scrollToBottom();
        
        // Setup real-time listener for new messages (SEMPRE UM POR CHAT)
        if (messageListeners[contactId]) {
            messageListeners[contactId](); // Remove previous listener
        }
        
        messageListeners[contactId] = db.collection('chats')
            .doc(chatId)
            .collection('messages')
            .orderBy('timestamp', 'asc')
            .onSnapshot(snapshot => {
                snapshot.docChanges().forEach(change => {
                    if (change.type === 'added' && !change.doc.data().deleted) {
                        // Check if message already exists to avoid duplicates
                        const existingMessage = document.querySelector(`[data-message-id="${change.doc.id}"]`);
                        if (!existingMessage) {
                            displayMessage(change.doc.data(), change.doc.id);
                            scrollToBottom();
                            
                            // Notification for new messages from others
                            if (change.doc.data().senderId !== currentUser.uid) {
                                playNotificationSound();
                                showNotification(`${currentChat.displayName}: ${change.doc.data().content}`);
                                
                                // Mark as delivered and read if chat is active
                                if (currentChat && currentChat.id === contactId) {
                                    markMessageAsRead(change.doc.id);
                                } else {
                                    updateUnreadCount(contactId);
                                }
                            }
                        }
                    }
                });
            });
            
    } catch (error) {
        console.error('Error loading messages:', error);
    }
}

// Display Message
function displayMessage(message, messageId) {
    const messagesContainer = document.getElementById('messagesContainer');
    
    // Check if message already exists
    const existingMessage = document.querySelector(`[data-message-id="${messageId}"]`);
    if (existingMessage) {
        existingMessage.remove(); // Remove duplicate
    }
    
    const messageElement = document.createElement('div');
    messageElement.className = `message ${message.senderId === currentUser.uid ? 'sent' : 'received'}`;
    messageElement.dataset.messageId = messageId;
    
    let contentHTML = '';
    if (message.type === 'image') {
        contentHTML = `<img src="${message.content}" alt="Imagem" class="message-image" onclick="viewImage('${message.content}')">`;
    } else {
        contentHTML = `<div class="message-content">${formatMessageContent(message.content)}</div>`;
    }
    
    messageElement.innerHTML = `
        <div class="message-bubble">
            ${contentHTML}
            <div class="message-time">
                ${formatTime(message.timestamp?.toDate())}
                ${message.senderId === currentUser.uid ? 
                    `<span class="message-status">
                        ${message.read ? '<i class="fas fa-check-double" style="color: #00ff88;"></i>' : 
                         message.delivered ? '<i class="fas fa-check-double"></i>' : 
                         '<i class="fas fa-check"></i>'}
                    </span>` : ''}
            </div>
        </div>
    `;
    
    // Add context menu
    messageElement.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        showContextMenu(e, message, messageId);
    });
    
    // Mobile touch hold
    let touchTimer;
    messageElement.addEventListener('touchstart', (e) => {
        touchTimer = setTimeout(() => {
            showContextMenu(e, message, messageId);
        }, 500);
    });
    
    messageElement.addEventListener('touchend', () => {
        clearTimeout(touchTimer);
    });
    
    messagesContainer.appendChild(messageElement);
}

// Mark Message as Read
async function markMessageAsRead(messageId) {
    if (!currentChat) return;
    
    const chatId = [currentUser.uid, currentChat.id].sort().join('_');
    
    try {
        await db.collection('chats')
            .doc(chatId)
            .collection('messages')
            .doc(messageId)
            .update({
                read: true
            });
    } catch (error) {
        console.error('Error marking message as read:', error);
    }
}

// Mark All Messages as Read
async function markMessagesAsRead(contactId) {
    const chatId = [currentUser.uid, contactId].sort().join('_');
    
    try {
        const unreadMessagesSnapshot = await db.collection('chats')
            .doc(chatId)
            .collection('messages')
            .where('receiverId', '==', currentUser.uid)
            .where('read', '==', false)
            .get();
            
        const batch = db.batch();
        unreadMessagesSnapshot.forEach(doc => {
            batch.update(doc.ref, { read: true });
        });
        
        await batch.commit();
        
        // Update UI
        document.querySelectorAll('.message-status .fa-check-double').forEach(icon => {
            icon.style.color = '#00ff88';
        });
        
    } catch (error) {
        console.error('Error marking messages as read:', error);
    }
}

// Send Message
async function sendMessage() {
    const content = document.getElementById('messageText').value.trim();
    if (!content || !currentChat) return;
    
    const chatId = [currentUser.uid, currentChat.id].sort().join('_');
    
    const message = {
        content: content,
        senderId: currentUser.uid,
        receiverId: currentChat.id,
        type: 'text',
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
        delivered: true, // Mark as delivered immediately
        read: false,
        deleted: false
    };
    
    try {
        await db.collection('chats')
            .doc(chatId)
            .collection('messages')
            .add(message);
            
        document.getElementById('messageText').value = '';
        resetTextareaHeight();
        
        // Update last message
        await updateLastMessage(chatId, content);
        
    } catch (error) {
        console.error('Error sending message:', error);
    }
}

// Delete Message
async function deleteMessage(messageId) {
    if (!messageId || !currentChat) return;
    
    const chatId = [currentUser.uid, currentChat.id].sort().join('_');
    
    try {
        await db.collection('chats')
            .doc(chatId)
            .collection('messages')
            .doc(messageId)
            .update({
                deleted: true,
                content: 'Mensagem excluída',
                type: 'text'
            });
            
        hideContextMenu();
        
        // Remove from UI immediately
        const messageElement = document.querySelector(`[data-message-id="${messageId}"]`);
        if (messageElement) {
            messageElement.remove();
        }
        
    } catch (error) {
        console.error('Error deleting message:', error);
    }
}

// Delete Chat (Conversation)
async function deleteChat() {
    if (!currentChat) return;
    
    const chatId = [currentUser.uid, currentChat.id].sort().join('_');
    
    try {
        // Get all messages in the chat
        const messagesSnapshot = await db.collection('chats')
            .doc(chatId)
            .collection('messages')
            .get();
            
        // Delete all messages
        const batch = db.batch();
        messagesSnapshot.forEach(doc => {
            batch.delete(doc.ref);
        });
        
        // Delete the chat document
        batch.delete(db.collection('chats').doc(chatId));
        
        await batch.commit();
        
        // Remove from contacts list
        const contactElement = document.querySelector(`.contact-item[data-user-id="${currentChat.id}"]`);
        if (contactElement) {
            contactElement.remove();
        }
        
        // Go back to contacts
        showContacts();
        
        hideDeleteModal();
        
    } catch (error) {
        console.error('Error deleting chat:', error);
    }
}

// Show Context Menu
function showContextMenu(e, message, messageId) {
    const contextMenu = document.getElementById('contextMenu');
    selectedMessage = { id: messageId, data: message };
    
    // Position menu
    const x = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
    const y = e.type.includes('touch') ? e.touches[0].clientY : e.clientY;
    
    // Ensure menu stays within viewport
    const menuWidth = 180;
    const menuHeight = 100;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    const adjustedX = x + menuWidth > viewportWidth ? x - menuWidth : x;
    const adjustedY = y + menuHeight > viewportHeight ? y - menuHeight : y;
    
    contextMenu.style.left = adjustedX + 'px';
    contextMenu.style.top = adjustedY + 'px';
    contextMenu.style.display = 'block';
    
    // Hide menu when clicking elsewhere
    setTimeout(() => {
        document.addEventListener('click', hideContextMenu);
    }, 100);
}

// Hide Context Menu
function hideContextMenu() {
    const contextMenu = document.getElementById('contextMenu');
    contextMenu.style.display = 'none';
    document.removeEventListener('click', hideContextMenu);
}

// Show Delete Modal
function showDeleteModal() {
    const modal = document.getElementById('deleteModal');
    const modalText = document.getElementById('deleteModalText');
    
    modalText.textContent = `Tem certeza que deseja excluir toda a conversa com ${currentChat.displayName}? Esta ação não pode ser desfeita.`;
    modal.style.display = 'flex';
}

// Hide Delete Modal
function hideDeleteModal() {
    document.getElementById('deleteModal').style.display = 'none';
}

// Send Image
async function sendImage(file) {
    if (!file || !currentChat) return;
    
    try {
        const storageRef = storage.ref();
        const imageRef = storageRef.child(`chat_images/${Date.now()}_${file.name}`);
        const snapshot = await imageRef.put(file);
        const downloadURL = await snapshot.ref.getDownloadURL();
        
        const chatId = [currentUser.uid, currentChat.id].sort().join('_');
        
        const message = {
            content: downloadURL,
            senderId: currentUser.uid,
            receiverId: currentChat.id,
            type: 'image',
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            delivered: true,
            read: false,
            deleted: false
        };
        
        await db.collection('chats')
            .doc(chatId)
            .collection('messages')
            .add(message);
            
        await updateLastMessage(chatId, '📷 Imagem');
        
    } catch (error) {
        console.error('Error sending image:', error);
        alert('Erro ao enviar imagem');
    }
}

// Update Last Message
async function updateLastMessage(chatId, content) {
    await db.collection('chats').doc(chatId).set({
        lastMessage: content,
        lastMessageTime: firebase.firestore.FieldValue.serverTimestamp(),
        participants: [currentUser.uid, currentChat.id]
    }, { merge: true });
}

// Setup Event Listeners
function setupEventListeners() {
    // Mobile menu
    document.getElementById('hamburgerBtn').addEventListener('click', openSidebar);
    document.getElementById('backBtn').addEventListener('click', showContacts);
    document.getElementById('sidebarOverlay').addEventListener('click', closeSidebar);
    
    // Message sending
    document.getElementById('sendBtn').addEventListener('click', sendMessage);
    document.getElementById('messageText').addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    
    // Typing indicator
    document.getElementById('messageText').addEventListener('input', handleTyping);
    
    // Emoji picker
    document.getElementById('emojiBtn').addEventListener('click', toggleEmojiPicker);
    
    // File attachment
    document.getElementById('attachBtn').addEventListener('click', () => document.getElementById('fileInput').click());
    document.getElementById('fileInput').addEventListener('change', (e) => {
        if (e.target.files[0]) {
            sendImage(e.target.files[0]);
            e.target.value = '';
        }
    });
    
    // Context menu actions
    document.getElementById('deleteMessageBtn').addEventListener('click', () => {
        if (selectedMessage) {
            deleteMessage(selectedMessage.id);
        }
    });
    
    document.getElementById('copyMessageBtn').addEventListener('click', () => {
        if (selectedMessage) {
            navigator.clipboard.writeText(selectedMessage.data.content);
            hideContextMenu();
        }
    });
    
    // Delete chat
    document.getElementById('deleteChatBtn').addEventListener('click', showDeleteModal);
    document.getElementById('closeDeleteModal').addEventListener('click', hideDeleteModal);
    document.getElementById('cancelDelete').addEventListener('click', hideDeleteModal);
    document.getElementById('confirmDelete').addEventListener('click', deleteChat);
    
    // Profile modal
    document.getElementById('profileBtn').addEventListener('click', openProfileModal);
    document.getElementById('closeProfileModal').addEventListener('click', closeProfileModal);
    document.getElementById('cancelProfileEdit').addEventListener('click', closeProfileModal);
    document.getElementById('saveProfile').addEventListener('click', saveProfile);
    
    // Auto-resize textarea
    document.getElementById('messageText').addEventListener('input', resetTextareaHeight);
    
    // Close emoji picker when clicking outside
    document.addEventListener('click', (e) => {
        if (!document.getElementById('emojiBtn').contains(e.target) && 
            !document.getElementById('emojiPicker').contains(e.target)) {
            document.getElementById('emojiPicker').style.display = 'none';
            emojiPickerVisible = false;
        }
    });
}

// Mobile Sidebar Functions
function openSidebar() {
    document.getElementById('sidebar').classList.add('active');
    document.getElementById('sidebarOverlay').classList.add('active');
}

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('active');
    document.getElementById('sidebarOverlay').classList.remove('active');
}

function showContacts() {
    document.getElementById('chatActive').style.display = 'none';
    document.getElementById('noChatSelected').style.display = 'flex';
    currentChat = null;
}

// Handle Typing Indicator
function handleTyping() {
    if (!currentChat) return;
    
    const chatId = [currentUser.uid, currentChat.id].sort().join('_');
    
    // Set user as typing
    db.collection('chats').doc(chatId).set({
        [`typing.${currentUser.uid}`]: true
    }, { merge: true });
    
    // Clear previous timeout
    if (typingTimeout) clearTimeout(typingTimeout);
    
    // Set timeout to remove typing indicator
    typingTimeout = setTimeout(() => {
        db.collection('chats').doc(chatId).set({
            [`typing.${currentUser.uid}`]: false
        }, { merge: true });
    }, 1000);
}

// Setup Realtime Listeners
function setupRealtimeListeners() {
    // Listen for typing indicators
    const chatsQuery = db.collection('chats')
        .where('participants', 'array-contains', currentUser.uid);
        
    chatsQuery.onSnapshot(snapshot => {
        snapshot.docChanges().forEach(change => {
            if (change.type === 'modified') {
                const data = change.doc.data();
                const otherUserId = data.participants.find(id => id !== currentUser.uid);
                
                if (currentChat && otherUserId === currentChat.id) {
                    const isTyping = data.typing && data.typing[otherUserId];
                    showTypingIndicator(isTyping, currentChat.displayName);
                }
            }
        });
    });
    
    // Listen for user status changes
    db.collection('users').onSnapshot(snapshot => {
        snapshot.docChanges().forEach(change => {
            if (change.type === 'modified') {
                const userData = change.doc.data();
                updateUserStatus(userData);
            }
        });
    });
}

// Show Typing Indicator
function showTypingIndicator(show, userName) {
    const typingIndicator = document.getElementById('typingIndicator');
    const typingText = document.getElementById('typingText');
    
    if (show) {
        typingIndicator.style.display = 'flex';
        typingText.textContent = `${userName} está digitando...`;
    } else {
        typingIndicator.style.display = 'none';
    }
}

// Update User Status
function updateUserStatus(userData) {
    // Update in contacts list
    const contactElement = document.querySelector(`.contact-item[data-user-id="${userData.uid}"]`);
    if (contactElement) {
        const statusElement = contactElement.querySelector('.online-status');
        const timeElement = contactElement.querySelector('.contact-time');
        
        if (statusElement) {
            statusElement.className = `online-status ${userData.isOnline ? 'online' : ''}`;
        }
        if (timeElement) {
            timeElement.textContent = userData.isOnline ? 'Online' : formatLastSeen(userData.lastSeen);
        }
    }
    
    // Update in chat header if active
    if (currentChat && currentChat.id === userData.uid) {
        document.getElementById('chatUserStatus').className = `online-status ${userData.isOnline ? 'online' : ''}`;
        document.getElementById('chatUserLastSeen').textContent = userData.isOnline ? 'Online' : formatLastSeen(userData.lastSeen);
    }
}

// Load Emoji Picker
function loadEmojiPicker() {
    let currentCategory = 'smileys';
    
    // Category buttons
    document.querySelectorAll('.emoji-category').forEach(btn => {
        btn.addEventListener('click', () => {
            currentCategory = btn.dataset.category;
            document.querySelectorAll('.emoji-category').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderEmojis(currentCategory);
        });
    });
    
    // Initial render
    renderEmojis(currentCategory);
}

// Render Emojis
function renderEmojis(category) {
    const emojiGrid = document.getElementById('emojiGrid');
    emojiGrid.innerHTML = '';
    
    emojis[category].forEach(emoji => {
        const emojiElement = document.createElement('button');
        emojiElement.className = 'emoji-item';
        emojiElement.textContent = emoji;
        emojiElement.addEventListener('click', () => {
            const messageText = document.getElementById('messageText');
            messageText.value += emoji;
            messageText.focus();
            resetTextareaHeight();
        });
        emojiGrid.appendChild(emojiElement);
    });
}

// Toggle Emoji Picker
function toggleEmojiPicker() {
    emojiPickerVisible = !emojiPickerVisible;
    document.getElementById('emojiPicker').style.display = emojiPickerVisible ? 'block' : 'none';
}

// Profile Modal Functions
function openProfileModal() {
    const modal = document.getElementById('profileModal');
    const userData = contacts.find(c => c.id === currentUser.uid) || {};
    
    document.getElementById('userNameInput').value = userData.displayName || '';
    document.getElementById('userStatusInput').value = userData.status || '';
    document.getElementById('profileAvatarPreview').src = userData.photoURL || 'default-avatar.png';
    
    modal.style.display = 'flex';
    closeSidebar();
}

function closeProfileModal() {
    document.getElementById('profileModal').style.display = 'none';
}

async function saveProfile() {
    const name = document.getElementById('userNameInput').value.trim();
    const status = document.getElementById('userStatusInput').value.trim();
    
    if (!name) {
        alert('Por favor, insira um nome');
        return;
    }
    
    try {
        await db.collection('users').doc(currentUser.uid).update({
            displayName: name,
            status: status
        });
        
        // Update UI
        document.getElementById('currentUserName').textContent = name;
        document.getElementById('currentUserStatusText').textContent = status || 'Online';
        
        closeProfileModal();
        alert('Perfil atualizado com sucesso!');
        
    } catch (error) {
        console.error('Error updating profile:', error);
        alert('Erro ao atualizar perfil');
    }
}

// Utility Functions
function formatTime(date) {
    if (!date) return '';
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatLastSeen(timestamp) {
    if (!timestamp) return 'Há muito tempo';
    
    const now = new Date();
    const lastSeen = timestamp.toDate();
    const diffMs = now - lastSeen;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Agora mesmo';
    if (diffMins < 60) return `Há ${diffMins} min`;
    if (diffHours < 24) return `Há ${diffHours} h`;
    if (diffDays < 7) return `Há ${diffDays} d`;
    
    return lastSeen.toLocaleDateString('pt-BR');
}

function formatMessageContent(content) {
    // Simple URL detection
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return content.replace(urlRegex, '<a href="$1" target="_blank" style="color: #ff6b35; text-decoration: underline;">$1</a>');
}

function resetTextareaHeight() {
    const textarea = document.getElementById('messageText');
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
}

function scrollToBottom() {
    const messagesContainer = document.getElementById('messagesContainer');
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function playNotificationSound() {
    const sound = document.getElementById('notificationSound');
    if (sound) {
        sound.currentTime = 0;
        sound.play().catch(e => console.log('Audio play failed:', e));
    }
}

function showNotification(message) {
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Lumix Chat', {
            body: message,
            icon: 'lumixlogo.png'
        });
    }
}

// Request notification permission
if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
}

// View Image Fullscreen
function viewImage(src) {
    const viewer = document.createElement('div');
    viewer.className = 'image-viewer';
    viewer.style.display = 'flex';
    viewer.innerHTML = `
        <img src="${src}" alt="Imagem">
        <button class="close-viewer">&times;</button>
    `;
    
    viewer.querySelector('.close-viewer').addEventListener('click', () => {
        document.body.removeChild(viewer);
    });
    
    viewer.addEventListener('click', (e) => {
        if (e.target === viewer) {
            document.body.removeChild(viewer);
        }
    });
    
    document.body.appendChild(viewer);
}

// Handle beforeunload - set user offline
window.addEventListener('beforeunload', async () => {
    if (currentUser) {
        await db.collection('users').doc(currentUser.uid).update({
            isOnline: false,
            lastSeen: firebase.firestore.FieldValue.serverTimestamp()
        });
    }
});

// Handle page visibility change
document.addEventListener('visibilitychange', async () => {
    if (currentUser) {
        if (document.hidden) {
            await db.collection('users').doc(currentUser.uid).update({
                isOnline: false,
                lastSeen: firebase.firestore.FieldValue.serverTimestamp()
            });
        } else {
            await db.collection('users').doc(currentUser.uid).update({
                isOnline: true,
                lastSeen: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
    }
});

// Swipe gestures for mobile
let touchStartX = 0;
let touchEndX = 0;

document.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].screenX;
});

document.addEventListener('touchend', e => {
    touchEndX = e.changedTouches[0].screenX;
    handleSwipe();
});

function handleSwipe() {
    const swipeThreshold = 50;
    const swipeDistance = touchEndX - touchStartX;
    
    // Swipe da esquerda para direita para abrir sidebar
    if (swipeDistance > swipeThreshold && touchStartX < 50 && window.innerWidth <= 768) {
        openSidebar();
    }
    
    // Swipe da direita para esquerda para fechar sidebar
    if (swipeDistance < -swipeThreshold && window.innerWidth <= 768) {
        closeSidebar();
    }
}

console.log('Lumix Chat inicializado com sucesso! 🚀');
const socket = io();

// State management
let currentUser = JSON.parse(localStorage.getItem('parhub_user')) || null;
let editingMessageId = null;

// UI Elements
const onboarding = document.getElementById('onboarding');
const nameInput = document.getElementById('nameInput');
const joinBtn = document.getElementById('joinBtn');
const sections = document.querySelectorAll('.section');
const navBtns = document.querySelectorAll('.nav-btn');
const userNameDisplays = document.querySelectorAll('.user-name');
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
const scrollToBottomBtn = document.getElementById('scrollToBottomBtn');
const fileUpload = document.getElementById('fileUpload');
const fileList = document.getElementById('fileList');
const fileSearch = document.getElementById('fileSearch');
const chatFileUpload = document.getElementById('chatFileUpload');
const editName = document.getElementById('editName');
const updateProfileBtn = document.getElementById('updateProfileBtn');
const logoutBtn = document.getElementById('logoutBtn');
const recentMessage = document.getElementById('recentMessage');
const avatarPicker = document.getElementById('avatarPicker');
const userAvatarDisplay = document.getElementById('userAvatar');
const sidebarAvatar = document.getElementById('sidebarAvatar');
const mobileAvatar = document.getElementById('mobileAvatar');
const filePreviewModal = document.getElementById('filePreviewModal');
const closePreviewBtn = document.getElementById('closePreviewBtn');
const confirmShareBtn = document.getElementById('confirmShareBtn');
const fileCaption = document.getElementById('fileCaption');
const previewContent = document.getElementById('previewContent');


const AVATARS = ['👋', '👨‍💻', '👩‍💻', '🐱', '🐶', '🦊', '🦁', '🤖', '🚀', '🌈'];
let selectedAvatar = '👋';

// Anti-spam state
const spamState = {
    messageCount: 0,
    burstCount: 0,
    lastMessageTime: 0,
    lastFileUploadTime: 0,
    lockoutUntil: 0,
    uploadedHashes: new Set()
};

// --- Initialization ---

window.onload = () => {
    if (!currentUser) {
        onboarding.classList.remove('hidden');
    } else {
        initSession();
    }
    // Set initial active state correctly
    switchSection('home');
    loadFiles();
    loadMessages();
};

function initSession() {
    onboarding.classList.add('hidden');
    userNameDisplays.forEach(el => el.textContent = currentUser.name);
    editName.value = currentUser.name;
    selectedAvatar = currentUser.avatar || '👋';

    // Update all avatar displays
    [userAvatarDisplay, sidebarAvatar, mobileAvatar].forEach(el => {
        if (el) el.textContent = selectedAvatar;
    });

    renderAvatarPicker();

    // Sync with server
    fetch('/api/identity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(currentUser)
    })
        .then(res => res.json())
        .then(data => {
            currentUser = data;
            localStorage.setItem('parhub_user', JSON.stringify(currentUser));
            socket.emit('join', currentUser);
        });
}

// --- Navigation ---

function switchSection(id) {
    // Hide all sections first
    const allSections = document.querySelectorAll('.section');
    allSections.forEach(s => {
        s.classList.remove('active');
        s.style.display = 'none'; // Force hide
    });

    const target = document.getElementById(id);
    if (target) {
        if (id === 'chat') {
            target.style.display = 'flex';
        } else {
            target.style.display = target.classList.contains('flex') ? 'flex' : 'block';
        }
        // Use a small timeout to allow display change to take effect for transition
        setTimeout(() => {
            target.classList.add('active');
        }, 10);

        // Smooth scroll to top on section change
        const main = document.getElementById('mainContent');
        if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
    }
    updateNavUI(id);
}

function updateNavUI(id) {
    const allNavBtns = document.querySelectorAll('.nav-btn');
    allNavBtns.forEach(btn => {
        if (btn.dataset.section === id) {
            btn.classList.add('nav-active');
            btn.classList.add('text-red-600');
            btn.classList.remove('text-slate-500', 'text-slate-600');
        } else {
            btn.classList.remove('nav-active');
            btn.classList.remove('text-red-600');
            btn.classList.add('text-slate-500');
        }
    });
}

// Re-attach listeners to all nav buttons (sidebar + mobile)
document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.onclick = () => switchSection(btn.dataset.section);
});

// --- Identity logic ---

joinBtn.onclick = () => {
    const name = nameInput.value.trim();
    if (name) {
        const userId = (typeof crypto !== 'undefined' && crypto.randomUUID)
            ? crypto.randomUUID()
            : 'user-' + Date.now() + '-' + Math.floor(Math.random() * 1000);

        currentUser = { name, id: userId, avatar: selectedAvatar };
        initSession();
    }
};

updateProfileBtn.onclick = () => {
    const newName = editName.value.trim();
    if (newName) {
        currentUser.name = newName;
        currentUser.avatar = selectedAvatar;
        initSession();
        // Visual feedback
        const btn = updateProfileBtn;
        const originalContent = btn.innerHTML;
        btn.innerHTML = '✨ Identity Synced!';
        btn.classList.replace('btn-gradient', 'bg-emerald-500');
        setTimeout(() => {
            btn.innerHTML = originalContent;
            btn.classList.replace('bg-emerald-500', 'btn-gradient');
        }, 2000);
    }
};

function renderAvatarPicker() {
    if (!avatarPicker) return;
    avatarPicker.innerHTML = '';
    AVATARS.forEach(ava => {
        const btn = document.createElement('button');
        btn.className = `w-14 h-14 flex items-center justify-center text-3xl rounded-2xl border-2 transition-all ${selectedAvatar === ava ? 'border-red-600 bg-red-50 shadow-inner' : 'border-slate-100 hover:border-slate-300 bg-slate-50'}`;
        btn.textContent = ava;
        btn.onclick = () => {
            selectedAvatar = ava;
            renderAvatarPicker();
        };
        avatarPicker.appendChild(btn);
    });
}

logoutBtn.onclick = () => {
    const originalContent = logoutBtn.innerHTML;
    logoutBtn.innerHTML = '⚠️ Click again to Reset';
    logoutBtn.classList.replace('hover:bg-red-50', 'bg-red-500');
    logoutBtn.classList.replace('text-slate-400', 'text-white');

    // Reset after 3 seconds if not clicked again
    const timer = setTimeout(() => {
        logoutBtn.innerHTML = originalContent;
        logoutBtn.classList.replace('bg-red-500', 'hover:bg-red-50');
        logoutBtn.classList.replace('text-white', 'text-slate-400');
        logoutBtn.onclick = originalLogout;
    }, 3000);

    const originalLogout = logoutBtn.onclick;
    logoutBtn.onclick = () => {
        clearTimeout(timer);
        localStorage.removeItem('parhub_user');
        window.location.reload();
    };
};

// --- Chat Logic ---

function sendMessage(fileData = null, textOverride = null) {
    const now = Date.now();

    if (editingMessageId) {
        const text = chatInput.value.trim();
        if (text && currentUser) {
            socket.emit('editMessage', { id: editingMessageId, text, userId: currentUser.id });
            cancelEdit();
        }
        return;
    }

    // Check for active lockout
    if (now < spamState.lockoutUntil) {
        const remaining = Math.ceil((spamState.lockoutUntil - now) / 1000);
        showToast(`Spam protection active. Wait ${remaining}s`, 'error');
        return;
    }

    // Anti-spam: Rate limiting & Burst detection
    if (now - spamState.lastMessageTime < 1000) { // messages within 1s
        spamState.burstCount++;
        if (spamState.burstCount > 5) { // 5 messages in <5s roughly
            showToast('Slow down! Burst limit reached.', 'error');
            return;
        }
    } else {
        spamState.burstCount = 0;
    }

    // The "100 times without break" rule
    spamState.messageCount++;
    if (spamState.messageCount >= 100) {
        spamState.lockoutUntil = now + 30000; // 30s lockout
        spamState.messageCount = 0;
        showToast('System blocked for 30s due to flood spam.', 'error');
        return;
    }

    // Reset total counter if they take a break (e.g. 10s of silence)
    if (now - spamState.lastMessageTime > 10000) {
        spamState.messageCount = 0;
    }

    const text = textOverride !== null ? textOverride : chatInput.value.trim();
    if ((text || fileData) && currentUser) {
        const msg = {
            userId: currentUser.id,
            userName: currentUser.name,
            avatar: currentUser.avatar || '👤',
            text: text,
            file: fileData // { id, originalName, filename, size, mimetype }
        };
        socket.emit('chatMessage', msg);
        if (textOverride === null) chatInput.value = '';
        spamState.lastMessageTime = now;
    }
}

function cancelEdit() {
    editingMessageId = null;
    chatInput.value = '';
    sendBtn.innerHTML = `<i data-lucide="send" class="w-5 h-5"></i>`;
    lucide.createIcons();
}

function showToast(msg, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `fixed top-10 left-1/2 -translate-x-1/2 px-8 py-4 rounded-2xl shadow-2xl z-[200] animate-in slide-in-from-top-10 duration-500 font-bold ${type === 'error' ? 'bg-red-600 text-white' : 'bg-slate-800 text-white'}`;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.classList.replace('animate-in', 'animate-out');
        toast.classList.add('fade-out', 'slide-out-to-top-10');
        setTimeout(() => toast.remove(), 500);
    }, 3000);
}

sendBtn.onclick = () => sendMessage();
chatInput.onkeypress = (e) => {
    if (e.key === 'Enter') sendMessage();
};

socket.on('chatMessage', (msg) => {
    const isAtBottom = chatMessages.scrollHeight - chatMessages.scrollTop <= chatMessages.clientHeight + 100;

    // Check if we need to add a date divider
    const lastDate = chatMessages.dataset.lastDate;
    const msgDate = new Date(msg.timestamp).toDateString();

    if (lastDate !== msgDate) {
        addDateDivider(msgDate);
        chatMessages.dataset.lastDate = msgDate;
    }

    appendMessage(msg);
    updateRecentMessage(msg);

    if (isAtBottom) {
        scrollToBottom();
    } else if (msg.userId !== currentUser.id) {
        showScrollBtn();
    }
});

socket.on('messageEdited', (data) => {
    const msgEl = document.querySelector(`[data-msg-id="${data.id}"]`);
    if (msgEl) {
        const textEl = msgEl.querySelector('.msg-text');
        if (textEl) {
            textEl.textContent = data.text;
            textEl.classList.add('animate-pulse');
            setTimeout(() => textEl.classList.remove('animate-pulse'), 2000);

            // Add edited label if not exists
            if (!textEl.querySelector('.edited-label')) {
                const label = document.createElement('span');
                label.className = 'edited-label text-[8px] opacity-40 italic ml-1 select-none';
                label.textContent = '(edited)';
                textEl.appendChild(label);
            }
        }
    }
});

socket.on('messageDeleted', (data) => {
    const msgEl = document.querySelector(`[data-msg-id="${data.id}"]`);
    if (msgEl) {
        msgEl.classList.add('opacity-0', 'scale-90');
        setTimeout(() => msgEl.remove(), 300);
    }
});

socket.on('userJoined', (user) => {
    if (user.id !== currentUser?.id) {
        showToast(`🚀 ${user.name} joined the hub!`);
    }
});

socket.on('fileUpdated', () => {
    loadFiles();
});

function appendMessage(msg) {
    if (!currentUser) return;
    const isMe = msg.userId === currentUser.id;
    const div = document.createElement('div');
    div.dataset.msgId = msg.id;
    div.className = `flex group/msg ${isMe ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300 mb-6`;

    const avatar = msg.avatar || '👤';
    let contentHtml = msg.text ? `<p class="msg-text text-sm md:text-base leading-relaxed font-medium">${msg.text}</p>` : '';

    if (msg.file) {
        const file = msg.file;
        const fileName = file.originalName || file.originalname || 'Shared File';
        const fileSize = file.size ? (file.size / 1024 / 1024).toFixed(2) + ' MB' : 'Size unknown';
        const mimetype = file.mimetype || '';
        const isImg = mimetype.startsWith('image/');

        if (isImg) {
            contentHtml = `
                ${msg.text ? `<p class="msg-text text-sm md:text-base leading-relaxed font-medium mb-3">${msg.text}</p>` : ''}
                <div class="relative rounded-2xl overflow-hidden border border-slate-100/20 shadow-lg group/img">
                    <img src="/uploads/${file.filename}" class="max-w-full h-auto max-h-80 object-cover hover:scale-105 transition-transform duration-700 cursor-pointer" onclick="window.open('/uploads/${file.filename}')" />
                    <div class="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center space-x-4">
                        <button onclick="window.open('/uploads/${file.filename}')" class="w-12 h-12 flex items-center justify-center rounded-2xl bg-white/20 hover:bg-white/30 text-white backdrop-blur-md transition-all active:scale-90" title="Open Original">
                            <i data-lucide="maximize-2" class="w-6 h-6"></i>
                        </button>
                        <a href="/uploads/${file.filename}" download="${fileName}" class="w-12 h-12 flex items-center justify-center rounded-2xl bg-white/20 hover:bg-white/30 text-white backdrop-blur-md transition-all active:scale-90" title="Download">
                            <i data-lucide="download" class="w-6 h-6"></i>
                        </a>
                    </div>
                </div>
            `;
        } else {
            // Determine icon based on mimetype
            let icon = 'file-text';
            let color = 'bg-white/20';
            if (mimetype.includes('pdf')) { icon = 'file-type-2'; color = 'bg-red-500/20'; }
            else if (mimetype.includes('zip') || mimetype.includes('archive')) { icon = 'archive'; color = 'bg-amber-500/20'; }
            else if (mimetype.includes('video')) { icon = 'video'; color = 'bg-blue-500/20'; }
            else if (mimetype.includes('audio')) { icon = 'music'; color = 'bg-purple-500/20'; }

            contentHtml = `
                ${msg.text ? `<p class="msg-text text-sm md:text-base leading-relaxed font-medium mb-4">${msg.text}</p>` : ''}
                <div class="flex items-center space-x-4 p-4 ${isMe ? 'bg-white/10' : 'bg-slate-50'} rounded-2xl border ${isMe ? 'border-white/20' : 'border-slate-100'} backdrop-blur-md hover:shadow-lg transition-all duration-300">
                    <div class="w-12 h-12 ${color} rounded-xl flex items-center justify-center shadow-inner">
                        <i data-lucide="${icon}" class="w-6 h-6 ${isMe ? 'text-white' : 'text-indigo-600'}"></i>
                    </div>
                    <div class="flex-1 overflow-hidden min-w-[120px]">
                        <p class="text-sm font-bold truncate ${isMe ? 'text-white' : 'text-slate-800'}">${fileName}</p>
                        <p class="text-[10px] ${isMe ? 'text-white/60' : 'text-slate-500'} font-black uppercase tracking-widest mt-0.5">${fileSize}</p>
                    </div>
                    <a href="/uploads/${file.filename}" download="${fileName}" class="w-10 h-10 flex items-center justify-center rounded-xl ${isMe ? 'bg-white/20 hover:bg-white/40' : 'bg-white border border-slate-200 text-slate-400 hover:text-indigo-600'} transition-all active:scale-90 shadow-sm">
                        <i data-lucide="download" class="w-5 h-5"></i>
                    </a>
                </div>
            `;
        }
    }

    div.innerHTML = `
        <div class="flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[85%] md:max-w-[70%] relative">
            <div class="flex items-center space-x-2 mb-1 px-1">
                ${!isMe ? `<span class="text-xs font-bold text-slate-500 uppercase tracking-wider">${avatar} ${msg.userName}</span>` : ''}
                <span class="text-[10px] text-slate-400 font-bold opacity-0 group-hover/msg:opacity-100 transition-opacity">${new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            
            <div class="flex items-center space-x-2 ${isMe ? 'flex-row' : 'flex-row-reverse'}">
                <!-- Actions -->
                <div class="opacity-0 group-hover/msg:opacity-100 transition-all flex space-x-1">
                    ${isMe ? `
                        <button onclick="startEdit('${msg.id}')" class="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-indigo-600 transition-all">
                            <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                        </button>
                        <button onclick="deleteMsg('${msg.id}', true)" class="p-2 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-600 transition-all">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        </button>
                    ` : `
                        <button onclick="deleteMsg('${msg.id}', false)" class="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-all" title="Delete for me">
                            <i data-lucide="eye-off" class="w-3.5 h-3.5"></i>
                        </button>
                    `}
                </div>

                <div class="p-4 md:p-5 rounded-3xl shadow-sm ${isMe ? 'chat-bubble-me text-white rounded-tr-none shadow-red-500/10' : 'bg-white border border-slate-100 text-slate-800 rounded-tl-none shadow-slate-200/50'}">
                    ${contentHtml}
                </div>
            </div>
        </div>
    `;
    chatMessages.appendChild(div);
    lucide.createIcons();
}

function addDateDivider(dateStr) {
    const div = document.createElement('div');
    div.className = 'flex items-center justify-center my-8 sticky top-0 z-10';
    const isToday = new Date().toDateString() === dateStr;
    const displayDate = isToday ? 'Today' : dateStr;

    div.innerHTML = `
        <div class="px-6 py-2 bg-white/80 backdrop-blur-md rounded-full border border-slate-100 shadow-sm text-[10px] font-black tracking-widest text-slate-400 uppercase">
            ${displayDate}
        </div>
    `;
    chatMessages.appendChild(div);
}

function scrollToBottom() {
    chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: 'smooth' });
    hideScrollBtn();
}

function showScrollBtn() {
    if (scrollToBottomBtn) scrollToBottomBtn.classList.remove('hidden', 'opacity-0', 'scale-90');
}

function hideScrollBtn() {
    if (scrollToBottomBtn) scrollToBottomBtn.classList.add('opacity-0', 'scale-90');
    setTimeout(() => { if (scrollToBottomBtn) scrollToBottomBtn.classList.add('hidden'); }, 300);
}

if (chatMessages) {
    chatMessages.onscroll = () => {
        const isNearBottom = chatMessages.scrollHeight - chatMessages.scrollTop <= chatMessages.clientHeight + 150;
        if (isNearBottom) {
            hideScrollBtn();
        } else {
            // Optional: Show button if they scroll up significantly
            if (chatMessages.scrollHeight - chatMessages.scrollTop > chatMessages.clientHeight + 500) {
                showScrollBtn();
            }
        }
    };
}

if (scrollToBottomBtn) {
    scrollToBottomBtn.onclick = scrollToBottom;
}

window.startEdit = (id) => {
    const msgEl = document.querySelector(`[data-msg-id="${id}"]`);
    if (!msgEl) return;
    const textEl = msgEl.querySelector('.msg-text');
    if (!textEl) return;

    editingMessageId = id;
    chatInput.value = textEl.textContent.replace('(edited)', '').trim();
    chatInput.focus();
    sendBtn.innerHTML = `<i data-lucide="check" class="w-5 h-5"></i>`;
    lucide.createIcons();
    showToast('Editing message...');
};

window.deleteMsg = (id, forEveryone) => {
    if (forEveryone) {
        if (confirm('Delete this message for everyone?')) {
            socket.emit('deleteMessage', { id, userId: currentUser.id });
        }
    } else {
        const msgEl = document.querySelector(`[data-msg-id="${id}"]`);
        if (msgEl) {
            msgEl.classList.add('opacity-0', 'scale-90');
            setTimeout(() => msgEl.remove(), 300);
        }
    }
};

function updateRecentMessage(msg) {
    if (!recentMessage) return;
    const avatar = msg.avatar || '👤';
    const content = msg.text || (msg.file ? `📁 Shared a file: ${msg.file.originalName}` : '...');

    recentMessage.innerHTML = `
        <div class="p-5 bg-indigo-50/50 rounded-3xl border border-indigo-100/50 animate-in zoom-in duration-500">
            <div class="flex items-center space-x-2 mb-2">
                <span class="text-lg">${avatar}</span>
                <span class="text-xs font-bold text-indigo-600 uppercase tracking-widest">${msg.userName}</span>
            </div>
            <p class="text-sm text-slate-600 font-medium line-clamp-2 leading-relaxed">${content}</p>
        </div>
    `;
}

function loadMessages() {
    fetch('/api/messages')
        .then(res => res.json())
        .then(msgs => {
            chatMessages.innerHTML = '';
            let lastDate = null;

            msgs.forEach(msg => {
                const msgDate = new Date(msg.timestamp).toDateString();
                if (lastDate !== msgDate) {
                    addDateDivider(msgDate);
                    lastDate = msgDate;
                }
                appendMessage(msg);
            });
            chatMessages.dataset.lastDate = lastDate;

            if (msgs.length > 0) {
                updateRecentMessage(msgs[msgs.length - 1]);
                scrollToBottom();
            }
        });
}

// --- File Logic ---

// --- Chat File Sharing ---
let pendingFiles = [];

if (chatFileUpload) {
    chatFileUpload.onchange = (e) => {
        const now = Date.now();
        if (now - spamState.lastFileUploadTime < 3000) {
            showToast('Please wait between uploads', 'error');
            return;
        }

        const selectedFiles = Array.from(e.target.files);
        if (selectedFiles.length === 0) return;

        pendingFiles = selectedFiles;
        showFilePreview(pendingFiles);
    };
}

function showFilePreview(files) {
    if (!filePreviewModal || !previewContent) return;

    // Show modal first to ensure it handles any rendering delays
    filePreviewModal.classList.remove('hidden');
    previewContent.innerHTML = '';
    fileCaption.value = '';

    files.forEach(file => {
        const div = document.createElement('div');
        div.className = 'p-4 bg-slate-50/80 rounded-2xl border border-slate-100 flex items-center space-x-4 animate-in slide-in-from-bottom-2 duration-300';

        const isImg = file.type.startsWith('image/');
        let iconHtml = '';

        if (isImg) {
            const imgId = `preview-img-${Math.random().toString(36).substr(2, 9)}`;
            iconHtml = `<div class="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 flex-shrink-0 bg-white shadow-sm">
                            <img id="${imgId}" class="w-full h-full object-cover">
                        </div>`;

            const reader = new FileReader();
            reader.onload = (e) => {
                const img = document.getElementById(imgId);
                if (img) img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        } else {
            let iconName = 'file';
            let colorClass = 'text-indigo-600 bg-indigo-50';
            if (file.type.includes('pdf')) { iconName = 'file-text'; colorClass = 'text-red-600 bg-red-50'; }
            else if (file.type.includes('zip') || file.type.includes('archive')) { iconName = 'archive'; colorClass = 'text-amber-600 bg-amber-50'; }
            else if (file.type.includes('video')) { iconName = 'video'; colorClass = 'text-blue-600 bg-blue-50'; }

            iconHtml = `<div class="w-12 h-12 ${colorClass} rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                            <i data-lucide="${iconName}" class="w-6 h-6"></i>
                        </div>`;
        }

        div.innerHTML = `
            ${iconHtml}
            <div class="flex-1 overflow-hidden">
                <p class="font-bold text-slate-800 text-sm truncate">${file.name}</p>
                <p class="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-0.5">${(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
        `;
        previewContent.appendChild(div);
    });

    if (window.lucide) {
        lucide.createIcons();
    }
}


closePreviewBtn.onclick = () => {
    filePreviewModal.classList.add('hidden');
    chatFileUpload.value = '';
    pendingFiles = [];
};

confirmShareBtn.onclick = async () => {
    if (pendingFiles.length === 0 || !currentUser) return;

    const caption = fileCaption.value.trim();
    const originalContent = confirmShareBtn.innerHTML;
    confirmShareBtn.innerHTML = `<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i><span>Sharing ${pendingFiles.length} files...</span>`;
    confirmShareBtn.disabled = true;
    lucide.createIcons();

    let uploadedCount = 0;

    for (const file of pendingFiles) {
        const fileFingerprint = `${file.name}-${file.size}-${file.lastModified}`;
        // Basic check to prevent immediate double-uploads in a single session
        if (spamState.uploadedHashes.has(fileFingerprint)) continue;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('uploaderId', currentUser.id);
        formData.append('uploaderName', currentUser.name);

        try {
            const res = await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });

            if (!res.ok) throw new Error(`Upload failed for ${file.name}`);
            const data = await res.json();

            const fileMetadata = {
                id: data.id,
                filename: data.filename,
                originalName: data.originalName || data.originalname,
                size: data.size,
                mimetype: data.mimetype
            };

            // Send caption only with the first file to avoid repetition
            sendMessage(fileMetadata, uploadedCount === 0 ? caption : "");

            spamState.uploadedHashes.add(fileFingerprint);
            uploadedCount++;
        } catch (err) {
            showToast(`Error sharing ${file.name}`, 'error');
        }
    }

    spamState.lastFileUploadTime = Date.now();

    // Auto-clear fingerprint protection after 1 minute
    const currentFiles = [...pendingFiles];
    setTimeout(() => {
        currentFiles.forEach(f => {
            const fingerprint = `${f.name}-${f.size}-${f.lastModified}`;
            spamState.uploadedHashes.delete(fingerprint);
        });
    }, 60000);

    filePreviewModal.classList.add('hidden');
    chatFileUpload.value = '';
    pendingFiles = [];
    confirmShareBtn.innerHTML = originalContent;
    confirmShareBtn.disabled = false;
    lucide.createIcons();
};

// --- File Logic ---

fileUpload.onchange = async (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length === 0) return;

    // Show loading state
    const label = fileUpload.parentElement;
    const originalContent = label.innerHTML;
    label.innerHTML = `<i data-lucide="loader-2" class="w-6 h-6 animate-spin"></i><span>Uploading ${selectedFiles.length} files...</span>`;
    lucide.createIcons();

    for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('uploaderId', currentUser.id);
        formData.append('uploaderName', currentUser.name);

        try {
            await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });
        } catch (err) {
            showToast(`Failed to upload ${file.name}`, 'error');
        }
    }

    loadFiles();
    fileUpload.value = '';
    label.innerHTML = originalContent;
    lucide.createIcons();
};

let currentFilter = 'all';

function loadFiles() {
    fetch('/api/files')
        .then(res => res.json())
        .then(files => {
            window.allFiles = files; // Cache for local filtering
            renderFiles(filterFiles(files));
        });
}

function filterFiles(files) {
    if (currentFilter === 'all') return files;
    return files.filter(f => {
        const type = f.mimetype || '';
        if (currentFilter === 'images') return type.startsWith('image/');
        if (currentFilter === 'docs') return type.includes('pdf') || type.includes('word') || type.includes('text') || type.includes('sheet');
        if (currentFilter === 'media') return type.startsWith('video/') || type.startsWith('audio/');
        return true;
    });
}

function setFileFilter(filter) {
    currentFilter = filter;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        if (btn.dataset.filter === filter) {
            btn.classList.add('bg-red-600', 'text-white');
            btn.classList.remove('bg-slate-50', 'text-slate-600');
        } else {
            btn.classList.remove('bg-red-600', 'text-white');
            btn.classList.add('bg-slate-50', 'text-slate-600');
        }
    });
    renderFiles(filterFiles(window.allFiles || []));
}

function renderFiles(files) {
    if (!fileList) return;
    fileList.innerHTML = '';
    if (files.length === 0) {
        fileList.innerHTML = `
            <div class="flex flex-col items-center justify-center py-32 text-slate-300 space-y-4">
                <i data-lucide="box" class="w-16 h-16 opacity-10"></i>
                <p class="text-lg font-bold opacity-30">No files in the vault.</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    files.forEach(file => {
        const div = document.createElement('div');
        div.className = 'p-6 flex items-center justify-between hover:bg-slate-50/80 transition-all group border-b border-slate-100 last:border-0';

        const isImage = file.mimetype.startsWith('image/');
        const fileSize = (file.size / 1024 / 1024).toFixed(2);

        let visualHtml = '';
        if (isImage) {
            visualHtml = `
                <div class="w-16 h-16 rounded-2xl overflow-hidden border border-slate-200 flex-shrink-0 bg-white group-hover:scale-110 transition-transform duration-500 shadow-sm cursor-zoom-in" onclick="window.open('/uploads/${file.filename}')">
                    <img src="/uploads/${file.filename}" class="w-full h-full object-cover">
                </div>
            `;
        } else {
            let icon = 'file-text';
            let color = 'text-blue-500 bg-blue-50';
            const type = file.mimetype || '';
            if (type.includes('pdf')) { icon = 'file-type-2'; color = 'text-red-500 bg-red-50'; }
            else if (type.includes('zip') || type.includes('archive')) { icon = 'archive'; color = 'text-amber-500 bg-amber-50'; }
            else if (type.includes('video')) { icon = 'video'; color = 'text-indigo-500 bg-indigo-50'; }

            visualHtml = `
                <div class="w-16 h-16 ${color} rounded-2xl flex items-center justify-center flex-shrink-0 group-hover:rotate-12 transition-transform duration-500">
                    <i data-lucide="${icon}" class="w-8 h-8"></i>
                </div>
            `;
        }

        div.innerHTML = `
            <div class="flex items-center space-x-6 flex-1 min-w-0">
                ${visualHtml}
                <div class="overflow-hidden">
                    <h4 class="font-bold text-slate-800 truncate text-lg mb-0.5">${file.originalName}</h4>
                    <p class="text-xs text-slate-500 font-medium">
                        <span class="text-indigo-600 font-bold">${fileSize} MB</span> • Shared by <span class="text-slate-700">${file.uploaderName}</span>
                    </p>
                </div>
            </div>
            <div class="flex items-center space-x-3 ml-4">
                <a href="/uploads/${file.filename}" download="${file.originalName}" 
                    class="w-12 h-12 flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-indigo-600 hover:border-indigo-200 hover:shadow-sm transition-all active:scale-90">
                    <i data-lucide="download" class="w-5 h-5"></i>
                </a>
                ${file.uploaderId === (currentUser ? currentUser.id : null) ? `
                    <button onclick="deleteFile('${file.id}')" 
                        class="w-12 h-12 flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 hover:shadow-sm transition-all active:scale-90">
                        <i data-lucide="trash-2" class="w-5 h-5"></i>
                    </button>
                ` : ''}
            </div>
        `;
        fileList.appendChild(div);
    });
    lucide.createIcons();
}

async function deleteFile(id) {
    if (!confirm('Permanently delete this file from the hub?')) return;
    try {
        await fetch(`/api/files/${id}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ uploaderId: currentUser.id })
        });
        loadFiles();
    } catch (e) { console.error(e); }
}

if (fileSearch) {
    fileSearch.oninput = (e) => {
        const term = e.target.value.toLowerCase();
        const rows = fileList.querySelectorAll('.group');
        rows.forEach(row => {
            const text = row.innerText.toLowerCase();
            row.style.display = text.includes(term) ? 'flex' : 'none';
        });
    };
}

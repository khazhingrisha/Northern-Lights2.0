// ============================================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
// ============================================

let roomsData = [];
let currentLanguage = localStorage.getItem('language') || 'ru';
let authToken = localStorage.getItem('authToken');
let currentUser = localStorage.getItem('currentUser') ? JSON.parse(localStorage.getItem('currentUser')) : null;
let API_URL = 'http://localhost:3000/api';
let cancelBookingId = null;

// Демо-бронирования (используются если сервер недоступен)
let demoBookings = [
    {
        id: 1,
        roomId: 1,
        guestName: 'Иванов Иван',
        guestEmail: 'user@mail.ru',
        guestPhone: '+7 (999) 123-45-67',
        checkin: '2024-03-15',
        checkout: '2024-03-18',
        adults: 2,
        children: 0,
        totalPrice: 13500,
        paymentMethod: 'card',
        status: 'confirmed',
        specialRequests: '',
        breakfast: true,
        checkinTime: '14:00',
        checkoutTime: '12:00',
        createdAt: '2024-03-10'
    },
    {
        id: 2,
        roomId: 3,
        guestName: 'Петров Петр',
        guestEmail: 'user@mail.ru',
        guestPhone: '+7 (999) 987-65-43',
        checkin: '2024-03-20',
        checkout: '2024-03-25',
        adults: 2,
        children: 1,
        totalPrice: 60000,
        paymentMethod: 'qr',
        status: 'pending',
        specialRequests: 'Нужен детский манеж',
        breakfast: true,
        checkinTime: '15:00',
        checkoutTime: '11:00',
        createdAt: '2024-03-12'
    }
];

// Демо-пользователь для быстрого тестирования
let demoUsers = [
    {
        id: 1,
        fullName: 'Администратор',
        email: 'admin@hotel.com',
        phone: '+7 (999) 111-22-33',
        password: 'Admin123!',
        role: 'admin',
        createdAt: '2024-01-01'
    },
    {
        id: 2,
        fullName: 'Иванов Иван Иванович',
        email: 'user@mail.ru',
        phone: '+7 (999) 123-45-67',
        password: 'User123!',
        role: 'user',
        createdAt: '2024-02-15'
    }
];

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Инициализация приложения...');
    console.log('Текущий язык:', currentLanguage);
    setLanguage(currentLanguage);
    initializeApp();
});

async function initializeApp() {
    try {
        console.log('🔄 Загрузка номеров...');
        await loadRoomsFromAPI();
        console.log('✅ Номера загружены:', roomsData.length);
        
        // Проверка аутентификации
        if (authToken && currentUser) {
            updateAuthUI();
            await loadUserBookings();
        } else {
            updateAuthUI();
        }
        
        // Настройка интерфейса
        setupEventListeners();
        setupDates();
        populateRoomSelect();
        
        console.log('✅ Приложение инициализировано');
    } catch (error) {
        console.error('❌ Ошибка инициализации:', error);
        console.log('🔄 Загружаем демо-номера...');
        loadDemoRooms();
        showMessage('Используется демо-режим. Запустите сервер для полной функциональности.', 'warning');
    }
}

// ============================================
// ФУНКЦИИ ИНТЕРФЕЙСА
// ============================================

// Установка языка
function setLanguage(lang) {
    currentLanguage = lang;
    document.documentElement.lang = lang;
    localStorage.setItem('language', lang);
    
    document.body.classList.remove('lang-ru', 'lang-en');
    document.body.classList.add(`lang-${lang}`);
    
    const langSwitch = document.getElementById('langSwitch');
    if (langSwitch) {
        const langText = lang === 'ru' ? 'EN' : 'RU';
        langSwitch.innerHTML = `<i class="fas fa-language"></i> <span class="current-lang">${langText}</span>`;
    }
    
    updateAllTexts();
}

// Обновление всех текстов
function updateAllTexts() {
    displayRooms();
    displayBookings();
    updateAuthUI();
}

// Обновление интерфейса авторизации
function updateAuthUI() {
    const adminBtn = document.querySelector('.admin-btn');
    const nav = document.querySelector('.nav');
    
    // Удаляем старую кнопку выхода если есть
    const oldLogoutBtn = document.querySelector('.logout-btn');
    if (oldLogoutBtn) {
        oldLogoutBtn.remove();
    }
    
    if (adminBtn) {
        if (currentUser) {
            if (currentUser.role === 'admin') {
                adminBtn.innerHTML = `<i class="fas fa-cog"></i> <span class="ru-text">Админ</span><span class="en-text">Admin</span>`;
                adminBtn.href = "admin-panel.html";
            } else {
                adminBtn.innerHTML = `<i class="fas fa-user"></i> ${currentUser.fullName.split(' ')[0]}`;
                adminBtn.href = "#";
                adminBtn.onclick = (e) => {
                    e.preventDefault();
                    showUserProfileModal();
                };
            }
            
            // Добавляем кнопку выхода
            const logoutBtn = document.createElement('a');
            logoutBtn.className = 'logout-btn';
            logoutBtn.href = '#';
            logoutBtn.innerHTML = `<i class="fas fa-sign-out-alt"></i> <span class="ru-text">Выйти</span><span class="en-text">Logout</span>`;
            logoutBtn.onclick = (e) => {
                e.preventDefault();
                logout();
            };
            
            // Вставляем кнопку выхода перед переключателем языка
            const langSwitch = document.getElementById('langSwitch');
            if (langSwitch && nav.contains(langSwitch)) {
                nav.insertBefore(logoutBtn, langSwitch);
            } else {
                nav.appendChild(logoutBtn);
            }
        } else {
            adminBtn.innerHTML = `<i class="fas fa-sign-in-alt"></i> <span class="ru-text">Войти</span><span class="en-text">Login</span>`;
            adminBtn.href = "#";
            adminBtn.onclick = (e) => {
                e.preventDefault();
                showLoginModal();
            };
        }
    }
}

// ============================================
// API ФУНКЦИИ
// ============================================

// Базовый запрос к API
async function apiRequest(endpoint, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    
    if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
    }
    
    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers
        });
        
        if (response.status === 401) {
            // Токен истек
            handleLogout();
            throw new Error('Сессия истекла. Пожалуйста, войдите снова.');
        }
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ 
                message: `Ошибка ${response.status}` 
            }));
            throw new Error(errorData.message || 'Ошибка сервера');
        }
        
        return await response.json();
    } catch (error) {
        console.error(`❌ API ошибка (${endpoint}):`, error.message);
        showMessage(error.message, 'error');
        throw error;
    }
}

// Загрузка номеров с сервера
async function loadRoomsFromAPI() {
    try {
        const response = await fetch(`${API_URL}/rooms`);
        if (!response.ok) throw new Error('Не удалось загрузить номера');
        
        const data = await response.json();
        if (data.success) {
            roomsData = data.data;
            displayRooms();
            return roomsData;
        } else {
            throw new Error(data.message || 'Ошибка загрузки номеров');
        }
    } catch (error) {
        console.warn('⚠️ Используем демо-номера:', error.message);
        // Используем демо-данные если сервер недоступен
        loadDemoRooms();
        return roomsData;
    }
}

// Загрузка бронирований пользователя
async function loadUserBookings() {
    try {
        if (!currentUser) return;
        
        const data = await apiRequest(`/bookings?userId=${currentUser.id}`);
        if (data.success) {
            displayBookings(data.data);
        }
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
        // Используем демо-бронирования если сервер недоступен
        const userBookings = demoBookings.filter(b => b.guestEmail === currentUser.email);
        displayBookings(userBookings);
    }
}

// Вход через API
async function apiLogin(email, password) {
    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            authToken = data.token;
            currentUser = data.user;
            
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            updateAuthUI();
            await loadUserBookings();
            
            return { success: true, message: data.message };
        } else {
            return { success: false, message: data.message };
        }
    } catch (error) {
        console.error('Ошибка входа:', error);
        // Демо-режим: проверяем локальные данные
        const user = demoUsers.find(u => u.email === email && u.password === password);
        if (user) {
            authToken = 'demo-token-' + Date.now();
            currentUser = { ...user };
            delete currentUser.password; // Не храним пароль в currentUser
            
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            updateAuthUI();
            await loadUserBookings();
            
            return { 
                success: true, 
                message: currentLanguage === 'ru' ? 'Вход выполнен успешно (демо-режим)' : 'Login successful (demo mode)' 
            };
        }
        
        return { 
            success: false, 
            message: currentLanguage === 'ru' 
                ? 'Неверный email или пароль' 
                : 'Invalid email or password' 
        };
    }
}

// Регистрация через API
async function apiRegister(userData) {
    try {
        const response = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            authToken = data.token;
            currentUser = data.user;
            
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            updateAuthUI();
            
            return { success: true, message: data.message };
        } else {
            return { success: false, message: data.message };
        }
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        // Демо-режим: создаем нового пользователя
        const newUser = {
            id: demoUsers.length + 1,
            ...userData,
            role: 'user',
            createdAt: new Date().toISOString().split('T')[0]
        };
        
        demoUsers.push(newUser);
        authToken = 'demo-token-' + Date.now();
        currentUser = { ...newUser };
        delete currentUser.password;
        
        localStorage.setItem('authToken', authToken);
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        updateAuthUI();
        
        return { 
            success: true, 
            message: currentLanguage === 'ru' 
                ? 'Регистрация выполнена успешно (демо-режим)' 
                : 'Registration successful (demo mode)' 
        };
    }
}

// Создание бронирования через API
async function apiCreateBooking(bookingData) {
    try {
        const response = await fetch(`${API_URL}/bookings`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(bookingData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            await loadUserBookings();
            return { success: true, data: data.data, message: data.message };
        } else {
            return { success: false, message: data.message };
        }
    } catch (error) {
        console.error('Ошибка создания бронирования:', error);
        // Демо-режим: создаем локальное бронирование
        const newBooking = {
            id: demoBookings.length + 1,
            ...bookingData,
            status: 'confirmed',
            createdAt: new Date().toISOString().split('T')[0]
        };
        
        demoBookings.push(newBooking);
        await loadUserBookings();
        
        return { 
            success: true, 
            data: newBooking,
            message: currentLanguage === 'ru' 
                ? 'Бронирование создано (демо-режим)' 
                : 'Booking created (demo mode)' 
        };
    }
}

// Отмена бронирования через API
async function apiCancelBooking(bookingId) {
    try {
        const response = await fetch(`${API_URL}/admin/bookings/${bookingId}`, {
            method: 'DELETE',
            headers: { 
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        const data = await response.json();
        
        if (data.success) {
            await loadUserBookings();
            return { success: true, message: data.message };
        } else {
            return { success: false, message: data.message };
        }
    } catch (error) {
        console.error('Ошибка отмены бронирования:', error);
        // Демо-режим: обновляем статус локально
        const bookingIndex = demoBookings.findIndex(b => b.id == bookingId);
        if (bookingIndex !== -1) {
            demoBookings[bookingIndex].status = 'cancelled';
            await loadUserBookings();
            return { 
                success: true, 
                message: currentLanguage === 'ru' 
                    ? 'Бронирование отменено (демо-режим)' 
                    : 'Booking cancelled (demo mode)' 
            };
        }
        
        return { 
            success: false, 
            message: currentLanguage === 'ru' 
                ? 'Бронирование не найдено' 
                : 'Booking not found' 
        };
    }
}

// ============================================
// ДЕМО-РЕЖИМ (если сервер недоступен)
// ============================================

function loadDemoRooms() {
    roomsData = [
        {
            id: 1,
            name: { ru: "Стандартный номер", en: "Standard Room" },
            description: { 
                ru: "Уютный номер с современным дизайном, идеально подходящий для деловых поездок и короткого отдыха. Вид на город.",
                en: "Cozy room with modern design, perfect for business trips and short stays. City view."
            },
            price: 4500,
            area: "25 м²",
            capacity: 2,
            rating: 4.2,
            type: "standard",
            features: [
                { ru: "Кондиционер", en: "Air Conditioning" },
                { ru: "Бесплатный Wi-Fi", en: "Free Wi-Fi" },
                { ru: "Сейф", en: "Safe" },
                { ru: "Телевизор", en: "TV" },
                { ru: "Мини-бар", en: "Minibar" }
            ],
            images: [
                { url: "images/room-standard.jpg", alt: "Стандартный номер", isMain: true },
                { url: "images/room-standard1.jpg", alt: "Стандартный номер вид 1" },
                { url: "images/room-standard2.jpg", alt: "Стандартный номер вид 2" }
            ],
            available: true
        },
        {
            id: 2,
            name: { ru: "Джуниор Сьют", en: "Junior Suite" },
            description: { 
                ru: "Просторный номер с зоной отдыха и панорамным видом на город. Идеален для романтического отдыха.",
                en: "Spacious room with seating area and panoramic city view. Perfect for romantic getaways."
            },
            price: 7500,
            area: "40 м²",
            capacity: 3,
            rating: 4.7,
            type: "junior",
            features: [
                { ru: "Панорамные окна", en: "Panoramic Windows" },
                { ru: "Джакузи", en: "Jacuzzi" },
                { ru: "Кофемашина", en: "Coffee Machine" },
                { ru: "Халаты и тапочки", en: "Bathrobes & Slippers" },
                { ru: "Завтрак включен", en: "Breakfast Included" }
            ],
            images: [
                { url: "images/junior-suite.jpg", alt: "Джуниор сьют", isMain: true },
                { url: "images/junior-suite1.jpg", alt: "Джуниор сьют вид 1" },
                { url: "images/junior-suite2.jpg", alt: "Джуниор сьют вид 2" }
            ],
            available: true
        },
        {
            id: 3,
            name: { ru: "Люкс", en: "Luxury Suite" },
            description: { 
                ru: "Роскошный номер с отдельной гостиной зоной, спальней и ванной комнатой с джакузи.",
                en: "Luxurious suite with separate living area, bedroom, and bathroom with jacuzzi."
            },
            price: 12000,
            area: "65 м²",
            capacity: 4,
            rating: 4.9,
            type: "luxe",
            features: [
                { ru: "Отдельная гостиная", en: "Separate Living Room" },
                { ru: "Вид на северное сияние", en: "Aurora Borealis View" },
                { ru: "Персональный дворецкий", en: "Personal Butler" },
                { ru: "Премиум косметика", en: "Premium Toiletries" },
                { ru: "Эксклюзивный доступ в СПА", en: "Exclusive SPA Access" }
            ],
            images: [
                { url: "images/luxe.jpg", alt: "Люкс", isMain: true },
                { url: "images/luxe1.jpg", alt: "Люкс вид 1" },
                { url: "images/luxe2.jpg", alt: "Люкс вид 2" }
            ],
            available: true
        },
        {
            id: 4,
            name: { ru: "Сьют", en: "Suite" },
            description: { 
                ru: "Эксклюзивный двухкомнатный номер с видом на северное сияние и премиальным сервисом.",
                en: "Exclusive two-room suite with aurora borealis view and premium service."
            },
            price: 18000,
            area: "90 м²",
            capacity: 4,
            rating: 5.0,
            type: "suite",
            features: [
                { ru: "Приватная терраса", en: "Private Terrace" },
                { ru: "Камин", en: "Fireplace" },
                { ru: "Домашний кинотеатр", en: "Home Theater" },
                { ru: "Сауна", en: "Sauna" },
                { ru: "Личный гид", en: "Personal Guide" },
                { ru: "VIP трансфер", en: "VIP Transfer" }
            ],
            images: [
                { url: "images/room-suite.jpg", alt: "Сьют", isMain: true },
                { url: "images/room-suite1.jpg", alt: "Сьют вид 1" },
                { url: "images/room-suite2.jpg", alt: "Сьют вид 2" },
                { url: "images/room-suite3.jpeg", alt: "Сьют вид 3" }
            ],
            available: true
        }
    ];
    
    displayRooms();
}

// ============================================
// ОТОБРАЖЕНИЕ ДАННЫХ
// ============================================

// Отображение номеров
function displayRooms() {
    const grid = document.getElementById('roomsGrid');
    if (!grid) {
        console.log('❌ Не найден элемент roomsGrid!');
        return;
    }
    
    console.log('🔄 Отображаем номера...', roomsData);
    
    // Если нет данных - загружаем демо
    if (!roomsData || roomsData.length === 0) {
        console.log('⚠️ Нет данных о номерах, загружаем демо...');
        loadDemoRooms();
        return;
    }
    
    grid.innerHTML = '';
    
    roomsData.forEach((room, index) => {
        console.log(`Номер ${index + 1}:`, room);
        
        const card = document.createElement('div');
        card.className = 'room-card';
        card.dataset.roomId = room.id;
        
        const roomName = currentLanguage === 'ru' ? room.name?.ru || 'Номер' : room.name?.en || 'Room';
        const roomDesc = currentLanguage === 'ru' ? room.description?.ru || '' : room.description?.en || '';
        
        // Создаем карточку номера
        card.innerHTML = `
            <div class="room-img">
                <img src="${room.images?.[0]?.url || 'images/room-standard.jpg'}" 
                     alt="${roomName}" 
                     style="width: 100%; height: 300px; object-fit: cover;">
                <div class="room-badge">${room.type || 'Номер'}</div>
                <button class="view-photos-btn" data-room-id="${room.id}">
                    <i class="fas fa-images"></i> 
                    ${currentLanguage === 'ru' ? 'Фото' : 'Photos'}
                </button>
            </div>
            <div class="room-info">
                <div class="room-header">
                    <h3 class="room-title">${roomName}</h3>
                    <div class="room-price">
                        ${room.price || 0} ₽
                        <span>/${currentLanguage === 'ru' ? 'ночь' : 'night'}</span>
                    </div>
                </div>
                <div class="room-area">
                    <i class="fas fa-ruler-combined"></i> ${room.area || '25 м²'}
                </div>
                <div class="room-rating">
                    ${generateStarRating(room.rating || 4.0)}
                </div>
                <p class="room-desc">${roomDesc}</p>
                <div class="room-features">
                    ${room.features ? room.features.slice(0, 3).map(feature => `
                        <div class="feature">
                            <i class="fas fa-check"></i> ${currentLanguage === 'ru' ? feature.ru : feature.en}
                        </div>
                    `).join('') : ''}
                </div>
                <div class="room-footer">
                    <div class="room-capacity">
                        <i class="fas fa-user-friends"></i> 
                        ${room.capacity || 2} ${currentLanguage === 'ru' ? 'человек' : 'persons'}
                    </div>
                    <button class="select-btn" data-id="${room.id}">
                        <i class="fas fa-check"></i> 
                        ${currentLanguage === 'ru' ? 'Выбрать' : 'Select'}
                    </button>
                </div>
            </div>
        `;
        
        // Добавляем обработчики событий
        const selectBtn = card.querySelector('.select-btn');
        if (selectBtn) {
            selectBtn.addEventListener('click', function() {
                selectRoom(this.dataset.id);
            });
        }
        
        const viewPhotosBtn = card.querySelector('.view-photos-btn');
        if (viewPhotosBtn) {
            viewPhotosBtn.addEventListener('click', function() {
                showRoomPhotos(this.dataset.roomId);
            });
        }
        
        grid.appendChild(card);
    });
}

// Генерация звездного рейтинга
function generateStarRating(rating) {
    let stars = '';
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    
    for (let i = 0; i < fullStars; i++) {
        stars += '<i class="fas fa-star" style="color: var(--northern-gold);"></i>';
    }
    
    if (hasHalfStar) {
        stars += '<i class="fas fa-star-half-alt" style="color: var(--northern-gold);"></i>';
    }
    
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    for (let i = 0; i < emptyStars; i++) {
        stars += '<i class="far fa-star" style="color: var(--northern-gold);"></i>';
    }
    
    stars += ` <span style="color: #666; font-size: 14px;">${rating.toFixed(1)}</span>`;
    return stars;
}

// Показать фото номера
function showRoomPhotos(roomId) {
    const room = roomsData.find(r => r.id == roomId);
    if (!room) return;
    
    const title = document.getElementById('roomPhotosTitle');
    const titleEn = document.getElementById('roomPhotosTitleEn');
    const gallery = document.getElementById('roomPhotosGallery');
    
    const roomName = currentLanguage === 'ru' ? room.name.ru : room.name.en;
    
    if (title) title.textContent = `Фотографии номера "${roomName}"`;
    if (titleEn) titleEn.textContent = `"${room.name.en}" Room Photos`;
    
    if (gallery) {
        gallery.innerHTML = '';
        
        const images = room.images || [{ url: 'images/room-standard.jpg', alt: 'Room photo' }];
        
        images.forEach((img, index) => {
            const item = document.createElement('div');
            item.className = 'room-photo-item';
            
            // Создаем контейнер для изображения
            const imgContainer = document.createElement('div');
            imgContainer.className = 'photo-container';
            
            const imgElement = document.createElement('img');
            imgElement.src = img.url;
            imgElement.alt = img.alt || `${roomName} - фото ${index + 1}`;
            imgElement.onerror = function() {
                this.src = 'images/room-standard.jpg';
            };
            
            // Счетчик фотографий
            const counter = document.createElement('div');
            counter.className = 'photo-counter';
            counter.textContent = `${index + 1}/${images.length}`;
            
            imgContainer.appendChild(imgElement);
            imgContainer.appendChild(counter);
            
            // Подпись к фото
            const caption = document.createElement('p');
            caption.className = 'photo-caption';
            caption.textContent = currentLanguage === 'ru' ? 
                `${roomName} - фото ${index + 1}` : 
                `${roomName} - photo ${index + 1}`;
            
            item.appendChild(imgContainer);
            item.appendChild(caption);
            
            // Открытие в новой вкладке при клике
            item.addEventListener('click', () => {
                window.open(img.url, '_blank');
            });
            
            gallery.appendChild(item);
        });
        
        // Если нет фото, показываем сообщение
        if (images.length === 0) {
            gallery.innerHTML = `
                <div class="no-photos">
                    <i class="fas fa-camera" style="font-size: 48px; color: #ccc; margin-bottom: 20px;"></i>
                    <p style="color: #666;">${currentLanguage === 'ru' ? 'Фотографии пока не добавлены' : 'Photos not yet added'}</p>
                </div>
            `;
        }
    }
    
    document.getElementById('roomPhotosModal').style.display = 'flex';
}

// Выбор номера
function selectRoom(roomId) {
    const selectedRoom = roomsData.find(r => r.id == roomId);
    if (selectedRoom) {
        document.getElementById('roomSelect').value = selectedRoom.id;
        document.getElementById('nightPrice').textContent = selectedRoom.price.toLocaleString() + ' ' + (currentLanguage === 'ru' ? 'руб.' : 'RUB');
        calculatePrice();
        
        showMessage(
            currentLanguage === 'ru'
                ? `Выбран номер: ${selectedRoom.name.ru}`
                : `Selected room: ${selectedRoom.name.en}`,
            'success'
        );
    }
}

// Отображение бронирований
function displayBookings(bookings = []) {
    const container = document.getElementById('bookingsContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!currentUser || bookings.length === 0) {
        container.innerHTML = `
            <p class="empty ru-text">У вас пока нет бронирований</p>
            <p class="empty en-text">You have no bookings yet</p>
        `;
        return;
    }
    
    bookings.forEach(booking => {
        const room = roomsData.find(r => r.id === booking.roomId);
        const roomName = room ? (currentLanguage === 'ru' ? room.name.ru : room.name.en) : 'Неизвестно';
        
        const bookingItem = document.createElement('div');
        bookingItem.className = 'booking-item';
        bookingItem.dataset.bookingId = booking.id;
        
        const checkin = new Date(booking.checkin).toLocaleDateString();
        const checkout = new Date(booking.checkout).toLocaleDateString();
        
        // Текст статуса на нужном языке
        let statusText = booking.status;
        let statusClass = '';
        if (currentLanguage === 'ru') {
            if (booking.status === 'confirmed') {
                statusText = 'подтверждено';
                statusClass = 'confirmed';
            } else if (booking.status === 'pending') {
                statusText = 'ожидание';
                statusClass = 'pending';
            } else if (booking.status === 'cancelled') {
                statusText = 'отменено';
                statusClass = 'cancelled';
            } else if (booking.status === 'completed') {
                statusText = 'завершено';
                statusClass = 'completed';
            }
        } else {
            if (booking.status === 'confirmed') statusClass = 'confirmed';
            else if (booking.status === 'pending') statusClass = 'pending';
            else if (booking.status === 'cancelled') statusClass = 'cancelled';
            else if (booking.status === 'completed') statusClass = 'completed';
        }
        
        // Цвет бейджа в зависимости от статуса
        let badgeColor = 'var(--northern-teal)';
        if (statusClass === 'cancelled') badgeColor = '#ff416c';
        else if (statusClass === 'pending') badgeColor = '#f39c12';
        else if (statusClass === 'completed') badgeColor = '#2af598';
        
        bookingItem.innerHTML = `
            <div class="booking-badge" style="background: ${badgeColor}">${statusText}</div>
            <div class="booking-header">
                <div class="booking-room">${roomName}</div>
                <div class="booking-dates">${checkin} - ${checkout}</div>
            </div>
            <div class="booking-guest">
                <div><strong>${currentLanguage === 'ru' ? 'Гость:' : 'Guest:'}</strong> ${booking.guestName}</div>
                <div><strong>Email:</strong> ${booking.guestEmail}</div>
                <div><strong>${currentLanguage === 'ru' ? 'Телефон:' : 'Phone:'}</strong> ${booking.guestPhone}</div>
            </div>
            <div class="booking-price">
                ${currentLanguage === 'ru' ? 'Сумма:' : 'Amount:'} ${booking.totalPrice?.toLocaleString() || '0'} ${currentLanguage === 'ru' ? 'руб.' : 'RUB'}
            </div>
            ${booking.status !== 'cancelled' && booking.status !== 'completed' ? `
                <button class="cancel-btn" data-booking-id="${booking.id}">
                    <i class="fas fa-times"></i> ${currentLanguage === 'ru' ? 'Отменить бронирование' : 'Cancel Booking'}
                </button>
            ` : ''}
        `;
        
        // Обработчик отмены бронирования
        const cancelBtn = bookingItem.querySelector('.cancel-btn');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', function() {
                cancelBookingId = this.getAttribute('data-booking-id');
                document.getElementById('cancelModal').style.display = 'flex';
            });
        }
        
        container.appendChild(bookingItem);
    });
}

// ============================================
// НАСТРОЙКА ИНТЕРФЕЙСА
// ============================================

// Настройка дат
function setupDates() {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 2);
    
    const format = d => d.toISOString().split('T')[0];
    
    const todayStr = format(today);
    const tomorrowStr = format(tomorrow);
    
    // Поиск
    const checkinInput = document.getElementById('checkin');
    const checkoutInput = document.getElementById('checkout');
    if (checkinInput) {
        checkinInput.value = todayStr;
        checkinInput.min = todayStr;
    }
    if (checkoutInput) {
        checkoutInput.value = tomorrowStr;
        checkoutInput.min = todayStr;
    }
    
    // Бронирование
    const bookCheckin = document.getElementById('bookCheckin');
    const bookCheckout = document.getElementById('bookCheckout');
    if (bookCheckin) {
        bookCheckin.value = todayStr;
        bookCheckin.min = todayStr;
    }
    if (bookCheckout) {
        bookCheckout.value = tomorrowStr;
        bookCheckout.min = todayStr;
    }
    
    // Минимальная дата для всех date inputs
    document.querySelectorAll('input[type="date"]').forEach(input => {
        if (input.min === '') {
            input.min = todayStr;
        }
    });
}

// Настройка обработчиков
function setupEventListeners() {
    // Переключатель языка
    const langSwitch = document.getElementById('langSwitch');
    if (langSwitch) {
        langSwitch.addEventListener('click', function() {
            const newLang = currentLanguage === 'ru' ? 'en' : 'ru';
            setLanguage(newLang);
        });
    }
    
    // Поиск номеров
    const searchBtn = document.getElementById('searchBtn');
    if (searchBtn) {
        searchBtn.addEventListener('click', async function() {
            const checkin = document.getElementById('checkin')?.value;
            const checkout = document.getElementById('checkout')?.value;
            const adults = document.getElementById('adults')?.value;
            
            if (!checkin || !checkout) {
                showMessage(
                    currentLanguage === 'ru' 
                        ? 'Выберите даты заезда и выезда'
                        : 'Select check-in and check-out dates',
                    'warning'
                );
                return;
            }
            
            try {
                // Проверяем доступность через API
                const response = await fetch(`${API_URL}/rooms/available?checkin=${checkin}&checkout=${checkout}&guests=${adults || 2}`);
                const data = await response.json();
                
                if (data.success) {
                    showMessage(
                        currentLanguage === 'ru'
                            ? `Найдено ${data.count} доступных номеров`
                            : `Found ${data.count} available rooms`,
                        'success'
                    );
                    
                    // Можно фильтровать отображение номеров
                    roomsData = data.data;
                    displayRooms();
                }
            } catch (error) {
                // Если API недоступен, просто показываем все номера
                showMessage(
                    currentLanguage === 'ru'
                        ? `Показаны все ${roomsData.length} номера`
                        : `Showing all ${roomsData.length} rooms`,
                    'info'
                );
            }
            
            // Прокручиваем к номерам
            document.getElementById('rooms').scrollIntoView({behavior: 'smooth'});
        });
    }
    
    // Кнопка бронирования
    const bookBtn = document.getElementById('bookBtn');
    if (bookBtn) {
        bookBtn.addEventListener('click', makeBooking);
    }
    
    // Расчет цены при изменении
    const bookCheckin = document.getElementById('bookCheckin');
    const bookCheckout = document.getElementById('bookCheckout');
    const roomSelect = document.getElementById('roomSelect');
    
    if (bookCheckin) bookCheckin.addEventListener('change', calculatePrice);
    if (bookCheckout) bookCheckout.addEventListener('change', calculatePrice);
    if (roomSelect) {
        roomSelect.addEventListener('change', function() {
            selectRoom(this.value);
        });
    }
    
    // Галерея отеля
    document.querySelectorAll('.thumb').forEach(thumb => {
        thumb.addEventListener('click', function() {
            const imageUrl = this.getAttribute('data-image');
            document.getElementById('mainGalleryImage').src = imageUrl;
            document.querySelectorAll('.thumb').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
        });
    });
    
    // Модальные окна
    document.querySelectorAll('.close, .btn-ok, .btn-cancel-no').forEach(btn => {
        btn.addEventListener('click', function() {
            const modal = this.closest('.modal');
            if (modal) {
                modal.style.display = 'none';
            }
            cancelBookingId = null;
        });
    });
    
    document.querySelectorAll('.btn-cancel-yes').forEach(btn => {
        btn.addEventListener('click', async function() {
            if (cancelBookingId) {
                const result = await apiCancelBooking(cancelBookingId);
                if (result.success) {
                    showMessage(result.message, 'success');
                    document.getElementById('cancelModal').style.display = 'none';
                }
                cancelBookingId = null;
            }
        });
    });
    
    // Печать бронирований
    const printBtn = document.getElementById('printBookings');
    if (printBtn) {
        printBtn.addEventListener('click', printBookings);
    }
    
    // Отправка бронирований на email
    const emailBtn = document.getElementById('emailBookings');
    if (emailBtn) {
        emailBtn.addEventListener('click', emailBookings);
    }
    
    // Клик вне модального окна
    window.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
            cancelBookingId = null;
        }
    });
    
    // Навигация
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            if (this.getAttribute('href') !== '#') {
                e.preventDefault();
                const target = document.querySelector(this.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({behavior: 'smooth'});
                }
            }
        });
    });
    
    // Подписка на рассылку
    const subscribeBtn = document.getElementById('subscribeBtn');
    if (subscribeBtn) {
        subscribeBtn.addEventListener('click', function(e) {
            e.preventDefault();
            const emailInput = document.getElementById('subscribeEmail');
            const email = emailInput.value;
            if (email && validateEmail(email)) {
                showMessage(
                    currentLanguage === 'ru'
                        ? 'Спасибо за подписку!'
                        : 'Thank you for subscribing!',
                    'success'
                );
                emailInput.value = '';
            } else {
                showMessage(
                    currentLanguage === 'ru'
                        ? 'Пожалуйста, введите корректный email'
                        : 'Please enter a valid email address',
                    'warning'
                );
            }
        });
    }
    
    // Обработчики для форм входа/регистрации
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            
            if (!email || !password) {
                showAuthMessage('loginMessage', 
                    currentLanguage === 'ru'
                        ? 'Заполните email и пароль'
                        : 'Please enter email and password',
                    'error'
                );
                return;
            }
            
            // Показываем индикатор загрузки
            const loginBtn = loginForm.querySelector('.btn-submit');
            const originalText = loginBtn.innerHTML;
            loginBtn.disabled = true;
            loginBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${currentLanguage === 'ru' ? 'Вход...' : 'Logging in...'}`;
            
            try {
                const result = await apiLogin(email, password);
                
                loginBtn.disabled = false;
                loginBtn.innerHTML = originalText;
                
                if (result.success) {
                    showAuthMessage('loginMessage', result.message, 'success');
                    
                    setTimeout(() => {
                        document.getElementById('authModal').style.display = 'none';
                        loginForm.reset();
                    }, 1000);
                } else {
                    showAuthMessage('loginMessage', result.message, 'error');
                }
            } catch (error) {
                loginBtn.disabled = false;
                loginBtn.innerHTML = originalText;
                showAuthMessage('loginMessage', 
                    currentLanguage === 'ru'
                        ? 'Ошибка подключения к серверу'
                        : 'Server connection error',
                    'error'
                );
            }
        });
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const fullName = document.getElementById('regFullName').value;
            const email = document.getElementById('regEmail').value;
            const phone = document.getElementById('regPhone').value;
            const password = document.getElementById('regPassword').value;
            const confirmPassword = document.getElementById('regConfirmPassword').value;
            
            // Валидация
            if (!fullName || !email || !phone || !password || !confirmPassword) {
                showAuthMessage('registerMessage',
                    currentLanguage === 'ru'
                        ? 'Заполните все поля'
                        : 'Please fill in all fields',
                    'error'
                );
                return;
            }
            
            if (password !== confirmPassword) {
                showAuthMessage('registerMessage',
                    currentLanguage === 'ru'
                        ? 'Пароли не совпадают'
                        : 'Passwords do not match',
                    'error'
                );
                return;
            }
            
            if (password.length < 6) {
                showAuthMessage('registerMessage',
                    currentLanguage === 'ru'
                        ? 'Пароль должен быть не менее 6 символов'
                        : 'Password must be at least 6 characters',
                    'error'
                );
                return;
            }
            
            if (!validateEmail(email)) {
                showAuthMessage('registerMessage',
                    currentLanguage === 'ru'
                        ? 'Введите корректный email'
                        : 'Please enter a valid email address',
                    'error'
                );
                return;
            }
            
            // Показываем индикатор загрузки
            const registerBtn = registerForm.querySelector('.btn-submit');
            const originalText = registerBtn.innerHTML;
            registerBtn.disabled = true;
            registerBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${currentLanguage === 'ru' ? 'Регистрация...' : 'Registering...'}`;
            
            try {
                const result = await apiRegister({
                    fullName,
                    email,
                    phone,
                    password
                });
                
                registerBtn.disabled = false;
                registerBtn.innerHTML = originalText;
                
                if (result.success) {
                    showAuthMessage('registerMessage', result.message, 'success');
                    
                    setTimeout(() => {
                        document.getElementById('authModal').style.display = 'none';
                        registerForm.reset();
                    }, 1000);
                } else {
                    showAuthMessage('registerMessage', result.message, 'error');
                }
            } catch (error) {
                registerBtn.disabled = false;
                registerBtn.innerHTML = originalText;
                showAuthMessage('registerMessage',
                    currentLanguage === 'ru'
                        ? 'Ошибка подключения к серверу'
                        : 'Server connection error',
                    'error'
                );
            }
        });
    }
    
    // Табы в модальном окне
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const tab = this.getAttribute('data-tab');
            
            // Убираем активный класс у всех кнопок и контента
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            // Добавляем активный класс выбранной кнопке и контенту
            this.classList.add('active');
            document.getElementById(tab + 'Tab').classList.add('active');
            
            // Очищаем сообщения
            document.getElementById('loginMessage').textContent = '';
            document.getElementById('registerMessage').textContent = '';
        });
    });
}

// Валидация email
function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// Заполнение выпадающего списка номеров
function populateRoomSelect() {
    const select = document.getElementById('roomSelect');
    if (!select) return;
    
    select.innerHTML = '';
    
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = currentLanguage === 'ru' ? 'Выберите номер...' : 'Select room...';
    select.appendChild(defaultOption);
    
    roomsData.forEach(room => {
        const option = document.createElement('option');
        option.value = room.id;
        const roomName = currentLanguage === 'ru' ? room.name.ru : room.name.en;
        option.textContent = `${roomName} - ${room.price.toLocaleString()} ${currentLanguage === 'ru' ? 'руб./ночь' : 'RUB/night'}`;
        select.appendChild(option);
    });
}

// Расчет цены
function calculatePrice() {
    const checkin = document.getElementById('bookCheckin')?.value;
    const checkout = document.getElementById('bookCheckout')?.value;
    const roomId = document.getElementById('roomSelect')?.value;
    
    if (!checkin || !checkout || !roomId || checkin >= checkout) {
        document.getElementById('totalPrice').textContent = '0 ' + (currentLanguage === 'ru' ? 'руб.' : 'RUB');
        document.getElementById('nightsCount').textContent = '0';
        return;
    }
    
    const room = roomsData.find(r => r.id == roomId);
    if (!room) return;
    
    const checkinDate = new Date(checkin);
    const checkoutDate = new Date(checkout);
    const nights = Math.ceil((checkoutDate - checkinDate) / (1000 * 60 * 60 * 24));
    const total = room.price * nights;
    
    document.getElementById('nightsCount').textContent = nights;
    document.getElementById('totalPrice').textContent = total.toLocaleString() + ' ' + (currentLanguage === 'ru' ? 'руб.' : 'RUB');
    document.getElementById('nightPrice').textContent = room.price.toLocaleString() + ' ' + (currentLanguage === 'ru' ? 'руб.' : 'RUB');
}

// Создание бронирования
async function makeBooking() {
    // Проверка авторизации
    if (!currentUser) {
        showMessage(
            currentLanguage === 'ru' 
                ? 'Пожалуйста, войдите в систему для бронирования'
                : 'Please login to make a booking',
            'warning'
        );
        showLoginModal();
        return;
    }
    
    // Валидация формы
    const fullName = document.getElementById('fullName')?.value.trim();
    const email = document.getElementById('email')?.value.trim();
    const phone = document.getElementById('phone')?.value.trim();
    const roomId = document.getElementById('roomSelect')?.value;
    const checkin = document.getElementById('bookCheckin')?.value;
    const checkout = document.getElementById('bookCheckout')?.value;
    const adults = document.getElementById('bookAdults')?.value;
    const children = document.getElementById('bookChildren')?.value;
    const paymentMethod = document.querySelector('input[name="payment"]:checked')?.value;
    const specialRequests = document.getElementById('specialRequests')?.value;
    const breakfast = document.getElementById('breakfast')?.checked;
    
    if (!fullName || !email || !phone || !roomId || !checkin || !checkout || !adults || !paymentMethod) {
        showMessage(
            currentLanguage === 'ru'
                ? 'Пожалуйста, заполните все обязательные поля'
                : 'Please fill in all required fields',
            'warning'
        );
        return;
    }
    
    if (!validateEmail(email)) {
        showMessage(
            currentLanguage === 'ru'
                ? 'Пожалуйста, введите корректный email'
                : 'Please enter a valid email address',
            'warning'
        );
        return;
    }
    
    const room = roomsData.find(r => r.id == roomId);
    if (!room) {
        showMessage(
            currentLanguage === 'ru'
                ? 'Номер не найден'
                : 'Room not found',
            'error'
        );
        return;
    }
    
    // Расчет стоимости
    const checkinDate = new Date(checkin);
    const checkoutDate = new Date(checkout);
    const nights = Math.ceil((checkoutDate - checkinDate) / (1000 * 60 * 60 * 24));
    const totalPrice = room.price * nights + (breakfast ? 500 * nights : 0);
    
    // Создание объекта бронирования
    const bookingData = {
        roomId: parseInt(roomId),
        guestName: fullName,
        guestEmail: email,
        guestPhone: phone,
        checkin,
        checkout,
        adults: parseInt(adults),
        children: parseInt(children) || 0,
        totalPrice,
        paymentMethod,
        specialRequests,
        breakfast: breakfast || false,
        checkinTime: document.getElementById('checkinTime')?.value || '14:00',
        checkoutTime: document.getElementById('checkoutTime')?.value || '12:00',
        userId: currentUser.id
    };
    
    // Показываем индикатор загрузки
    const bookBtn = document.getElementById('bookBtn');
    const originalText = bookBtn.innerHTML;
    bookBtn.disabled = true;
    bookBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${currentLanguage === 'ru' ? 'Бронирование...' : 'Booking...'}`;
    
    try {
        const result = await apiCreateBooking(bookingData);
        
        bookBtn.disabled = false;
        bookBtn.innerHTML = originalText;
        
        if (result.success) {
            // Показываем успешное сообщение
            showSuccessModal(result.data);
            
            // Очищаем форму
            document.getElementById('fullName').value = '';
            document.getElementById('email').value = '';
            document.getElementById('phone').value = '';
            document.getElementById('specialRequests').value = '';
            document.getElementById('roomSelect').value = '';
            document.getElementById('totalPrice').textContent = '0 ' + (currentLanguage === 'ru' ? 'руб.' : 'RUB');
            document.getElementById('nightsCount').textContent = '0';
            document.getElementById('nightPrice').textContent = '0 ' + (currentLanguage === 'ru' ? 'руб.' : 'RUB');
        } else {
            showMessage(result.message, 'error');
        }
    } catch (error) {
        bookBtn.disabled = false;
        bookBtn.innerHTML = originalText;
        showMessage(
            currentLanguage === 'ru'
                ? 'Ошибка создания бронирования'
                : 'Booking creation error',
            'error'
        );
    }
}

// Показать успешное бронирование
function showSuccessModal(booking) {
    const modalMessage = document.getElementById('modalMessage');
    const modalMessageEn = document.getElementById('modalMessageEn');
    const bookingDetails = document.getElementById('bookingDetails');
    
    if (modalMessage) {
        modalMessage.textContent = currentLanguage === 'ru' ? 'Ваш номер успешно забронирован. Подробности отправлены на email.' : 'Your room has been successfully booked. Details sent to email.';
    }
    if (modalMessageEn) {
        modalMessageEn.textContent = currentLanguage === 'en' ? 'Your room has been successfully booked. Details sent to email.' : 'Ваш номер успешно забронирован. Подробности отправлены на email.';
    }
    
    if (bookingDetails && booking) {
        const room = roomsData.find(r => r.id === booking.roomId);
        const roomName = room ? (currentLanguage === 'ru' ? room.name.ru : room.name.en) : 'Неизвестно';
        
        bookingDetails.innerHTML = `
            <p><strong>${currentLanguage === 'ru' ? 'Номер:' : 'Room:'}</strong> ${roomName}</p>
            <p><strong>${currentLanguage === 'ru' ? 'Даты:' : 'Dates:'}</strong> ${booking.checkin} - ${booking.checkout}</p>
            <p><strong>${currentLanguage === 'ru' ? 'Гости:' : 'Guests:'}</strong> ${booking.adults} ${currentLanguage === 'ru' ? 'взрослых' : 'adults'}${booking.children > 0 ? `, ${booking.children} ${currentLanguage === 'ru' ? 'детей' : 'children'}` : ''}</p>
            <p><strong>${currentLanguage === 'ru' ? 'Сумма:' : 'Amount:'}</strong> ${booking.totalPrice?.toLocaleString() || '0'} ${currentLanguage === 'ru' ? 'руб.' : 'RUB'}</p>
        `;
    }
    
    document.getElementById('successModal').style.display = 'flex';
}

// Показать профиль пользователя
function showUserProfileModal() {
    const profileContent = document.getElementById('profileContent');
    const profileModal = document.getElementById('profileModal');
    
    if (!profileContent || !profileModal) {
        console.error('Не найдены элементы профиля!');
        return;
    }
    
    // Если пользователь авторизован
    if (currentUser) {
        // Считаем бронирования пользователя
        const userBookings = demoBookings.filter(b => b.guestEmail === currentUser.email);
        const upcomingBookings = userBookings.filter(b => 
            new Date(b.checkin) >= new Date() && b.status !== 'cancelled'
        );
        const totalSpent = userBookings.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
        
        // Обновляем контент профиля
        profileContent.innerHTML = `
            <div class="profile-info">
                <p><i class="fas fa-user"></i><strong>${currentLanguage === 'ru' ? 'ФИО:' : 'Full Name:'}</strong> ${currentUser.fullName}</p>
                <p><i class="fas fa-envelope"></i><strong>Email:</strong> ${currentUser.email}</p>
                <p><i class="fas fa-phone"></i><strong>${currentLanguage === 'ru' ? 'Телефон:' : 'Phone:'}</strong> ${currentUser.phone || (currentLanguage === 'ru' ? 'Не указан' : 'Not specified')}</p>
                <p><i class="fas fa-user-tag"></i><strong>${currentLanguage === 'ru' ? 'Роль:' : 'Role:'}</strong> ${currentUser.role === 'admin' ? (currentLanguage === 'ru' ? 'Администратор' : 'Administrator') : (currentLanguage === 'ru' ? 'Пользователь' : 'User')}</p>
                <p><i class="fas fa-calendar-alt"></i><strong>${currentLanguage === 'ru' ? 'Дата регистрации:' : 'Registration Date:'}</strong> ${currentUser.createdAt ? new Date(currentUser.createdAt).toLocaleDateString() : (currentLanguage === 'ru' ? 'Не указана' : 'Not specified')}</p>
            </div>
            
            <!-- Статистика -->
            <div style="
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 15px;
                margin: 20px 0;
            ">
                <div style="
                    background: white;
                    padding: 15px;
                    border-radius: 10px;
                    text-align: center;
                    border: 1px solid #eaeaea;
                ">
                    <div style="
                        font-size: 24px;
                        font-weight: bold;
                        color: var(--northern-blue);
                    ">${userBookings.length}</div>
                    <div style="
                        font-size: 12px;
                        color: #666;
                        margin-top: 5px;
                    ">${currentLanguage === 'ru' ? 'Бронирований' : 'Bookings'}</div>
                </div>
                
                <div style="
                    background: white;
                    padding: 15px;
                    border-radius: 10px;
                    text-align: center;
                    border: 1px solid #eaeaea;
                ">
                    <div style="
                        font-size: 24px;
                        font-weight: bold;
                        color: var(--northern-blue);
                    ">${upcomingBookings.length}</div>
                    <div style="
                        font-size: 12px;
                        color: #666;
                        margin-top: 5px;
                    ">${currentLanguage === 'ru' ? 'Предстоящие' : 'Upcoming'}</div>
                </div>
            </div>
            
            <!-- Кнопка просмотра всех бронирований -->
            ${userBookings.length > 0 ? `
            <div style="text-align: center; margin: 20px 0;">
                <button onclick="showAllBookings()" style="
                    background: none;
                    border: 2px solid var(--northern-teal);
                    color: var(--northern-teal);
                    padding: 10px 20px;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: 600;
                    transition: all 0.3s;
                " onmouseover="this.style.backgroundColor='#e0f7fa'" 
                 onmouseout="this.style.backgroundColor='transparent'">
                    <i class="fas fa-calendar-alt"></i> 
                    ${currentLanguage === 'ru' ? 'Посмотреть все бронирования' : 'View All Bookings'}
                </button>
            </div>
            ` : ''}
        `;
    } else {
        // Если пользователь не авторизован (на всякий случай)
        profileContent.innerHTML = `
            <div style="padding: 30px; text-align: center; color: #666;">
                <i class="fas fa-user-slash" style="font-size: 48px; margin-bottom: 20px;"></i>
                <p>${currentLanguage === 'ru' ? 'Пользователь не авторизован' : 'User not authenticated'}</p>
            </div>
        `;
    }
    
    profileModal.style.display = 'flex';
}

// Функция для показа всех бронирований
function showAllBookings() {
    document.getElementById('profileModal').style.display = 'none';
    // Прокручиваем к секции с бронированиями
    const bookingsSection = document.getElementById('booking');
    if (bookingsSection) {
        bookingsSection.scrollIntoView({behavior: 'smooth'});
    }
}

// Выход из системы
function logout() {
    authToken = null;
    currentUser = null;
    
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    
    updateAuthUI();
    displayBookings([]);
    
    showMessage(
        currentLanguage === 'ru' ? 'Вы вышли из системы' : 'You have logged out',
        'info'
    );
    
    // Закрываем окно профиля если открыто
    const profileModal = document.getElementById('profileModal');
    if (profileModal) {
        profileModal.style.display = 'none';
    }
}

function handleLogout() {
    logout();
    showMessage(
        currentLanguage === 'ru' ? 'Сессия истекла. Пожалуйста, войдите снова.' : 'Session expired. Please login again.',
        'warning'
    );
}

// Показать модальное окно входа
function showLoginModal() {
    // Сбрасываем табы к входу
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    
    const loginTabBtn = document.querySelector('.tab-btn[data-tab="login"]');
    const loginTab = document.getElementById('loginTab');
    
    if (loginTabBtn && loginTab) {
        loginTabBtn.classList.add('active');
        loginTab.classList.add('active');
    }
    
    // Очищаем форму
    const loginEmail = document.getElementById('loginEmail');
    const loginPassword = document.getElementById('loginPassword');
    const loginMessage = document.getElementById('loginMessage');
    
    if (loginEmail) loginEmail.value = '';
    if (loginPassword) loginPassword.value = '';
    if (loginMessage) loginMessage.textContent = '';
    
    document.getElementById('authModal').style.display = 'flex';
}

// Показать сообщение в форме
function showAuthMessage(elementId, message, type = 'error') {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = message;
        element.className = 'auth-message ' + type;
    }
}

// Показать системное сообщение
function showMessage(message, type = 'info') {
    const messageDiv = document.getElementById('systemMessage');
    if (!messageDiv) {
        // Создаем элемент если его нет
        const div = document.createElement('div');
        div.id = 'systemMessage';
        div.className = 'system-message ' + type;
        div.textContent = message;
        div.style.display = 'block';
        document.body.appendChild(div);
        
        setTimeout(() => {
            div.style.display = 'none';
        }, 5000);
        return;
    }
    
    messageDiv.textContent = message;
    messageDiv.className = 'system-message ' + type;
    messageDiv.style.display = 'block';
    
    setTimeout(() => {
        messageDiv.style.display = 'none';
    }, 5000);
}

// Печать бронирований
function printBookings() {
    window.print();
}

// Отправка бронирований на email
function emailBookings() {
    showMessage(
        currentLanguage === 'ru'
            ? 'Функция отправки на email в разработке'
            : 'Email function under development',
        'info'
    );
}
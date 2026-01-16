// ============================================
// ОБНОВЛЕННЫЙ admin-script.js для работы с API сервера
// ============================================

// Базовый URL API
const API_URL = 'http://localhost:3000/api';

// Глобальные переменные
let adminToken = localStorage.getItem('admin_token');
let currentAdmin = JSON.parse(localStorage.getItem('currentAdmin') || 'null');
let adminBookings = [];
let adminRooms = [];
let adminUsers = [];
let adminStats = {};
let selectedBookings = new Set();

// ============================================
// ИНИЦИАЛИЗАЦИЯ
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    // Проверяем сохраненную сессию
    checkSavedSession();
    
    // Настройка обработчиков
    setupAuthEventListeners();
    
    // Если пользователь уже авторизован, показываем админку
    if (currentAdmin && currentAdmin.role === 'admin') {
        showAdminPanel();
        setupAdminFeatures();
    } else {
        // Показываем форму авторизации
        showLoginForm();
    }
});

// Проверка сохраненной сессии
function checkSavedSession() {
    const savedToken = localStorage.getItem('admin_token');
    const savedAdmin = localStorage.getItem('currentAdmin');
    
    if (savedToken && savedAdmin) {
        adminToken = savedToken;
        currentAdmin = JSON.parse(savedAdmin);
        updateLastLoginDisplay();
    }
}

// Показать форму авторизации
function showLoginForm() {
    document.getElementById('loginModal').style.display = 'flex';
    document.getElementById('adminWrapper').style.display = 'none';
    document.getElementById('loginError').style.display = 'none';
    
    // Очищаем поля формы
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    
    // Фокус на поле email
    setTimeout(() => {
        document.getElementById('username').focus();
    }, 100);
}

// Показать админ-панель
function showAdminPanel() {
    document.getElementById('loginModal').style.display = 'none';
    document.getElementById('adminWrapper').style.display = 'flex';
    
    // Обновляем информацию об администраторе
    if (currentAdmin) {
        document.getElementById('adminName').textContent = currentAdmin.fullName.split(' ')[0];
        document.getElementById('adminFullName').textContent = currentAdmin.fullName;
    }
}

// Настройка обработчиков авторизации
function setupAuthEventListeners() {
    // Форма авторизации
    document.getElementById('loginForm').addEventListener('submit', async function(e) {
        e.preventDefault();
        await handleLogin();
    });
    
    // Выход из системы
    document.getElementById('logoutBtn').addEventListener('click', function() {
        handleLogout();
    });
    
    // Быстрый вход по Enter в поле пароля
    document.getElementById('password').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            document.getElementById('loginForm').dispatchEvent(new Event('submit'));
        }
    });
    
    // Закрытие модальных окон
    document.querySelectorAll('.close, .cancel-btn, .btn-cancel-no').forEach(btn => {
        btn.addEventListener('click', function() {
            const modal = this.closest('.modal');
            if (modal) {
                modal.style.display = 'none';
            }
        });
    });
    
    // Клик вне модального окна
    window.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    });
}

// Обработка входа
async function handleLogin() {
    const email = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    
    // Показываем индикатор загрузки
    const loginBtn = document.querySelector('.login-btn');
    const originalText = loginBtn.innerHTML;
    loginBtn.disabled = true;
    loginBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Вход...`;
    
    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        loginBtn.disabled = false;
        loginBtn.innerHTML = originalText;
        
        if (data.success && data.user.role === 'admin') {
            // Успешная авторизация администратора
            adminToken = data.token;
            currentAdmin = data.user;
            
            // Сохраняем сессию
            localStorage.setItem('admin_token', adminToken);
            localStorage.setItem('currentAdmin', JSON.stringify(currentAdmin));
            localStorage.setItem('admin_last_login', new Date().toISOString());
            
            // Обновляем отображение последнего входа
            updateLastLoginDisplay();
            
            // Показываем админ-панель
            showAdminPanel();
            
            // Настраиваем функции админ-панели
            setupAdminFeatures();
            
            // Скрываем сообщение об ошибке
            document.getElementById('loginError').style.display = 'none';
            
            // Показываем приветственное сообщение
            showAdminMessage(`Добро пожаловать, ${data.user.fullName}!`, 'success');
        } else {
            // Неудачная попытка входа или не администратор
            document.getElementById('loginError').style.display = 'block';
            document.getElementById('loginError').textContent = data.message || 'Доступ только для администраторов';
            
            // Очищаем поле пароля
            document.getElementById('password').value = '';
            document.getElementById('password').focus();
        }
    } catch (error) {
        loginBtn.disabled = false;
        loginBtn.innerHTML = originalText;
        
        document.getElementById('loginError').style.display = 'block';
        document.getElementById('loginError').textContent = 'Ошибка подключения к серверу';
        console.error('Ошибка входа:', error);
    }
}

// Обработка выхода
function handleLogout() {
    if (confirm('Вы уверены, что хотите выйти из админ-панели?')) {
        // Удаляем данные сессии
        localStorage.removeItem('admin_token');
        localStorage.removeItem('currentAdmin');
        localStorage.removeItem('admin_last_login');
        
        // Сбрасываем состояние
        adminToken = null;
        currentAdmin = null;
        adminBookings = [];
        adminRooms = [];
        adminUsers = [];
        adminStats = {};
        selectedBookings.clear();
        
        // Показываем форму авторизации
        showLoginForm();
    }
}

// Обновление отображения последнего входа
function updateLastLoginDisplay() {
    const lastLogin = localStorage.getItem('admin_last_login');
    const now = new Date();
    
    if (lastLogin) {
        const loginDate = new Date(lastLogin);
        const options = { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        };
        const formattedTime = loginDate.toLocaleDateString('ru-RU', options);
        document.getElementById('lastLogin').textContent = formattedTime;
    } else {
        const options = { 
            hour: '2-digit',
            minute: '2-digit'
        };
        const formattedTime = now.toLocaleTimeString('ru-RU', options);
        document.getElementById('lastLogin').textContent = `Сегодня, ${formattedTime}`;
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
    
    if (adminToken) {
        headers['Authorization'] = `Bearer ${adminToken}`;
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
        showAdminMessage(error.message, 'error');
        throw error;
    }
}

// Загрузка статистики
async function loadAdminStats() {
    try {
        const data = await apiRequest('/admin/stats');
        if (data.success) {
            adminStats = data.data;
            updateDashboardStats();
            return adminStats;
        }
        return {};
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
        return {};
    }
}

// Загрузка всех бронирований
async function loadAllBookings() {
    try {
        const data = await apiRequest('/admin/bookings');
        if (data.success) {
            adminBookings = data.data;
            adminStats = data.stats || {};
            updateDashboardStats();
            return adminBookings;
        }
        return [];
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
        return [];
    }
}

// Загрузка номеров
async function loadAdminRooms() {
    try {
        const data = await apiRequest('/admin/rooms');
        if (data.success) {
            adminRooms = data.data;
            return adminRooms;
        }
        return [];
    } catch (error) {
        console.error('Ошибка загрузки номеров:', error);
        return [];
    }
}

// Загрузка пользователей
async function loadAdminUsers() {
    try {
        const data = await apiRequest('/admin/users');
        if (data.success) {
            adminUsers = data.data;
            return adminUsers;
        }
        return [];
    } catch (error) {
        console.error('Ошибка загрузки пользователей:', error);
        return [];
    }
}

// Удаление бронирования
async function deleteBooking(bookingId) {
    try {
        const data = await apiRequest(`/admin/bookings/${bookingId}`, {
            method: 'DELETE'
        });
        
        if (data.success) {
            showAdminMessage('Бронирование удалено', 'success');
            await loadAllBookings();
            if (document.getElementById('bookings').classList.contains('active')) {
                displayAllBookings();
            }
            return true;
        } else {
            throw new Error(data.message);
        }
    } catch (error) {
        showAdminMessage('Ошибка при удалении бронирования', 'error');
        return false;
    }
}

// Генерация демо данных
async function generateDemoData() {
    try {
        const data = await apiRequest('/demo/generate', {
            method: 'POST',
            body: JSON.stringify({ count: 10 })
        });
        
        if (data.success) {
            showAdminMessage(data.message, 'success');
            await loadAllBookings();
            await loadAdminStats();
            
            // Обновляем текущий раздел
            const activeSection = document.querySelector('.admin-main section.active');
            if (activeSection) {
                const sectionId = activeSection.id;
                if (sectionId === 'dashboard') {
                    loadAdminDashboard();
                } else if (sectionId === 'bookings') {
                    displayAllBookings();
                }
            }
            
            return true;
        } else {
            throw new Error(data.message);
        }
    } catch (error) {
        showAdminMessage(error.message, 'error');
        return false;
    }
}

// ============================================
// ФУНКЦИИ АДМИН-ПАНЕЛИ
// ============================================

// Настройка функций админ-панели
function setupAdminFeatures() {
    setupAdminNavigation();
    loadAdminDashboard();
    setupAdminEventListeners();
    
    // Показываем дашборд по умолчанию
    showSection('dashboard');
}

// Навигация
function setupAdminNavigation() {
    document.querySelectorAll('.admin-menu a').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const href = this.getAttribute('href');
            
            // Если ссылка ведет на главную страницу
            if (href === 'index.html') {
                window.location.href = 'index.html';
                return;
            }
            
            const sectionId = href.substring(1);
            showSection(sectionId);
            
            // Активная ссылка
            document.querySelectorAll('.admin-menu a').forEach(a => {
                a.classList.remove('active');
            });
            this.classList.add('active');
        });
    });
}

// Показать секцию
async function showSection(sectionId) {
    // Скрыть все секции
    document.querySelectorAll('.admin-main section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Показать выбранную
    const section = document.getElementById(sectionId);
    if (section) {
        section.classList.add('active');
        
        // Загружаем данные для секции
        switch(sectionId) {
            case 'dashboard':
                await loadAdminDashboard();
                break;
            case 'bookings':
                await loadAllBookings();
                displayAllBookings();
                break;
            case 'rooms':
                await loadAdminRooms();
                displayAdminRooms();
                break;
            case 'users':
                await loadAdminUsers();
                displayAdminUsers();
                break;
            case 'reports':
                // Загружаем данные для отчетов
                await loadAdminStats();
                break;
        }
    }
}

// Загрузка дашборда
async function loadAdminDashboard() {
    await loadAdminStats();
    await loadAllBookings();
    await loadAdminRooms();
    
    // Последние бронирования
    displayRecentBookings();
    
    // Статус номеров
    displayRoomsStatus();
}

// Обновление статистики на дашборде
function updateDashboardStats() {
    // Общее количество бронирований
    document.getElementById('totalBookingsCount').textContent = adminStats.summary?.totalBookings || 0;
    
    // Общая выручка
    const totalRevenue = adminStats.summary?.totalRevenue || 0;
    document.getElementById('totalRevenue').textContent = totalRevenue.toLocaleString() + ' руб.';
    
    // Заполняемость (примерная)
    const occupancy = adminStats.summary?.occupancyRate || 0;
    document.getElementById('occupancyRate').textContent = Math.round(occupancy) + '%';
    
    // Количество пользователей
    document.getElementById('totalUsers').textContent = adminStats.summary?.totalUsers || 0;
}

// Последние бронирования
function displayRecentBookings() {
    const tbody = document.getElementById('recentBookings');
    tbody.innerHTML = '';
    
    if (!adminBookings || adminBookings.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="7" style="text-align: center; color: #666; padding: 20px;">
                Нет бронирований
            </td>
        `;
        tbody.appendChild(row);
        return;
    }
    
    // Последние 5 бронирований
    const recent = [...adminBookings]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);
    
    recent.forEach(booking => {
        const room = adminRooms.find(r => r.id === booking.roomId);
        const roomName = room ? room.name.ru : 'Неизвестный номер';
        
        const statusClass = `status-${booking.status}`;
        const statusText = {
            'confirmed': 'Подтверждено',
            'pending': 'Ожидание',
            'cancelled': 'Отменено',
            'completed': 'Завершено'
        }[booking.status] || booking.status;
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${booking.id}</td>
            <td>${booking.guestName}</td>
            <td>${roomName}</td>
            <td>${booking.checkin} - ${booking.checkout}</td>
            <td>${booking.adults || 2} / ${booking.children || 0}</td>
            <td>${booking.totalPrice.toLocaleString()} руб.</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
        `;
        tbody.appendChild(row);
    });
}

// Статус номеров
function displayRoomsStatus() {
    const container = document.getElementById('roomsStatus');
    container.innerHTML = '';
    
    if (!adminRooms || adminRooms.length === 0) {
        container.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 20px; color: #666;">
                Нет номеров для отображения
            </div>
        `;
        return;
    }
    
    adminRooms.forEach(room => {
        const stats = adminStats.roomStats?.find(s => s.roomId === room.id) || {};
        const isAvailable = room.available !== false;
        
        const card = document.createElement('div');
        card.className = `room-status-card ${isAvailable ? '' : 'unavailable'}`;
        card.innerHTML = `
            <h3>${room.name.ru}</h3>
            <p>Тип: ${room.type === 'penthouse' ? 'Пентхаус' : 
                      room.type === 'luxe' ? 'Люкс' : 
                      room.type === 'junior' ? 'Джуниор Сюит' : 'Стандарт'}</p>
            <p>Площадь: ${room.area}</p>
            <p>Цена: ${room.price.toLocaleString()} руб./ночь</p>
            <p>Вместимость: ${room.capacity} чел.</p>
            <p>Статус: <strong>${isAvailable ? 'Доступен' : 'Не доступен'}</strong></p>
            <p>Бронирований: ${stats.bookingsCount || 0}</p>
            <p>Выручка: ${(stats.totalRevenue || 0).toLocaleString()} руб.</p>
            <p>Заполняемость: ${Math.round(stats.occupancyRate || 0)}%</p>
        `;
        
        container.appendChild(card);
    });
}

// Все бронирования
function displayAllBookings() {
    const tbody = document.getElementById('allBookings');
    const totalCount = document.getElementById('totalCount');
    tbody.innerHTML = '';
    
    if (!adminBookings || adminBookings.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="11" style="text-align: center; color: #666; padding: 30px;">
                Нет бронирований для отображения
            </td>
        `;
        tbody.appendChild(row);
        totalCount.textContent = '0';
        return;
    }
    
    totalCount.textContent = adminBookings.length;
    selectedBookings.clear();
    
    adminBookings.forEach(booking => {
        const room = adminRooms.find(r => r.id === booking.roomId);
        const roomName = room ? room.name.ru : 'Неизвестный номер';
        
        const statusClass = `status-${booking.status}`;
        const statusText = {
            'confirmed': 'Подтверждено',
            'pending': 'Ожидание',
            'cancelled': 'Отменено',
            'completed': 'Завершено'
        }[booking.status] || booking.status;
        
        const paymentText = {
            'card': 'Карта',
            'qr': 'SBP/QR',
            'cash': 'Наличные'
        }[booking.paymentMethod] || booking.paymentMethod;
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><input type="checkbox" class="booking-checkbox" data-id="${booking.id}"></td>
            <td>${booking.id}</td>
            <td>${booking.guestName}</td>
            <td>${booking.guestEmail}<br>${booking.guestPhone}</td>
            <td>${roomName}</td>
            <td>${booking.checkin} - ${booking.checkout}<br>${booking.nights} ночей</td>
            <td>${booking.adults || 2} / ${booking.children || 0}</td>
            <td>${booking.totalPrice.toLocaleString()} руб.</td>
            <td>${paymentText}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>
                <button class="action-btn delete-btn" data-id="${booking.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    // Обработчики чекбоксов
    setupCheckboxHandlers();
    
    // Обработчики кнопок удаления
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const bookingId = this.getAttribute('data-id');
            confirmDelete('booking', bookingId);
        });
    });
}

// Отображение номеров в админке
function displayAdminRooms() {
    const grid = document.getElementById('adminRoomsGrid');
    grid.innerHTML = '';
    
    if (!adminRooms || adminRooms.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px;">
                <p style="color: #666; font-size: 16px; margin-bottom: 20px;">
                    Нет номеров для отображения
                </p>
            </div>
        `;
        return;
    }
    
    adminRooms.forEach(room => {
        const stats = adminStats.roomStats?.find(s => s.roomId === room.id) || {};
        const features = room.features || [];
        
        const card = document.createElement('div');
        card.className = 'admin-room-card';
        card.innerHTML = `
            <div class="room-card-header">
                <h3>${room.name.ru} (${room.name.en})</h3>
                <div class="room-actions">
                    <button class="action-btn edit-btn" data-id="${room.id}">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="action-btn delete-btn" data-id="${room.id}">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
            <div class="room-card-body">
                <div class="room-details">
                    <p><strong>Тип:</strong> ${room.type === 'penthouse' ? 'Пентхаус' : 
                                           room.type === 'luxe' ? 'Люкс' : 
                                           room.type === 'junior' ? 'Джуниор Сюит' : 'Стандарт'}</p>
                    <p><strong>Цена:</strong> ${room.price.toLocaleString()} руб./ночь</p>
                    <p><strong>Площадь:</strong> ${room.area}</p>
                    <p><strong>Вместимость:</strong> ${room.capacity} чел.</p>
                    <p><strong>Статус:</strong> ${room.available ? 'Доступен' : 'Не доступен'}</p>
                    <p><strong>Рейтинг:</strong> ${room.rating || 4.5}/5</p>
                </div>
                <div class="room-features-list">
                    ${features.slice(0, 5).map(feat => 
                        `<span class="feature-badge">${typeof feat === 'object' ? feat.ru : feat}</span>`
                    ).join('')}
                    ${features.length > 5 ? 
                        `<span class="feature-badge">+${features.length - 5}</span>` : ''
                    }
                </div>
                <div class="room-stats">
                    <p><strong>Статистика:</strong></p>
                    <p>Бронирований: ${stats.bookingsCount || 0}</p>
                    <p>Выручка: ${(stats.totalRevenue || 0).toLocaleString()} руб.</p>
                    <p>Заполняемость: ${Math.round(stats.occupancyRate || 0)}%</p>
                </div>
            </div>
        `;
        
        grid.appendChild(card);
    });
    
    // Обработчики кнопок
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const roomId = this.getAttribute('data-id');
            editRoom(roomId);
        });
    });
    
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const roomId = this.getAttribute('data-id');
            confirmDelete('room', roomId);
        });
    });
}

// Отображение пользователей
function displayAdminUsers() {
    const tbody = document.getElementById('allUsers');
    tbody.innerHTML = '';
    
    if (!adminUsers || adminUsers.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="8" style="text-align: center; color: #666; padding: 30px;">
                Нет пользователей для отображения
            </td>
        `;
        tbody.appendChild(row);
        return;
    }
    
    adminUsers.forEach(user => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${user.id}</td>
            <td>${user.fullName}</td>
            <td>${user.email}</td>
            <td>${user.phone}</td>
            <td>${user.role === 'admin' ? 'Администратор' : 'Пользователь'}</td>
            <td><span class="status-badge ${user.isActive ? 'status-confirmed' : 'status-cancelled'}">
                ${user.isActive ? 'Активен' : 'Неактивен'}
            </span></td>
            <td>${new Date(user.createdAt).toLocaleDateString()}</td>
            <td>
                <button class="action-btn edit-btn" data-id="${user.id}">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="action-btn delete-btn" data-id="${user.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// Редактирование номера
async function editRoom(roomId) {
    showAdminMessage(`Редактирование номера ${roomId} (функция в разработке)`, 'info');
}

// Подтверждение удаления
function confirmDelete(type, id) {
    const modal = document.getElementById('confirmModal');
    const title = document.getElementById('confirmTitle');
    const message = document.getElementById('confirmMessage');
    const deleteBtn = document.getElementById('confirmDeleteBtn');
    
    if (type === 'booking') {
        title.textContent = 'Подтверждение удаления бронирования';
        message.textContent = 'Вы уверены, что хотите удалить это бронирование?';
    } else if (type === 'room') {
        title.textContent = 'Подтверждение удаления номера';
        message.textContent = 'Вы уверены, что хотите удалить этот номер?';
    }
    
    deleteBtn.onclick = async function() {
        if (type === 'booking') {
            await deleteBooking(id);
        } else if (type === 'room') {
            showAdminMessage('В разработке', 'info');
        }
        modal.style.display = 'none';
    };
    
    modal.style.display = 'flex';
}

// Настройка обработчиков чекбоксов
function setupCheckboxHandlers() {
    const selectAll = document.getElementById('selectAll');
    const checkboxes = document.querySelectorAll('.booking-checkbox');
    const selectedCount = document.getElementById('selectedCount');
    
    selectAll.addEventListener('change', function() {
        const isChecked = this.checked;
        checkboxes.forEach(cb => {
            cb.checked = isChecked;
            const bookingId = cb.getAttribute('data-id');
            if (isChecked) {
                selectedBookings.add(bookingId);
            } else {
                selectedBookings.delete(bookingId);
            }
        });
        updateSelectedCount();
    });
    
    checkboxes.forEach(cb => {
        cb.addEventListener('change', function() {
            const bookingId = this.getAttribute('data-id');
            if (this.checked) {
                selectedBookings.add(bookingId);
            } else {
                selectedBookings.delete(bookingId);
            }
            updateSelectedCount();
            
            // Обновляем selectAll
            const allChecked = Array.from(checkboxes).every(cb => cb.checked);
            const someChecked = Array.from(checkboxes).some(cb => cb.checked);
            selectAll.checked = allChecked;
            selectAll.indeterminate = someChecked && !allChecked;
        });
    });
    
    function updateSelectedCount() {
        selectedCount.textContent = selectedBookings.size;
    }
}

// ============================================
// НАСТРОЙКА ОБРАБОТЧИКОВ СОБЫТИЙ
// ============================================

function setupAdminEventListeners() {
    // Генерация демо данных
    document.getElementById('generateDemoBtn').addEventListener('click', async function() {
        const btn = this;
        const originalText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Генерация...`;
        
        await generateDemoData();
        
        btn.disabled = false;
        btn.innerHTML = originalText;
    });
    
    // Экспорт в Excel
    document.getElementById('exportBtn').addEventListener('click', exportBookings);
    
    // Экспорт выбранных
    document.getElementById('exportSelectedBtn').addEventListener('click', exportSelectedBookings);
    
    // Удаление выбранных
    document.getElementById('deleteSelectedBtn').addEventListener('click', deleteSelectedBookings);
    
    // Экспорт номеров
    document.getElementById('exportRoomsBtn').addEventListener('click', exportRooms);
    
    // Экспорт пользователей
    document.getElementById('exportUsersBtn').addEventListener('click', exportUsers);
    
    // Поиск бронирований
    document.getElementById('searchBtn').addEventListener('click', searchBookings);
    document.getElementById('searchBooking').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchBookings();
        }
    });
    
    // Поиск пользователей
    document.getElementById('searchUserBtn').addEventListener('click', searchUsers);
    document.getElementById('searchUser').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchUsers();
        }
    });
    
    // Фильтры
    document.getElementById('filterStatus').addEventListener('change', filterBookings);
    document.getElementById('filterDate').addEventListener('change', filterBookings);
}

// Поиск бронирований
function searchBookings() {
    const query = document.getElementById('searchBooking').value.toLowerCase();
    if (!query) {
        displayAllBookings();
        return;
    }
    
    const filtered = adminBookings.filter(booking => 
        booking.id.toLowerCase().includes(query) ||
        booking.guestName.toLowerCase().includes(query) ||
        booking.guestEmail.toLowerCase().includes(query) ||
        (booking.guestPhone && booking.guestPhone.includes(query))
    );
    
    displayFilteredBookings(filtered);
}

// Фильтрация бронирований
function filterBookings() {
    const statusFilter = document.getElementById('filterStatus').value;
    const dateFilter = document.getElementById('filterDate').value;
    
    let filtered = [...adminBookings];
    
    // Фильтр по статусу
    if (statusFilter !== 'all') {
        filtered = filtered.filter(booking => booking.status === statusFilter);
    }
    
    // Фильтр по дате
    if (dateFilter !== 'all') {
        const now = new Date();
        let startDate;
        
        switch(dateFilter) {
            case 'today':
                startDate = new Date(now.setHours(0, 0, 0, 0));
                break;
            case 'week':
                startDate = new Date(now.setDate(now.getDate() - 7));
                break;
            case 'month':
                startDate = new Date(now.setMonth(now.getMonth() - 1));
                break;
        }
        
        filtered = filtered.filter(booking => {
            const bookingDate = new Date(booking.createdAt);
            return bookingDate >= startDate;
        });
    }
    
    displayFilteredBookings(filtered);
}

// Отображение отфильтрованных бронирований
function displayFilteredBookings(filteredBookings) {
    const tbody = document.getElementById('allBookings');
    tbody.innerHTML = '';
    
    if (filteredBookings.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="11" style="text-align: center; color: #666; padding: 30px;">
                Бронирования не найдены
            </td>
        `;
        tbody.appendChild(row);
        document.getElementById('totalCount').textContent = '0';
        return;
    }
    
    document.getElementById('totalCount').textContent = filteredBookings.length;
    selectedBookings.clear();
    updateSelectedCount();
    
    filteredBookings.forEach(booking => {
        const room = adminRooms.find(r => r.id === booking.roomId);
        const roomName = room ? room.name.ru : 'Неизвестный номер';
        
        const statusClass = `status-${booking.status}`;
        const statusText = {
            'confirmed': 'Подтверждено',
            'pending': 'Ожидание',
            'cancelled': 'Отменено',
            'completed': 'Завершено'
        }[booking.status] || booking.status;
        
        const paymentText = {
            'card': 'Карта',
            'qr': 'SBP/QR',
            'cash': 'Наличные'
        }[booking.paymentMethod] || booking.paymentMethod;
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><input type="checkbox" class="booking-checkbox" data-id="${booking.id}"></td>
            <td>${booking.id}</td>
            <td>${booking.guestName}</td>
            <td>${booking.guestEmail}<br>${booking.guestPhone}</td>
            <td>${roomName}</td>
            <td>${booking.checkin} - ${booking.checkout}<br>${booking.nights} ночей</td>
            <td>${booking.adults || 2} / ${booking.children || 0}</td>
            <td>${booking.totalPrice.toLocaleString()} руб.</td>
            <td>${paymentText}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>
                <button class="action-btn delete-btn" data-id="${booking.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    // Обработчики чекбоксов
    setupCheckboxHandlers();
    
    // Обработчики кнопок удаления
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const bookingId = this.getAttribute('data-id');
            confirmDelete('booking', bookingId);
        });
    });
}

// Поиск пользователей
function searchUsers() {
    const query = document.getElementById('searchUser').value.toLowerCase();
    if (!query) {
        displayAdminUsers();
        return;
    }
    
    const filtered = adminUsers.filter(user => 
        user.fullName.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        (user.phone && user.phone.includes(query))
    );
    
    displayFilteredUsers(filtered);
}

// Отображение отфильтрованных пользователей
function displayFilteredUsers(filteredUsers) {
    const tbody = document.getElementById('allUsers');
    tbody.innerHTML = '';
    
    if (filteredUsers.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="8" style="text-align: center; color: #666; padding: 30px;">
                Пользователи не найдены
            </td>
        `;
        tbody.appendChild(row);
        return;
    }
    
    filteredUsers.forEach(user => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${user.id}</td>
            <td>${user.fullName}</td>
            <td>${user.email}</td>
            <td>${user.phone}</td>
            <td>${user.role === 'admin' ? 'Администратор' : 'Пользователь'}</td>
            <td><span class="status-badge ${user.isActive ? 'status-confirmed' : 'status-cancelled'}">
                ${user.isActive ? 'Активен' : 'Неактивен'}
            </span></td>
            <td>${new Date(user.createdAt).toLocaleDateString()}</td>
            <td>
                <button class="action-btn edit-btn" data-id="${user.id}">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="action-btn delete-btn" data-id="${user.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// ============================================
// ЭКСПОРТ ДАННЫХ
// ============================================

// Экспорт в Excel
function exportToExcel(data, fileName) {
    try {
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Данные");
        XLSX.writeFile(wb, fileName);
        showAdminMessage(`Данные экспортированы в ${fileName}`, 'success');
    } catch (error) {
        console.error('Ошибка экспорта в Excel:', error);
        showAdminMessage('Ошибка при экспорте данных', 'error');
    }
}

// Экспорт бронирований
function exportBookings() {
    if (adminBookings.length === 0) {
        showAdminMessage('Нет данных для экспорта', 'warning');
        return;
    }
    
    const formattedBookings = formatBookingsForExport(adminBookings);
    exportToExcel(formattedBookings, `бронирования_${new Date().toISOString().split('T')[0]}.xlsx`);
}

// Форматирование бронирований для экспорта
function formatBookingsForExport(bookings) {
    return bookings.map(booking => {
        const room = adminRooms.find(r => r.id === booking.roomId);
        const roomName = room ? room.name.ru : 'Неизвестный номер';
        
        return {
            'ID бронирования': booking.id,
            'Гость': booking.guestName,
            'Email': booking.guestEmail,
            'Телефон': booking.guestPhone,
            'Номер': roomName,
            'Тип номера': room ? (room.type === 'penthouse' ? 'Пентхаус' : 
                               room.type === 'luxe' ? 'Люкс' : 
                               room.type === 'junior' ? 'Джуниор Сюит' : 'Стандарт') : '',
            'Заезд': booking.checkin,
            'Выезд': booking.checkout,
            'Ночей': booking.nights || 1,
            'Взрослые': booking.adults || 2,
            'Дети': booking.children || 0,
            'Время заезда': booking.checkinTime || '14:00',
            'Время выезда': booking.checkoutTime || '12:00',
            'Питание': booking.breakfast ? 'Завтрак' : 'Нет',
            'Сумма': `${booking.totalPrice} руб.`,
            'Способ оплаты': booking.paymentMethod === 'card' ? 'Карта' : 
                           booking.paymentMethod === 'qr' ? 'SBP/QR-код' : 'При заселении',
            'Статус': booking.status === 'confirmed' ? 'Подтверждено' : 
                     booking.status === 'pending' ? 'Ожидание' : 
                     booking.status === 'cancelled' ? 'Отменено' : 'Завершено',
            'Дата бронирования': new Date(booking.createdAt).toLocaleDateString('ru-RU'),
            'Особые пожелания': booking.specialRequests || 'Нет'
        };
    });
}

// Экспорт выбранных бронирований
function exportSelectedBookings() {
    if (selectedBookings.size === 0) {
        showAdminMessage('Выберите бронирования для экспорта', 'warning');
        return;
    }
    
    const selected = adminBookings.filter(booking => selectedBookings.has(booking.id));
    const formattedBookings = formatBookingsForExport(selected);
    
    exportToExcel(formattedBookings, `выбранные_бронирования_${new Date().toISOString().split('T')[0]}.xlsx`);
}

// Удаление выбранных бронирований
async function deleteSelectedBookings() {
    if (selectedBookings.size === 0) {
        showAdminMessage('Выберите бронирования для удаления', 'warning');
        return;
    }
    
    if (confirm(`Вы уверены, что хотите удалить ${selectedBookings.size} бронирований?`)) {
        let deletedCount = 0;
        
        for (const bookingId of selectedBookings) {
            const success = await deleteBooking(bookingId);
            if (success) deletedCount++;
        }
        
        showAdminMessage(`${deletedCount} бронирований удалено`, 'success');
        selectedBookings.clear();
        updateSelectedCount();
    }
}

// Экспорт номеров
function exportRooms() {
    if (adminRooms.length === 0) {
        showAdminMessage('Нет номеров для экспорта', 'warning');
        return;
    }
    
    const data = adminRooms.map(room => ({
        'Название (RU)': room.name.ru,
        'Название (EN)': room.name.en,
        'Тип': room.type === 'penthouse' ? 'Пентхаус' : 
              room.type === 'luxe' ? 'Люкс' : 
              room.type === 'junior' ? 'Джуниор Сюит' : 'Стандарт',
        'Цена': `${room.price} руб./ночь`,
        'Площадь': room.area,
        'Вместимость': `${room.capacity} чел.`,
        'Статус': room.available ? 'Доступен' : 'Не доступен',
        'Рейтинг': room.rating || 4.5,
        'Количество отзывов': room.reviewsCount || 0,
        'Количество фото': room.images ? room.images.length : 0,
        'Удобства (RU)': room.features ? room.features.map(f => typeof f === 'object' ? f.ru : f).join(', ') : '',
        'Удобства (EN)': room.features ? room.features.map(f => typeof f === 'object' ? f.en : f).join(', ') : '',
        'Описание (RU)': room.description?.ru || '',
        'Описание (EN)': room.description?.en || ''
    }));
    
    exportToExcel(data, `номера_${new Date().toISOString().split('T')[0]}.xlsx`);
}

// Экспорт пользователей
function exportUsers() {
    if (adminUsers.length === 0) {
        showAdminMessage('Нет пользователей для экспорта', 'warning');
        return;
    }
    
    const data = adminUsers.map(user => ({
        'ID': user.id,
        'ФИО': user.fullName,
        'Email': user.email,
        'Телефон': user.phone,
        'Роль': user.role === 'admin' ? 'Администратор' : 'Пользователь',
        'Статус': user.isActive ? 'Активен' : 'Неактивен',
        'Дата регистрации': new Date(user.createdAt).toLocaleDateString('ru-RU')
    }));
    
    exportToExcel(data, `пользователи_${new Date().toISOString().split('T')[0]}.xlsx`);
}

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================

// Показать сообщение администратору
function showAdminMessage(message, type = 'info') {
    const messageElement = document.getElementById('adminMessage');
    if (!messageElement) return;
    
    messageElement.textContent = message;
    messageElement.className = `admin-message ${type}`;
    
    // Показываем сообщение
    messageElement.style.display = 'flex';
    
    // Автоматическое скрытие
    setTimeout(() => {
        messageElement.style.display = 'none';
    }, 5000);
}

// Обновление счетчика выбранных
function updateSelectedCount() {
    const selectedCount = document.getElementById('selectedCount');
    if (selectedCount) {
        selectedCount.textContent = selectedBookings.size;
    }
}
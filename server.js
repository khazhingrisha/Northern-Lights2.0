const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.static('.'));
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    next();
});

// Файл для хранения данных
const DATA_FILE = path.join(__dirname, 'data.json');

// Чтение данных из файла
async function readData() {
    try {
        const data = await fs.readFile(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        // Если файла нет, создаем с начальными данными
        const initialData = {
            bookings: [],
            rooms: [
                {
                    id: 1,
                    name: { ru: "Стандарт", en: "Standard" },
                    description: { 
                        ru: "Уютный номер с современным дизайном, идеально подходящий для деловых поездок и короткого отдыха.",
                        en: "Cozy room with modern design, perfect for business trips and short stays."
                    },
                    price: 4500,
                    area: "25 м²",
                    capacity: 2,
                    rating: 4.2,
                    type: "standard",
                    features: ["Wi-Fi", "Кондиционер", "Телевизор", "Сейф"],
                    images: [
                        { url: "images/room-standard.jpg", alt: "Стандартный номер", isMain: true }
                    ],
                    available: true
                },
                {
                    id: 2,
                    name: { ru: "Джуниор Сюит", en: "Junior Suite" },
                    description: { 
                        ru: "Просторный номер с зоной отдыха и панорамным видом на город. Идеален для романтического отдыха.",
                        en: "Spacious room with seating area and panoramic city view. Perfect for romantic getaways."
                    },
                    price: 7500,
                    area: "40 м²",
                    capacity: 3,
                    rating: 4.7,
                    type: "junior",
                    features: ["Панорамные окна", "Джакузи", "Кофемашина", "Завтрак включен"],
                    images: [
                        { url: "images/junior-suite.jpg", alt: "Джуниор сьют", isMain: true }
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
                    features: ["Отдельная гостиная", "Джакузи", "Вид на город", "Премиум косметика"],
                    images: [
                        { url: "images/luxe.jpg", alt: "Люкс", isMain: true }
                    ],
                    available: true
                },
                {
                    id: 4,
                    name: { ru: "Пентхаус", en: "Premium Penthouse" },
                    description: { 
                        ru: "Эксклюзивный двухуровневый пентхаус с приватной террасой, камином и панорамным видом на северное сияние.",
                        en: "Exclusive two-level penthouse with private terrace, fireplace, and panoramic aurora borealis view."
                    },
                    price: 25000,
                    area: "120 м²",
                    capacity: 6,
                    rating: 5.0,
                    type: "penthouse",
                    features: ["Приватная терраса", "Камин", "Сауна", "Домашний кинотеатр"],
                    images: [
                        { url: "images/room-suite.jpg", alt: "Пентхаус", isMain: true }
                    ],
                    available: true
                }
            ],
            users: [
                {
                    id: 1,
                    fullName: "Администратор",
                    email: "admin@hotel.com",
                    password: "Admin123!",
                    phone: "+7 (999) 000-00-00",
                    role: "admin",
                    isActive: true,
                    createdAt: "2024-01-01"
                },
                {
                    id: 2,
                    fullName: "Иванов Иван Иванович",
                    email: "user@mail.ru",
                    password: "User123!",
                    phone: "+7 (999) 123-45-67",
                    role: "user",
                    isActive: true,
                    createdAt: "2024-01-15"
                }
            ]
        };
        
        await fs.writeFile(DATA_FILE, JSON.stringify(initialData, null, 2));
        return initialData;
    }
}

// Сохранение данных в файл
async function saveData(data) {
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
}

// ========== API ЭНДПОИНТЫ ==========

// 1. Аутентификация
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const data = await readData();
        const user = data.users.find(u => u.email === email && u.password === password);
        
        if (user) {
            // Создаем простой токен
            const token = Buffer.from(`${user.id}:${user.email}:${Date.now()}`).toString('base64');
            
            res.json({
                success: true,
                token,
                user: {
                    id: user.id,
                    fullName: user.fullName,
                    email: user.email,
                    role: user.role,
                    phone: user.phone,
                    createdAt: user.createdAt
                },
                message: 'Вход выполнен успешно'
            });
        } else {
            res.status(401).json({
                success: false,
                message: 'Неверный email или пароль'
            });
        }
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка сервера'
        });
    }
});

// 2. Регистрация пользователя
app.post('/api/auth/register', async (req, res) => {
    try {
        const { fullName, email, password, phone } = req.body;
        const data = await readData();
        
        // Проверяем, существует ли пользователь
        if (data.users.find(u => u.email === email)) {
            return res.status(400).json({
                success: false,
                message: 'Пользователь с таким email уже существует'
            });
        }
        
        // Создаем нового пользователя
        const newUser = {
            id: Date.now(),
            fullName,
            email,
            password,
            phone,
            role: 'user',
            isActive: true,
            createdAt: new Date().toISOString().split('T')[0]
        };
        
        data.users.push(newUser);
        await saveData(data);
        
        // Создаем токен
        const token = Buffer.from(`${newUser.id}:${newUser.email}:${Date.now()}`).toString('base64');
        
        res.json({
            success: true,
            token,
            user: {
                id: newUser.id,
                fullName: newUser.fullName,
                email: newUser.email,
                role: newUser.role,
                phone: newUser.phone,
                createdAt: newUser.createdAt
            },
            message: 'Регистрация успешна'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка регистрации'
        });
    }
});

// 3. Получение всех номеров
app.get('/api/rooms', async (req, res) => {
    try {
        const data = await readData();
        res.json({
            success: true,
            data: data.rooms
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка сервера'
        });
    }
});

// 4. Проверка доступности номеров
app.get('/api/rooms/available', async (req, res) => {
    try {
        const { checkin, checkout, guests } = req.query;
        const data = await readData();
        
        // Фильтруем номера по вместимости
        let availableRooms = data.rooms.filter(room => 
            room.capacity >= parseInt(guests || 2) && room.available
        );
        
        // Проверяем занятость на указанные даты
        if (checkin && checkout) {
            availableRooms = availableRooms.filter(room => {
                const roomBookings = data.bookings.filter(b => 
                    b.roomId === room.id && 
                    b.status !== 'cancelled'
                );
                
                // Проверяем пересечение дат
                const hasConflict = roomBookings.some(booking => {
                    return !(checkout <= booking.checkin || checkin >= booking.checkout);
                });
                
                return !hasConflict;
            });
        }
        
        res.json({
            success: true,
            data: availableRooms,
            count: availableRooms.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка проверки доступности'
        });
    }
});

// 5. Создание бронирования
app.post('/api/bookings', async (req, res) => {
    try {
        const booking = req.body;
        const data = await readData();
        
        // Проверяем авторизацию
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Требуется авторизация'
            });
        }
        
        // Проверяем доступность номера
        const room = data.rooms.find(r => r.id === booking.roomId);
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Номер не найден'
            });
        }
        
        // Проверяем, не занят ли номер на эти даты
        const conflictingBookings = data.bookings.filter(b => 
            b.roomId === booking.roomId && 
            b.status !== 'cancelled' &&
            !(booking.checkout <= b.checkin || booking.checkin >= b.checkout)
        );
        
        if (conflictingBookings.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Номер уже забронирован на выбранные даты'
            });
        }
        
        // Генерируем ID
        booking.id = Date.now();
        booking.createdAt = new Date().toISOString();
        booking.status = 'confirmed';
        
        // Добавляем бронирование
        data.bookings.push(booking);
        await saveData(data);
        
        res.json({
            success: true,
            data: booking,
            message: 'Бронирование успешно создано'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка создания бронирования'
        });
    }
});

// 6. Получение бронирований пользователя
app.get('/api/bookings', async (req, res) => {
    try {
        const { userId } = req.query;
        const data = await readData();
        
        if (!userId) {
            return res.status(400).json({
                success: false,
                message: 'Не указан ID пользователя'
            });
        }
        
        const userBookings = data.bookings.filter(b => b.userId == userId);
        
        res.json({
            success: true,
            data: userBookings
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка получения бронирований'
        });
    }
});

// 7. Получение всех бронирований (для админа)
app.get('/api/admin/bookings', async (req, res) => {
    try {
        const data = await readData();
        
        // Простая проверка авторизации через заголовок
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Требуется авторизация'
            });
        }
        
        // Рассчитываем статистику
        const totalRevenue = data.bookings.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
        const occupancyRate = Math.min(100, Math.floor((data.bookings.length / 30) * 100));
        
        // Статистика по номерам
        const roomStats = data.rooms.map(room => {
            const bookingsForRoom = data.bookings.filter(b => b.roomId === room.id);
            return {
                roomId: room.id,
                roomName: room.name.ru,
                bookingsCount: bookingsForRoom.length,
                totalRevenue: bookingsForRoom.reduce((sum, b) => sum + (b.totalPrice || 0), 0),
                occupancyRate: Math.round((bookingsForRoom.length / 30) * 100)
            };
        });
        
        res.json({
            success: true,
            data: data.bookings,
            stats: {
                totalBookings: data.bookings.length,
                totalRevenue,
                occupancyRate,
                roomStats
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка сервера'
        });
    }
});

// 8. Статистика для админки
app.get('/api/admin/stats', async (req, res) => {
    try {
        const data = await readData();
        
        const totalRevenue = data.bookings.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
        const occupancyRate = Math.min(100, Math.floor((data.bookings.length / 30) * 100));
        
        // Статистика по номерам
        const roomStats = data.rooms.map(room => {
            const bookingsForRoom = data.bookings.filter(b => b.roomId === room.id);
            return {
                roomId: room.id,
                roomName: room.name.ru,
                bookingsCount: bookingsForRoom.length,
                totalRevenue: bookingsForRoom.reduce((sum, b) => sum + (b.totalPrice || 0), 0),
                occupancyRate: Math.round((bookingsForRoom.length / 30) * 100)
            };
        });
        
        res.json({
            success: true,
            data: {
                summary: {
                    totalBookings: data.bookings.length,
                    totalRevenue,
                    totalUsers: data.users.length,
                    occupancyRate
                },
                roomStats
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка сервера'
        });
    }
});

// 9. Получение всех пользователей (для админа)
app.get('/api/admin/users', async (req, res) => {
    try {
        const data = await readData();
        
        // Безопасно возвращаем пользователей без паролей
        const safeUsers = data.users.map(user => ({
            id: user.id,
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            isActive: user.isActive,
            createdAt: user.createdAt
        }));
        
        res.json({
            success: true,
            data: safeUsers
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка сервера'
        });
    }
});

// 10. Получение всех номеров (для админа)
app.get('/api/admin/rooms', async (req, res) => {
    try {
        const data = await readData();
        res.json({
            success: true,
            data: data.rooms
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка сервера'
        });
    }
});

// 11. Генерация демо-данных
app.post('/api/demo/generate', async (req, res) => {
    try {
        const data = await readData();
        const { count = 10 } = req.body;
        
        const names = ["Иванов Иван", "Петрова Мария", "Сидоров Алексей", "Кузнецова Анна", "Смирнов Дмитрий"];
        const emails = ["ivanov@mail.ru", "petrova@mail.ru", "sidorov@mail.ru", "kuznetsova@mail.ru", "smirnov@mail.ru"];
        const statuses = ['confirmed', 'pending', 'completed'];
        
        for (let i = 0; i < count; i++) {
            const roomId = Math.floor(Math.random() * data.rooms.length) + 1;
            const room = data.rooms.find(r => r.id === roomId);
            const nights = Math.floor(Math.random() * 5) + 1;
            
            const booking = {
                id: Date.now() + i,
                roomId: roomId,
                guestName: names[i % names.length],
                guestEmail: emails[i % emails.length],
                guestPhone: `+7 (999) ${100 + i}-${20 + i}-${30 + i}`,
                checkin: `2024-03-${10 + i}`,
                checkout: `2024-03-${10 + i + nights}`,
                adults: Math.floor(Math.random() * 3) + 1,
                children: Math.random() > 0.7 ? Math.floor(Math.random() * 2) + 1 : 0,
                totalPrice: room.price * nights,
                status: statuses[i % statuses.length],
                paymentMethod: ['card', 'qr', 'cash'][i % 3],
                createdAt: new Date().toISOString(),
                userId: 2 // Демо-пользователь
            };
            
            data.bookings.push(booking);
        }
        
        await saveData(data);
        
        res.json({
            success: true,
            message: `Сгенерировано ${count} демо-бронирований`,
            count: count
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка генерации данных'
        });
    }
});

// 12. Удаление бронирования
app.delete('/api/admin/bookings/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const data = await readData();
        
        const initialLength = data.bookings.length;
        data.bookings = data.bookings.filter(b => b.id !== parseInt(id));
        
        if (data.bookings.length < initialLength) {
            await saveData(data);
            res.json({
                success: true,
                message: 'Бронирование удалено'
            });
        } else {
            res.status(404).json({
                success: false,
                message: 'Бронирование не найдено'
            });
        }
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Ошибка удаления'
        });
    }
});

// 13. Главная страница
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// 14. Страница админ-панели
app.get('/admin-panel.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin-panel.html'));
});

// Запуск сервера
app.listen(PORT, () => {
    console.log('🚀 Сервер запущен на http://localhost:' + PORT);
    console.log('📊 Админ-панель: http://localhost:' + PORT + '/admin-panel.html');
    console.log('🏨 Главная страница: http://localhost:' + PORT + '/index.html');
    console.log('👑 Демо доступ:');
    console.log('   Администратор: admin@hotel.com / Admin123!');
    console.log('   Пользователь: user@mail.ru / User123!');
    console.log('\n📁 Данные хранятся в: data.json');
    console.log('🔄 Для перезапуска: Ctrl+C и node server.js');
});
export interface User {
  id: string;              // UUID або ObjectId
  username: string;        // Username користувача
  email: string;           // Email користувача
  password: string;    // Хеш пароля
  // createdAt: Date;         // Коли створено
  // updatedAt: Date;         // Останнє оновлення
}

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthResponse = exports.UserRespose = exports.LoginDto = exports.RegisterDto = void 0;
class RegisterDto {
    email;
    username;
    password;
}
exports.RegisterDto = RegisterDto;
class LoginDto {
    email;
    password;
}
exports.LoginDto = LoginDto;
class UserRespose {
    id;
    email;
    username;
}
exports.UserRespose = UserRespose;
class AuthResponse {
    message;
    token;
    user;
}
exports.AuthResponse = AuthResponse;
//# sourceMappingURL=auth.js.map
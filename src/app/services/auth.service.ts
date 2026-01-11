// src/app/services/auth.service.ts
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { LoginRequest, SignupRequest } from '../models/todo';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private apiUrl = 'http://localhost:8080/api/auth';
  private readonly TOKEN_KEY = 'jwt_token';

  isAuthenticated = signal(false);

  constructor(private http: HttpClient, private router: Router) {
    this.isAuthenticated.set(!!localStorage.getItem(this.TOKEN_KEY));
  }

  login(credentials: LoginRequest): Observable<{ token: string }> {
    // Note: We don't set loading here anymore, the component handles it
    return this.http.post<{ token: string }>(
      `${this.apiUrl}/login`,
      credentials
    );
  }

  signup(user: SignupRequest): Observable<{ message: string; userId: number }> {
    // Note: We don't set loading here anymore, the component handles it
    return this.http.post<{ message: string; userId: number }>(
      `${this.apiUrl}/signup`,
      user
    );
  }

  setToken(token: string) {
    localStorage.setItem(this.TOKEN_KEY, token);
    this.isAuthenticated.set(true);
  }

  logout() {
    localStorage.removeItem(this.TOKEN_KEY);
    this.isAuthenticated.set(false);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  isAuthenticatedFn(): boolean {
    return !!this.getToken();
  }
}

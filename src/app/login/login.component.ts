import { Component, inject, OnDestroy } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';

import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
})
export class LoginComponent implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();

  showPassword = false;
  isLoading = false;
  alertMessage = '';
  alertType: 'success' | 'error' = 'success';
  formSubmitted = false; // Track if form has been submitted

  loginForm: FormGroup = this.fb.group({
    email: [
      '',
      [
        Validators.required,
        Validators.email,
        Validators.pattern(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/),
      ],
    ],
    password: [
      '',
      [Validators.required, Validators.minLength(6), Validators.maxLength(50)],
    ],
  });

  get emailControl() {
    return this.loginForm.get('email');
  }

  get passwordControl() {
    return this.loginForm.get('password');
  }

  get alertClass(): string {
    return this.alertType === 'success'
      ? 'bg-green-50 border-l-4 border-green-500 text-green-800'
      : 'bg-red-50 border-l-4 border-red-500 text-red-800';
  }

  getInputClass(field: string): string {
    const control = this.loginForm.get(field);
    if (!control) return '';

    // Only show validation styles after form submission
    if (this.formSubmitted) {
      if (control.invalid) {
        return 'border-red-500 focus:ring-red-500 bg-red-50';
      }
      if (control.valid) {
        return 'border-green-500 focus:ring-green-500';
      }
    }
    return '';
  }

  getErrorMessage(field: string): string {
    const control = this.loginForm.get(field);
    if (!control || !control.errors) {
      return '';
    }

    const errors = control.errors;

    if (field === 'email') {
      if (errors['required']) return 'Email address is required';
      if (errors['email'] || errors['pattern'])
        return 'Please enter a valid email address';
    }

    if (field === 'password') {
      if (errors['required']) return 'Password is required';
      if (errors['minlength']) {
        return `Password must be at least ${errors['minlength'].requiredLength} characters`;
      }
      if (errors['maxlength']) {
        return `Password cannot exceed ${errors['maxlength'].requiredLength} characters`;
      }
    }

    return 'Invalid input';
  }

  hasError(field: string): boolean {
    const control = this.loginForm.get(field);
    // Only show errors after form submission
    return !!(this.formSubmitted && control && control.invalid);
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    this.formSubmitted = true;

    // Trigger validation on all fields
    if (this.loginForm.invalid) {
      Object.keys(this.loginForm.controls).forEach((key) => {
        this.loginForm.get(key)?.markAsTouched();
        this.loginForm.get(key)?.markAsDirty();
      });
      return;
    }

    this.isLoading = true;
    const credentials = {
      email: this.emailControl?.value.trim(),
      password: this.passwordControl?.value,
    };

    this.authService
      .login(credentials)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isLoading = false;
          this.authService.setToken(response.token);
          this.showAlert('Login successful! Redirecting...', 'success');
          this.loginForm.reset();
          this.formSubmitted = false;

          setTimeout(() => {
            this.router.navigate(['/todos']);
          }, 1500);
        },
        error: (error) => {
          this.isLoading = false;
          const errorMessage =
            error?.error?.message ||
            error?.error?.error ||
            'Login failed. Please check your credentials.';
          this.showAlert(errorMessage, 'error');
        },
      });
  }

  private showAlert(message: string, type: 'success' | 'error'): void {
    this.alertMessage = message;
    this.alertType = type;

    setTimeout(() => {
      this.alertMessage = '';
    }, 5000);
  }

  closeAlert(): void {
    this.alertMessage = '';
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

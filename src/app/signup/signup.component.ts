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
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './signup.component.html',
  styleUrl: './signup.component.css',
})
export class SignupComponent implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();

  showPassword = false;
  isLoading = false;
  alertMessage = '';
  alertType: 'success' | 'error' = 'success';
  formSubmitted = false;

  signupForm: FormGroup = this.fb.group({
    name: [
      '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(100),
        Validators.pattern(/^[a-zA-Z\s]*$/),
      ],
    ],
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

  get nameControl() {
    return this.signupForm.get('name');
  }

  get emailControl() {
    return this.signupForm.get('email');
  }

  get passwordControl() {
    return this.signupForm.get('password');
  }

  get alertClass(): string {
    return this.alertType === 'success'
      ? 'bg-green-50 border-l-4 border-green-500 text-green-800'
      : 'bg-red-50 border-l-4 border-red-500 text-red-800';
  }

  getInputClass(field: string): string {
    const control = this.signupForm.get(field);
    if (!control) return '';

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
    const control = this.signupForm.get(field);
    if (!control || !control.errors) {
      return '';
    }

    const errors = control.errors;

    if (field === 'name') {
      if (errors['required']) return 'Full name is required';
      if (errors['minlength']) return 'Name must be at least 2 characters';
      if (errors['maxlength']) return 'Name cannot exceed 100 characters';
      if (errors['pattern']) return 'Name can only contain letters and spaces';
    }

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
    const control = this.signupForm.get(field);
    return !!(this.formSubmitted && control && control.invalid);
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    this.formSubmitted = true;

    if (this.signupForm.invalid) {
      Object.keys(this.signupForm.controls).forEach((key) => {
        this.signupForm.get(key)?.markAsTouched();
        this.signupForm.get(key)?.markAsDirty();
      });
      return;
    }

    this.isLoading = true;
    const userData = {
      name: this.nameControl?.value.trim(),
      email: this.emailControl?.value.trim(),
      password: this.passwordControl?.value,
    };

    this.authService
      .signup(userData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isLoading = false;
          this.showAlert(
            'Account created successfully! Redirecting to login...',
            'success'
          );
          this.signupForm.reset();
          this.formSubmitted = false;

          setTimeout(() => {
            this.router.navigate(['/login']);
          }, 1500);
        },
        error: (error) => {
          this.isLoading = false;
          const errorMessage =
            error?.error?.message ||
            error?.error?.error ||
            'Signup failed. Please try again.';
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

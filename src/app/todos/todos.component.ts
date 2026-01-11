import { Component, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { TodoService } from '../services/todo.service';
import { AuthService } from '../services/auth.service';
import { Todo } from '../models/todo';

type FilterType = 'all' | 'active' | 'completed';

@Component({
  selector: 'app-todos',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './todos.component.html',
  styleUrl: './todos.component.css',
})
export class TodosComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly todoService = inject(TodoService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();

  todos = signal<Todo[]>([]);
  filteredTodos = signal<Todo[]>([]);
  currentFilter = signal<FilterType>('all');
  showModal = signal(false);
  editingTodo = signal<Todo | null>(null);
  isLoading = signal(false);
  alertMessage = '';
  alertType: 'success' | 'error' = 'success';

  todoForm: FormGroup = this.fb.group({
    title: [
      '',
      [Validators.required, Validators.minLength(3), Validators.maxLength(100)],
    ],
    description: ['', [Validators.maxLength(500)]],
    tags: [''],
  });

  filters = [
    {
      value: 'all' as const,
      label: 'All Tasks',
      icon: 'M4 6h16M4 12h16M4 18h16',
    },
    {
      value: 'active' as const,
      label: 'Active',
      icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
    },
    {
      value: 'completed' as const,
      label: 'Completed',
      icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
    },
  ];

  get alertClass(): string {
    return this.alertType === 'success'
      ? 'bg-green-50 border-l-4 border-green-500 text-green-800'
      : 'bg-red-50 border-l-4 border-red-500 text-red-800';
  }

  get activeCount(): number {
    return this.todos().filter((t) => !t.completed).length;
  }

  get completedCount(): number {
    return this.todos().filter((t) => t.completed).length;
  }

  get totalCount(): number {
    return this.todos().length;
  }

  ngOnInit(): void {
    this.loadTodos();
  }

  loadTodos(): void {
    this.isLoading.set(true);
    this.todoService
      .getTodos()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.todos.set(response.todos || []);
          this.applyFilter();
          this.isLoading.set(false);
        },
        error: (error) => {
          console.error('Failed to load todos:', error);
          this.showAlert('Failed to load todos. Please try again.', 'error');
          this.isLoading.set(false);
        },
      });
  }

  applyFilter(): void {
    const filter = this.currentFilter();
    const allTodos = this.todos();

    switch (filter) {
      case 'active':
        this.filteredTodos.set(allTodos.filter((t) => !t.completed));
        break;
      case 'completed':
        this.filteredTodos.set(allTodos.filter((t) => t.completed));
        break;
      default:
        this.filteredTodos.set(allTodos);
    }
  }

  setFilter(filter: FilterType): void {
    this.currentFilter.set(filter);
    this.applyFilter();
  }

  openModal(): void {
    this.showModal.set(true);
    this.editingTodo.set(null);
    this.todoForm.reset();
  }

  closeModal(): void {
    this.showModal.set(false);
    this.editingTodo.set(null);
    this.todoForm.reset();
  }

  editTodo(todo: Todo): void {
    this.editingTodo.set(todo);
    this.todoForm.patchValue({
      ...todo,
      title: todo.title,
      description: todo.description || '',
      tags: todo.tags?.join(', ') || '',
    });
    this.showModal.set(true);
  }

  onSubmit(): void {
    if (this.todoForm.invalid) {
      Object.keys(this.todoForm.controls).forEach((key) => {
        this.todoForm.get(key)?.markAsTouched();
      });
      return;
    }

    const formValue = this.todoForm.value;
    const todoData: Partial<Todo> = {
      title: formValue.title.trim(),
      description: formValue.description?.trim() || '',
      tags: formValue.tags
        ? formValue.tags
            .split(',')
            .map((t: string) => t.trim())
            .filter((t: string) => t)
        : [],
    };

    if (this.editingTodo()) {
      this.updateTodo(this.editingTodo()!.id, {
        ...this.editingTodo(),
        ...todoData,
      });
    } else {
      this.createTodo(todoData);
    }
  }

  createTodo(todoData: Partial<Todo>): void {
    this.isLoading.set(true);
    this.todoService
      .createTodo(todoData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          const newTodo = response.todo || response;
          this.todos.update((todos) => [newTodo, ...todos]);
          this.applyFilter();
          this.closeModal();
          this.showAlert('Task created successfully!', 'success');
          this.isLoading.set(false);
        },
        error: (error) => {
          console.error('Failed to create todo:', error);
          this.showAlert(
            error?.error?.message || 'Failed to create task. Please try again.',
            'error'
          );
          this.isLoading.set(false);
        },
      });
  }

  updateTodo(id: string, todoData: Partial<Todo>): void {
    this.isLoading.set(true);
    this.todoService
      .updateTodo(id, todoData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          const updatedTodo = response.todo || response;
          this.todos.update((todos) =>
            todos.map((t) => (t.id === id ? updatedTodo : t))
          );
          this.applyFilter();
          this.closeModal();
          this.showAlert('Task updated successfully!', 'success');
          this.isLoading.set(false);
        },
        error: (error) => {
          console.error('Failed to update todo:', error);
          this.showAlert(
            error?.error?.message || 'Failed to update task. Please try again.',
            'error'
          );
          this.isLoading.set(false);
        },
      });
  }

  toggleTodo(todo: Todo): void {
    const updatedData: Partial<Todo> = {
      ...todo,
      completed: !todo.completed,
    };

    this.todoService
      .updateTodo(todo.id, updatedData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          const updatedTodo = response.todo || response;
          this.todos.update((todos) =>
            todos.map((t) => (t.id === todo.id ? updatedTodo : t))
          );
          this.applyFilter();
          this.showAlert(
            updatedTodo.completed
              ? 'Task completed! 🎉'
              : 'Task marked as active',
            'success'
          );
        },
        error: (error) => {
          console.error('Failed to toggle todo:', error);
          this.showAlert('Failed to update task status.', 'error');
        },
      });
  }

  deleteTodo(id: string): void {
    if (!confirm('Are you sure you want to delete this task?')) {
      return;
    }

    this.todoService
      .deleteTodo(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.todos.update((todos) => todos.filter((t) => t.id !== id));
          this.applyFilter();
          this.showAlert('Task deleted successfully!', 'success');
        },
        error: (error) => {
          console.error('Failed to delete todo:', error);
          this.showAlert('Failed to delete task. Please try again.', 'error');
        },
      });
  }

  formatDate(dateString: string): string {
    // ✅ PARSE ISO 2026-01-11T11:10:02.726+00:00 correctly
    const date = new Date(dateString);
    const now = new Date();

    // ✅ IGNORE TIMEZONE - Compare dates only (YYYY-MM-DD)
    const todoDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    );
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1
    );

    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // ✅ EXACT DATE COMPARISON (no timezone issues)
    if (todoDate.getTime() === today.getTime()) return 'Today';
    if (todoDate.getTime() === yesterday.getTime()) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;

    // ✅ FORMAT: Jan 11, 2026 (readable)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  trackByTodo(index: number, todo: Todo): string {
    return todo.id;
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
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

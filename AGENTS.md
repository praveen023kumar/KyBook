# KyBook Workspace Guidelines

- **No Technology Names in UI**: Never expose technical or implementation terms (e.g., `SQLite`, `WASM`, `OPFS`, `In-Memory`, `React`, `TanStack`, `.sqlite` labels) anywhere in user-facing UI text, badges, onboarding screens, or buttons. Always use plain, user-friendly business terminology (e.g., `"Stored on this device"`, `"Offline Mode"`, `"Backup Data"`, `"Restore Data"`).
- **Soft Delete Everywhere**: Never use `DELETE FROM` in database queries; always use `deleted_at` timestamps and filter `deleted_at IS NULL`.
- **Sharp Corners**: Keep sharp corners (`rounded-none`) across all UI components; avoid `rounded-*` classes.
- **Cursor Pointer**: Apply `cursor-pointer` on all clickable elements.
- **Unified Design System**: Use shared UI primitives (`Button`, `Input`, `Textarea`, `Select`, `Dialog`, `PaginatedList`) with the `teal-700` primary accent.

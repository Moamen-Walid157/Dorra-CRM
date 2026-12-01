# Employee Management Setup Guide

## Database Setup

1. **Run Migrations**
   ```bash
   cd backend/laravel
   php artisan migrate
   ```

   This will create the following tables:
   - `employees` - Stores employee information
   - `user_permissions` - Stores user permissions
   - `employee_permissions` - Stores permissions assigned to employees

## API Endpoints

### Employees

- `GET /api/employees` - Get all employees
- `GET /api/employees/{id}` - Get employee by ID
- `POST /api/employees` - Create new employee
- `PUT /api/employees/{id}` - Update employee
- `DELETE /api/employees/{id}` - Delete employee

### Request/Response Format

**Create Employee:**
```json
POST /api/employees
{
  "fullName": "أحمد محمد",
  "email": "ahmed@example.com",
  "phone": "0501234567",
  "department": "المبيعات",
  "position": "مدير مبيعات",
  "startDate": "2024-01-15",
  "salary": "5000",
  "permissions": ["employees.view", "employees.create"]
}
```

**Response:**
```json
{
  "success": true,
  "message": "Employee created successfully",
  "data": {
    "id": 1,
    "full_name": "أحمد محمد",
    "email": "ahmed@example.com",
    "phone": "0501234567",
    "department": "المبيعات",
    "position": "مدير مبيعات",
    "start_date": "2024-01-15",
    "salary": 5000,
    "permissions": ["employees.view", "employees.create"]
  }
}
```

## Environment Configuration

Make sure your `.env` file has the correct database configuration:

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=your_database_name
DB_USERNAME=your_username
DB_PASSWORD=your_password
```

## CORS Configuration

The API is configured to accept requests from the frontend. If you need to adjust CORS settings, edit `config/cors.php`.

## Frontend Configuration

In your Next.js frontend, set the API URL in `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

## Testing

You can test the API endpoints using:

1. **Postman** or **Insomnia**
2. **cURL** commands
3. The frontend application

Example cURL:
```bash
curl -X POST http://localhost:8000/api/employees \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Test Employee",
    "email": "test@example.com",
    "department": "IT",
    "position": "Developer"
  }'
```


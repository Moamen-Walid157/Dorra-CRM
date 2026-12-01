# Dashboard Next.js App

A modern, advanced dashboard application built with Next.js, Tailwind CSS, and shadcn/ui components. This dashboard features hierarchical navigation, beautiful UI, and export functionality.

## Features

- ✨ **Modern UI Design**: Beautiful gradient backgrounds, smooth animations, and professional styling
- 🎯 **Hierarchical Navigation**: Main tabs → Subtabs → Nested subtabs
- 📊 **Data Tables**: Advanced tables with export functionality (Excel, PDF, Print)
- 📝 **Form Sections**: Clean, user-friendly forms with validation
- 🔔 **Toast Notifications**: Real-time feedback for user actions
- 🎨 **Responsive Design**: Works seamlessly on all screen sizes
- 🌐 **RTL Support**: Full right-to-left language support for Arabic
- 🚀 **Performance**: Optimized with Next.js 16 and React 19

## Getting Started

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build

```bash
npm run build
npm start
```

## Project Structure

```
dashboard-nextjs/
├── app/
│   ├── layout.tsx          # Root layout with RTL support
│   ├── page.tsx            # Main dashboard page
│   └── globals.css         # Global styles and theme
├── components/
│   ├── dashboard/          # Dashboard-specific components
│   │   ├── dashboard-header.tsx
│   │   ├── main-tabs.tsx
│   │   ├── sidebar.tsx
│   │   ├── data-table.tsx
│   │   ├── form-section.tsx
│   │   ├── page-nested-tabs.tsx
│   │   └── intro-overlay.tsx
│   └── ui/                 # shadcn/ui components
│       ├── button.tsx
│       ├── badge.tsx
│       ├── input.tsx
│       ├── select.tsx
│       ├── textarea.tsx
│       ├── tabs.tsx
│       ├── label.tsx
│       └── toast.tsx
├── lib/
│   ├── utils.ts            # Utility functions (cn helper)
│   └── export.ts           # Export functionality (Excel, PDF, Print)
└── public/                 # Static assets
```

## Technologies Used

- **Next.js 16**: React framework with App Router
- **TypeScript**: Type-safe development
- **Tailwind CSS 4**: Utility-first CSS framework
- **shadcn/ui**: High-quality component library
- **Radix UI**: Accessible component primitives
- **Lucide React**: Beautiful icon library

## Key Components

### Dashboard Header
Displays the logo and main title with gradient background.

### Main Tabs
Horizontal navigation for main sections (Employees, Operations, Clients, Tax Platform).

### Sidebar
Vertical navigation with subtabs, nested subtabs, and count badges.

### Data Table
Advanced table component with:
- Export to Excel
- Export to PDF
- Print functionality
- Badge support for status columns

### Form Section
Reusable form component with:
- Multiple input types (text, email, select, textarea, etc.)
- Automatic form validation
- Success toast notifications

## Export Functionality

The dashboard includes comprehensive export functionality:

- **Excel Export**: Exports tables as .xls files with logo header
- **PDF Export**: Generates PDF files with watermark logo
- **Print**: Opens print dialog with formatted layout

## Styling

The app uses a custom color scheme:
- Primary: `#2f6bff` (Blue)
- Primary Strong: `#1f4fb3` (Dark Blue)
- Accent: `#6aa6ff` (Light Blue)
- Background: Gradient from blue-50 to white

## License

MIT

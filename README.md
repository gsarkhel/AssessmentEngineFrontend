# Assessment Engine Frontend

A comprehensive learning management system built with Next.js 15, designed for creating, managing, and delivering assessments and On-the-Job Training (OJT) tasks.

## 🚀 Features

### Core Functionality
- **Assessment Management**: Create, edit, and manage comprehensive assessments
- **Question Bank**: Centralized repository for questions with rich text editing
- **OJT System**: On-the-job training task creation and tracking
- **User Management**: Role-based user administration
- **Rich Text Editing**: Advanced content creation with CKEditor and TipTap
- **Responsive Design**: Mobile-first, responsive interface

### Technical Features
- **Modern React**: Built with React 19 and Next.js 15 App Router
- **State Management**: Redux Toolkit with persistence
- **Authentication**: NextAuth.js integration
- **Real-time Updates**: Dynamic content management
- **Data Tables**: Sortable and filterable data presentation
- **Modal System**: Interactive popup windows

## 🛠️ Technology Stack

### Frontend Framework
- **Next.js 15.2.4** - React framework with App Router
- **React 19.0.0** - UI library
- **TypeScript** - Type safety (configured)

### State Management
- **Redux Toolkit** - State management
- **Redux Persist** - State persistence
- **React Redux** - React integration

### Authentication
- **NextAuth.js 4.24.11** - Authentication solution

### Styling & UI
- **Tailwind CSS 4** - Utility-first CSS framework
- **Styled Components** - Component-level styling
- **Font Awesome** - Icon library
- **React Icons** - Additional icon components

### Rich Text Editing
- **CKEditor 5** - Rich text editor
- **TipTap** - Extensible rich text editor with extensions

### Data Management
- **Axios** - HTTP client
- **React Data Table Component** - Data table library
- **Lodash** - Utility functions

## 📁 Project Structure

```
oliveqsol-assessment-frontend/
├── app/                          # Next.js App Router
│   ├── api/auth/                 # NextAuth.js API routes
│   ├── dashboard/                # Main dashboard area
│   │   ├── assessment/           # Assessment management
│   │   ├── OJT-Tracker/         # OJT tracking system
│   │   ├── OJTTask/             # OJT task management
│   │   ├── question-bank/       # Question bank system
│   │   ├── questions/           # Question management
│   │   ├── user-management/     # User administration
│   │   └── components/          # Dashboard-specific components
│   ├── login/                   # Authentication pages
│   └── settings/                # Application settings
├── components/                   # Reusable UI components
├── lib/                         # Utility libraries
├── modules/                     # API modules
│   ├── auth/                    # Authentication API
│   ├── assessment/              # Assessment API
│   ├── question/                # Question API
│   ├── OJTTask/                # OJT Task API
│   ├── user/                    # User management API
│   └── global/                  # Global API operations
├── store/                       # Redux store configuration
│   └── slices/                  # Redux slices
├── styles/                      # Global styles and CSS
└── public/                      # Static assets
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn package manager

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd oliveqsol-assessment-frontend
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Set up environment variables**
   Create a `.env.local` file in the root directory:
   ```env
   NEXTAUTH_URL=https://assessmentengine.mediantlabs.com
   NEXTAUTH_SECRET=your-secret-key
   # Add other required environment variables
   ```

4. **Run the development server**
   ```bash
   npm run dev
   # or
   yarn dev
   ```

5. **Open your browser**
   Navigate to [https://assessmentengine.mediantlabs.com](https://assessmentengine.mediantlabs.com)

## 📜 Available Scripts

- `npm run dev` - Start development server with Turbopack
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## 🏗️ Architecture Overview

### App Router Structure
The application uses Next.js 15 App Router with the following key routes:

- `/` - Landing page
- `/login` - Authentication
- `/dashboard` - Main dashboard
- `/dashboard/assessment` - Assessment management
- `/dashboard/question-bank` - Question bank
- `/dashboard/OJT-Tracker` - OJT tracking
- `/dashboard/user-management` - User administration

### State Management
Redux Toolkit is used for state management with the following slices:
- `global` - Global application state
- `question` - Question management state
- `task` - OJT task state
- `taskList` - Task list management
- `questionBank` - Question bank state

### API Architecture
Modular API structure with dedicated modules for different functionalities:
- Authentication and user management
- Assessment creation and management
- Question bank operations
- OJT task management
- Global application operations

## 🎨 UI Components

### Core Components
- **Header** - Navigation and user controls
- **Sidebar** - Main navigation menu
- **Button** - Reusable button components
- **InputBox** - Form input components
- **Dropdown** - Dropdown menus and selectors
- **DataTable** - Sortable and filterable tables
- **Modal** - Popup window system

### Rich Text Components
- **CKEditorWrapper** - CKEditor integration
- **RichTextEditor** - TipTap-based editor
- **QuestionHeader** - Question-specific components

## 🔐 Authentication

The application uses NextAuth.js for authentication with:
- Session-based authentication
- Protected routes
- User role management
- Secure API endpoints

## 📱 Responsive Design

The application is built with a mobile-first approach:
- Responsive navigation
- Adaptive layouts
- Touch-friendly interactions
- Mobile and desktop sidebar toggles

## 🚀 Deployment

### Production Build
```bash
npm run build
npm run start
```

### Environment Variables
Ensure all required environment variables are set for production:
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- API endpoints
- Database connections

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation

## 🔄 Version History

- **v0.1.0** - Initial release with core assessment and OJT functionality
- Built with Next.js 15 and React 19
- Comprehensive state management with Redux Toolkit
- Modern UI with Tailwind CSS and responsive design

---

**Assessment Engine Frontend** - Empowering learning through comprehensive assessment and training management.

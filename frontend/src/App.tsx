import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router'
import './App.css'
import { AuthProvider, useAuth } from './auth'
import { LiveProvider } from './live'
import { ListPage } from './pages/ListPage'
import { ListsPage } from './pages/ListsPage'
import { LoginPage } from './pages/LoginPage'
import { RecipeEditPage } from './pages/RecipeEditPage'
import { RecipePage } from './pages/RecipePage'
import { RecipesPage } from './pages/RecipesPage'
import { BackendStatus, LiveIndicator } from './StatusBar'

function Shell() {
  const { user, logout } = useAuth()

  if (!user) {
    return (
      <div className="app">
        <main className="app-main app-main--center">
          <LoginPage />
        </main>
        <footer className="app-footer">
          <BackendStatus />
        </footer>
      </div>
    )
  }

  return (
    <LiveProvider>
      <div className="app">
        <header className="app-header">
          <span className="app-header__title">Haushalt</span>
          <nav className="tabs" aria-label="Bereiche">
            <NavLink to="/lists" className="tabs__link">
              <span aria-hidden="true">🛒</span> Einkauf
            </NavLink>
            <NavLink to="/recipes" className="tabs__link">
              <span aria-hidden="true">📖</span> Rezepte
            </NavLink>
          </nav>
          <div className="app-header__user">
            <LiveIndicator />
            <span className="muted app-header__name">{user}</span>
            <button type="button" className="link-button" onClick={logout}>
              Abmelden
            </button>
          </div>
        </header>

        <main className="app-main">
          <Routes>
            <Route path="/lists" element={<ListsPage />} />
            <Route path="/lists/:id" element={<ListPage />} />
            <Route path="/recipes" element={<RecipesPage />} />
            <Route path="/recipes/new" element={<RecipeEditPage />} />
            <Route path="/recipes/:id" element={<RecipePage />} />
            <Route path="/recipes/:id/edit" element={<RecipeEditPage />} />
            <Route path="*" element={<Navigate to="/lists" replace />} />
          </Routes>
        </main>
      </div>
    </LiveProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  )
}

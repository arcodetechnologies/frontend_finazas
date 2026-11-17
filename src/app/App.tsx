import { BrowserRouter } from 'react-router'
import { AuthProvider } from '../features/auth/context/AuthProvider'
import { AppRouter } from './router'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </BrowserRouter>
  )
}

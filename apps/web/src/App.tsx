import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import { useSession } from './lib/session';
import type { Role } from './lib/types';
import Landing from './pages/Landing';
import { Login, Signup } from './pages/Auth';
import Track from './pages/Track';
import Board from './pages/app/Board';
import Reception from './pages/app/Reception';
import Cashier from './pages/app/Cashier';
import Washer from './pages/app/Washer';
import Orders from './pages/app/Orders';
import Customers from './pages/app/Customers';
import Dashboard from './pages/app/Dashboard';
import CatalogPage from './pages/app/Catalog';
import Promotions from './pages/app/Promotions';
import Team from './pages/app/Team';
import Settings from './pages/app/Settings';

export const HOME: Record<Role, string> = {
  ADMIN: '/app/tablero',
  RECEPCION: '/app/carril',
  CAJA: '/app/caja',
  LAVADOR: '/app/lavador',
};

function Guard({ roles, children }: { roles?: Role[]; children: JSX.Element }) {
  const { session } = useSession();
  if (!session) return <Navigate to="/entrar" replace />;
  if (roles && session.user.role !== 'ADMIN' && !roles.includes(session.user.role)) return <Navigate to={HOME[session.user.role]} replace />;
  return children;
}

export default function App() {
  const { session } = useSession();
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/entrar" element={session ? <Navigate to={HOME[session.user.role]} /> : <Login />} />
      <Route path="/registro" element={<Signup />} />
      <Route path="/t/:token" element={<Track />} />
      <Route path="/app" element={<Guard><AppShell /></Guard>}>
        <Route index element={<Navigate to={session ? HOME[session.user.role] : '/entrar'} replace />} />
        <Route path="carril" element={<Guard roles={['RECEPCION', 'CAJA']}><Board /></Guard>} />
        <Route path="recepcion" element={<Guard roles={['RECEPCION', 'CAJA']}><Reception /></Guard>} />
        <Route path="caja" element={<Guard roles={['CAJA']}><Cashier /></Guard>} />
        <Route path="lavador" element={<Guard roles={['LAVADOR']}><Washer /></Guard>} />
        <Route path="ordenes" element={<Guard roles={['RECEPCION', 'CAJA']}><Orders /></Guard>} />
        <Route path="clientes" element={<Guard roles={['RECEPCION', 'CAJA']}><Customers /></Guard>} />
        <Route path="tablero" element={<Guard roles={[]}><Dashboard /></Guard>} />
        <Route path="catalogo" element={<Guard roles={[]}><CatalogPage /></Guard>} />
        <Route path="promociones" element={<Guard roles={[]}><Promotions /></Guard>} />
        <Route path="equipo" element={<Guard roles={[]}><Team /></Guard>} />
        <Route path="ajustes" element={<Guard roles={[]}><Settings /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

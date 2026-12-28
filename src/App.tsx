import { useEffect, useState } from 'react';
import Aplikasi from './Aplikasi';
import LoginPage from './LoginPage';
import { pb, type User } from './lib/pb';

export default function App() {
  const [user, setUser] = useState(pb.authStore.isValid ? (pb.authStore.record as User) : null);

  useEffect(() => pb.authStore.onChange((_token, record) => setUser(record as User | null)), []);
  useEffect(() => {
    // sesi lama dicek ulang; kalau ditolak server (akun dinonaktifkan, sandi direset), keluar
    if (!pb.authStore.isValid) return;
    pb.collection('users')
      .authRefresh()
      .catch((e) => e.status !== 0 && pb.authStore.clear());
  }, []);
  useEffect(() => {
    if (!user) document.title = 'Masuk · TimeSheet Biro Komunikasi Publik';
  }, [user]);

  return user ? <Aplikasi user={user} /> : <LoginPage />;
}

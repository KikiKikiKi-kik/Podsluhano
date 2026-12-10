import './globals.css';
import Header from '../components/Header';

export const metadata = {
  title: 'Подслушано — Гимназия №1 Новоалександровск',
  description: 'Подслушка Гимназии №1 города Новоалександровск',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>
        <Header />
        <main className="container">{children}</main>
      </body>
    </html>
  );
}

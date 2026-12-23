import './globals.css';

export const metadata = {
  title: '최애 떡밥 투표',
  description: '가장 좋아하는 떡밥 세 개를 골라 주세요.',
};

export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}

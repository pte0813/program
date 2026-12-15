import "./globals.css";

export const metadata = { title: "Posteady Lite", description: "개인용 SNS 마케팅 자동화" };
export const viewport = { width: "device-width", initialScale: 1, colorScheme: "light dark" };

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}

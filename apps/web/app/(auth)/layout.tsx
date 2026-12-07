import { DOC_FONTS_HREF } from '@/templates/tokens';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      {children}
    </>
  );
}


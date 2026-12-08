import { notFound } from 'next/navigation';
import { PdfCompare } from './PdfCompare';

// Dev only: side-by-side of the live preview and the printed PDF.
export default function Page() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <PdfCompare />;
}

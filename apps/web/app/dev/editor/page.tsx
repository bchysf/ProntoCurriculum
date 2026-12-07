import { notFound } from 'next/navigation';
import { Editor } from '@/components/editor/Editor';
import { SAMPLE } from '@/templates/sample';
import { defaultDesign } from '@/lib/resume/schema';
import { DOC_FONTS_HREF } from '@/templates/tokens';

/* Editor with the sample CV and saving disabled: for UI work without an account. */
export default function DevEditor() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <Editor id={null} initial={{ title: 'CV Marketing Manager', data: SAMPLE, design: defaultDesign() }} unlocked={false} credits={1} />
    </>
  );
}

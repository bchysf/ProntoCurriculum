import { EditorView, editorMetadata, type EditorParams } from '@/components/views/editor';

export const metadata = editorMetadata;

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<EditorParams> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  return <EditorView locale="en" id={id} params={sp} />;
}

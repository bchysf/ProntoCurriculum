'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Design, ResumeData } from '@/lib/resume/schema';

export type Doc = { title: string; data: ResumeData; design: Design };
export type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'offline';

const HISTORY_MAX = 80;
const COALESCE_MS = 600;
const SAVE_MS = 900;

/**
 * Document state for the editor: undo/redo history (typing bursts coalesce
 * into one step) and debounced autosave to PATCH /api/resumes/[id].
 * `id` null disables saving (dev playground).
 */
export function useEditor(id: string | null, initial: Doc) {
  const [doc, setDoc] = useState(initial);
  const [save, setSave] = useState<SaveState>('saved');
  const past = useRef<Doc[]>([]);
  const future = useRef<Doc[]>([]);
  const lastPush = useRef(0);
  const saved = useRef(JSON.stringify(initial));
  const docRef = useRef(doc);
  docRef.current = doc;
  const [, bump] = useState(0);

  const update = useCallback((fn: (d: Doc) => Doc, opts?: { coalesce?: boolean }) => {
    setDoc((prev) => {
      const next = fn(prev);
      if (next === prev) return prev;
      const now = Date.now();
      if (!(opts?.coalesce !== false && now - lastPush.current < COALESCE_MS)) {
        past.current.push(prev);
        if (past.current.length > HISTORY_MAX) past.current.shift();
      }
      lastPush.current = now;
      future.current = [];
      return next;
    });
    bump((n) => n + 1);
  }, []);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(docRef.current);
    lastPush.current = 0;
    setDoc(prev); bump((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(docRef.current);
    lastPush.current = 0;
    setDoc(next); bump((n) => n + 1);
  }, []);

  /* ── autosave ── */
  const inflight = useRef<Promise<boolean> | null>(null);
  const persist = useCallback(async (): Promise<boolean> => {
    if (!id) return true;
    const body = JSON.stringify(docRef.current);
    if (body === saved.current) { setSave('saved'); return true; }
    if (inflight.current) await inflight.current;
    setSave('saving');
    const p = fetch(`/api/resumes/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body, keepalive: body.length < 60_000 })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        saved.current = body;
        setSave(JSON.stringify(docRef.current) === body ? 'saved' : 'dirty');
        return true;
      })
      .catch(() => { setSave(navigator.onLine ? 'error' : 'offline'); return false; })
      .finally(() => { inflight.current = null; });
    inflight.current = p;
    return p;
  }, [id]);

  useEffect(() => {
    if (!id) return;
    if (JSON.stringify(doc) === saved.current) return;
    setSave('dirty');
    const t = setTimeout(() => { void persist(); }, SAVE_MS);
    return () => clearTimeout(t);
  }, [doc, id, persist]);

  // Retry after a failed save once the connection comes back.
  useEffect(() => {
    const on = () => { if (JSON.stringify(docRef.current) !== saved.current) void persist(); };
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [persist]);

  // Last-chance save when the tab closes; warn if it may not make it.
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (!id || JSON.stringify(docRef.current) === saved.current) return;
      void persist();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [id, persist]);

  /* ── keyboard ── */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
      else if (k === 's') { e.preventDefault(); void persist(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [undo, redo, persist]);

  return {
    doc, update, undo, redo, save, flush: persist,
    canUndo: past.current.length > 0, canRedo: future.current.length > 0,
  };
}

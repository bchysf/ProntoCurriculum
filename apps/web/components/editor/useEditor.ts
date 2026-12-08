'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Design, ResumeData } from '@/lib/resume/schema';
import { normaliseResume } from '@/lib/resume/normalise';

export type Doc = { title: string; data: ResumeData; design: Design };
export type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'offline' | 'conflict';

const HISTORY_MAX = 80;
const COALESCE_MS = 600;
const SAVE_MS = 900;
const RETRY_MS = 5000;

/**
 * Document state for the editor: undo/redo history (typing bursts coalesce
 * into one step) and debounced autosave to PATCH /api/resumes/[id].
 *
 * Every save carries the `updatedAt` this tab last saw. If another tab or
 * device saved in between, the server answers 409 and autosave stops until
 * the user picks a side: `reload()` adopts the stored version, `overwrite()`
 * forces this one. `id` null disables saving (dev playground).
 */
export function useEditor(id: string | null, initial: Doc, initialUpdatedAt?: string) {
  const [doc, setDoc] = useState(initial);
  const [save, setSave] = useState<SaveState>('saved');
  const past = useRef<Doc[]>([]);
  const future = useRef<Doc[]>([]);
  const lastPush = useRef(0);
  const saved = useRef(JSON.stringify(initial));
  const base = useRef(initialUpdatedAt);
  const conflict = useRef(false);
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
  const persist = useCallback(async (force = false): Promise<boolean> => {
    if (!id) return true;
    if (conflict.current && !force) return false;
    const snapshot = JSON.stringify(docRef.current);
    if (snapshot === saved.current && !force) { setSave('saved'); return true; }
    if (inflight.current) await inflight.current;
    setSave('saving');
    const cur = docRef.current;
    // An empty title is never sent: the server would keep the old one anyway.
    const payload = {
      ...(cur.title.trim() ? { title: cur.title.trim() } : {}),
      data: cur.data, design: cur.design,
      ...(base.current ? { baseUpdatedAt: base.current } : {}),
      ...(force ? { force: true } : {}),
    };
    const body = JSON.stringify(payload);
    const p = fetch(`/api/resumes/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body, keepalive: body.length < 60_000 })
      .then(async (r) => {
        if (r.status === 409) { conflict.current = true; setSave('conflict'); return false; }
        if (!r.ok) throw new Error(String(r.status));
        const j = (await r.json().catch(() => null)) as { updatedAt?: string } | null;
        if (j?.updatedAt) base.current = j.updatedAt;
        conflict.current = false;
        saved.current = snapshot;
        setSave(JSON.stringify(docRef.current) === snapshot ? 'saved' : 'dirty');
        return true;
      })
      .catch(() => { setSave(navigator.onLine ? 'error' : 'offline'); return false; })
      .finally(() => { inflight.current = null; });
    inflight.current = p;
    return p;
  }, [id]);

  useEffect(() => {
    if (!id || conflict.current) return;
    if (JSON.stringify(doc) === saved.current) return;
    setSave('dirty');
    const t = setTimeout(() => { void persist(); }, SAVE_MS);
    return () => clearTimeout(t);
  }, [doc, id, persist]);

  // A failed save is retried: when the connection returns, or after a pause.
  useEffect(() => {
    if (save !== 'error') return;
    const t = setTimeout(() => { void persist(); }, RETRY_MS);
    return () => clearTimeout(t);
  }, [save, persist]);
  useEffect(() => {
    const on = () => { if (JSON.stringify(docRef.current) !== saved.current) void persist(); };
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [persist]);

  // Last-chance save when the tab closes; warn if it may not make it.
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (!id || JSON.stringify(docRef.current) === saved.current) return;
      if (!conflict.current) void persist();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [id, persist]);

  /** Conflict: take the version saved elsewhere. Undo can still bring ours back. */
  const reload = useCallback(async () => {
    if (!id) return;
    const r = await fetch(`/api/resumes/${id}`);
    if (!r.ok) { setSave('error'); return; }
    const j = (await r.json()) as { title: string; data: ResumeData; design: Design; updatedAt: string };
    const next: Doc = { title: j.title, data: normaliseResume(j.data), design: j.design };
    past.current.push(docRef.current);
    future.current = [];
    base.current = j.updatedAt;
    saved.current = JSON.stringify(next);
    conflict.current = false;
    setDoc(next); setSave('saved'); bump((n) => n + 1);
  }, [id]);

  /** Conflict: keep this version and write it over the other one. */
  const overwrite = useCallback(() => persist(true), [persist]);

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
    doc, update, undo, redo, save, flush: () => persist(), reload, overwrite,
    canUndo: past.current.length > 0, canRedo: future.current.length > 0,
  };
}
